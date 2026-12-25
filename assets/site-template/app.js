/* ============================================================
   口袋音乐播放器 · 移动端逻辑 (app.js)
   - 本地歌曲：<input type=file> 选择 → 存进 IndexedDB → blob 播放（离线可用，关页不丢）
   - 网易云：调用云端 /api/search、/api/audio、/api/lyric
   - 自定义歌单：localStorage(结构) + IndexedDB(本地文件)，与电脑无关
   ============================================================ */
'use strict';

/* ---------------- 全屏：已按用户要求全部关闭 ----------------
   所有页面都用普通浏览器视图，不再调用 requestFullscreen、不再监听补全屏。
   仅做一次「被动退出」：若浏览器仍处于全屏（旧版残留 / 全屏 PWA），退回普通视图。 */
(function leaveFullscreenIfAny() {
  try {
    const fs = document.fullscreenElement || document.webkitFullscreenElement ||
               document.mozFullScreenElement || document.msFullscreenElement;
    if (!fs) return;
    const fn = document.exitFullscreen || document.webkitExitFullscreen ||
               document.mozCancelFullScreen || document.msExitFullscreen;
    if (fn) { const p = fn.call(document); if (p && p.catch) p.catch(() => {}); }
  } catch (e) {}
})();

/* ---------------- 存储：IndexedDB（本地音频文件） ---------------- */
const DB_NAME = 'mp', DB_VER = 1, STORE = 'files';
const DB_OPEN_TIMEOUT = 5000;
let dbConn = null, dbOpening = null;
function openDB() {
  if (dbConn) return Promise.resolve(dbConn);
  if (dbOpening) return dbOpening;
  dbOpening = new Promise((res, rej) => {
    let r = null, done = false;
    const settle = (ok, v) => {
      if (done) return;
      done = true; clearTimeout(timer); dbOpening = null;
      if (ok) { dbConn = v; res(v); } else rej(v);
    };
    const timer = setTimeout(() => {
      try { if (r && r.result) r.result.close(); } catch (e) {}
      settle(false, new Error('本地数据库打开超时，请关闭其它标签页后重试'));
    }, DB_OPEN_TIMEOUT);
    try { r = indexedDB.open(DB_NAME, DB_VER); }
    catch (e) { settle(false, e); return; }
    r.onupgradeneeded = () => { const db = r.result; if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE); };
    r.onsuccess = () => {
      const db = r.result;
      db.onversionchange = () => { try { db.close(); } catch (e) {} dbConn = null; };
      db.onclose = () => { dbConn = null; };
      settle(true, db);
    };
    r.onerror = () => settle(false, r.error || new Error('本地数据库打开失败'));
    r.onblocked = () => { /* 等待超时后统一拒绝，避免永久 pending */ };
  });
  return dbOpening;
}
async function idbPut(id, file) {
  const db = await openDB();
  return new Promise((res, rej) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(file, id);
    tx.oncomplete = res; tx.onerror = () => rej(tx.error);
  });
}
async function idbGet(id) {
  const db = await openDB();
  return new Promise((res, rej) => {
    const tx = db.transaction(STORE, 'readonly');
    const rq = tx.objectStore(STORE).get(id);
    rq.onsuccess = () => res(rq.result); rq.onerror = () => rej(rq.error);
  });
}
async function idbDel(id) {
  const db = await openDB();
  return new Promise((res) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).delete(id);
    tx.oncomplete = res; tx.onerror = res;
  });
}

/* ---------------- 存储：localStorage（歌单/设置） ---------------- */
const LS = { local: 'mp_local', pl: 'mp_playlists', api: 'mp_api', apiList: 'mp_api_list', source: 'mp_source', quality: 'mp_quality', queue: 'mp_queue', qi: 'mp_qi', recent: 'mp_recent', fav: 'mp_fav', repeat: 'mp_repeat', shuffle: 'mp_shuffle', cloudToken: 'mp_cloud_token', tab: 'mp_tab', pos: 'mp_pos', posKey: 'mp_pos_key', playing: 'mp_playing', searchHistory: 'mp_search_history', lyricCache: 'mp_lyric_cache', lyricBind: 'mp_lyric_bind', lyricOffset: 'mp_lyric_offset', lyricSkip: 'mp_lyric_skip', hot: 'mp_hot', hotAt: 'mp_hot_at', hotOffset: 'mp_hot_offset', chart: 'mp_chart', chartCache: 'mp_chart_cache_v2', sleep: 'mp_sleep' };
function load(k, def) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : def; } catch (e) { return def; } }
let saveWarnAt = 0;
function save(k, v) {
  try { localStorage.setItem(k, JSON.stringify(v)); }
  catch (e) {
    const now = Date.now();
    if (now - saveWarnAt > 60000) {
      saveWarnAt = now;
      try { toast('本地存储写入失败（空间已满或隐私模式），歌单/收藏刷新后可能丢失'); } catch (e2) {}
    }
  }
}

/* 在线书城章节朗读（方案 A：浏览器自带 Web Speech API）——状态变量必须放最顶部，
   层恢复 / switchTab 等初始化期路径会调用 fqTtsStop()，放后面会撞 TDZ。 */
const FQ_TTS_VOICE_KEY = 'mp_fq_tts_voice';
let fqTtsVoice = load(FQ_TTS_VOICE_KEY, 'female');       // 'female' | 'male'
if (fqTtsVoice !== 'male' && fqTtsVoice !== 'female') fqTtsVoice = 'female';
let fqTtsChunks = [], fqTtsIdx = 0, fqTtsState = 'idle', fqTtsToken = 0, fqTtsTimer = 0;
let fqWakeLock = null;                  // Screen Wake Lock 句柄（防自动熄屏），放顶部避免初始化期 TDZ
let fqTtsResumeTimer = 0;               // 切回前台的延迟观察定时器（不打断正在朗读的引擎）
let fqTtsBlankRetries = 0;              // speak 被静默吞掉时的原地重试次数（防空转到章末）

let localLib = load(LS.local, []);     // [{id,name,title,artist,album,duration,size}]
let playlists = load(LS.pl, {});        // { name: [track,...] }
let apiBase = load(LS.api, '');         // '' => 同站点自带接口
let searchSource = load(LS.source, 'auto'); // 搜索音源：auto=网易云优先自动切换 / netease / kugou / qq / kuwo
const QUALITY_LEVELS = ['auto', 'standard', 'exhigh', 'lossless', 'hires'];
const QUALITY_LABEL = { auto: '自动最高', standard: '标准 128k', exhigh: '较高 320k', lossless: '极高 FLAC', hires: '无损 Hi-Res' };
function normQ(v) { return QUALITY_LEVELS.indexOf(v) >= 0 ? v : 'auto'; }
// 默认自动最高品质；一次性迁移老用户此前保存的固定档位
let audioQuality = normQ(load(LS.quality, 'auto'));
if (!load('mp_q_auto_v1', false)) { audioQuality = 'auto'; save(LS.quality, 'auto'); save('mp_q_auto_v1', true); }
let queue = load(LS.queue, []);         // 当前播放队列（track 数组）
let qi = load(LS.qi, -1);               // 当前曲目索引
let recent = load(LS.recent, []);       // 播放历史（track 数组，最新在前）
let favorites = load(LS.fav, []);       // 我的收藏（track 数组，最新在前）
let repeatMode = 'one'; // 默认单曲循环；点播放页「单曲循环」按钮在四种模式间循环切换
let shuffleOn = false;  // 随机播放是四种模式之一，不单独存
let searchHistory = load(LS.searchHistory, []); // 搜索历史，最多10个词

function api(path) { return (apiBase || '') + path; }
function fmtDur(ms) {
  if (!ms) return '0:00';
  const s = Math.round(ms / 1000), m = Math.floor(s / 60), ss = s % 60;
  return m + ':' + (ss < 10 ? '0' : '') + ss;
}
function fmtSec(sec) {
  if (!isFinite(sec)) return '0:00';
  const s = Math.floor(sec), m = Math.floor(s / 60), ss = s % 60;
  return m + ':' + (ss < 10 ? '0' : '') + ss;
}
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function toast(msg) {
  let t = document.querySelector('.toast');
  if (!t) { t = document.createElement('div'); t.className = 'toast'; document.body.appendChild(t); }
  t.textContent = msg; t.style.display = 'block';
  clearTimeout(toast._t); toast._t = setTimeout(() => { t.style.display = 'none'; }, 1800);
}

/* ---------------- DOM 引用 ---------------- */
const $ = (id) => document.getElementById(id);
const audio = $('audio');
const localList = $('localList'), searchList = $('searchList'), plList = $('plList'), cloudList = $('cloudList');
const fileInput = $('fileInput'), searchInput = $('searchInput'), cloudFileInput = $('cloudFileInput');

/* ---------------- 进入缓存（会话级，15 分钟） ----------------
   需求：首次进入某版块拉新数据；15 分钟内重复进入直接复用已渲染的 DOM，
   不再发请求（保留滚动位置与「看到第几批」）。仅内存，刷新页面即失效。
   主动操作（搜索 / 换一批 / 下30部 / 切分类 / 切源 / 刷新按钮）必须绕过缓存。 */
const ENTER_TTL = 15 * 60 * 1000;
const enterCache = Object.create(null);   // key -> { at:number }
function enterKey(k) { return String(k); }
function enterMark(k) { enterCache[enterKey(k)] = { at: Date.now() }; }
function enterFresh(k) {
  const c = enterCache[enterKey(k)];
  return !!c && (Date.now() - c.at < ENTER_TTL);
}
function enterDrop(k) { delete enterCache[enterKey(k)]; }
// 进入判断：缓存新鲜且目标列表已有内容时才复用；否则调用 load() 重拉并在成功后打标
function enterOrLoad(k, hasDom, load) {
  if (enterFresh(k) && hasDom()) return false;   // 复用：不发请求
  load();
  return true;                                   // 已发起加载（由加载函数成功后 enterMark）
}

/* ---------------- 标签切换（含返回栈） ---------------- */
let viewStack = [];        // 页面返回栈：只记标签，不记播放器/弹窗
let currentTab = null;
const VIEWS = ['cloud', 'local', 'search', 'playlists', 'settings']; // 常规页面统一名单
const LAYER_TABS = { ab: 'audioBookLayer', dr: 'dramaLayer' };       // 小说/视频是覆盖层，不是常规 view
let layerFromTab = 'search';  // 进入小说/视频前的来源 TAB，关闭时回到它
function setTabActive(name) {
  document.querySelectorAll('.tab').forEach(b => b.classList.toggle('active', b.dataset.view === name));
}
// 只高亮底部 TAB 到「小说/视频」并打开对应层；不切 view、不动 viewStack
function focusLayerTab(name) {
  if (!LAYER_TABS[name]) return;
  if (currentTab !== 'ab' && currentTab !== 'dr') layerFromTab = currentTab || 'search';
  setTabActive(name);
  currentTab = name;
  // 层状态也要写回恢复用的 tab：否则从小说/视频层切出后被浏览器回收重载，
  // restoreTab 只读到上一次存的常规页（常见是 settings），回不到当前层
  save(LS.tab, name);
  save('mp_layer_from', layerFromTab);   // 同时记住层底下的常规页，重载后关闭层能回原处
}
function switchTab(name, remember, fromBack) {
  // 离开云端页时收起分类弹层，避免它盖住其它页面
  if (!$('cloudCatMask').classList.contains('hidden')) $('cloudCatMask').classList.add('hidden');
  // 小说/视频 TAB：打开对应覆盖层即可（层内已有搜索/分类/返回逻辑），不切常规 view
  if (LAYER_TABS[name]) {
    // 两层同为 z-index:130，且视频层在 DOM 后面会盖住小说层；
    // 不先关掉对方层，就会出现「点视频再点小说点不动」。这里做层间互斥切换。
    const other = name === 'ab' ? 'dr' : 'ab';
    const otherEl = $(LAYER_TABS[other]);
    if (!otherEl.classList.contains('hidden')) {
      // switching=true：只做清理（暂停/摘 video/存进度/隐藏），不做「退出层」收尾
      // ——不把底部高亮弹回来源页、不恢复音乐，因为紧接着要进另一个层
      if (other === 'dr') drClose(true); else abClose(true);
    }
    // 音乐视频 feed 是另一个全屏沉浸层，切 TAB 时一并收掉，避免残留播放串音
    if (!$('videoFeed').classList.contains('hidden')) vfCloseFeed();
    const target = $(LAYER_TABS[name]);
    if (target.classList.contains('hidden')) {
      if (name === 'ab') abOpen(); else drOpen();
    }
    // 目标层本就开着时保留其滚动/分类/播放状态，只校正底部高亮与导航层级
    focusLayerTab(name);
    syncLayerNav();
    return;
  }
  // 先算返回栈来源：从小说/视频切回常规页时回来源页，不把层标签压进栈
  const prevTab = currentTab;
  if (!fromBack && prevTab && prevTab !== name) {
    const backTo = (prevTab === 'ab' || prevTab === 'dr') ? layerFromTab : prevTab;
    if (backTo !== name) viewStack.push(backTo);
    if (viewStack.length > 12) viewStack.shift();
  }
  // 切到任何常规 TAB 时，覆盖层若还开着就立即关闭：摘除 <video>、清空播放源，
  // 保证其它页面 DOM 里绝无 video 元素（QQ 浏览器嗅探球不会残留）。
  if (!$('videoFeed').classList.contains('hidden')) vfCloseFeed();
  if (!$('audioBookLayer').classList.contains('hidden')) abClose();
  if (!$('dramaLayer').classList.contains('hidden')) drClose();
  currentTab = name;
  // 仅搜索页隐藏在线统计、显示「分类」按钮；其它页面统计照旧
  const appBar = document.querySelector('.app-bar');
  if (appBar) appBar.classList.toggle('show-cat', name === 'search');
  const hcm = $('homeCatModal');
  if (hcm && !hcm.classList.contains('hidden')) hcClose(); // 切页时顺手关掉分类弹窗
  setTabActive(name);
  VIEWS.forEach(v => $('view-' + v).classList.toggle('hidden', v !== name));
  if (name === 'playlists') renderPlaylists();
  if (name === 'local') { renderLocal(); repairLocalDurations(); }
  if (name === 'cloud') enterOrLoad('cloud', () => !!cloudList.querySelector('.track'), () => loadCloud());
  if (name === 'search') loadHotRecommend();
  if (name === 'settings') initSettingsPage();
  if (remember !== false) save(LS.tab, name);
}
document.querySelectorAll('.tab[data-view]').forEach(b => b.addEventListener('click', () => switchTab(b.dataset.view)));
// 关闭小说/视频层时（层内 ✕ 或系统返回），底部高亮回到进入前的来源 TAB
function restoreLayerTab() {
  if (currentTab === 'ab' || currentTab === 'dr') {
    const back = layerFromTab || 'search';
    setTabActive(back);
    // 恢复来源 view（层关闭时底层 view 一直还在，只需确保可见）
    currentTab = back;
    VIEWS.forEach(v => $('view-' + v).classList.toggle('hidden', v !== back));
    save(LS.tab, back);               // 退出层后恢复页也要写回，避免重载又进层
  }
}
/* 底部导航在小说/视频覆盖层里的显隐：
   层打开（书单 / 剧单 / 听书播放页）→ 导航浮到层之上，随时可切 TAB；
   唯独「短剧沉浸播放页」(drPlayerView 显示) → 隐藏导航，保持全屏观看；
   退出播放页或关掉层 → 立即恢复导航。幂等，任何状态变化后调用一次即可。 */
function syncLayerNav() {
  const abOn = !$('audioBookLayer').classList.contains('hidden');
  const drOn = !$('dramaLayer').classList.contains('hidden');
  const layerOn = abOn || drOn;
  // 沉浸视频态：短剧播放页 / 音乐视频 feed / 电影播放页 打开时不显示导航
  const videoPlaying = (drOn && !$('drPlayerView').classList.contains('hidden')) ||
                       !$('videoFeed').classList.contains('hidden') ||
                       !$('moviePlayer').classList.contains('hidden');
  // 两者互斥：需要显示导航才提升层级，沉浸播放时彻底隐藏
  document.body.classList.toggle('nav-on-layer', layerOn && !videoPlaying);
  document.body.classList.toggle('nav-hidden', videoPlaying);
}
/* 短剧层顶栏三标签：音乐视频 feed / 电影面板 打开时高亮对应标签，否则高亮「免费短剧」。
   幂等，任何开/关视频的地方调一次即可。 */
function drSyncTabs() {
  const box = $('drTabs');
  if (!box) return;
  const videoOn = !$('videoFeed').classList.contains('hidden');
  const movieOn = drKind === 'movie' && !videoOn;   // 电影模式复用 drShortsPane，用 drKind 判定
  box.querySelectorAll('.dr-tab').forEach(b => {
    const t = b.dataset.drTab;
    const active = t === 'video' ? videoOn : t === 'movie' ? movieOn : (!videoOn && !movieOn);
    b.classList.toggle('active', active);
  });
}

/* ---------------- 本地歌曲导入 ---------------- */
// 标题行「＋ 导入本地」与设置页按钮共用同一个 fileInput，不复制导入逻辑
$('importBtn').addEventListener('click', () => fileInput.click());
$('localMiniImport').addEventListener('click', () => fileInput.click());
fileInput.addEventListener('change', async (e) => {
  const files = Array.from(e.target.files || []).filter(f => /\.(mp3|flac|wav|m4a|aac|ogg|wma|opus)$/i.test(f.name));
  if (!files.length) { toast('未选择音频文件'); fileInput.value = ''; return; }
  toast('导入中… ' + files.length + ' 个');
  const tracks = [];
  for (const f of files) {
    try {
      const old = localLib.find(l => l.name === f.name && l.size === f.size);
      if (old) { tracks.push(localTrack(old)); }
      else { await importFile(f); tracks.push(localTrack(localLib[localLib.length - 1])); }
    } catch (err) { console.warn('导入失败', f.name, err); }
  }
  renderLocal();
  fileInput.value = '';
  // 只进本地曲库，不自动建歌单
  toast(tracks.length ? ('已导入 ' + tracks.length + ' 首到本地列表') : '没有成功导入的文件');
});
async function importFile(file) {
  const id = 'L' + Date.now() + Math.random().toString(36).slice(2, 7);
  await idbPut(id, file);
  const meta = parseName(file.name);
  const dur = await probeDuration(file);
  localLib.push({ id, name: file.name, title: meta.title, artist: meta.artist, album: '', duration: dur, size: file.size });
  save(LS.local, localLib);
}
function parseName(fn) {
  const base = fn.replace(/\.[^.]+$/, '');
  const m = base.split(/\s*[-–—]\s*/);
  if (m.length >= 2) return { title: m[m.length - 1].trim(), artist: m.slice(0, -1).join(' - ').trim() };
  return { title: base.trim(), artist: '' };
}
// 读音频时长：手机上 loadedmetadata 经常不触发，改为多事件 + 轮询直到拿到有效值
function probeDuration(file) {
  return new Promise((res) => {
    const u = URL.createObjectURL(file), a = new Audio();
    let settled = false, timer = 0, to = 0;
    const done = (d) => {
      if (settled) return; settled = true;
      clearInterval(timer); clearTimeout(to);
      try { URL.revokeObjectURL(u); } catch (e) {}
      res(d);
    };
    const check = () => {
      if (settled) return;
      const d = a.duration;
      if (isFinite(d) && d > 0) done(Math.round(d * 1000));
    };
    a.preload = 'metadata';
    a.onloadedmetadata = check; a.ondurationchange = check;
    a.oncanplay = check; a.onloadeddata = check;
    a.onerror = () => done(0);
    a.src = u;
    try { a.load(); } catch (e) {}
    timer = setInterval(check, 300);
    to = setTimeout(() => done(0), 10000);
  });
}
// 时长回填到曲库 / 歌单 / 当前队列，并刷新列表
function fillLocalDuration(id, dur) {
  if (!id || !(dur > 0)) return false;
  let changed = false;
  const l = localLib.find(x => x.id === id);
  if (l && !(l.duration > 0)) { l.duration = dur; changed = true; }
  Object.values(playlists).forEach(list => list.forEach(t => {
    if (t.type === 'local' && t.fileId === id && !(t.duration > 0)) { t.duration = dur; changed = true; }
  }));
  [curTrack].concat(queue).forEach(t => {
    if (t && t.type === 'local' && t.fileId === id && !(t.duration > 0)) { t.duration = dur; changed = true; }
  });
  if (changed) { save(LS.local, localLib); save(LS.pl, playlists); renderLocal(); }
  return changed;
}
// 补救旧数据：进本地页 / 页面初始化时重读一次时长（每会话只跑一轮，避免反复等待）
let localRepairDone = false;
async function repairLocalDurations() {
  if (localRepairDone) return;
  const bad = localLib.filter(l => !(l.duration > 0));
  if (!bad.length) { localRepairDone = true; return; }
  localRepairDone = true;
  let fixed = 0;
  for (const l of bad) {
    try {
      const f = await idbGet(l.id);
      if (f && fillLocalDuration(l.id, await probeDuration(f))) fixed++;
    } catch (e) {}
  }
  if (fixed) toast('已自动修正 ' + fixed + ' 首本地歌曲的时长');
}
function localTrack(l) { return { type: 'local', fileId: l.id, title: l.title, artist: l.artist, album: l.album, duration: l.duration }; }

function renderLocal() {
  const lc = $('localCount'); if (lc) lc.textContent = localLib.length + ' 首';
  if (!localLib.length) {
    localList.innerHTML = '<div class="empty"><span class="big">📁</span>还没有本地歌曲<br>点右上角「＋ 导入本地」选择手机里的音频</div>';
    return;
  }
  localList.innerHTML = '';
  localLib.forEach((l, i) => {
    const row = document.createElement('div'); row.className = 'track';
    row.innerHTML =
      '<div class="num">' + (i + 1) + '</div>' +
      '<div class="info"><div class="t">' + esc(l.title) + '</div><div class="a">' + esc(l.artist || l.name) + '</div></div>' +
      '<div class="dur">' + fmtDur(l.duration) + '</div>' +
      '<div class="acts"><button data-act="add" title="加入歌单">＋</button><button data-act="dl" title="下载">⬇</button><button data-act="del" title="删除">✕</button></div>';
    row.addEventListener('click', (e) => { if (e.target.closest('[data-act]')) return; const tracks = localLib.map(localTrack); playList(tracks, i); });
    row.querySelector('[data-act="add"]').addEventListener('click', (e) => { e.stopPropagation(); openSheet('add', localTrack(l)); });
    row.querySelector('[data-act="dl"]').addEventListener('click', (e) => { e.stopPropagation(); downloadPick(localTrack(l)); });
    row.querySelector('[data-act="del"]').addEventListener('click', async (e) => {
      e.stopPropagation();
      if (!confirm('从列表删除「' + (l.title || l.name) + '」？（文件仅从本播放器移除，手机里仍在）')) return;
      await idbDel(l.id);
      localLib.splice(i, 1); save(LS.local, localLib); renderLocal();
    });
    localList.appendChild(row);
  });
}

/* ---------------- 云端音乐库（EdgeOne Blob，1GB） ---------------- */
/* 管理鉴权：令牌存本地，写操作（上传/登记/删除/改密码）需携带；听歌(list/audio)公开 */
function cloudToken() { return load(LS.cloudToken, ''); }
function adminHeaders(extra) {
  return Object.assign({ 'Content-Type': 'application/json', 'x-admin-token': cloudToken() }, extra || {});
}
function isUnlocked() { return !!cloudToken(); }
function updateCloudAuthUI() {
  const up = $('cloudUploadBtn'), fx = $('cloudFixBtn'), ab = $('cloudAuthBtn');
  if (up) { up.disabled = !isUnlocked(); up.textContent = isUnlocked() ? '☁ 上传歌曲到云端' : '🔒 上传歌曲（先解锁）'; }
  if (fx) fx.disabled = !isUnlocked();
  if (ab) ab.textContent = isUnlocked() ? '⚙ 管理' : '🔑 管理解锁';
  // 解锁/退出后同步云端列表里的删除叉：只在解锁时显示（不影响未解锁用户的听歌）
  if (currentTab === 'cloud' && cloudList.querySelector('.track')) renderCloud();
}
// 带鉴权的写请求；401 时自动锁定并提示重新解锁
async function adminFetch(path, options) {
  const opt = Object.assign({}, options || {});
  opt.headers = adminHeaders(opt.headers);
  const r = await fetch(api(path), opt);
  if (r.status === 401) {
    save(LS.cloudToken, ''); updateCloudAuthUI();
    toast('管理令牌已过期，请到设置 → 云端重新解锁');
    const err = new Error('unauthorized'); err.code = 401; throw err;
  }
  return r;
}
function openAuthSheet() {
  const unlocked = isUnlocked();
  const title = unlocked ? '云端管理' : '管理解锁';
  const body = unlocked
    ? '当前已解锁，可上传/删除歌曲。<br>可修改管理密码（至少 6 位）。'
    : '输入管理密码以解锁上传/删除。<br>听歌不需要密码。';
  const html = '<div class="auth-box">' +
    '<div class="auth-t">' + title + '</div>' +
    '<p class="hint">' + body + '</p>' +
    (unlocked ? '' : '<input type="password" id="authPass" class="auth-input" placeholder="管理密码" autocomplete="current-password">') +
    (unlocked ? '<input type="password" id="authNewPass" class="auth-input" placeholder="新密码（至少6位，留空则不改）" autocomplete="new-password">' : '') +
    '<div class="auth-btns">' +
      '<button class="ghost-btn" id="authCancel">取消</button>' +
      (unlocked ? '<button class="ghost-btn" id="authLogout">退出解锁</button><button class="primary-btn" id="authChange">改密码</button>'
                : '<button class="primary-btn" id="authGo">解锁</button>') +
    '</div></div>';
  sheet.querySelector('h3').textContent = '☁ 云端管理';
  sheetNew.style.display = 'none';
  sheetList.innerHTML = html;
  sheetMask.classList.remove('hidden');
  const close = () => closeSheet();
  $('authCancel').addEventListener('click', close);
  if (!unlocked) {
    $('authGo').addEventListener('click', async () => {
      const pass = $('authPass').value.trim();
      if (!pass) { toast('请输入管理密码'); return; }
      try {
        const r = await fetch(api('/api/cloud/auth'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password: pass }) });
        const j = await r.json();
        if (!j.ok) { toast(j.msg || '密码不正确'); return; }
        save(LS.cloudToken, j.token); updateCloudAuthUI(); close(); toast('已解锁，可上传/删除歌曲');
        repairCloudDurations(true);
      } catch (e) { toast('解锁失败：' + (e.message || e)); }
    });
    $('authPass').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('authGo').click(); });
  } else {
    $('authLogout').addEventListener('click', () => { save(LS.cloudToken, ''); updateCloudAuthUI(); close(); toast('已退出管理'); });
    $('authChange').addEventListener('click', async () => {
      const np = $('authNewPass').value.trim();
      if (!np) { toast('请输入新密码'); return; }
      if (np.length < 6) { toast('新密码至少 6 位'); return; }
      try {
        const r = await adminFetch('/api/cloud/change-password', { method: 'POST', body: JSON.stringify({ newPassword: np }) });
        const j = await r.json();
        if (!j.ok) { toast(j.msg || '改密码失败'); return; }
        save(LS.cloudToken, j.token); close(); toast('管理密码已修改，请记住新密码');
      } catch (e) { if (e.code !== 401) toast('改密码失败：' + (e.message || e)); }
    });
  }
}
let cloudSongs = [];
/* 云端歌曲分类：手动指定（存云端曲目元数据），'全部'只是筛选器不是归属值。
   统计/筛选/弹层共用同一份白名单，避免数量与选项对不上。 */
const CLOUD_CATS = ['全部', '抖音', '经典', 'DJ', '伤感', '粤语', '英文', '韩文', '日语'];
let cloudCat = '全部';
function cloudCatName(s) { return CLOUD_CATS.indexOf(s.category) > 0 ? s.category : ''; }
function renderCloudCats() {
  const box = $('cloudCats'); if (!box) return;
  const counts = Object.create(null);
  CLOUD_CATS.forEach(c => { counts[c] = 0; });
  cloudSongs.forEach(s => { const c = cloudCatName(s); if (c) counts[c]++; });
  counts['全部'] = cloudSongs.length;
  box.innerHTML = '';
  CLOUD_CATS.forEach(c => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'cloud-cat' + (c === cloudCat ? ' active' : '');
    b.dataset.cat = c;
    b.innerHTML = esc(c) + '<span class="cc-n">' + counts[c] + '</span>';
    b.addEventListener('click', () => { cloudCat = c; renderCloudCats(); renderCloud(); });
    box.appendChild(b);
  });
}
function cloudOpenCatSheet(s) {
  // 未解锁：静默忽略（入口在 renderCloud 已禁用点击），这里只做二次防御，不跳设置页
  if (!isUnlocked()) return;
  const mask = $('cloudCatMask'); if (!mask) return;
  const cur = cloudCatName(s);
  $('cloudCatSong').textContent = s.title || s.name || '';
  const opts = $('cloudCatOpts'); opts.innerHTML = '';
  CLOUD_CATS.slice(1).forEach(c => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'ccm-opt' + (c === cur ? ' cur' : '');
    b.innerHTML = '<span>' + esc(c) + '</span>' + (c === cur ? '<span class="ccm-n">✓ 当前</span>' : '<span class="ccm-n">设为分类</span>');
    b.addEventListener('click', async () => {
      if (c === cur) { mask.classList.add('hidden'); return; }
      try {
        const r = await adminFetch('/api/cloud/set-category', {
          method: 'POST', body: JSON.stringify({ key: s.key, category: c })
        });
        const j = await r.json();
        if (!j.ok) throw new Error(j.error || '设置失败');
        s.category = c;
        mask.classList.add('hidden');
        renderCloudCats(); renderCloud();
        toast('已归入「' + c + '」');
      } catch (e) { toast('设置失败：' + (e.message || e)); }
    });
    opts.appendChild(b);
  });
  mask.classList.remove('hidden');
}
function cloudTrack(s) {
  return { type: 'cloud', key: s.key, id: s.key, title: s.title, artist: s.artist, album: s.album || '', duration: s.duration || 0, size: s.size || 0 };
}

/* ---------------- 分享歌曲：生成可听链接，发微信好友点开即播 ----------------
   云端歌 /api/cloud/audio 与网络歌 /api/audio 都是公开接口，链接可直接播放；
   本地歌文件只在分享者手机上，只能发文字卡片（如实提示，不假装有链接）。 */
function shareCopy(text, done) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(done).catch(() => shareCopyFallback(text, done));
  } else shareCopyFallback(text, done);
}
// 分享引导蒙层：点空白或「关闭」关闭；复制按钮复制当前分享文字
let shareCurrentText = '';
(() => {
  const sg = $('shareGuide');
  if (!sg) return;
  const close = () => sg.classList.add('hidden');
  const btn = $('sgClose'); if (btn) btn.addEventListener('click', close);
  const cp = $('sgCopy'); if (cp) cp.addEventListener('click', () => {
    const txt = $('sgText');
    shareCopy(txt ? txt.textContent : shareCurrentText, () => toast('已复制，去微信粘贴发给好友'));
  });
  sg.addEventListener('click', (e) => { if (e.target === sg) close(); });
})();

function shareCopyFallback(text, done) {
  const ta = document.createElement('textarea');
  ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
  document.body.appendChild(ta); ta.select();
  try { document.execCommand('copy'); done(); }
  catch (e) { toast('复制失败，请手动复制：' + text); }
  document.body.removeChild(ta);
}
function shareTrack(t) {
  if (!t) return;
  const title = String(t.title || t.name || '未命名歌曲');
  const artist = String(t.artist || '');
  const label = artist ? title + ' - ' + artist : title;
  const base = location.origin + (location.pathname === '/' ? '/' : location.pathname);
  let url = '';
  // 短链接：只带 id/key，不带歌名歌手的中文编码（落地页自己反查）
  if (t.type === 'cloud' && (t.key || t.id)) {
    const key = String(t.key || t.id);
    url = base + '?s=' + key; // key 里的 / 在 query 中合法，不编码，避免 %2F 变长
  } else if (t.type !== 'local' && t.id) {
    const src = t.src || 'netease';
    url = base + '?n=' + encodeURIComponent(t.id) + (src === 'netease' ? '' : '&u=' + encodeURIComponent(src));
  }
  // 分享文字：歌名 - 歌手｜口袋音乐 <短链接>，微信会把其中的网址识别成可点击链接
  const shareText = url ? (label + '｜口袋音乐 ' + url) : (label + '｜口袋音乐');
  // 微信内置浏览器不能由代码弹出选好友面板（官方限制），改为引导点右上角 ···
  const inWeChat = /MicroMessenger/i.test(navigator.userAgent || '');
  if (inWeChat) {
    const sg = $('shareGuide');
    if (sg) {
      const song = $('sgSong'); if (song) song.textContent = label;
      const txt = $('sgText'); if (txt) txt.textContent = shareText;
      sg.classList.remove('hidden');
      return;
    }
  }
  // 其它浏览器：系统分享面板，传完整分享文字（歌名 - 歌手｜口袋音乐 短链接）
  if (navigator.share) {
    navigator.share({ title: label, text: shareText })
      .catch(e => { if (e && e.name !== 'AbortError') shareCopy(shareText, () => toast('分享文字已复制')); });
  } else shareCopy(shareText, () => toast('分享文字已复制'));
}

/* 好友点分享链接进来：解析 ?s=云端key / ?n=网络歌id，自动播放并打开全屏播放器 */
function handleShareOpen() {
  try {
    const q = new URLSearchParams(location.search);
    const title = q.get('t') || '', artist = q.get('a') || '';
    const key = q.get('s'), nid = q.get('n');
    let track = null;
    if (key && key.indexOf('audio/') === 0) {
      track = { type: 'cloud', key: key, id: key, title: title || '分享的歌曲', artist: artist, album: '', duration: 0, size: 0 };
    } else if (nid) {
      track = { type: 'netease', id: nid, title: title || '分享的歌曲', artist: artist, album: '', src: q.get('u') || 'netease' };
    }
    if (!track) return false;
    const setTitle = (tt, ar) => {
      document.title = (tt + (ar ? ' - ' + ar : '')) + ' · 口袋音乐';
      const pt = $('playerTi'), pa = $('playerAr');
      if (pt) pt.textContent = tt;
      if (pa) pa.textContent = ar || '';
      track.title = tt; track.artist = ar || '';
      if (queue.length) queue[qi] = track;
      saveState();
    };
    if (title) setTitle(title, artist);
    else document.title = '分享的歌曲 · 口袋音乐';
    playList([track], 0);
    openPlayer();
    // 短链接不带歌名：异步反查（云端查曲库，网络查详情），补上标题与播放器歌名
    if (!title) {
      if (key && key.indexOf('audio/') === 0) {
        fetch(api('/api/cloud/list')).then(r => r.json()).then(d => {
          const s = (d.songs || []).find(x => x.key === key);
          if (s) setTitle(String(s.title || '分享的歌曲'), String(s.artist || ''));
        }).catch(() => {});
      } else if (nid) {
        fetch(api('/api/song-info?id=' + encodeURIComponent(nid))).then(r => r.json()).then(d => {
          if (d && d.title) setTitle(String(d.title), String(d.artist || ''));
        }).catch(() => {});
      }
    }
    // 分享落地页：显示"打开完整版"按钮，跳到干净原站（不带分享参数）
    const ob = $('shareOriginBtn');
    if (ob) {
      ob.classList.remove('hidden');
      ob.onclick = () => { location.href = location.origin + location.pathname; };
    }
    // 微信等浏览器禁止无手势自动播放：延时确认确实没播起来才挂补播，
    // 且只在"已经播起来"前生效，避免好友点暂停时被误补播。
    let sharePlayed = false;
    audio.addEventListener('playing', () => { sharePlayed = true; }, { once: true });
    setTimeout(() => {
      if (sharePlayed || !audio.paused) return;
      const retry = (e) => {
        if (e && e.target && e.target.closest && e.target.closest('button')) return; // 用户主动点按钮，不干预
        if (!sharePlayed && audio.paused) {
          const p = audio.play(); if (p && p.catch) p.catch(() => {});
        }
        document.removeEventListener('touchend', retry);
        document.removeEventListener('click', retry);
      };
      document.addEventListener('touchend', retry);
      document.addEventListener('click', retry);
    }, 800);
    return true;
  } catch (e) { return false; }
}

function fmtSize(b) {
  if (!b) return '0 MB';
  if (b < 1024 * 1024) return Math.round(b / 1024) + ' KB';
  return (b / 1024 / 1024).toFixed(1) + ' MB';
}
/* ---------------- 本月云端流量统计（自动统计 + 控制台手填校正） ----------------
   口径：
   - Functions：经云函数回传的字节（在线听 / 下载 / 搜索等）
   - Blob：云端音频读取 + 上传字节（上传是否计入传输以 EdgeOne 控制台为准）
   自动值只统计本机；手填值来自 EdgeOne 控制台，优先级高于自动值。 */
const FLOW_KEY = 'mp_flow_v1';
const FLOW_GB = 1024 * 1024 * 1024;
const FLOW_CAP = { fn: 5, blob: 10 };
let flowCache = null, flowKind = '', flowLast = 0;
function flowMonth() { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); }
function flowState() {
  let s = null;
  try { s = JSON.parse(localStorage.getItem(FLOW_KEY) || 'null'); } catch (e) {}
  if (!s || s.month !== flowMonth()) s = { month: flowMonth(), fn: 0, blob: 0, manualFn: null, manualBlob: null };
  return s;
}
function flowSave(s) { try { localStorage.setItem(FLOW_KEY, JSON.stringify(s)); } catch (e) {} }
function flowGet() {
  if (!flowCache || flowCache.month !== flowMonth()) { flowCache = flowState(); flowSave(flowCache); }
  return flowCache;
}
function flowAdd(kind, bytes) {
  if (!bytes || bytes <= 0 || !isFinite(bytes)) return;
  const s = flowGet();
  s[kind] = (s[kind] || 0) + bytes;
  flowSave(s);
  renderFlow();
}
function fmtFlow(b) {
  if (!b || b <= 0) return '0 MB';
  if (b >= FLOW_GB) return (b / FLOW_GB).toFixed(2) + ' GB';
  if (b >= 1024 * 1024) return Math.round(b / 1024 / 1024) + ' MB';
  return Math.max(0, Math.round(b / 1024)) + ' KB';
}
function renderFlow() {
  const s = flowGet();
  [['fn', 'Fn'], ['blob', 'Blob']].forEach(([k, tag]) => {
    const manual = s['manual' + tag];
    const hasManual = manual != null && isFinite(manual) && manual >= 0;
    const used = hasManual ? manual * FLOW_GB : (s[k] || 0);
    const ratio = used / (FLOW_CAP[k] * FLOW_GB);
    const num = $('flow' + tag + 'Num'), bar = $('flow' + tag + 'Bar'), inp = $('flow' + tag + 'Input');
    if (num) num.textContent = (hasManual ? '手填 ' : '自动 ') + fmtFlow(used);
    if (bar) { bar.style.width = Math.min(100, ratio * 100).toFixed(1) + '%'; bar.style.background = ratio > .9 ? 'var(--brand2)' : 'var(--brand)'; }
    if (inp && document.activeElement !== inp) inp.value = hasManual ? String(manual) : '';
  });
}
function flowMark(kind) { flowKind = kind; flowLast = 0; }
function initFlow() {
  flowCache = flowState();
  flowSave(flowCache);
  renderFlow();
  [['Fn', 'manualFn'], ['Blob', 'manualBlob']].forEach(([tag, key]) => {
    const inp = $('flow' + tag + 'Input');
    if (!inp) return;
    inp.addEventListener('change', () => {
      const raw = String(inp.value || '').trim();
      const v = raw === '' ? null : Number(raw);
      flowGet()[key] = (v == null || !isFinite(v) || v < 0) ? null : v;
      flowSave(flowCache); renderFlow();
      toast(v == null ? '已恢复自动统计' : '已按控制台数字校正');
    });
  });
  // 音频播放：按 buffered 增长累计实际下载字节，云端曲目同时计入 Functions 与 Blob
  audio.addEventListener('progress', () => {
    if (!flowKind) return;
    let cur = 0;
    try { for (let i = 0; i < audio.buffered.length; i++) cur += Math.max(0, audio.buffered.end(i) - audio.buffered.start(i)); } catch (e) {}
    const d = cur - flowLast;
    if (d > 0 && d < 100 * 1024 * 1024) { flowLast = cur; flowAdd('fn', d); if (flowKind === 'blob') flowAdd('blob', d); }
  });
}
initFlow();
function renderCloudUsage(used, quota) {
  const q = quota || 1;
  $('cloudUsage').innerHTML = '已用 <b>' + fmtSize(used) + '</b> / ' + fmtSize(q) +
    '　<span class="usage-bar"><i style="width:' + Math.min(100, used / q * 100).toFixed(1) + '%"></i></span>';
}
// 设置页「云端」面板单独拉容量：不必等进入主「云端」视图，避免存储统计一直空白
async function loadCloudUsageOnly() {
  try {
    const r = await fetch(api('/api/cloud/list'));
    const j = await r.json();
    if (!Array.isArray(j.songs)) throw new Error(j.error || '接口异常');
    renderCloudUsage(j.used || 0, j.quota || 1);
  } catch (e) {
    $('cloudUsage').innerHTML = '容量读取失败 · <a href="#" id="cloudUsageRetry" style="color:var(--brand)">重试</a>';
    const retry = $('cloudUsageRetry');
    if (retry) retry.addEventListener('click', ev => { ev.preventDefault(); loadCloudUsageOnly(); });
  }
}
async function loadCloud() {
  cloudList.innerHTML = '<div class="loading">读取云端曲库…</div>';
  try {
    const r = await fetch(api('/api/cloud/list'));
    const j = await r.json();
    if (!Array.isArray(j.songs)) throw new Error(j.error || '接口异常');
    cloudSongs = j.songs;
    renderCloudUsage(j.used || 0, j.quota || 1);
    renderCloudCats();
    renderCloud();
    enterMark('cloud');
    if (isUnlocked()) setTimeout(() => repairCloudDurations(false), 300);
  } catch (e) {
    cloudList.innerHTML = '<div class="empty"><span class="big">☁</span>云端曲库读取失败<br>' + esc(e.message || '') + '</div>';
    $('cloudUsage').innerHTML = '容量读取失败 · <a href="#" id="cloudUsageRetry" style="color:var(--brand)">重试</a>';
    const retry = $('cloudUsageRetry');
    if (retry) retry.addEventListener('click', ev => { ev.preventDefault(); loadCloud(); });
  }
}
function renderCloud() {
  // 分类筛选：只在当前分类内展示；标题与数量都跟随当前分类（全部=所有歌曲，不是归属值）
  const list = cloudCat === '全部' ? cloudSongs : cloudSongs.filter(s => cloudCatName(s) === cloudCat);
  const ct = $('cloudCatTitle'); if (ct) ct.textContent = cloudCat;
  const cc = $('cloudCount'); if (cc) cc.textContent = list.length + ' 首';
  if (!cloudSongs.length) {
    cloudList.innerHTML = '<div class="empty"><span class="big">☁</span>云端还没有歌曲<br>点右上角设置 → 云端 → 上传歌曲添加</div>';
    return;
  }
  if (!list.length) {
    cloudList.innerHTML = '<div class="empty"><span class="big">🏷</span>「' + esc(cloudCat) + '」分类还没有歌曲<br>点歌名下方的分类标签可以给歌曲归类</div>';
    return;
  }
  cloudList.innerHTML = '';
  list.forEach((s, i) => {
    const cat = cloudCatName(s);
    const row = document.createElement('div'); row.className = 'track';
    row.innerHTML =
      '<div class="num">' + (i + 1) + '</div>' +
      '<div class="info"><div class="t">' + esc(s.title) + '</div><div class="a"><span class="cloud-cat-tag' + (cat ? '' : ' none') + (isUnlocked() ? '' : ' locked') + '" data-act="cat"' + (isUnlocked() ? ' title="点击设置分类"' : '') + '>' + (cat ? esc(cat) : '未分类') + (isUnlocked() ? ' ▾' : '') + '</span>' + esc(s.artist || fmtSize(s.size)) + '</div></div>' +
      '<button class="dur share-btn" data-act="share" title="分享这首歌"><span class="sh-ic">↗</span><span class="sh-dur">' + fmtDur(s.duration) + '</span></button>' +
      '<div class="acts"><button data-act="add" title="加入歌单">＋</button><button data-act="dl" title="下载">⬇</button><button data-act="del" class="cloud-del' + (isUnlocked() ? '' : ' hidden') + '" title="从云端删除">✕</button></div>';
    row.addEventListener('click', (e) => { if (e.target.closest('[data-act]')) return; playList(list.map(cloudTrack), i); });
    row.querySelector('[data-act="share"]').addEventListener('click', (e) => { e.stopPropagation(); shareTrack(cloudTrack(s)); });
    if (isUnlocked()) row.querySelector('[data-act="cat"]').addEventListener('click', (e) => { e.stopPropagation(); cloudOpenCatSheet(s); });
    row.querySelector('[data-act="add"]').addEventListener('click', (e) => { e.stopPropagation(); openSheet('add', cloudTrack(s)); });
    row.querySelector('[data-act="dl"]').addEventListener('click', (e) => { e.stopPropagation(); downloadPick(cloudTrack(s)); });
    const delBtn = row.querySelector('[data-act="del"]');
    if (delBtn) delBtn.addEventListener('click', async (e) => {
      e.stopPropagation();
      if (!confirm('从云端删除「' + (s.title || s.name) + '」？此操作会释放云端空间。')) return;
      try {
        const r = await adminFetch('/api/cloud/delete', { method: 'POST', body: JSON.stringify({ key: s.key }) });
        const j = await r.json();
        if (!j.ok) throw new Error(j.error || '删除失败');
        // 按 key 定位真实索引：筛选后 i 是列表内序号，直接 splice 会删错歌
        const real = cloudSongs.findIndex(x => x.key === s.key);
        if (real >= 0) cloudSongs.splice(real, 1);
        renderCloudCats(); renderCloud(); loadCloud(); toast('已从云端删除');
      } catch (err) { toast('删除失败：' + (err.message || err)); }
    });
    cloudList.appendChild(row);
  });
}
/* 云端时长修正：由服务端解析音频文件头并回写，不依赖手机浏览器 Audio
   （部分手机 loadedmetadata 不触发，浏览器方式会得到 0）。一次修正，所有设备生效。 */
let repairing = false;
async function repairCloudDurations(force) {
  if (!isUnlocked() || repairing) return 0;
  // 没有 0 时长的歌就跳过（手动点按钮时 force=true，仍让服务端确认一遍）
  if (!force && !cloudSongs.some(s => !(s.duration > 0))) return 0;
  repairing = true;
  try {
    const r = await adminFetch('/api/cloud/fix-durations', { method: 'POST', body: '{}' });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.msg || j.error || '修正失败');
    if (j.fixed > 0) {
      await loadCloud();          // 重新读取，所有设备显示真实时长
      toast('已修正 ' + j.fixed + ' 首歌的时长');
    }
    return j.fixed || 0;
  } catch (e) {
    if (e.code !== 401) toast('修正失败：' + (e.message || '未知错误'));
    return 0;
  } finally { repairing = false; }
}
$('cloudFixBtn').addEventListener('click', async () => {
  if (!isUnlocked()) { toast('请先点「🔑 管理解锁」（设置 → 云端）'); return; }
  const n = await repairCloudDurations(true);
  if (!n) toast('时长已是最新');
});
$('cloudUploadBtn').addEventListener('click', () => { if (!isUnlocked()) { toast('请先点「🔑 管理解锁」（设置 → 云端）'); return; } cloudFileInput.click(); });
$('cloudAuthBtn').addEventListener('click', openAuthSheet);
cloudFileInput.addEventListener('change', async (e) => {
  if (!isUnlocked()) { toast('请先点「🔑 管理解锁」（设置 → 云端）'); cloudFileInput.value = ''; return; }
  const files = Array.from(e.target.files || []).filter(f => /\.(mp3|flac|wav|m4a|aac|ogg|wma|opus)$/i.test(f.name));
  if (!files.length) { toast('未选择音频文件'); cloudFileInput.value = ''; return; }
  let ok = 0, fail = 0;
  for (const f of files) {
    try { await uploadCloudFile(f, (msg) => toast(msg)); ok++; }
    catch (err) { console.warn('上传失败', f.name, err); fail++; toast('「' + f.name + '」失败：' + (err.message || err)); }
  }
  cloudFileInput.value = '';
  await loadCloud();
  toast('上传完成：成功 ' + ok + (fail ? ' / 失败 ' + fail : ''));
});
async function uploadCloudFile(file, progress) {
  if (file.size > 25 * 1024 * 1024) throw new Error('超过 25MB');
  progress('申请上传地址… ' + file.name);
  const r = await adminFetch('/api/cloud/upload-url', {
    method: 'POST',
    body: JSON.stringify({ name: file.name, size: file.size })
  });
  const j = await r.json();
  if (!j.url || !j.key) throw new Error(j.msg || j.error || '申请失败');
  progress('上传中… ' + file.name);
  // 直传 Blob：PUT 到预签名地址，文件不经过云函数
  const pr = await fetch(j.url, { method: 'PUT', headers: { 'Content-Type': j.contentType || file.type || 'application/octet-stream' }, body: file });
  if (!pr.ok) throw new Error('上传失败(' + pr.status + ')');
  flowAdd('blob', file.size);
  progress('读取时长… ' + file.name);
  const dur = await probeDuration(file);
  const meta = parseName(file.name);
  const sr = await adminFetch('/api/cloud/save', {
    method: 'POST',
    body: JSON.stringify({ key: j.key, name: file.name, title: meta.title, artist: meta.artist, size: file.size, duration: dur })
  });
  const sj = await sr.json();
  if (!sj.ok) throw new Error(sj.error || '登记失败');
}

/* ---------------- 搜索（历史记忆 + 歌名联想推荐） ---------------- */
const suggestBox = $('searchSuggest');
let suggestTimer = null, suggestSeq = 0;
$('searchBtn').addEventListener('click', () => doSearch(searchInput.value.trim()));
searchInput.addEventListener('focus', updateSuggest);
searchInput.addEventListener('input', updateSuggest);
searchInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') doSearch(searchInput.value.trim()); });
document.addEventListener('click', (e) => { if (!e.target.closest('.search-wrap')) hideSuggest(); });

function hideSuggest() { suggestBox.classList.add('hidden'); }
function pushSearchHistory(q) {
  q = String(q || '').trim();
  if (!q) return;
  searchHistory = [q].concat(searchHistory.filter(x => String(x).toLowerCase() !== q.toLowerCase())).slice(0, 10);
  save(LS.searchHistory, searchHistory);
}
function collectLocalNames(q, limit) {
  const qlow = String(q || '').toLowerCase();
  const hit = s => String(s || '').toLowerCase().includes(qlow);
  const out = [];
  const add = (title, sub) => { if (title && hit(title) && !out.some(x => x.title.toLowerCase() === title.toLowerCase())) out.push({ title, sub }); };
  (localLib || []).forEach(t => add(t.title || t.name, t.artist ? '本地 · ' + t.artist : '本地'));
  (cloudSongs || []).forEach(t => add(t.title || t.name, t.artist ? '云端 · ' + t.artist : '云端'));
  Object.keys(playlists || {}).forEach(n => (playlists[n] || []).forEach(t => add(t.title || t.name, '歌单 · ' + n)));
  return out.slice(0, limit || 8);
}
function buildSuggestions(q, remote) {
  const seen = new Set(), out = [];
  const add = (text, sub, icon) => {
    text = String(text || '').trim();
    if (!text || seen.has(text.toLowerCase())) return;
    seen.add(text.toLowerCase());
    out.push({ text, sub: sub || '', icon });
  };
  if (!q) {
    searchHistory.forEach(h => add(h, '', '🕘'));
    collectLocalNames('', 8).forEach(x => add(x.title, x.sub, '♫'));
    ['抖音热歌', '周杰伦', '经典老歌'].forEach(x => add(x, '', '🔥'));
    return out.slice(0, 12);
  }
  const qlow = q.toLowerCase();
  searchHistory.filter(h => String(h).toLowerCase().includes(qlow)).forEach(h => add(h, '', '🕘'));
  add(q, '搜索关键词', '🔍');
  (remote || []).forEach(x => add(x.text, x.sub, '♫'));
  collectLocalNames(q, 6).forEach(x => add(x.title, x.sub, '💾'));
  return out.slice(0, 12);
}
function renderSuggest(items) {
  if (!items.length) { suggestBox.innerHTML = '<div class="sg-empty">没有匹配的搜索记录或推荐</div>'; suggestBox.classList.remove('hidden'); return; }
  const head = '<div class="sg-head"><span>' + (searchInput.value.trim() ? '输入记忆 · 歌名推荐' : '搜索历史（最多 10 个）') + '</span>' +
    (searchHistory.length ? '<button type="button" id="sgClear">清空历史</button>' : '') + '</div>';
  suggestBox.innerHTML = head + items.map((it, i) =>
    '<div class="sg-item" data-i="' + i + '"><span class="ic">' + it.icon + '</span><span class="tx">' + esc(it.text) + '</span>' +
    (it.sub ? '<span class="sb">' + esc(it.sub) + '</span>' : '') + '</div>').join('');
  suggestBox.querySelectorAll('.sg-item').forEach(el => {
    el.addEventListener('click', () => {
      const it = items[Number(el.dataset.i)];
      if (!it) return;
      searchInput.value = it.text;
      hideSuggest();
      doSearch(it.text);
    });
  });
  const clear = $('sgClear');
  if (clear) clear.addEventListener('click', (e) => {
    e.stopPropagation();
    searchHistory = []; save(LS.searchHistory, []); updateSuggest();
  });
  suggestBox.classList.remove('hidden');
}
function updateSuggest() {
  clearTimeout(suggestTimer);
  const q = searchInput.value.trim();
  if (!q) { renderSuggest(buildSuggestions('', [])); return; }
  renderSuggest(buildSuggestions(q, []));
  const seq = ++suggestSeq;
  suggestTimer = setTimeout(async () => {
    let remote = [];
    try {
      const r = await fetch(api('/api/search?q=' + encodeURIComponent(q) + '&limit=8&source=' + encodeURIComponent(searchSource)));
      const list = await r.json();
      if (Array.isArray(list)) remote = list.slice(0, 8).map(s => ({ text: s.title || '', sub: s.artist || '' })).filter(x => x.text);
    } catch (e) { /* 推荐失败不影响搜索 */ }
    if (seq !== suggestSeq || searchInput.value.trim() !== q) return;
    renderSuggest(buildSuggestions(q, remote));
  }, 280);
}
let curSearch = [];
const SRC_LABEL = { netease: '网易云', kugou: '酷狗', qq: 'QQ音乐', kuwo: '酷我' };
function srcTag(s) { const l = SRC_LABEL[s.src || 'netease']; return l ? '<span class="src-tag">' + l + '</span>' : ''; }
async function doSearch(q) {
  q = String(q || '').trim();
  if (!q) { toast('请输入歌名或歌手'); return; }
  pushSearchHistory(q);
  hideSuggest();
  searchInput.value = q;
  $('hotTitle').classList.add('hidden');
  searchList.innerHTML = '<div class="loading">搜索中…</div>';
  try {
    const r = await fetch(api('/api/search?q=' + encodeURIComponent(q) + '&limit=40&source=' + encodeURIComponent(searchSource)));
    const list = await r.json();
    if (!Array.isArray(list)) throw new Error('接口返回异常');
    curSearch = list.map(s => ({ type: 'netease', src: s.src || 'netease', id: s.id, title: s.title, artist: s.artist, album: s.album, pic: s.pic, duration: s.duration }));
    renderSearch();
  } catch (e) {
    searchList.innerHTML = '<div class="empty">搜索失败：' + esc(e.message || e) + '<br>请检查网络，或在⚙里确认代理接口地址。</div>';
  }
}
function renderSearch() {
  if (!curSearch.length) { searchList.innerHTML = '<div class="empty">没有找到结果</div>'; return; }
  searchList.innerHTML = '';
  curSearch.forEach((s, i) => {
    const row = document.createElement('div'); row.className = 'track';
    row.innerHTML =
      '<div class="num">' + (i + 1) + '</div>' +
      '<div class="info"><div class="t">' + esc(s.title) + srcTag(s) + '</div><div class="a">' + esc(s.artist) + (s.album ? ' · ' + esc(s.album) : '') + '</div></div>' +
      '<button class="dur share-btn" data-act="share" title="分享这首歌"><span class="sh-ic">↗</span><span class="sh-dur">分享</span></button>' +
      '<div class="acts"><button data-act="add" title="加入歌单">＋</button><button data-act="dl" title="下载">⬇</button></div>';
    row.addEventListener('click', (e) => { if (e.target.closest('[data-act]')) return; playList(curSearch, i); });
    row.querySelector('[data-act="share"]').addEventListener('click', (e) => { e.stopPropagation(); shareTrack(s); });
    row.querySelector('[data-act="add"]').addEventListener('click', (e) => { e.stopPropagation(); openSheet('add', s); });
    row.querySelector('[data-act="dl"]').addEventListener('click', (e) => { e.stopPropagation(); downloadPick(s); });
    searchList.appendChild(row);
  });
}

/* ---------------- 榜单推荐（热歌/抖音/经典老歌/有声小说/音乐视频，每批 30 首） ---------------- */
const CHART_NAME = {
  hot: '热歌榜', douyin: '抖音榜', old: '经典老歌', audiobook: '有声小说', video: '音乐视频', drama: '免费短剧',
  new: '新歌榜', soar: '飙升榜', origin: '原创榜', net: '网络热歌榜', guofeng: '国风榜',
  folk: '民谣榜', rock: '摇滚榜', acg: 'ACG 榜', kr: '韩语榜', jp: '日语榜', west: '欧美热歌榜',
  classic: '古典榜', electro: '电音榜', rap: '中文说唱榜', billboard: 'Billboard 榜', uk: 'UK 榜',
  ktv: 'KTV 唛榜', yue: '粤语金曲', gufeng2: '古风歌曲', en: '英文金曲', light: '轻音乐',
  sad: '伤感情歌', huaijiu: '怀旧金曲', dj: 'DJ 劲爆', run: '跑步歌单'
};
const CHART_SIZE = 30;
let currentChart = load(LS.chart, 'hot');
if (!CHART_NAME[currentChart]) currentChart = 'hot';
let chartCache = load(LS.chartCache, {});
let chartAll = []; // 整榜本地缓存，换批不联网
let hotTracks = [];
let hotReqToken = 0; // 切榜防竞态：只接受最后一次请求的响应
let hotOffset = load(LS.hotOffset, 0);
function sliceHot() {
  hotTracks = [];
  if (!chartAll.length) return;
  hotOffset = ((hotOffset % chartAll.length) + chartAll.length) % chartAll.length;
  const n = Math.min(CHART_SIZE, chartAll.length);   // 小榜（10 首）不循环补重复歌
  for (let i = 0; i < n; i++) hotTracks.push(chartAll[(hotOffset + i) % chartAll.length]);
}
function renderHot() {
  sliceHot();
  if (!hotTracks.length) return;
  $('hotTitleText').textContent = '🔥 ' + (CHART_NAME[currentChart] || '热歌榜') + ' · 点歌即播';
  $('hotTitle').classList.remove('hidden');
  searchList.innerHTML = '';
  hotTracks.forEach((s, i) => {
    const row = document.createElement('div'); row.className = 'track';
    row.innerHTML =
      '<div class="num">' + (i + 1) + '</div>' +
      '<div class="info"><div class="t">' + esc(s.title) + srcTag(s) + '</div><div class="a">' + esc(s.artist || '') + (s.album ? ' · ' + esc(s.album) : '') + '</div></div>' +
      '<button class="dur share-btn" data-act="share" title="分享这首歌"><span class="sh-ic">↗</span><span class="sh-dur">' + fmtDur(s.duration) + '</span></button>' +
      '<div class="acts"><button data-act="add" title="加入歌单">＋</button><button data-act="dl" title="下载">⬇</button></div>';
    row.addEventListener('click', (e) => { if (e.target.closest('[data-act]')) return; playList(hotTracks, i); });
    row.querySelector('[data-act="share"]').addEventListener('click', (e) => { e.stopPropagation(); shareTrack(s); });
    row.querySelector('[data-act="add"]').addEventListener('click', (e) => { e.stopPropagation(); openSheet('add', s); });
    row.querySelector('[data-act="dl"]').addEventListener('click', (e) => { e.stopPropagation(); downloadPick(s); });
    searchList.appendChild(row);
  });
}
async function loadHotRecommend(next) {
  if (currentTab !== 'search') return;
  if (searchInput.value.trim() || curSearch.length) return;
  const my = ++hotReqToken;             // 新请求作废所有在途旧榜响应
  const btn = $('hotRefresh');
  // 不再用「按钮禁用」拦截并发：切榜时旧请求在途也必须能加载新榜，靠 hotReqToken 丢弃迟到响应
  // 本地已有整榜：换批纯本地切片，瞬间完成，不等网络
  if (next && chartAll.length) {
    hotOffset = (hotOffset + CHART_SIZE) % chartAll.length;
    save(LS.hotOffset, hotOffset);
    renderHot();
    return;
  }
  const c = chartCache[currentChart];
  if (!next && c && c.list && c.list.length && Date.now() - c.at < 6 * 3600 * 1000) {
    if (btn) { btn.disabled = false; btn.textContent = '↻ 换一批'; }
    chartAll = c.list;
    hotOffset = load(LS.hotOffset, 0);
    renderHot();
    return;
  }
  if (btn) { btn.disabled = true; btn.textContent = '加载中…'; }
  searchList.innerHTML = '<div class="loading">正在加载' + (CHART_NAME[currentChart] || '榜单') + '…</div>';
  try {
    const r = await fetch(api('/api/hot?chart=' + encodeURIComponent(currentChart) + '&limit=200'));
    const list = await r.json();
    if (my !== hotReqToken) return;    // 迟到的旧榜响应：不覆盖新榜数据
    if (!Array.isArray(list) || !list.length) throw new Error('empty');
    chartAll = list.map(s => ({ type: 'netease', src: 'netease', id: s.id, title: s.title, artist: s.artist, album: s.album, pic: s.pic, duration: s.duration }));
    chartCache[currentChart] = { list: chartAll, at: Date.now() };
    save(LS.chartCache, chartCache);
    save(LS.hot, chartAll); save(LS.hotAt, Date.now());
    hotOffset = load(LS.hotOffset, 0);
    if (next) { hotOffset = (hotOffset + CHART_SIZE) % chartAll.length; save(LS.hotOffset, hotOffset); }
  } catch (e) {
    if (my !== hotReqToken) return;
    // 接口失败时用上次缓存，仍然能填满页面
    if (!chartAll.length) chartAll = load(LS.hot, []);
  }
  if (my !== hotReqToken) return;
  if (btn) { btn.disabled = false; btn.textContent = '↻ 换一批'; }
  if (currentTab === 'search' && !searchInput.value.trim() && !curSearch.length) {
    if (chartAll.length) renderHot(); else searchList.innerHTML = '';
  }
}
$('hotRefresh').addEventListener('click', (e) => { e.stopPropagation(); loadHotRecommend(true); });
/* 标签行可横滑：切榜后把当前标签滚到可视区中间，避免从「榜单分类」弹窗
   选了靠后的榜时高亮跑到屏幕外。直接改 scrollLeft，不做平滑动画。 */
function chartTabIntoView(c) {
  const box = $('chartTabs'); if (!box) return;
  const b = box.querySelector('.chart-tab[data-chart="' + c + '"]'); if (!b) return;
  const br = b.getBoundingClientRect(), cr = box.getBoundingClientRect();
  if (!cr.width || !br.width) return;            // 区块还没显示时不算偏移
  box.scrollLeft += (br.left + br.width / 2) - (cr.left + cr.width / 2);
}
// 切到某个歌曲榜（顶部标签与「榜单分类」弹窗共用）
function selectChart(c) {
  if (!CHART_NAME[c]) return;
  currentChart = c;
  save(LS.chart, c);
  hotOffset = 0;
  save(LS.hotOffset, 0);
  document.querySelectorAll('.chart-tab').forEach(x => x.classList.toggle('active', x.dataset.chart === c));
  $('hotTitleText').textContent = '🔥 ' + CHART_NAME[c] + ' · 点歌即播';
  searchInput.value = ''; curSearch = []; hideSuggest();
  if (currentTab !== 'search') switchTab('search', false); // 内部会用新 currentChart 加载
  else loadHotRecommend();
  chartTabIntoView(c);
}
// 榜单标签：点一下加载对应榜单 30 首，offset 归零
document.querySelectorAll('.chart-tab').forEach(b => b.addEventListener('click', (e) => {
  e.stopPropagation();
  const c = b.dataset.chart;
  if (!CHART_NAME[c]) return;
  if (c === 'video') { vfOpenFeed(); return; } // 音乐视频：全屏刷视频层，不进歌曲榜
  if (c === 'audiobook') { abOpen(); return; } // 有声小说：独立页面（搜索 + 分类 + 完结优先）
  if (c === 'drama') { drOpen(); return; } // 免费短剧：独立页面（搜索 + 分类 + 观看记忆）
  selectChart(c);
}));
document.querySelectorAll('.chart-tab').forEach(x => x.classList.toggle('active', x.dataset.chart === currentChart));
$('hotTitleText').textContent = '🔥 ' + CHART_NAME[currentChart] + ' · 点歌即播';
chartTabIntoView(currentChart);   // 记住上次选的榜：打开就把对应标签滚进可视区
// 清空搜索框时把热歌列表恢复回来
searchInput.addEventListener('input', () => {
  if (!searchInput.value.trim()) { curSearch = []; loadHotRecommend(); }
});

/* ---------------- 搜索页顶栏「榜单分类」弹窗（官方榜单 + 曲风精选，点小分类直达） ----------------
   音乐视频 / 有声小说 / 免费短剧 已各有专属入口（底部 TAB、短剧层双标签及其分类弹窗），
   这里只保留音乐榜单，不再放重复的类型切换标签。 */
const HOME_MUSIC_CHARTS = [
  { g: '🎵 官方榜单', items: [
    { id: 'hot', name: '热歌榜' }, { id: 'douyin', name: '抖音榜' }, { id: 'old', name: '经典老歌' },
    { id: 'new', name: '新歌榜' }, { id: 'soar', name: '飙升榜' }, { id: 'origin', name: '原创榜' },
    { id: 'net', name: '网络热歌' }, { id: 'guofeng', name: '国风榜' }, { id: 'folk', name: '民谣榜' },
    { id: 'rock', name: '摇滚榜' }, { id: 'acg', name: 'ACG 榜' }, { id: 'kr', name: '韩语榜' },
    { id: 'jp', name: '日语榜' }, { id: 'west', name: '欧美热歌' }, { id: 'classic', name: '古典榜' },
    { id: 'electro', name: '电音榜' }, { id: 'rap', name: '中文说唱' }, { id: 'billboard', name: 'Billboard' },
    { id: 'uk', name: 'UK 榜' }, { id: 'ktv', name: 'KTV 唛榜' }
  ] },
  { g: '🎼 曲风精选', items: [
    { id: 'yue', name: '粤语金曲' }, { id: 'gufeng2', name: '古风歌曲' }, { id: 'en', name: '英文金曲' },
    { id: 'light', name: '轻音乐' }, { id: 'sad', name: '伤感情歌' }, { id: 'huaijiu', name: '怀旧金曲' },
    { id: 'dj', name: 'DJ 劲爆' }, { id: 'run', name: '跑步歌单' }
  ] }
];
// 与云函数 MV_HOT_KEYWORDS 一一对应：index0 -> page1 MV 榜单，index1..20 -> page2..21 关键词
// 供短剧层「音乐视频分类」弹窗（drRenderVideoCats）复用，勿删
const HOME_VIDEO_CATS = ['推荐 MV', '周杰伦', '林俊杰', '薛之谦', '抖音热歌', '经典老歌', '王力宏',
  '蔡依林', '五月天', 'Beyond', '刘德华', '张学友', '邓紫棋', '周深', '李荣浩', '古风歌曲',
  '流行歌曲', 'Taylor Swift', '张韶涵', '毛不易', '经典歌曲'];
function hcClose() {
  $('homeCatModal').classList.add('hidden');
  $('homeCatBtn').classList.remove('on');
}
function hcOpen() {
  $('homeCatModal').classList.remove('hidden');
  $('homeCatBtn').classList.add('on');
  hcRender();
}
function hcGroup(title, items, onPick) {
  const box = $('hcBody');
  if (!items || !items.length) return;
  const h = document.createElement('div');
  h.className = 'hc-group-head'; h.textContent = title + '（' + items.length + '）';
  box.appendChild(h);
  const g = document.createElement('div'); g.className = 'hc-grid';
  items.forEach(c => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'hc-item'; b.textContent = c.name;
    b.addEventListener('click', e => { e.stopPropagation(); onPick(c); });
    g.appendChild(b);
  });
  box.appendChild(g);
}
function hcRender() {
  const box = $('hcBody');
  box.innerHTML = '';
  HOME_MUSIC_CHARTS.forEach(gp => hcGroup(gp.g, gp.items, c => { hcClose(); selectChart(c.id); }));
}
$('homeCatBtn').addEventListener('click', e => {
  e.stopPropagation();
  if (!$('homeCatModal').classList.contains('hidden')) hcClose(); else hcOpen();
});
$('homeCatModalClose').addEventListener('click', e => { e.stopPropagation(); hcClose(); });
$('homeCatModal').querySelector('.ab-modal-mask').addEventListener('click', hcClose);

/* ---------------- 自定义歌单 ---------------- */
$('newPlBtn').addEventListener('click', () => {
  const name = prompt('歌单名称：');
  if (!name) return;
  if (playlists[name] !== undefined) { toast('已存在同名歌单'); return; }
  playlists[name] = []; save(LS.pl, playlists); renderPlaylists();
});

/* ---------------- 音乐视频：全屏刷视频（网易云 MV 网络流，不落地） ----------------
   点「音乐视频」标签进入；用页面自己的 <video> 直连网易云 CDN 播放，
   这样才能带声、全屏、上下滑、全程不跳出播放器。 */
let vfList = [], vfIdx = 0, vfOpen = false, vfMusicWasPlaying = false;
let vfPage = 1, vfSubPage = 1, vfMode = 'list', vfQuery = '', vfHasMore = true, vfLoadingMore = false;
let vfSession = 0; // 每次打开/关闭视频页都递增；异步回调据此丢弃「已退出后才返回」的结果
// QQ 浏览器的「视频嗅探球」只要页面 DOM 里出现 <video> 就会挂到这个标签页并常驻。
// 因此 HTML 里绝不写 <video> 标签（解析阶段就会被嗅探到），改为 JS 动态创建游离元素：
// 它默认不在文档树里，浏览器检测不到；只有点进「音乐视频」才插入，退出立刻摘除并清空源。
const feedVideo = document.createElement('video');
feedVideo.id = 'feedVideo';
feedVideo.setAttribute('playsinline', '');
feedVideo.setAttribute('webkit-playsinline', '');
feedVideo.preload = 'auto';
feedVideo.muted = false;
function vfAttachVideo() {
  if (!feedVideo.parentNode) $('videoFeed').insertBefore(feedVideo, $('videoFeed').firstChild);
}
function vfDetachVideo() {
  try { feedVideo.pause(); } catch (e) {}
  feedVideo.removeAttribute('src');
  try { feedVideo.load(); } catch (e) {}
  if (feedVideo.parentNode) feedVideo.parentNode.removeChild(feedVideo);
}
function vfOpenFeed(catPage, catName) {
  vfSession++;
  vfAttachVideo();
  vfOpen = true;
  vfMusicWasPlaying = wantPlaying;
  wantPlaying = false; savePlayback();
  try { audio.pause(); } catch (e) {}
  $('videoFeed').classList.remove('hidden');
  vfMode = 'list'; vfQuery = '';
  $('vfSearchInput').value = '';
  vfHideSuggest();
  // 15 分钟内重复进入且列表还在：沿用上次的 page（不随机换一批），只重取当前视频链接
  const vfReuse = !catPage && vfMode !== 'search' && enterFresh('vf:' + vfPage) && vfList.length;
  if (catPage) {                       // 从分类弹窗（短剧层「音乐视频分类」）指定小分类直达
    vfPage = catPage; vfSubPage = 1;
    $('vfTipLabel').textContent = '正在看分类：';
    $('vfSearchWord').textContent = catName || '分类';
    $('vfSearchTip').classList.remove('hidden');
  } else {
    $('vfSearchTip').classList.add('hidden');
    if (!vfReuse) vfPage = 1 + Math.floor(Math.random() * 21); // 首次/超时才换一批
    vfSubPage = 1;
  }
  if (vfReuse) {
    // video 源在关闭时已被摘除清空，必须重新取链；但列表数据和所在位置都保留
    $('vfCount').textContent = (vfIdx + 1) + ' / ' + vfList.length;
    vfPlay(vfIdx);
  } else vfLoadList(true);
  drSyncTabs();                   // 顶栏高亮切到「音乐视频」
  syncLayerNav();                 // 音乐视频全屏沉浸：隐藏底部导航
}
function vfCloseFeed() {
  vfSession++;
  vfOpen = false;
  vfDetachVideo();
  $('videoFeed').classList.add('hidden');
  if (vfMusicWasPlaying && curTrack) {
    wantPlaying = true; save(LS.playing, true); attemptResume();
  }
  drSyncTabs();                   // 顶栏高亮回到「免费短剧」
  syncLayerNav();                 // 退出音乐视频：恢复导航
}
async function vfLoadList(reset) {
  if (vfLoadingMore) return;
  vfLoadingMore = true;
  const mySession = vfSession;
  if (reset) {
    vfList = []; vfIdx = 0; vfHasMore = true;
    $('vfCount').textContent = '';
    $('vfLoading').classList.remove('hidden');
  } else {
    vfSubPage++;
    $('vfCount').textContent = (vfIdx + 1) + ' / ' + vfList.length + '  加载更多…';
  }
  const url = vfMode === 'search'
    ? api('/api/video/search?q=' + encodeURIComponent(vfQuery) + '&page=' + vfPage)
    : api('/api/video/list?page=' + vfPage + '&sub=' + vfSubPage);
  try {
    const r = await fetch(url);
    if (!r.ok) throw new Error('http ' + r.status);
    const list = await r.json();
    if (!Array.isArray(list) || !list.length) throw new Error('empty');
    // 已退出视频页：丢弃迟到的结果，绝不插回 <video> 或发起取链播放
    if (mySession !== vfSession || !vfOpen) return;
    if (reset) {
      vfList = list; vfIdx = 0;
      if (vfMode !== 'search') enterMark('vf:' + vfPage);
      vfPlay(0);
    } else {
      vfList = vfList.concat(list);
      $('vfCount').textContent = (vfIdx + 1) + ' / ' + vfList.length;
    }
    vfHasMore = vfMode === 'search'
      ? (list.length > 0 && vfPage < 20)
      : (vfPage === 1 ? false : (list.length > 0 && vfSubPage < 10));
  } catch (e) {
    if (mySession !== vfSession || !vfOpen) return; // 迟到错误不提示、不改 UI
    if (reset) {
      vfList = []; vfIdx = 0; vfHasMore = false;
      toast(vfMode === 'search' ? '没有找到相关视频' : '视频加载失败，请稍后重试');
    } else {
      vfHasMore = false; // 本页失败就别无限重试
      $('vfCount').textContent = (vfIdx + 1) + ' / ' + vfList.length;
    }
  } finally {
    vfLoadingMore = false;
    if (mySession === vfSession) $('vfLoading').classList.add('hidden');
  }
}
function vfDoSearch(q) {
  q = String(q === undefined ? $('vfSearchInput').value : q).trim();
  if (!q) { toast('请输入要搜索的视频或歌手'); return; }
  pushSearchHistory(q); // 与歌曲搜索共享「最多 10 条」历史
  vfHideSuggest();
  vfMode = 'search'; vfQuery = q; vfPage = 1; vfSubPage = 1;
  $('vfSearchInput').value = q;
  $('vfTipLabel').textContent = '正在看搜索结果：';
  $('vfSearchWord').textContent = q;
  $('vfSearchTip').classList.remove('hidden');
  try { $('vfSearchInput').blur(); } catch (e) {}
  vfLoadList(true);
}
function vfBackToRecommend() {
  vfMode = 'list'; vfQuery = '';
  vfHideSuggest();
  $('vfSearchTip').classList.add('hidden');
  vfPage = 1 + Math.floor(Math.random() * 21);
  vfSubPage = 1;
  vfLoadList(true);
}

/* 视频搜索：历史（最多10条）+ 输入联想 */
let vfSuggestTimer = null, vfSuggestSeq = 0;
function vfHideSuggest() { const box = $('vfSuggest'); if (box) box.classList.add('hidden'); }
function vfSuggestions(q, remote) {
  const seen = {}, out = [];
  const add = (text, sub, icon) => {
    text = String(text || '').trim();
    if (!text || seen[text.toLowerCase()]) return;
    seen[text.toLowerCase()] = 1;
    out.push({ text, sub: sub || '', icon });
  };
  if (!q) {
    searchHistory.slice(0, 10).forEach(h => add(h, '', '🕘'));
    ['周杰伦', '抖音热歌', '经典老歌', '林俊杰'].forEach(x => add(x, '', '🔥'));
    return out.slice(0, 12);
  }
  const low = q.toLowerCase();
  searchHistory.filter(h => String(h).toLowerCase().includes(low)).forEach(h => add(h, '', '🕘'));
  add(q, '搜索视频', '🔍');
  (remote || []).forEach(x => add(x.text, x.sub, '♫'));
  return out.slice(0, 12);
}
function vfRenderSuggest(items) {
  const box = $('vfSuggest');
  if (!box) return;
  if (!items.length) { box.innerHTML = '<div class="vf-sg-empty">没有匹配的历史或推荐</div>'; box.classList.remove('hidden'); return; }
  const head = '<div class="vf-sg-head"><span>' + ($('vfSearchInput').value.trim() ? '输入联想 · 搜索历史' : '搜索历史（最多 10 条）') + '</span>' +
    (searchHistory.length ? '<button type="button" id="vfSgClear">清空历史</button>' : '') + '</div>';
  box.innerHTML = head + items.map((it, i) =>
    '<div class="vf-sg-item" data-i="' + i + '"><span class="ic">' + it.icon + '</span><span class="tx">' + esc(it.text) + '</span>' +
    (it.sub ? '<span class="sb">' + esc(it.sub) + '</span>' : '') + '</div>').join('');
  box.querySelectorAll('.vf-sg-item').forEach(el => el.addEventListener('click', (e) => {
    e.stopPropagation();
    const it = items[Number(el.dataset.i)];
    if (it) vfDoSearch(it.text);
  }));
  const clear = $('vfSgClear');
  if (clear) clear.addEventListener('click', (e) => {
    e.stopPropagation();
    searchHistory = []; save(LS.searchHistory, []); vfUpdateSuggest();
  });
  box.classList.remove('hidden');
}
function vfUpdateSuggest() {
  clearTimeout(vfSuggestTimer);
  const q = $('vfSearchInput').value.trim();
  vfRenderSuggest(vfSuggestions(q, []));
  if (!q) return;
  const seq = ++vfSuggestSeq;
  vfSuggestTimer = setTimeout(async () => {
    let remote = [];
    try {
      const r = await fetch(api('/api/video/search?q=' + encodeURIComponent(q) + '&page=1'));
      const list = await r.json();
      if (Array.isArray(list)) remote = list.slice(0, 8).map(v => ({ text: v.title || '', sub: v.author || '' })).filter(x => x.text);
    } catch (e) { /* 联想失败不影响搜索 */ }
    if (seq !== vfSuggestSeq || $('vfSearchInput').value.trim() !== q) return;
    vfRenderSuggest(vfSuggestions(q, remote));
  }, 280);
}

/* 视频下载：双击画面触发，不占屏幕、不用浏览器长按菜单 */
async function vfDownload() {
  const v = vfList[vfIdx];
  if (!v) { toast('没有可下载的视频'); return; }
  toast('正在准备下载，视频较大请稍候…');
  try {
    const j = await (await fetch(api('/api/video/url?id=' + v.id))).json();
    if (!j.url) throw new Error('取链失败');
    const res = await fetch(j.url);
    if (!res.ok) throw new Error('下载失败 ' + res.status);
    const blob = await res.blob();
    const name = String(v.title || 'video').replace(/[\\/:*?"<>|]/g, '_') + '.mp4';
    const u = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 60000);
    toast('已开始下载：' + name);
  } catch (e) { toast('下载失败：' + (e.message || e)); }
}
let vfToken = 0; // 切换竞态保护：只接受最后一次切换的事件
function vfPlay(i) {
  if (!vfList.length) return;
  vfIdx = ((i % vfList.length) + vfList.length) % vfList.length;
  const v = vfList[vfIdx];
  const myToken = ++vfToken;
  const mySession = vfSession;
  $('vfCount').textContent = (vfIdx + 1) + ' / ' + vfList.length;
  $('vfName').textContent = v.title || '';
  $('vfAuthor').textContent = v.author ? ('UP：' + v.author) : '';
  // 只停旧源，不 removeAttribute/load（会触发 abort 导致 Format error）
  try { feedVideo.pause(); } catch (e) {}
  feedVideo.muted = false;
  $('vfMute').textContent = '🔊';
  $('vfCenter').classList.remove('hidden');
  $('vfLoading').classList.remove('hidden');
  // 先取 CDN 直链：让 <video> 直连网易云，Range 由浏览器与 CDN 协商，
  // 绕开云函数代理的体积上限，才能带声、全屏、拖动进度。
  fetch(api('/api/video/url?id=' + encodeURIComponent(v.id)))
    .then(r => r.json())
    .then(d => {
      // 已退出 / 已被更新的会话取代：绝不插回 <video>、绝不塞播放源
      if (myToken !== vfToken || mySession !== vfSession || !vfOpen || !d.url) return;
      vfAttachVideo();
      feedVideo.src = d.url;
      const p = feedVideo.play();
      if (p && p.catch) p.catch(() => {});
    })
    .catch(() => {
      if (myToken !== vfToken || mySession !== vfSession || !vfOpen) return;
      $('vfLoading').classList.add('hidden');
      toast('这条视频加载失败，划到下一条');
    });
  // 快刷到末尾时自动追加下一页，不再只有 30 条
  if (vfIdx >= vfList.length - 3 && vfHasMore && !vfLoadingMore) vfLoadList(false);
}
feedVideo.addEventListener('playing', () => {
  if (!vfOpen) return;
  $('vfLoading').classList.add('hidden');
  $('vfCenter').classList.add('hidden');
});
let vfErrAt = 0; // error 提示节流，避免切换时旧源 error 连环提示
feedVideo.addEventListener('error', () => {
  if (!vfOpen) return;
  $('vfLoading').classList.add('hidden');
  const now = Date.now();
  if (now - vfErrAt > 1500) { vfErrAt = now; toast('这条视频播不了，划到下一条'); }
});
feedVideo.addEventListener('ended', () => { if (vfOpen) vfPlay(vfIdx + 1); });
// 点视频区域解锁有声播放（手机浏览器要求用户手势）
$('vfCenter').addEventListener('click', () => {
  feedVideo.muted = false;
  $('vfMute').textContent = '🔊';
  const p = feedVideo.play();
  if (p && p.catch) p.catch(() => toast('请再点一下屏幕'));
});
$('vfMute').addEventListener('click', (e) => {
  e.stopPropagation();
  feedVideo.muted = !feedVideo.muted;
  $('vfMute').textContent = feedVideo.muted ? '🔇' : '🔊';
});
$('vfClose').addEventListener('click', (e) => { e.stopPropagation(); vfCloseFeed(); });
$('vfSearchBtn').addEventListener('click', (e) => { e.stopPropagation(); vfDoSearch(); });
$('vfSearchInput').addEventListener('focus', (e) => { e.stopPropagation(); vfUpdateSuggest(); });
$('vfSearchInput').addEventListener('input', (e) => { e.stopPropagation(); vfUpdateSuggest(); });
$('vfSearchInput').addEventListener('keydown', (e) => {
  e.stopPropagation();
  if (e.key === 'Enter') { e.preventDefault(); vfDoSearch(); }
});
$('vfSearchInput').addEventListener('search', () => { $('vfSearchInput').value = ''; vfUpdateSuggest(); });
document.addEventListener('click', (e) => { if (!e.target.closest('.vf-search-wrap')) vfHideSuggest(); });
$('vfRefreshBtn').addEventListener('click', (e) => {
  e.stopPropagation();
  if (vfMode === 'search') vfPage = vfPage >= 20 ? 1 : vfPage + 1;
  else vfPage = vfPage >= 21 ? 2 : vfPage + 1;
  vfSubPage = 1;
  vfLoadList(true);
});
$('vfResetBtn').addEventListener('click', (e) => { e.stopPropagation(); vfBackToRecommend(); });
feedVideo.addEventListener('contextmenu', (e) => e.preventDefault());
// 按钮已全部移除：双击视频画面下载当前视频（进入视频层时已自动全屏）
$('videoFeed').addEventListener('dblclick', (e) => {
  if (e.target.closest('button, input, .vf-search-wrap')) return;
  e.stopPropagation();
  vfDownload();
});
// 上下滑切换（不拦截横向，避免误触）
let vfTouchY = null;
$('videoFeed').addEventListener('touchstart', (e) => {
  if (e.target.closest('button')) return;
  vfTouchY = e.touches[0].clientY;
}, { passive: true });
$('videoFeed').addEventListener('touchend', (e) => {
  if (vfTouchY == null || e.target.closest('button')) return;
  const dy = e.changedTouches[0].clientY - vfTouchY;
  vfTouchY = null;
  if (dy < -50) vfPlay(vfIdx + 1);
  else if (dy > 50) vfPlay(vfIdx - 1);
}, { passive: true });
// HTML 里已无 <video> 标签，feedVideo 是 JS 创建的游离元素（默认不在文档树）。
// 这里兜底再清一次源，保证初始 DOM 里 video 数量为 0，QQ 浏览器嗅探不到。
vfDetachVideo();

/* ---------------- 歌单导出 / 导入 ---------------- */
function trackKey(t) {
  if (!t) return '';
  if (t.type === 'local') return 'L:' + t.fileId;
  if (t.type === 'cloud') return 'C:' + (t.key || t.id);
  return 'N:' + t.id;
}
function dedupeTracks(arr) {
  const seen = new Set(), out = [];
  arr.forEach(t => { const k = trackKey(t); if (!seen.has(k)) { seen.add(k); out.push(t); } });
  return out;
}
function exportPlaylists() {
  const data = {
    app: 'phone-music', version: 1, exportedAt: new Date().toISOString(), note: '本地歌曲为二进制文件无法导出，仅导出歌单结构；网易云歌曲凭 id 可在其他设备恢复播放',
    playlists, favorites, recent, localMeta: localLib.map(l => ({ id: l.id, name: l.name, title: l.title, artist: l.artist, album: l.album, duration: l.duration, size: l.size }))
  };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = '口袋音乐歌单备份_' + new Date().toISOString().slice(0, 10) + '.json';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => { try { URL.revokeObjectURL(url); } catch (e) {} }, 1500);
  toast('已导出歌单备份');
}
function importPlaylists(file) {
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const data = JSON.parse(reader.result);
      const src = data.playlists && typeof data.playlists === 'object' ? data.playlists : null;
      if (!src) throw new Error('文件格式不对（找不到 playlists）');
      let added = 0, merged = 0;
      Object.keys(src).forEach(name => {
        const incoming = Array.isArray(src[name]) ? src[name] : [];
        if (playlists[name] !== undefined) {
          playlists[name] = dedupeTracks(playlists[name].concat(incoming)); merged++;
        } else {
          playlists[name] = dedupeTracks(incoming.slice()); added++;
        }
      });
      save(LS.pl, playlists);
      let favAdded = 0, histAdded = 0;
      if (Array.isArray(data.favorites) && data.favorites.length) {
        const before = favorites.length;
        favorites = dedupeTracks(favorites.concat(data.favorites)).slice(0, 500);
        favAdded = favorites.length - before; save(LS.fav, favorites);
      }
      if (Array.isArray(data.recent) && data.recent.length) {
        const before = recent.length;
        recent = dedupeTracks(recent.concat(data.recent)).slice(0, 200);
        histAdded = recent.length - before; save(LS.recent, recent);
      }
      renderPlaylists();
      toast('已导入：新增 ' + added + ' 个、合并 ' + merged + ' 个歌单' + (favAdded || histAdded ? '，收藏 +' + favAdded + '、历史 +' + histAdded : ''));
    } catch (e) { toast('导入失败：' + (e.message || e)); }
  };
  reader.readAsText(file);
}
$('exportBtn').addEventListener('click', exportPlaylists);
$('plImportBtn').addEventListener('click', () => $('plImportFile').click());
$('plImportFile').addEventListener('change', (e) => {
  const f = e.target.files && e.target.files[0];
  if (f) importPlaylists(f);
  e.target.value = '';
});
function renderPlaylists() {
  // 「我的收藏」与「播放历史」置顶卡片（歌单页统一入口）
  const rw = $('recentWrap');
  rw.innerHTML = '';
  const statCard = (cls, icon, title, arr, isFav, detailName, clearMsg) => {
    const card = document.createElement('div'); card.className = 'recent-card ' + cls;
    card.innerHTML =
      '<div class="pic">' + icon + '</div>' +
      '<div class="meta"><div class="nm">' + title + '</div><div class="cnt">' + arr.length + ' 首 · 点击查看</div></div>' +
      (arr.length ? '<div class="acts"><button data-act="clear" title="清空">清空</button></div>' : '');
    card.addEventListener('click', (e) => { if (e.target.closest('[data-act]')) return; openSheet('detail', detailName); });
    const cb = card.querySelector('[data-act="clear"]');
    if (cb) cb.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!confirm(clearMsg)) return;
      if (isFav) { favorites = []; save(LS.fav, favorites); }
      else { recent = []; save(LS.recent, recent); }
      renderPlaylists();
    });
    rw.appendChild(card);
  };
  statCard('fav-card', '♥', '我的收藏', favorites, true, '__fav__', '清空我的收藏？');
  statCard('hist-card', '🕘', '播放历史', recent, false, '__recent__', '清空播放历史记录？');

  // 用户歌单列表
  const names = Object.keys(playlists);
  if (!names.length) {
    plList.innerHTML = '<div class="empty"><span class="big">📃</span>还没有歌单<br>点右上角「＋ 新建」创建，再给歌曲点「＋」加入</div>';
    return;
  }
  plList.innerHTML = '';
  names.forEach(name => {
    const arr = playlists[name];
    const row = document.createElement('div'); row.className = 'pl-row';
    row.innerHTML =
      '<div class="pic">♫</div>' +
      '<div class="meta"><div class="nm">' + esc(name) + '</div><div class="cnt">' + arr.length + ' 首</div></div>' +
      '<button class="del" title="删除歌单" data-act="del">✕</button>';
    row.addEventListener('click', (e) => { if (e.target.closest('[data-act]')) return; openSheet('detail', name); });
    row.querySelector('.del').addEventListener('click', (e) => {
      e.stopPropagation();
      if (!confirm('删除歌单「' + name + '」？')) return;
      delete playlists[name]; save(LS.pl, playlists); renderPlaylists();
    });
    plList.appendChild(row);
  });
}

/* ---------------- 底部弹层（加歌单 / 歌单详情） ---------------- */
const sheetMask = $('sheetMask'), sheet = $('sheet'), sheetList = $('sheetList'), sheetNew = $('sheetNew');
let sheetMode = '', sheetArg = null, pendingTrack = null;
function openSheet(mode, arg) {
  sheetMode = mode; sheetArg = arg;
  if (mode === 'add') {
    pendingTrack = arg;
    sheet.querySelector('h3').textContent = '添加到歌单 / 收藏';
    sheetNew.style.display = 'flex';
    sheetList.innerHTML = '';
    // 收藏入口放在「＋」弹层顶部，不新增播放页按钮（覆盖本地/云端/搜索/歌单）
    const favKey = trackKey(pendingTrack);
    const inFav = favorites.some(t => trackKey(t) === favKey);
    const favRow = document.createElement('div'); favRow.className = 'row fav-row';
    favRow.innerHTML = '<span class="row-num">' + (inFav ? '♥' : '♡') + '</span><span class="nm">' + (inFav ? '取消收藏' : '收藏这首歌') + '</span>';
    favRow.addEventListener('click', () => { toggleFavorite(pendingTrack); openSheet('add', pendingTrack); });
    sheetList.appendChild(favRow);
    const names = Object.keys(playlists);
    if (!names.length) sheetList.insertAdjacentHTML('beforeend', '<div class="empty">还没有歌单，点下面新建</div>');
    names.forEach(name => {
      const r = document.createElement('div'); r.className = 'row';
      r.innerHTML = '<span class="row-num">♪</span><span class="nm">' + esc(name) + '（' + playlists[name].length + '）</span>';
      r.addEventListener('click', () => { addToPlaylist(name, pendingTrack); closeSheet(); });
      sheetList.appendChild(r);
    });
  } else if (mode === 'detail') {
    const name = arg;
    if (name === '__fav__' || name === '__recent__') {
      const isFav = name === '__fav__';
      const rArr = isFav ? favorites : recent;
      sheet.querySelector('h3').textContent = isFav ? '我的收藏' : '播放历史';
      sheetNew.style.display = 'none';
      sheetList.innerHTML = '';
      if (!rArr.length) { sheetList.innerHTML = '<div class="empty">' + (isFav ? '还没有收藏，点歌曲的「＋」收藏' : '还没有播放记录') + '</div>'; }
      else {
        const all = document.createElement('div'); all.className = 'row';
        all.innerHTML = '<span class="row-num">▶</span><span class="nm" style="color:var(--brand);font-weight:600">播放全部</span>';
        all.addEventListener('click', () => { playList(rArr.slice(), 0); closeSheet(); });
        sheetList.appendChild(all);
        rArr.forEach((t, i) => {
          const r = document.createElement('div'); r.className = 'row';
          r.innerHTML = '<span class="row-num">' + (i + 1) + '</span><span class="nm">' + esc(t.title) + ' — ' + esc(t.artist || '') + '</span><span class="row-dl" title="下载">⬇</span><span style="color:var(--sub)">✕</span>';
          r.addEventListener('click', (e) => {
            if (e.target.textContent === '⬇') { e.stopPropagation(); downloadPick(t); return; }
            if (e.target.textContent === '✕') {
              rArr.splice(i, 1); save(isFav ? LS.fav : LS.recent, rArr);
              openSheet('detail', name); renderPlaylists(); return;
            }
            playList(rArr.slice(), i); closeSheet();
          });
          sheetList.appendChild(r);
        });
      }
      sheetMask.classList.remove('hidden');
      return;
    }
    const arr = playlists[name] || [];
    sheet.querySelector('h3').textContent = name;
    sheetNew.style.display = 'none';
    sheetList.innerHTML = '';
    if (!arr.length) { sheetList.innerHTML = '<div class="empty">歌单是空的，去歌曲点 ＋ 添加</div>'; }
    else {
      const all = document.createElement('div'); all.className = 'row';
      all.innerHTML = '<span class="row-num">▶</span><span class="nm" style="color:var(--brand);font-weight:600">播放全部</span>';
      all.addEventListener('click', () => { playList(arr.slice(), 0); closeSheet(); });
      sheetList.appendChild(all);
      arr.forEach((t, i) => {
        const r = document.createElement('div'); r.className = 'row';
        r.innerHTML = '<span class="row-num">' + (i + 1) + '</span><span class="nm">' + esc(t.title) + ' — ' + esc(t.artist || '') + '</span><span class="row-dl" title="下载">⬇</span><span style="color:var(--sub)">✕</span>';
        r.addEventListener('click', (e) => {
          if (e.target.textContent === '⬇') { e.stopPropagation(); downloadPick(t); return; }
          if (e.target.textContent === '✕') { playlists[name].splice(i, 1); save(LS.pl, playlists); openSheet('detail', name); renderPlaylists(); return; }
          playList(arr.slice(), i); closeSheet();
        });
        sheetList.appendChild(r);
      });
    }
  }
  sheetMask.classList.remove('hidden');
}
function closeSheet() { sheetMask.classList.add('hidden'); }
sheetMask.addEventListener('click', (e) => { if (e.target === sheetMask) closeSheet(); });
$('cloudCatMask').addEventListener('click', (e) => { if (e.target === $('cloudCatMask')) $('cloudCatMask').classList.add('hidden'); });
sheetNew.addEventListener('click', () => {
  const name = prompt('新歌单名称：'); if (!name) return;
  if (playlists[name] !== undefined) { toast('已存在同名歌单'); return; }
  playlists[name] = []; save(LS.pl, playlists);
  if (pendingTrack) playlists[name].push(pendingTrack);
  save(LS.pl, playlists);
  toast('已添加到「' + name + '」'); closeSheet(); renderPlaylists();
});
function addToPlaylist(name, track) {
  playlists[name] = playlists[name] || [];
  playlists[name].push(track);
  save(LS.pl, playlists);
  toast('已添加到「' + name + '」');
}
function toggleFavorite(t) {
  if (!t) return false;
  const k = trackKey(t);
  const idx = favorites.findIndex(x => trackKey(x) === k);
  const pv = $('view-playlists');
  if (idx >= 0) { favorites.splice(idx, 1); save(LS.fav, favorites); toast('已取消收藏'); if (pv && !pv.classList.contains('hidden')) renderPlaylists(); return false; }
  favorites.unshift(t); save(LS.fav, favorites); toast('已收藏：' + (t.title || '')); if (pv && !pv.classList.contains('hidden')) renderPlaylists();
  return true;
}

/* ---------------- 下载引擎（本地/云端/搜索/歌单 通用） ---------------- */
// 安全文件名：去掉路径非法字符，限长
function safeFileName(title, artist, ext) {
  let base = String(title || '未命名').replace(/[\\/:*?"<>|]/g, '_').trim().slice(0, 60) || '未命名';
  return base + (ext || '.mp3');
}
// 从 URL/MIME/文件名推断扩展名
function extFrom(name, mime) {
  const m = /\.([a-z0-9]{2,5})$/i.exec(String(name || ''));
  if (m) return '.' + m[1].toLowerCase();
  const map = { 'audio/mpeg': '.mp3', 'audio/mp3': '.mp3', 'audio/flac': '.flac',
    'audio/wav': '.wav', 'audio/x-wav': '.wav', 'audio/mp4': '.m4a',
    'audio/ogg': '.ogg', 'audio/opus': '.ogg', 'audio/x-ms-wma': '.wma' };
  return map[String(mime || '').split(';')[0].toLowerCase()] || '.mp3';
}
// 把 Blob 存到手机：优先 <a download>；iOS Safari 不支持时新开预览让用户长按保存
function saveBlobToFile(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = fileName;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => { try { URL.revokeObjectURL(url); } catch (e) {} }, 30000);
  // iOS Safari 的 download 属性常被忽略，给用户提示
  if (/iP(hone|ad|od)/i.test(navigator.userAgent) && !('download' in a)) {
    toast('请在打开的页面长按音频保存到「文件」');
  }
}
// 云端整首下载：后端单次最多返回 5MB，需按 Range 循环拉取再拼接
async function fetchCloudFull(key, onProgress) {
  const url = api('/api/cloud/audio?key=' + encodeURIComponent(key));
  const CHUNK = 5 * 1024 * 1024;
  const first = await fetch(url, { headers: { Range: 'bytes=0-' + (CHUNK - 1) } });
  if (!first.ok && first.status !== 206) throw new Error('读取失败(' + first.status + ')');
  const cr = first.headers.get('Content-Range'); // bytes 0-5242879/总大小
  const total = cr ? parseInt(cr.split('/')[1], 10) : (await first.clone().arrayBuffer()).byteLength;
  const parts = [await first.arrayBuffer()];
  flowAdd('fn', parts[0].byteLength); flowAdd('blob', parts[0].byteLength);
  let got = parts[0].byteLength;
  while (got < total) {
    const end = Math.min(got + CHUNK - 1, total - 1);
    const r = await fetch(url, { headers: { Range: 'bytes=' + got + '-' + end } });
    if (!r.ok && r.status !== 206) throw new Error('分段读取失败(' + r.status + ')');
    const b = await r.arrayBuffer();
    if (!b.byteLength) break;
    flowAdd('fn', b.byteLength); flowAdd('blob', b.byteLength);
    parts.push(b); got += b.byteLength;
    if (onProgress) onProgress(Math.round(got / total * 100));
  }
  return { blob: new Blob(parts), mime: first.headers.get('Content-Type') };
}
function isOnlineTrack(t) { return !!(t && t.type !== 'local' && t.type !== 'cloud' && t.id); }
// 网络曲目音频地址：带上来源 src，后端按来源分派取链；level 可单次覆盖，默认读全局档位
// dur（毫秒）供后端核对酷我候选时长；retry=1 表示前端解码时长不符，跳过 GD 直接换备用音源
function netAudioUrl(t, level, opts) {
  const lv = level ? normQ(level) : audioQuality;
  let u = api('/api/audio?id=' + encodeURIComponent(t.id) +
    '&title=' + encodeURIComponent(t.title || '') +
    '&artist=' + encodeURIComponent(t.artist || '') +
    '&src=' + encodeURIComponent(t.src || 'netease'));
  if (t.duration > 0) u += '&dur=' + encodeURIComponent(Math.round(t.duration));
  if (opts && opts.retry) u += '&retry=1';
  if (lv && lv !== 'auto') u += '&level=' + encodeURIComponent(lv); // 仅 auto 不传；手动锁标准也必须显式传 standard
  return u;
}
/* ---------- 下载 MP3 写 ID3v2.3 标签（歌名/歌手/专辑/封面/歌词），纯前端无依赖 ---------- */
function id3Synchsafe(n) {
  return [(n >> 21) & 127, (n >> 14) & 127, (n >> 7) & 127, n & 127];
}
function id3Utf16(s) {
  const str = String(s || '');
  const a = new Uint8Array(2 + str.length * 2);
  a[0] = 0xFF; a[1] = 0xFE;
  for (let i = 0; i < str.length; i++) {
    const c = str.charCodeAt(i);
    a[2 + i * 2] = c & 255;
    a[3 + i * 2] = (c >> 8) & 255;
  }
  return a;
}
function id3Frame(id, payload) {
  const out = new Uint8Array(10 + payload.length);
  out[0] = id.charCodeAt(0); out[1] = id.charCodeAt(1);
  out[2] = id.charCodeAt(2); out[3] = id.charCodeAt(3);
  // ID3v2.3 帧头：4 字节 ID + 4 字节普通大端长度（非 synchsafe）+ 2 字节 flags
  out[4] = (payload.length >>> 24) & 255;
  out[5] = (payload.length >>> 16) & 255;
  out[6] = (payload.length >>> 8) & 255;
  out[7] = payload.length & 255;
  out[8] = 0; out[9] = 0;
  out.set(payload, 10);
  return out;
}
function id3TextFrame(id, text) {
  const s = String(text || '');
  if (!s) return null;
  const u = id3Utf16(s);
  const p = new Uint8Array(1 + u.length);
  p[0] = 1; p.set(u, 1);
  return id3Frame(id, p);
}
function id3v23Tag(o) {
  const frames = [];
  ['TIT2', 'TPE1', 'TALB'].forEach((id, i) => {
    const f = id3TextFrame(id, [o.title, o.artist, o.album][i]);
    if (f) frames.push(f);
  });
  if (o.lrc) {
    const u = id3Utf16(o.lrc);
    const p = new Uint8Array(4 + u.length);
    p[0] = 1; p[1] = 117; p[2] = 110; p[3] = 100; // 'und'
    p.set(u, 4);
    frames.push(id3Frame('USLT', p));
  }
  if (o.picBytes && o.picBytes.length) {
    const mime = new TextEncoder().encode(o.picMime || 'image/jpeg');
    const p = new Uint8Array(1 + mime.length + 1 + 1 + 1 + o.picBytes.length);
    let off = 0;
    p[off++] = 0; // ISO-8859-1：仅描述编码，兼容性最好
    p.set(mime, off); off += mime.length;
    p[off++] = 0;
    p[off++] = 3; // front cover
    p[off++] = 0; // 空描述
    p.set(o.picBytes, off);
    frames.push(id3Frame('APIC', p));
  }
  let len = 0; frames.forEach(f => { len += f.length; });
  const out = new Uint8Array(10 + len);
  out[0] = 73; out[1] = 68; out[2] = 51; // 'ID3'
  out[3] = 3; out[4] = 0; out[5] = 0;     // v2.3.0
  out.set(id3Synchsafe(len), 6);
  let off = 10; frames.forEach(f => { out.set(f, off); off += f.length; });
  return out;
}
/* ---------- P2-2：下载封面超过 2MB 时压缩，仅在新体积更小时采用 ---------- */
const ID3_COVER_LIMIT = 2 * 1024 * 1024;
async function shrinkCover(bytes, mime) {
  if (!bytes || bytes.length <= ID3_COVER_LIMIT) return { bytes, mime };
  try {
    const blob = new Blob([bytes], { type: mime || 'image/jpeg' });
    let bmp = typeof createImageBitmap === 'function' ? await createImageBitmap(blob) : null;
    if (!bmp) return { bytes, mime };
    const scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const w = Math.max(1, Math.round(bmp.width * scale)), h = Math.max(1, Math.round(bmp.height * scale));
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const ctx = cv.getContext('2d');
    if (!ctx) return { bytes, mime };
    ctx.drawImage(bmp, 0, 0, w, h);
    if (bmp.close) bmp.close();
    const jpg = await new Promise(res => cv.toBlob(res, 'image/jpeg', 0.82));
    if (jpg && jpg.size < bytes.length) return { bytes: new Uint8Array(await jpg.arrayBuffer()), mime: 'image/jpeg' };
  } catch (e) { /* 压缩失败保留原图，不影响下载 */ }
  return { bytes, mime };
}

/* ---------- P2-1：ID3v1.1 GBK 兼容标签（老车载/老手机读取） ---------- */
// 浏览器无 TextEncoder('gbk')，用 TextDecoder('gbk') 反查 GB2312 符号区+一级汉字区建立字符→字节映射
let gbkCharMap = null;
function gbkBytes(str, maxBytes) {
  if (!gbkCharMap) {
    gbkCharMap = new Map();
    const dec = new TextDecoder('gbk');
    const ranges = [[0xA1, 0xA9], [0xB0, 0xF7]];
    for (const [from, to] of ranges) {
      for (let b1 = from; b1 <= to; b1++) {
        const buf = new Uint8Array(94 * 2);
        for (let i = 0; i < 94; i++) { buf[i * 2] = b1; buf[i * 2 + 1] = 0xA1 + i; }
        const s = dec.decode(buf);
        if (s.length === 94) {
          for (let i = 0; i < 94; i++) {
            if (s[i] !== '\uFFFD' && !gbkCharMap.has(s[i])) gbkCharMap.set(s[i], [b1, 0xA1 + i]);
          }
        }
      }
    }
  }
  const out = [];
  for (const ch of String(str || '')) {
    const c = ch.charCodeAt(0);
    if (c < 0x80) out.push(c);
    else { const p = gbkCharMap.get(ch); if (p) out.push(p[0], p[1]); else out.push(0x3F); }
    if (out.length >= maxBytes) break;
  }
  return Uint8Array.from(out.slice(0, maxBytes));
}
function id3v11Tag(o) {
  const out = new Uint8Array(128);
  out[0] = 0x54; out[1] = 0x41; out[2] = 0x47; // 'TAG'
  const put = (off, len, text) => out.set(gbkBytes(text, len), off);
  put(3, 30, o.title); put(33, 30, o.artist); put(63, 30, o.album);
  put(93, 4, String(o.year || '').slice(0, 4));
  out[125] = 0; out[126] = 0; out[127] = 0xFF; // 无曲目号/流派
  return out;
}
// 若 MP3 末尾已有旧 ID3v1.1，先替换掉避免重复堆叠
function appendId3v11(mp3Bytes, tag) {
  const tail = mp3Bytes.subarray(Math.max(0, mp3Bytes.length - 128));
  const hasOld = tail.length === 128 && tail[0] === 0x54 && tail[1] === 0x41 && tail[2] === 0x47;
  const base = hasOld ? mp3Bytes.subarray(0, mp3Bytes.length - 128) : mp3Bytes;
  const out = new Uint8Array(base.length + tag.length);
  out.set(base, 0); out.set(tag, base.length);
  return out;
}

async function buildId3ForTrack(t) {
  if (!t || !isOnlineTrack(t)) return null;
  let lrc = cacheLyricGet(lyricKey(t));
  if (!lrc) {
    try {
      const r = await fetch(api('/api/lyric?id=' + encodeURIComponent(t.id)));
      const j = await r.json(); lrc = j.lyric || '';
    } catch (e) {}
  }
  let picUrl = t.pic || '';
  if (!picUrl) {
    try {
      const r = await fetch(api('/api/song-info?id=' + encodeURIComponent(t.id)));
      const j = await r.json(); picUrl = j.pic || ''; if (picUrl) t.pic = picUrl;
    } catch (e) {}
  }
  let picBytes = null, picMime = 'image/jpeg';
  if (picUrl) {
    try {
      const pr = await fetch(String(picUrl).replace(/^http:/, 'https:'));
      if (pr.ok) {
        picMime = pr.headers.get('content-type') || 'image/jpeg';
        picBytes = new Uint8Array(await pr.arrayBuffer());
        const shrunk = await shrinkCover(picBytes, picMime);
        picBytes = shrunk.bytes; picMime = shrunk.mime;
      }
    } catch (e) {}
  }
  const meta = { title: t.title, artist: t.artist, album: t.album, lrc, picBytes, picMime };
  if (!lrc && !picBytes && !t.title && !t.artist) return null;
  return { v2: id3v23Tag(meta), v1: id3v11Tag(meta) };
}
// 统一入口：根据曲目类型下载；level 只影响这一次下载
async function downloadTrack(t, level) {
  if (!t) return;
  const dlLevel = level ? normQ(level) : audioQuality;
  toast('正在准备下载…');
  try {
    if (t.type === 'local') {
      const f = await idbGet(t.fileId);
      if (!f) throw new Error('本地文件已丢失，请重新导入');
      saveBlobToFile(f, safeFileName(t.title || t.name, t.artist, extFrom(t.name, f.type)));
      toast('已下载：' + (t.title || t.name));
      return;
    }
    if (t.type === 'cloud') {
      const { blob, mime } = await fetchCloudFull(t.key || t.id, (p) => { if (p % 25 === 0) toast('下载中 ' + p + '%'); });
      saveBlobToFile(blob, safeFileName(t.title, t.artist, extFrom(t.key, mime)));
      toast('已下载：' + t.title);
      return;
    }
    // netease / kugou / qq / kuwo 等网络曲目
    const r = await fetch(netAudioUrl(t, dlLevel));
    if (!r.ok) {
      if (r.status === 404) throw new Error('该歌曲暂无免费音源，无法下载');
      throw new Error('下载失败(' + r.status + ')');
    }
    if (r.headers.get('X-Audio-Fallback') === '1') toast(dlLevel === 'auto' ? '该歌曲暂无高档音源，已按可用档位下载' : '该歌曲暂无所选音质，已按标准档下载');
    const ct = r.headers.get('Content-Type') || '';
    const cm = /bytes (\d+)-(\d+)\/(\d+)/.exec(r.headers.get('Content-Range') || '');
    let blob;
    if (cm && parseInt(cm[3], 10) > parseInt(cm[2], 10) + 1) {
      // 服务端按 5MB 分块（平台单次响应上限 6MB），循环续传拼成整首
      const total = parseInt(cm[3], 10);
      const parts = [await r.arrayBuffer()];
      let got = parseInt(cm[2], 10) + 1, lastPct = 0;
      while (got < total) {
        const rr = await fetch(netAudioUrl(t, dlLevel), { headers: { Range: 'bytes=' + got + '-' } });
        if (!rr.ok && rr.status !== 206) throw new Error('下载中断(' + rr.status + ')');
        const ab = await rr.arrayBuffer();
        if (!ab.byteLength) throw new Error('下载中断');
        parts.push(ab); got += ab.byteLength;
        const pct = Math.min(100, Math.round(got / total * 100));
        if (pct >= lastPct + 20) { lastPct = pct; toast('下载中 ' + pct + '%'); }
      }
      blob = new Blob(parts, { type: ct });
    } else {
      blob = await r.blob();
    }
    let outBlob = blob;
    const outExt = extFrom('', r.headers.get('Content-Type'));
    if (outExt === '.mp3') {
      try {
        const tag = await buildId3ForTrack(t);
        if (tag && tag.v2 && tag.v2.length) {
          let audioBytes = new Uint8Array(await blob.arrayBuffer());
          audioBytes = appendId3v11(audioBytes, tag.v1);
          outBlob = new Blob([tag.v2, audioBytes], { type: ct || 'audio/mpeg' });
        }
      } catch (e) { /* 标签失败不影响音频本体下载 */ }
    }
    flowAdd('fn', outBlob.size);
    saveBlobToFile(outBlob, safeFileName(t.title, t.artist, outExt));
    toast('已下载：' + t.title);
  } catch (e) {
    toast('下载失败：' + (e.message || e));
  }
}
// 下载入口：本地/云端歌曲无音质概念直接下；在线歌弹四档菜单，单次选档
let dlPickTrack = null;
function downloadPick(t) {
  if (!t) return;
  if (!isOnlineTrack(t)) { downloadTrack(t); return; }
  dlPickTrack = t;
  const name = $('dlSongName');
  if (name) name.textContent = (t.title || '') + (t.artist ? ' - ' + t.artist : '');
  document.querySelectorAll('#dlQualityGrid .q-btn').forEach(b => {
    b.classList.toggle('on', b.dataset.level === audioQuality);
  });
  const m = $('dlMask');
  if (m) m.classList.remove('hidden');
}
(() => {
  const m = $('dlMask');
  if (!m) return;
  const close = () => m.classList.add('hidden');
  const cancel = $('dlCancel'); if (cancel) cancel.addEventListener('click', close);
  m.addEventListener('click', (e) => { if (e.target === m) close(); });
  document.querySelectorAll('#dlQualityGrid .q-btn').forEach(b => {
    b.addEventListener('click', () => {
      const lv = normQ(b.dataset.level);
      const t = dlPickTrack;
      dlPickTrack = null;
      close();
      if (t) downloadTrack(t, lv);
    });
  });
})();

/* ---------------- 播放引擎 ---------------- */
let curBlobUrl = null;
let curTrack = null;
// 播放请求序号：每次 startTrack 自增，只有最新一次点播的失败才提示，
// 避免快速切歌时被 pause() 打断的旧请求弹出"播放失败"误报
let playToken = 0;
// 用户是否希望继续播放：只由用户点播放/暂停决定，不受系统切后台暂停影响
let wantPlaying = load(LS.playing, false) === true;
// 续播引擎状态：声明提升到播放引擎顶部，确保 startTrack 调用时已初始化
let resumeSeeked = false, restorePos = 0, resumeArmed = false, pendingSeekRatio = 0;
let resumeRetry = 0, lastResumeAt = 0;
// 区分"用户主动点播（理应从0开始）"和"系统恢复/重建源后意外从0开始"。
// 只有后者才触发 playing 兜底 seek，避免新歌被误跳到上一段进度。
let expectFreshStart = false;
// 后台被系统回收后 audio.currentTime 常被重置为 0，随后 timeupdate 会用 0 覆盖已存进度，
// 导致切回来"重头播放"。记住最后一次有效进度，归零时用它顶替，不写 0。
// 【关键】页面被系统彻底杀死后重开，这个变量是新页面里的首次初始化：
// 必须从 localStorage 读回上次进度，不能从 0 开始，否则第一条归零 timeupdate 就把进度抹掉。
let lastGoodPos = load(LS.pos, 0) || 0;
// 一次「从头开始」的播放段：点播新歌 / 切下一首 / 单曲重播 / 末尾停止后再播。
// 这段时间内 currentTime≈0 是合法的，绝不能被「后台被系统回收归零」的保护逻辑
// 当成异常顶回上一轮结尾的进度，否则会立刻又 ended → 反复 play/pause、图标闪烁、卡在结尾。
let segStartAt = 0;
function markFreshStart() {
  segStartAt = Date.now();
  lastGoodPos = 0;
  restorePos = 0;
  resumeSeeked = false;
  pendingSeekRatio = 0;
  expectFreshStart = true;
}
function freshWindow() { return segStartAt > 0 && (Date.now() - segStartAt) < 5000; }

// 进度必须和"哪一首歌"绑定（trackKey 定义见歌单导出区）：
// 否则切歌时 audio 还停留在上一首的位置，savePlayback 会把上一首的进度写进新歌，
// 回到前台时 recoverPosIfRewound 又拿这个错进度把新歌拖到错误位置。

// 切回前台时检测：当前进度明显落后于已保存进度（被系统归零/重建音源），
// 就把保存进度装回 restorePos，让 seekToSavedPos 跳回去，避免"重头播放"。
function recoverPosIfRewound() {
  if (!wantPlaying || !curTrack) return false;
  // 刚从头开始播放的一段：0 秒是合法的，不能当成"被系统归零"拽回结尾
  if (freshWindow() && (audio.currentTime || 0) < 3) return false;
  // 只认属于当前曲目的进度，防止切歌后误跳到上一首的位置
  if (load(LS.posKey, '') !== trackKey(curTrack)) return false;
  const saved = load(LS.pos, 0) || 0;
  const now = (audio.currentTime || 0) * 1000;
  if (saved > 1000 && now < saved - 2000) {
    restorePos = saved;
    resumeSeeked = false;
    // 关键：必须当场跳回去。只装填 restorePos 等别人来 seek 是不行的——
    // 若此时 audio 仍在播(paused=false)，看门狗不会走 attemptResume，seek 永远不会发生。
    seekToSavedPos();
    return true;
  }
  return false;
}

function seekToSavedPos() {
  if (resumeSeeked || !restorePos) return;
  if (!(audio.readyState >= 1)) return; // 等元数据就绪，否则云端分段流 seek 会失败
  let max = restorePos / 1000 + 5;
  if (isFinite(audio.duration) && audio.duration > 1) max = audio.duration - 0.5;
  try { audio.currentTime = Math.min(restorePos / 1000, Math.max(0, max)); } catch (e) { return; }
  resumeSeeked = true;
}
// 静音解锁播放：手机浏览器禁止"无手势自动播放有声内容"，但普遍允许静音自动播放。
// 先静音播起来，成功后再恢复音量——这是切后台回来能自动续播的关键。
async function playUnlocked() {
  // 第一步：先直接尝试有声播放。
  // 关键——只要页面没被浏览器彻底回收重建（多数"切后台再切回"属于这种），
  // 浏览器仍保留"用户此前点过播放"的授权，有声 play() 会直接成功，无需碰屏幕。
  try {
    audio.muted = false;
    const p = audio.play();
    if (p && p.then) await p;
    return true; // 有声播放成功，最理想
  } catch (e) { /* 被自动播放策略拦截，降级到静音 */ }

  // 第二步：静音播放（浏览器普遍允许无手势静音自动播）
  audio.muted = true;
  try {
    const p = audio.play();
    if (p && p.then) await p;
  } catch (e) { return false; }

  // 第三步：静音已起来，找机会恢复声音——
  // 若页面生命周期内曾有过用户激活(sticky activation)，解除静音通常不会再被拦。
  setTimeout(() => {
    if (!wantPlaying) return;
    const ua = navigator.userActivation;
    if (!ua || ua.hasBeenActive) { audio.muted = false; return; }
    // 否则保持静音，等用户碰屏（armResumeGestures 里会立即解除静音）
  }, 200);
  return true;
}

// 记录续播尝试：单纯 play() 在音频流断连(stalled/error)时救不回来，需要重建音源
function attemptResume() {
  if (!wantPlaying || !curTrack) return;
  // 刚从头开始的一段：音源正在加载是正常的，别误判成"后台被回收"而反复重建
  if (freshWindow() && !audio.error) return;
  const now = Date.now();
  if (now - lastResumeAt < 400) return; // 节流，避免高频重复
  lastResumeAt = now;

  // 音频流已断连/无有效源。真机切到其它APP后，系统常把 audio 的源回收掉：
  // readyState 变成 0、currentTime 归零。此时直接 play() 必然从头播，
  // 必须先重建音源，再从保存进度 seek 回去。
  const sourceLost = audio.error || audio.readyState === 0;
  if (sourceLost) {
    // 重建音源（带次数上限，避免音频真正失效时无限重试）
    if (resumeRetry >= 3) { resumeRetry = 0; return; }
    resumeRetry++;
    reloadAndResume();
    return;
  }

  seekToSavedPos();
  if (!audio.paused) { resumeRetry = 0; return; }
  playUnlocked().then(() => { resumeRetry = 0; }).catch(() => {
    resumeRetry++;
    // 连续多次失败 → 判定流已断，重建音源
    if (resumeRetry >= 2) { resumeRetry = 0; reloadAndResume(); }
  });
}
// 重建音源：复用 startTrack 装载当前曲目，再从保存进度续播（autoplay=false 避免重复控制）
async function reloadAndResume() {
  if (!curTrack) return;
  const track = curTrack;
  const pos = audio.currentTime > 0 ? Math.round(audio.currentTime * 1000) : restorePos;
  restorePos = pos || 0;
  resumeSeeked = false;
  try {
    await startTrack(track, false);
    seekToSavedPos();
    playUnlocked().catch(() => {});
  } catch (e) {}
}
// 首次用户手势时用独立静音音频解锁自动播放许可（不碰主播放器，避免干扰播放）
let audioUnlocked = false;
function unlockAudioOnce() {
  if (audioUnlocked) return;
  audioUnlocked = true;
  try {
    const u = new Audio();
    u.muted = true; u.src = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';
    const p = u.play();
    if (p && p.catch) p.catch(() => {});
  } catch (e) {}
}
['touchend', 'pointerdown', 'click'].forEach(ev => {
  document.addEventListener(ev, unlockAudioOnce, { passive: true, capture: true, once: true });
});
// 常驻监听任意手势补播（捕获阶段，先于按钮自身逻辑），避免用户还要专门点播放键
function armResumeGestures() {
  if (resumeArmed) return;
  resumeArmed = true;
  ['touchend', 'pointerdown', 'click'].forEach(ev => {
    document.addEventListener(ev, (e) => {
      if (!wantPlaying || !curTrack) return;
      // 手势到来时立即解除静音（此时有用户激活，解除不会再被拦）
      if (audio.muted) audio.muted = false;
      // 若用户正在操作播放控件（播放/暂停/上下曲/进度条），交给控件自己处理，避免抢播/误暂停
      const t = e.target;
      if (t && t.closest && t.closest('#playPause,#miniPlay,#nextBtn,#prevBtn,#miniNext,#seek,#repeatBtn,#miniRepeat,#modeBtn,#lyricAlignBtn')) return;
      if (audio.paused) {
        seekToSavedPos();
        const p = audio.play(); if (p && p.catch) p.catch(() => {});
      }
    }, { passive: true, capture: true });
  });
}
function saveState() { save(LS.queue, queue); save(LS.qi, qi); }
function playList(tracks, index) {
  if (!tracks.length) return;
  queue = tracks.slice(); qi = index; saveState();
  startTrack(queue[qi]);
}
function pushRecent(track) {
  if (!track) return;
  const key = trackKey(track);
  recent = recent.filter(t => trackKey(t) !== key);
  recent.unshift(track);
  if (recent.length > 200) recent = recent.slice(0, 200);
  save(LS.recent, recent);
  const pv = $('view-playlists'); if (pv && !pv.classList.contains('hidden')) renderPlaylists();
}
async function startTrack(track, autoplay) {
  const myToken = ++playToken; // 领号：后续只有"仍是最新请求"才允许弹错误提示
  try { audio.pause(); } catch (e) {}
  if (curBlobUrl) { try { URL.revokeObjectURL(curBlobUrl); } catch (e) {} curBlobUrl = null; }
  curTrack = track;
  if (autoplay !== false) {
    // 声明这是「一段新的从头播放」：旧曲目的结尾进度必须立刻作废。
    // 尤其单曲循环/队列只有一首时 posKey 不变，若沿用 savePlayback()，
    // 它会在 audio 还停在旧源结尾时把旧进度写回来，导致结尾死循环。
    markFreshStart();
    save(LS.posKey, trackKey(track));
    save(LS.pos, 0);
    wantPlaying = true;
    armResumeGestures();
    save(LS.playing, true); // 此处只存播放意图，绝不写进度
  } else {
    // 系统恢复路径（restorePlayback / reloadAndResume）：保留外部设好的 restorePos
    resumeSeeked = false;
  }
  if (track.type === 'local') {
    flowMark('');
    const file = await idbGet(track.fileId);
    if (!file) { toast('本地文件已丢失，请重新导入'); return; }
    curBlobUrl = URL.createObjectURL(file);
    audio.src = curBlobUrl;
  } else if (track.type === 'cloud') {
    flowMark('blob');
    audio.src = api('/api/cloud/audio?key=' + encodeURIComponent(track.key || track.id));
  } else {
    flowMark('fn');
    audio.src = netAudioUrl(track);
  }
  if (autoplay !== false) {
    const p = audio.play();
    if (p && p.catch) p.catch(err => {
      // 被后续 pause()/切歌打断属于正常竞态（AbortError），不是真失败，不提示
      if (err && (err.name === 'AbortError' || /interrupted by a call to pause/i.test(err.message || ''))) return;
      // 已被更新的点播请求取代，旧请求的失败也不提示
      if (myToken !== playToken) return;
      toast('播放失败：' + (err.message || err));
    });
  }
  updateNowUI(track);
  pushRecent(track);
  setupMediaSession(track);
  loadLyric(track);
  refreshQualityBadge(track, myToken);
  prefetchNext();
}
function renderQualityBarSelection() {
  document.querySelectorAll('#qualityBar .qb-btn').forEach(b => {
    b.classList.toggle('on', b.dataset.level === audioQuality);
  });
}
// 播放器音质栏：只在网络歌显示四档切换；发 2 字节 Range 探测读响应头，显示实际生效档位与取链来源
let lastAudioMeta = { source: '', attempts: '' };
async function refreshQualityBadge(track, myToken, opts) {
  const bar = $('qualityBar');
  const badge = $('qualityBadge');
  if (!bar || !badge) return;
  renderQualityBarSelection();
  if (!isOnlineTrack(track)) { bar.classList.add('hidden'); badge.classList.add('hidden'); return; }
  bar.classList.remove('hidden');
  badge.textContent = '检测中…';
  badge.classList.remove('hidden');
  try {
    const r = await fetch(netAudioUrl(track, undefined, opts), { headers: { Range: 'bytes=0-1' } });
    if (myToken !== playToken) return; // 已切歌/换档，不覆盖新状态
    const br = parseInt(r.headers.get('X-Audio-Bitrate') || '0', 10);
    const fmt = (r.headers.get('X-Audio-Format') || '').toUpperCase();
    const lv = r.headers.get('X-Audio-Level') || '';
    const fb = r.headers.get('X-Audio-Fallback') === '1';
    const src = r.headers.get('X-Audio-Source') || '';
    const attempts = r.headers.get('X-Audio-Attempts') || '';
    lastAudioMeta = { source: src, attempts: attempts };
    checkAudioDurationMismatch();
    let txt = (QUALITY_LABEL[lv] || QUALITY_LABEL[audioQuality] || '标准 128k').split(' ')[0];
    if (br > 0) txt += ' · ' + Math.round(br / 1000) + 'k';
    if (fmt) txt += ' ' + fmt;
    if (fb) txt += ' · 已回退';
    const srcTxt = src === 'gd' ? ' · GD解灰' : (src === 'kuwo' ? ' · 酷我兜底' : '');
    badge.textContent = '实际：' + txt + srcTxt;
    badge.title = attempts ? '取链过程：' + attempts : '';
    badge.classList.remove('hidden');
    if (fb) toast(audioQuality === 'auto' ? '该歌曲暂无高档音源，已按可用档位播放' : '该歌曲暂无所选音质，已自动回退标准档');
  } catch (e) {
    if (myToken === playToken) badge.classList.add('hidden');
  }
}
/* P1-4 / P2-3：播放当前曲目后预热队列后 3 首的歌词与封面；切歌后用序号+播放令牌丢弃过期结果 */
let prefetchTimer = 0, prefetchSeq = 0;
function prefetchNext() {
  if (navigator.onLine === false) return;
  clearTimeout(prefetchTimer);
  const seq = ++prefetchSeq, token = playToken;
  prefetchTimer = setTimeout(() => {
    const alive = () => seq === prefetchSeq && token === playToken;
    if (!alive()) return;
    const seenIdx = new Set(), seenKey = new Set(), targets = [];
    let idx = qi;
    for (let step = 0; step < 3 && queue.length; step++) {
      idx = nextIndexOf(idx);
      if (idx < 0 || seenIdx.has(idx)) break;
      seenIdx.add(idx);
      const t = queue[idx];
      if (!t) continue;
      const tk = trackKey(t);
      if (seenKey.has(tk) || (curTrack && tk === trackKey(curTrack))) continue;
      seenKey.add(tk); targets.push(t);
    }
    targets.forEach(nt => {
      const key = lyricKey(nt);
      if (!cacheLyricGet(key) && !(load(LS.lyricBind, {})[key] || {}).lrc) {
        if (['netease', 'kugou', 'qq', 'kuwo'].includes(nt.type) && nt.id) {
          fetch(api('/api/lyric?id=' + encodeURIComponent(nt.id)))
            .then(r => r.json()).then(j => { if (alive() && j && j.lyric) cacheLyricSet(key, j.lyric); }).catch(() => {});
        } else if ((nt.type === 'local' || nt.type === 'cloud') && nt.title && !load(LS.lyricSkip, {})[key]) {
          fetch(api('/api/lyric-match?title=' + encodeURIComponent(nt.title) +
            '&artist=' + encodeURIComponent(nt.artist || '') + '&duration=' + encodeURIComponent(nt.duration || 0)))
            .then(r => r.json()).then(j => { if (alive() && j && j.matched && j.lyric) cacheLyricSet(key, j.lyric); }).catch(() => {});
        }
      }
      const warmPic = p => { if (alive() && p) { const im = new Image(); im.src = String(p).replace(/^http:/, 'https:'); } };
      if (nt.pic) warmPic(nt.pic);
      else if (nt.type === 'netease' && nt.id) {
        fetch(api('/api/song-info?id=' + encodeURIComponent(nt.id)))
          .then(r => r.json()).then(j => { if (alive() && j && j.pic) { nt.pic = j.pic; warmPic(j.pic); } }).catch(() => {});
      }
    });
  }, 700);
}
function nextIndexOf(from) {
  const n = queue.length; if (n === 0) return -1;
  if (shuffleOn) { if (n === 1) return 0; let r; do { r = Math.floor(Math.random() * n); } while (r === from); return r; }
  return (from + 1) % n;
}
function nextIndex() { return nextIndexOf(qi); }
function prevIndex() {
  const n = queue.length; if (n === 0) return -1;
  if (shuffleOn) { if (n === 1) return 0; let r; do { r = Math.floor(Math.random() * n); } while (r === qi); return r; }
  return (qi - 1 + n) % n;
}
function next() { if (!queue.length) return; qi = nextIndex(); saveState(); startTrack(queue[qi]); }
function prev() { if (!queue.length) return; qi = prevIndex(); saveState(); startTrack(queue[qi]); }
function togglePlay() {
  if (!curTrack) { if (queue.length) { wantPlaying = true; savePlayback(); startTrack(queue[qi]); } return; }
  if (audio.paused || audio.ended) { wantPlaying = true; savePlayback(); audio.muted = false; const p = audio.play(); if (p && p.catch) p.catch(() => {}); }
  else { wantPlaying = false; savePlayback(); audio.pause(); }
}
/* ---------- P1-5 定时关闭：持久化绝对到期时间，刷新页面后仍有效 ---------- */
let sleepAt = 0; // 0=不定时；>0=到期时间戳(ms)；-1=播完当前曲
function sleepLabel() {
  if (!sleepAt) return '定时';
  if (sleepAt < 0) return '播完停';
  return Math.max(1, Math.ceil((sleepAt - Date.now()) / 60000)) + '分';
}
function renderSleepUI() {
  const b = $('sleepBtn');
  if (!b) return;
  b.textContent = sleepLabel();
  b.classList.toggle('on', !!sleepAt);
  const leftMin = sleepAt > 0 ? (sleepAt - Date.now()) / 60000 : -99;
  document.querySelectorAll('#sleepMenu .sm-btn').forEach(x => {
    const m = Number(x.dataset.min);
    x.classList.toggle('on', sleepAt === 0 ? m === 0 : (sleepAt < 0 ? m === -1 : (m > 0 && Math.abs(leftMin - m) < 1)));
  });
}
function setSleep(min) {
  sleepAt = min > 0 ? Date.now() + min * 60000 : (min < 0 ? -1 : 0);
  save(LS.sleep, sleepAt);
  renderSleepUI();
  const menu = $('sleepMenu');
  if (menu) menu.classList.add('hidden');
  toast(sleepAt === 0 ? '已取消定时关闭' : (sleepAt < 0 ? '将在播完当前曲后暂停' : '已设 ' + min + ' 分钟后关闭'));
}
function sleepTick() {
  if (!sleepAt || sleepAt < 0) return;
  if (Date.now() >= sleepAt) {
    setSleep(0);
    try { audio.pause(); } catch (e) {}
    wantPlaying = false; save(LS.playing, false);
    toast('定时关闭已到，播放已暂停');
  } else renderSleepUI();
}
(() => {
  const btn = $('sleepBtn'), menu = $('sleepMenu');
  if (!btn || !menu) return;
  sleepAt = load(LS.sleep, 0) || 0;
  if (sleepAt > 0 && sleepAt < Date.now()) sleepAt = 0;
  save(LS.sleep, sleepAt);
  renderSleepUI();
  btn.addEventListener('click', (e) => { e.stopPropagation(); menu.classList.toggle('hidden'); renderSleepUI(); });
  document.addEventListener('click', (e) => {
    if (!menu.classList.contains('hidden') && e.target !== btn && !menu.contains(e.target)) menu.classList.add('hidden');
  });
  menu.querySelectorAll('.sm-btn').forEach(x => x.addEventListener('click', () => setSleep(Number(x.dataset.min))));
  setInterval(sleepTick, 10000);
})();
let lastEndedAt = 0;
function onEnded() {
  const now = Date.now();
  if (now - lastEndedAt < 800) return; // 防 ended 连发（结尾被反复 seek 时不再无限循环）
  lastEndedAt = now;
  if (sleepAt < 0) {
    setSleep(0);
    wantPlaying = false; savePlayback(); setPlayIcon(false);
    try { audio.pause(); } catch (e) {}
    markFreshStart(); save(LS.pos, 0);
    return;
  }
  if (repeatMode === 'one') {
    // 单曲重播：必须先声明新播放段并清掉结尾进度，
    // 否则「防归零」会把 0 秒顶回上一轮结尾 → 又 ended → 无限 play/pause 卡死
    markFreshStart();
    save(LS.posKey, trackKey(curTrack));
    save(LS.pos, 0);
    wantPlaying = true;
    save(LS.playing, true);
    try { audio.currentTime = 0; } catch (e) {}
    const p = audio.play(); if (p && p.catch) p.catch(() => {});
    return;
  }
  if (repeatMode === 'off' && !shuffleOn && qi >= queue.length - 1) {
    wantPlaying = false; savePlayback(); setPlayIcon(false);
    // ended 后 audio.paused 仍是 false，必须显式 pause()，
    // 否则播放键会误判成"正在播放"，点一下反而暂停
    try { audio.pause(); } catch (e) {}
    // 停在结尾时把进度归零：下次点「播放」才真的重播，而不是一播就 ended
    markFreshStart();
    save(LS.pos, 0);
    try { audio.currentTime = 0; } catch (e) {}
    return;
  }
  next();
}

audio.addEventListener('ended', onEnded);
audio.addEventListener('play', () => setPlayIcon(true));
audio.addEventListener('pause', () => setPlayIcon(false));
// 终极兜底：音频真正开始播放的瞬间，若"不是刚点的新歌"却从 0 秒出声，立即跳回保存进度。
// 这是最后一道防线：无论系统用什么方式掐断音频、无论前面哪条恢复路径失效，
// 只要检测到"该续播却从头"，就在这里纠正。
audio.addEventListener('playing', () => {
  if (expectFreshStart || freshWindow()) { expectFreshStart = false; return; } // 刚从头开始，正常从 0
  if (!wantPlaying || !curTrack) return;
  const saved = load(LS.posKey, '') === trackKey(curTrack) ? (load(LS.pos, 0) || 0) : 0;
  if (saved > 1500 && (audio.currentTime || 0) < 1) {
    restorePos = saved;
    resumeSeeked = false;
    seekToSavedPos();
  }
});
/* 兜底音源真实解码时长与曲目时长明显不符 → 拒绝串歌/试听片段，自动换备用音源一次 */
function checkAudioDurationMismatch() {
  const t = curTrack;
  const key = t ? trackKey(t) : '';
  if (!t || !key || !isOnlineTrack(t) || !(t.duration > 0)) return;
  if (!isFinite(audio.duration) || !(audio.duration > 0)) return;
  if (!lastAudioMeta.source || lastAudioMeta.source === 'netease') return;
  if (audio.dataset.durCheck === key) return;
  audio.dataset.durCheck = key;
  const exp = t.duration / 1000;
  if (Math.abs(audio.duration - exp) > Math.max(10, exp * 0.15) && audio.dataset.retried !== key) {
    audio.dataset.retried = key;
    toast('音源时长不符，已切换备用音源');
    markFreshStart();
    save(LS.posKey, key); save(LS.pos, 0);
    audio.src = netAudioUrl(t, audioQuality, { retry: true });
    if (wantPlaying) { const p = audio.play(); if (p && p.catch) p.catch(() => {}); }
    refreshQualityBadge(t, playToken, { retry: true });
  }
}
function onAudioDurationReady() {
  $('durTime').textContent = fmtSec(audio.duration);
  // P2-4：元数据就绪后补做用户此前在 loading 阶段的拖动，优先于断点续播
  if (pendingSeekRatio > 0 && isFinite(audio.duration) && audio.duration > 0 && audio.readyState >= 1) {
    const sec = Math.min(Math.max(pendingSeekRatio * audio.duration, 0), Math.max(0, audio.duration - 0.2));
    try { audio.currentTime = sec; resumeSeeked = true; savePlayback(); } catch (e) {}
    pendingSeekRatio = 0;
  }
  // 本地文件播放时终于拿到时长，顺手补回曲库/歌单（列表的 0:00 会自动变正常）
  if (curTrack && curTrack.type === 'local' && isFinite(audio.duration) && audio.duration > 0) {
    fillLocalDuration(curTrack.fileId, Math.round(audio.duration * 1000));
  }
  checkAudioDurationMismatch();
}
audio.addEventListener('loadedmetadata', onAudioDurationReady);
audio.addEventListener('durationchange', onAudioDurationReady);
// 播放进度/状态记忆：只存进度；"是否继续播放"由 wantPlaying（用户主动意图）决定，
// 不被系统切后台的 pause 事件误改成 false。
function savePlayback() {
  if (!curTrack) return;
  const key = trackKey(curTrack);
  // 曲目已切换：旧进度作废，从 0 重新记，并把"进度归属"改成新曲目。
  // 注意这一步要在 audio.src 赋值引发归零 timeupdate 之前完成（startTrack 里已满足）。
  if (load(LS.posKey, '') !== key) {
    lastGoodPos = 0;
    save(LS.posKey, key);
    save(LS.pos, 0);
    save(LS.playing, wantPlaying);
    return;
  }
  const t = audio.currentTime || 0;
  // 切后台被系统回收时 currentTime 会瞬间归零并触发 timeupdate，
  // 此时不能把 0 写进 LS.pos，否则回来只能从头播。用最后有效进度顶替。
  if (t > 0.3) lastGoodPos = Math.round(t * 1000);
  else if (freshWindow()) lastGoodPos = 0; // 合法的从头开始（重播/切歌），别拿旧结尾进度顶替
  const pos = t > 0.3 ? Math.round(t * 1000) : (freshWindow() ? 0 : lastGoodPos);
  save(LS.pos, pos);
  save(LS.playing, wantPlaying);
  // 关键：restorePos 必须跟着最新进度走，不能只在点播时清零。
  // 手机切后台若只是 audio 流被掐断而页面没重载，attemptResume 依赖 restorePos>0
  // 才判定"需要重建/续播"；一直是 0 就会直接从头 play()。
  if (pos > 0) restorePos = pos;
}
audio.addEventListener('timeupdate', () => {
  if (isFinite(audio.duration) && audio.duration > 0) {
    $('seek').value = Math.round(audio.currentTime / audio.duration * 1000);
  }
  $('curTime').textContent = fmtSec(audio.currentTime);
  syncLyric(audio.currentTime);
  savePlayback(); // 即使 duration 尚未就绪（云端分段流），也要保存当前进度
});
window.addEventListener('pagehide', savePlayback);
// 切回前台：同步续播（不在 setTimeout 里，避免脱离事件上下文导致 play 被拦）
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { savePlayback(); return; }
  // 切回前台：若之前是"静音卡住"，页面有过用户激活就直接解除静音
  if (!audio.paused && audio.muted) {
    const ua = navigator.userActivation;
    if (!ua || ua.hasBeenActive) audio.muted = false;
  }
  recoverPosIfRewound(); // 进度被系统归零时，先装回保存位置再续播
  attemptResume();
});
// bfcache / 页面重新显示时也尝试（有些浏览器切回只触发 pageshow 不触发 visibilitychange）
window.addEventListener('pageshow', () => { if (wantPlaying) { recoverPosIfRewound(); attemptResume(); } });
// 播放看门狗：只要"想播却在暂停"，周期性自动恢复，覆盖一切事件时序竞态/自动播放拦截/页面回收重载。
// 页面在后台时被浏览器节流，几乎不耗资源；回到前台即恢复高频检查。
setInterval(() => {
  if (document.hidden) return;
  if (!wantPlaying || !curTrack) return;
  // 静音卡住（在播但无声）：只要页面生命周期内有过用户激活就补解除静音
  if (!audio.paused && audio.muted) {
    const ua = navigator.userActivation;
    if (!ua || ua.hasBeenActive) audio.muted = false;
  }
  // 进度被系统归零但仍在播：先跳回保存位置（只做一次，靠 resumeSeeked 防重复）
  if (!audio.paused) recoverPosIfRewound();
  if (audio.paused) attemptResume();
}, 1200);
$('seek').addEventListener('input', () => {
  const ratio = Math.min(1, Math.max(0, Number($('seek').value) / 1000));
  if (isFinite(audio.duration) && audio.duration > 0) {
    audio.currentTime = ratio * audio.duration;
    resumeSeeked = true; pendingSeekRatio = 0; savePlayback();
  } else {
    pendingSeekRatio = ratio; // 音频还在加载，记住拖动位置，元数据就绪后补跳
  }
});
$('playPause').addEventListener('click', togglePlay);
$('nextBtn').addEventListener('click', next);
$('prevBtn').addEventListener('click', prev);
$('miniPlay').addEventListener('click', togglePlay);
$('miniNext').addEventListener('click', next);
$('miniRepeat').addEventListener('click', cycleRepeat);
const MODE_NAME = { off: '顺序播放（播完停止）', all: '列表循环', one: '单曲循环', shuffle: '随机播放' };
const MODE_SHORT = { off: '顺序播放', all: '列表循环', one: '单曲循环', shuffle: '随机播放' };
const MODE_ORDER = ['one', 'all', 'off', 'shuffle']; // 默认单曲，点一次换下一种
function currentMode() { return shuffleOn ? 'shuffle' : repeatMode; }
function updateRepeatUI() {
  const mode = currentMode();
  const name = MODE_SHORT[mode] || '单曲循环';
  const b = $('modeBtn');
  if (b) { b.textContent = name; b.dataset.mode = mode; }
  const m = $('miniRepeat');
  if (m) {
    m.textContent = shuffleOn ? '🔀' : (repeatMode === 'one' ? '🔂' : '🔁');
    m.classList.toggle('off', mode === 'off');
    m.title = '播放模式：' + name + '（点击切换）';
  }
}
// 循环按钮本身即开关：点一次换一种，不再弹选择界面
function cycleRepeat() {
  const next = MODE_ORDER[(MODE_ORDER.indexOf(currentMode()) + 1) % MODE_ORDER.length];
  shuffleOn = (next === 'shuffle');
  if (!shuffleOn) repeatMode = next;
  updateRepeatUI();
  toast('播放模式：' + (MODE_NAME[next] || '单曲循环'));
}
$('modeBtn').addEventListener('click', (e) => { e.stopPropagation(); cycleRepeat(); });
// 迷你条「词」按钮：打开全屏播放器并定位到当前歌词行
$('miniLyric').addEventListener('click', () => {
  openPlayer();
  setTimeout(() => {
    lastLyricIdx = -1; // 强制重新高亮+滚动到当前播放行
    syncLyric(audio.currentTime || 0);
    const box = $('lyricBox');
    if (box && !lyricLines.length) box.scrollTop = 0;
  }, 60);
});
/* ---------------- 播放条 UI ---------------- */
function updateNowUI(track) {
  const t = track.title || '未知', a = track.artist || '';
  $('miniTitle').textContent = t; $('miniArtist').textContent = a;
  $('playerTi').textContent = t; $('playerAr').textContent = a;
  const cover = track.pic ? '<img src="' + esc(track.pic) + '" alt="">' : '♪';
  $('playerCover').innerHTML = cover;
  // 没有封面图时隐藏大封面占位块，把空间让给歌词（fold 播放器里它被挤成扁蓝条很难看）
  $('playerCover').classList.toggle('hidden', !track.pic);
  $('mini').classList.remove('hidden');
  const qbar = $('qualityBar'); if (qbar) qbar.classList.add('hidden');
  const qb = $('qualityBadge'); if (qb) { qb.textContent = ''; qb.classList.add('hidden'); }
}
function setPlayIcon(playing) {
  $('miniPlay').textContent = playing ? '⏸' : '▶';
  $('playPause').textContent = playing ? '⏸' : '▶';
  if (curTrack && 'mediaSession' in navigator) navigator.mediaSession.playbackState = playing ? 'playing' : 'paused';
}
$('mini').addEventListener('click', (e) => { if (e.target.closest('button')) return; openPlayer(); });
$('playerClose').addEventListener('click', () => closePlayer());

/* ---------------- 全局返回：左右滑动 / 浏览器后退都只在 App 内逐级返回 ---------------- */
function openPlayer() { $('player').classList.remove('hidden'); }
function closePlayer() { $('player').classList.add('hidden'); }

function appBackInner() {
  // 应用内说明层（iframe）：返回先关它，绝不跳到别的页面
  const gl = $('guideLayer');
  if (gl && !gl.classList.contains('hidden')) { closeGuideLayer(); return true; }
  const hcm = $('homeCatModal');
  if (hcm && !hcm.classList.contains('hidden')) { hcClose(); return true; } // 榜单分类弹窗优先关闭
  // 音乐视频 feed 在最上层（z-index 138，盖住小说/短剧层）：返回键先退出视频，
  // 回到它下面的「免费短剧」标签或原页面，不直接把整层关掉
  if (vfOpen) { vfCloseFeed(); return true; }
  if (abIsOpen) {                       // 小说层：先关弹窗 → 回上层 → 退出，全程不跳出
    if (abKind === 'text') {            // 在线书城：最近阅读 → 分类弹窗 → 正文 → 目录 → 书城 → 退出层
      if (!$('fqRecentModal').classList.contains('hidden')) { fqCloseRecent(); return true; }
      if (txCatOpen) { txCloseCatPanel(); return true; }
      if (fqView === 'read') { fqShow('cat'); return true; }
      if (fqView === 'cat') { fqShow('mall'); return true; }
      if (!$('txToc').classList.contains('hidden')) { txHideToc(); return true; }
      if (!$('txReader').classList.contains('hidden')) { txCloseReader(); return true; }
      /* 12-03 防跳出：在线书城是文字面板最底一级，横滑/系统返回到这里就停住，
         不再 abClose 退穿小说层（主动退出靠顶部 ✕ 按钮），避免连续手势把站点退穿。 */
      return true;
    }
    if (!$('abCatModal').classList.contains('hidden')) { abCloseCatPanel(); return true; }
    if (!$('abResumeModal').classList.contains('hidden')) { abCloseResumeModal(); return true; }
    if (!$('abPlayerView').classList.contains('hidden')) { abShowPlayer(false); return true; }
    abClose(); return true;
  }
  // 完整分类表独立页：片单 → 分类表 → 关闭独立页，逐级返回，绝不跳出站点
  if ($('mvCatalogLayer') && !$('mvCatalogLayer').classList.contains('hidden')) {
    if (!$('mvcatListPane').classList.contains('hidden')) { mvcBackHome(); return true; }
    mvcClose(); return true;
  }
  // 免费短剧：先关弹窗 → 回播放页 → 剧单 → 退出，全程不跳出
  if (!$('dramaLayer').classList.contains('hidden')) {
    if (!$('moviePlayer').classList.contains('hidden')) { mpClosePlayer(); return true; } // 电影播放页先关
    if (!$('drCatModal').classList.contains('hidden')) { drCloseCatPanel(); return true; }
    if (!$('drResumeModal').classList.contains('hidden')) { drCloseResumeModal(); return true; }
    if (!$('drPlayerView').classList.contains('hidden')) { drSaveNow(); drShowPlayer(false); return true; }
    drClose(); return true;
  }
  if (!$('lyricAdjust').classList.contains('hidden')) { toggleLyricAdjust(false); return true; }
  if (!$('lyricMask').classList.contains('hidden')) { closeLyricFinder(); return true; }
  if (!$('player').classList.contains('hidden')) { closePlayer(); return true; }
  if (!sheetMask.classList.contains('hidden')) { closeSheet(); return true; }
  if (!suggestBox.classList.contains('hidden')) { hideSuggest(); return true; }
  if (viewStack.length) { const prev = viewStack.pop(); switchTab(prev, true, true); return true; }
  return false; // 已在首页，无上一级：不跳出站点
}
function appBack() {
  return appBackInner();
}

// 历史守卫：进页面压 3 条；系统返回 / 边缘后退触发 popstate 时立刻补回，
// 让返回键永远消耗在应用内部（关弹层 → 回上一级 TAB → 停在首页），绝不离开播放器。
let guardCount = 0;
let guardExpectedLen = 0;
function armGuard(n) {
  for (let i = 0; i < n; i++) history.pushState({ pkmGuard: ++guardCount }, '');
  guardExpectedLen = history.length;
}
armGuard(3);
/* 浏览器在后台可能静默消耗历史条目（原生横滑导航有时不走 popstate），
   切回前台若发现栈比应有深度浅就立刻补回，避免下一次返回直接跳出站点。
   guardExpectedLen 由每次 armGuard 同步更新，不受「进站时 history 已有几条」影响。 */
function guardEnsure() {
  try {
    if (history.length < guardExpectedLen) armGuard(guardExpectedLen - history.length);
  } catch (e) {}
}
window.addEventListener('popstate', () => {
  /* 12-03 二次修正：上一版「小说层内一律只 armGuard(1) 不 appBack」在真机彻底失败 ——
     真机横滑常被浏览器拆成多次 popstate，每次只 pushState 挡不住指针连续后退，
     结果「一级都不返回、直接跳出网站」。改回逐级 appBack 恢复「能返回目录」的手感；
     防跳出改在 appBackInner 的书城首页 fqView==='mall' 处拦住 abClose：
     最多退到书城首页，不再退出小说层、更不会退穿站点。 */
  const acted = appBack();
  armGuard(acted ? 1 : 2);      // 消耗 1 条补 1~2 条，栈永远不会见底
});
// 从浏览器返回缓存恢复时（iOS/Android 常见），重新补守卫
window.addEventListener('pageshow', (e) => {
  if (e.persisted) armGuard(3);
  guardEnsure();
});
// 切出 App 再回来：普通 visibilitychange 不触发 pageshow，也要检查栈深
document.addEventListener('visibilitychange', () => { if (!document.hidden) guardEnsure(); });

// 全局左右滑动返回：单指、水平位移 >60px 才生效
// 额外重点拦截屏幕左右边缘滑动：直接 preventDefault，压制浏览器原生「边缘后退」导航
let backSw = { x: 0, y: 0, lock: null, valid: false, edge: false, noBack: false, skipPrevent: false };
document.addEventListener('touchstart', (e) => {
  if (e.touches.length !== 1) return;
  const x = e.touches[0].clientX;
  backSw.edge = x <= 34 || x >= window.innerWidth - 34;
  /* 12-02 根治「横滑跳出网站」：旧判定只保护 fqView==='read'（阅读页），
     书城首页 mall / 目录页 cat / 分类弹窗 / 最近阅读弹窗全部裸奔 —— 这是问题
     反复出现的根因（11-23 v30~v32、12-01 v138/v139 三轮都只在阅读页打补丁）。
     现在改为：只要「在线书城层」开着（小说层 + 文字面板 + 书城容器三者都可见），
     整个层内横滑一律不触发应用内返回。有声标签下 txPane 是 hidden，不受影响。
     用 DOM 可见性而非 e.target.closest，避免切出再回后落点变化导致命中失效。 */
  const inFqLayer = (() => {
    const layer = $('audioBookLayer'), pane = $('txPane'), online = $('txOnline');
    return !!(layer && !layer.classList.contains('hidden') &&
              pane && !pane.classList.contains('hidden') &&
              online && !online.classList.contains('hidden'));
  })();
  backSw.noBack = inFqLayer || !!e.target.closest('#fqReadView, [data-no-back]');
  /* 这些目标需要浏览器自己处理横向手势（拖进度条 / 横滑标签栏 / 短剧手势层 / 输入框选词），
     不在此处 preventDefault。绝不能把 noBack=true 当成「也不 preventDefault」——
     那等于把阅读页与书城层的浏览器原生横滑返回完全放行，正是修了仍跳出的关键漏洞。 */
  backSw.skipPrevent = !!e.target.closest(
    'input, textarea, select, .controls, .fq-tabs, .ab-topicbar, .chart-tabs, .hc-tabs, .dr-ep-ranges, #drGesture');
  backSw.valid = !backSw.noBack && !e.target.closest('input, textarea, select, button, .controls');
  backSw.x = x; backSw.y = e.touches[0].clientY; backSw.lock = null;
}, { passive: true });
document.addEventListener('touchmove', (e) => {
  if (e.touches.length !== 1) return;
  const dx = e.touches[0].clientX - backSw.x, dy = e.touches[0].clientY - backSw.y;
  if (backSw.lock === null && (Math.abs(dx) > 10 || Math.abs(dy) > 10)) {
    backSw.lock = Math.abs(dx) > Math.abs(dy) * 1.3 ? 'h' : 'v';
  }
  /* 横向主导的滑动一律拦住浏览器原生「横滑返回 / overscroll 历史导航」，
     与 backSw.valid / noBack 无关。旧代码在 !valid 时直接 return，而 noBack=true
     会让 valid=false —— 等于放行原生手势，这是阅读页修了仍跳出的直接原因。 */
  if (backSw.lock === 'h' && !backSw.skipPrevent && e.cancelable) e.preventDefault();
  // 边缘起手：无论是不是可横滚控件，都强制拦（手机浏览器原生后退主要从边缘触发）
  if (backSw.edge && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) {
    if (e.cancelable) e.preventDefault();
    backSw.lock = 'h';
  }
}, { passive: false });
document.addEventListener('touchend', (e) => {
  if (backSw.lock === 'h' && Math.abs(e.changedTouches[0].clientX - backSw.x) > 60 && !backSw.noBack && (backSw.valid || backSw.edge)) appBack();
  backSw.lock = null; backSw.valid = false; backSw.edge = false; backSw.noBack = false; backSw.skipPrevent = false;
}, { passive: true });

/* ---------------- 歌词 ---------------- */
let lyricLines = [];
let curLyricTrack = null;          // 当前歌词所属的曲目（手动绑定时用）
function lyricKey(t) {
  if (!t) return '';
  const id = t.key || t.id || t.fileId || '';
  return (t.type || '') + '|' + id + '|' + (t.title || '');
}
function cacheLyricGet(key) {
  try { return (load(LS.lyricCache, {})[key]) || ''; } catch (e) { return ''; }
}
function cacheLyricSet(key, lrc) {
  try {
    const all = load(LS.lyricCache, {});
    if (lrc) all[key] = lrc; else delete all[key];
    save(LS.lyricCache, all);
  } catch (e) { /* 容量超限时静默 */ }
}
async function loadLyric(track) {
  lyricLines = [];
  curLyricTrack = track;
  if (!track) { renderLyric(0); return; }
  const key = lyricKey(track);
  lyricOffset = getLyricOffset(key);   // 载入这首曲目的对齐偏移
  // 1) 手动绑定的优先（存的是歌词原文）
  const bind = load(LS.lyricBind, {});
  const bound = bind[key];
  if (bound && bound.lrc) {
    lyricLines = parseLRC(bound.lrc); renderLyric(audio.currentTime || 0); return;
  }
  // 2) 自动匹配缓存（本次会话之后不再重复请求）
  const cached = cacheLyricGet(key);
  if (cached) { lyricLines = parseLRC(cached); renderLyric(audio.currentTime || 0); return; }
  // 3) 在线曲目：用搜索来源的 song id 直接取歌词
  const netTypes = ['netease', 'kugou', 'qq', 'kuwo'];
  if (netTypes.includes(track.type) && track.id) {
    try {
      const r = await fetch(api('/api/lyric?id=' + encodeURIComponent(track.id)));
      const j = await r.json();
      const lrc = j.lyric || '';
      if (lyricKey(curLyricTrack) !== key) return;   // 已切歌，丢弃过期结果
      if (lrc) cacheLyricSet(key, lrc);
      lyricLines = parseLRC(lrc);
    } catch (e) { /*  networks */ }
    renderLyric(audio.currentTime || 0); return;
  }
  // 4) 本地 / 云端上传歌曲：按歌名 + 时长自动匹配（服务端严格核对，避免串版本）
  //    用户手动清除过的曲目不再自动匹配回来，避免"改不动"
  const skip = load(LS.lyricSkip, {});
  if (!skip[key] && (track.type === 'local' || track.type === 'cloud') && track.title) {
    try {
      const q = '/api/lyric-match?title=' + encodeURIComponent(track.title) +
        '&artist=' + encodeURIComponent(track.artist || '') +
        '&duration=' + encodeURIComponent(track.duration || 0);
      const r = await fetch(api(q));
      const j = await r.json();
      if (lyricKey(curLyricTrack) !== key) return;   // 已切歌，丢弃过期结果
      if (j.matched && j.lyric) {
        cacheLyricSet(key, j.lyric);
        lyricLines = parseLRC(j.lyric);
      }
    } catch (e) { /* 匹配失败走无歌词入口 */ }
  }
  renderLyric(audio.currentTime || 0);
}
function parseLRC(text) {
  const out = [], tagRe = /\[(\d{1,2}):(\d{1,2})(?:[.:](\d{1,3}))?\]/g;
  String(text).split(/\r?\n/).forEach(line => {
    const tags = []; let m; tagRe.lastIndex = 0;
    while ((m = tagRe.exec(line))) {
      const t = parseInt(m[1], 10) * 60 + parseInt(m[2], 10) + (m[3] ? parseInt(m[3].padEnd(3, '0')) / 1000 : 0);
      tags.push(t);
    }
    const txt = line.replace(tagRe, '').trim();
    if (tags.length && txt) tags.forEach(t => out.push({ t, text: txt }));
  });
  out.sort((a, b) => a.t - b.t);
  return out;
}
let lastLyricIdx = -1;
/* 歌词时间偏移：正数=歌词延后（晚出现），负数=歌词提前。按曲目独立保存，单位秒。 */
let lyricOffset = 0;
function getLyricOffset(key) { const v = parseFloat((load(LS.lyricOffset, {})[key])); return isFinite(v) ? Math.max(-120, Math.min(120, v)) : 0; }
function setLyricOffset(key, sec) {
  const all = load(LS.lyricOffset, {});
  sec = Math.max(-120, Math.min(120, Math.round(sec * 2) / 2));
  if (sec === 0) delete all[key]; else all[key] = sec;
  save(LS.lyricOffset, all);
}
function updateLyricAdjustUI() {
  const el = $('lyricAdjust'); if (!el) return;
  $('lyricOffset').value = lyricOffset;
  $('lyricOffsetVal').textContent = (lyricOffset > 0 ? '+' : '') + lyricOffset + 's';
  // 只在功能区已展开时，按当前曲目有无歌词切换控件 / 提示
  if (!el.classList.contains('hidden')) {
    const hasLyric = !!lyricLines.length;
    el.classList.toggle('hidden', !hasLyric);
    $('lyricAlignEmpty').classList.toggle('hidden', hasLyric);
  }
}
// 歌词对齐：就在播放页底部原地向右侧展开，不弹独立界面、不遮歌词
function toggleLyricAdjust(force) {
  const el = $('lyricAdjust'); if (!el) return;
  const open = typeof force === 'boolean' ? force : el.classList.contains('hidden');
  const hasLyric = !!lyricLines.length;
  el.classList.toggle('hidden', !open || !hasLyric);
  $('lyricAlignEmpty').classList.toggle('hidden', !open || hasLyric);
  $('lyricAlignBtn').classList.toggle('on', open);
  if (!el.classList.contains('hidden')) { el.style.animation = 'none'; void el.offsetWidth; el.style.animation = ''; }
}
$('lyricAlignBtn').addEventListener('click', (e) => { e.stopPropagation(); toggleLyricAdjust(); });
$('lyricAlignClose').addEventListener('click', (e) => { e.stopPropagation(); toggleLyricAdjust(false); });
function applyLyricOffset(sec, persist) {
  lyricOffset = Math.max(-120, Math.min(120, Math.round(sec * 2) / 2));
  if (persist && curLyricTrack) setLyricOffset(lyricKey(curLyricTrack), lyricOffset);
  updateLyricAdjustUI();
  lastLyricIdx = -1;                 // 强制按新偏移重新高亮
  syncLyric(audio.currentTime || 0);
}
function renderLyric(cur) {
  const box = $('lyricBox');
  if (!lyricLines.length) {
    box.innerHTML = '<div class="lyric-empty"><div>暂无歌词</div><button id="lyricFindBtn" class="lyric-find">点此手动找歌词</button></div>';
    const btn = $('lyricFindBtn');
    if (btn) btn.addEventListener('click', (e) => { e.stopPropagation(); openLyricFinder(); });
    lastLyricIdx = -1; updateLyricAdjustUI(); return;
  }
  box.innerHTML = lyricLines.map((l, i) => '<div class="ln" data-i="' + i + '">' + esc(l.text) + '</div>').join('');
  box.querySelectorAll('.ln').forEach(el => el.addEventListener('click', () => {
    // 歌词行时间 + 偏移 = 实际音频时间（偏移正=歌词晚显示，所以点它要往后跳）
    audio.currentTime = Math.max(0, lyricLines[el.dataset.i].t + lyricOffset);
  }));
  updateLyricAdjustUI();
  syncLyric(cur || 0);
}
function syncLyric(cur) {
  if (!lyricLines.length) return;
  const at = (cur || 0) - lyricOffset;   // 偏移正=歌词延后：当前时间要减掉偏移再比对歌词时间
  let idx = -1;
  for (let i = 0; i < lyricLines.length; i++) { if (lyricLines[i].t <= at) idx = i; else break; }
  if (idx === lastLyricIdx) return;
  lastLyricIdx = idx;
  const box = $('lyricBox');
  box.querySelectorAll('.ln').forEach((el, i) => el.classList.toggle('active', i === idx));
  const active = box.querySelector('.ln.active');
  if (active) active.scrollIntoView({ block: 'center', behavior: 'smooth' });
}
/* 控件事件：滑块 / ±按钮 / 复位 */
$('lyricOffset').addEventListener('input', (e) => applyLyricOffset(parseFloat(e.target.value) || 0, true));
$('lyricMinus').addEventListener('click', (e) => { e.stopPropagation(); applyLyricOffset(lyricOffset - 0.5, true); });
$('lyricPlus').addEventListener('click', (e) => { e.stopPropagation(); applyLyricOffset(lyricOffset + 0.5, true); });
$('lyricOffsetReset').addEventListener('click', (e) => { e.stopPropagation(); applyLyricOffset(0, true); toast('歌词对齐已复位'); });

/* ---- 手动找歌词：搜索网易云曲目，选中即按当前曲目 key 绑定歌词 ---- */
$('lyricChangeBtn').addEventListener('click', (e) => { e.stopPropagation(); openLyricFinder(); });
let lyricSearchResults = [];
function openLyricFinder() {
  if (!curLyricTrack) { toast('请先播放一首歌'); return; }
  $('lyricMask').classList.remove('hidden');
  $('lyricQ').value = curLyricTrack.title || '';
  const key = lyricKey(curLyricTrack);
  const bind = load(LS.lyricBind, {})[key];
  // 自动匹配的歌词（缓存）也允许清除，否则"之前匹配的改不动"
  const hasLyric = !!(bind && bind.lrc) || !!cacheLyricGet(key);
  $('lyricUnbind').textContent = (bind && bind.lrc) ? '清除绑定' : '清除歌词';
  $('lyricUnbind').classList.toggle('hidden', !hasLyric);
  $('lyricResults').innerHTML = '<div class="loading">点「搜索」找歌词…</div>';
  if (curLyricTrack.title) doLyricSearch(curLyricTrack.title);
}
function closeLyricFinder() { $('lyricMask').classList.add('hidden'); }
async function doLyricSearch(q) {
  q = String(q || '').trim();
  if (!q) { toast('请输入歌名'); return; }
  const box = $('lyricResults');
  box.innerHTML = '<div class="loading">搜索中…</div>';
  try {
    const r = await fetch(api('/api/search?q=' + encodeURIComponent(q) + '&limit=8&source=netease'));
    let list = await r.json();
    if (!Array.isArray(list)) list = list.songs || [];
    lyricSearchResults = list;
    if (!list.length) { box.innerHTML = '<div class="empty">没搜到，换个歌名试试</div>'; return; }
    box.innerHTML = list.map((s, i) =>
      '<div class="lyric-result" data-i="' + i + '"><div class="t">' + esc(s.title) + '</div>' +
      '<div class="a">' + esc(s.artist || '') + (s.duration ? ' · ' + fmtDur(s.duration) : '') + '</div></div>').join('');
    box.querySelectorAll('.lyric-result').forEach(el => el.addEventListener('click', () => bindLyricResult(lyricSearchResults[Number(el.dataset.i)])));
  } catch (e) { box.innerHTML = '<div class="empty">搜索失败：' + esc(e.message || '') + '</div>'; }
}
async function bindLyricResult(song) {
  if (!song || !song.id || !curLyricTrack) return;
  toast('正在取歌词…');
  try {
    const r = await fetch(api('/api/lyric?id=' + encodeURIComponent(song.id)));
    const j = await r.json();
    const lrc = j.lyric || '';
    if (!lrc.trim()) { toast('这条没有歌词，换一条试试'); return; }
    const key = lyricKey(curLyricTrack);
    const bind = load(LS.lyricBind, {});
    bind[key] = { lrc: lrc, song: { id: song.id, title: song.title, artist: song.artist } };
    save(LS.lyricBind, bind);
    const skip = load(LS.lyricSkip, {}); delete skip[key]; save(LS.lyricSkip, skip);
    lyricLines = parseLRC(lrc);
    renderLyric(audio.currentTime || 0);
    closeLyricFinder(); toast('已绑定歌词：' + (song.title || ''));
  } catch (e) { toast('绑定失败：' + (e.message || '')); }
}
$('lyricGo').addEventListener('click', () => doLyricSearch($('lyricQ').value));
$('lyricQ').addEventListener('keydown', (e) => { if (e.key === 'Enter') doLyricSearch($('lyricQ').value); });
$('lyricCancel').addEventListener('click', closeLyricFinder);
$('lyricUnbind').addEventListener('click', () => {
  if (!curLyricTrack) return;
  const key = lyricKey(curLyricTrack);
  const bind = load(LS.lyricBind, {}); delete bind[key]; save(LS.lyricBind, bind);
  cacheLyricSet(key, '');
  // 标记不再自动匹配：否则清掉后重新加载又会匹配回同一份，看起来像"改不动"
  const skip = load(LS.lyricSkip, {}); skip[key] = 1; save(LS.lyricSkip, skip);
  $('lyricUnbind').classList.add('hidden');
  closeLyricFinder();
  loadLyric(curLyricTrack); toast('已清除歌词，可重新手动找');
});

/* ---------------- Media Session（锁屏控制） ---------------- */
function setupMediaSession(track) {
  if (!('mediaSession' in navigator)) return;
  try {
    navigator.mediaSession.metadata = new MediaMetadata({
      title: track.title || '未知', artist: track.artist || '', album: track.album || '',
      artwork: track.pic ? [{ src: track.pic, sizes: '512x512', type: 'image/jpeg' }] : []
    });
    navigator.mediaSession.setActionHandler('play', () => audio.play());
    navigator.mediaSession.setActionHandler('pause', () => audio.pause());
    navigator.mediaSession.setActionHandler('nexttrack', () => next());
    navigator.mediaSession.setActionHandler('previoustrack', () => prev());
    try { navigator.mediaSession.setActionHandler('seekto', (d) => { if (d.seekTime) audio.currentTime = d.seekTime; }); } catch (e) {}
  } catch (e) {}
}

/* ---------------- 设置 ---------------- */
// 搜索音源：点一下即切换并保存，auto=网易云优先自动降级
function renderSourceGrid() {
  document.querySelectorAll('#srcGrid .src-btn').forEach(b => {
    b.classList.toggle('on', b.dataset.src === searchSource);
  });
}
function applySource(src) {
  searchSource = String(src || 'auto');
  save(LS.source, searchSource);
  renderSourceGrid();
  const name = SRC_LABEL[searchSource] || searchSource;
  toast(searchSource === 'auto' ? '已切换：自动（网易云优先）' : '已切换音源：' + name);
  const q = $('searchInput').value.trim();
  if (q) doSearch(q);                  // 有搜索词就立即按新音源重搜
}
document.querySelectorAll('#srcGrid .src-btn').forEach(b => {
  b.addEventListener('click', () => applySource(b.dataset.src));
});
// 播放音质档位：设置页和播放页共用同一状态，点一下立即对当前在线歌生效
function renderQualityGrid() {
  document.querySelectorAll('#qualityGrid .q-btn').forEach(b => {
    b.classList.toggle('on', b.dataset.level === audioQuality);
  });
  renderQualityBarSelection();
}
function applyQuality(lv) {
  audioQuality = normQ(lv);
  save(LS.quality, audioQuality);
  renderQualityGrid();
  const label = QUALITY_LABEL[audioQuality] || audioQuality;
  if (isOnlineTrack(curTrack) && audio) {
    const pos = audio.currentTime || 0;
    const wasPlaying = !audio.paused;
    const token = ++playToken;
    audio.pause();
    audio.src = netAudioUrl(curTrack);
    audio.load();
    const restore = () => {
      if (token !== playToken) return;
      try { if (pos > 0) audio.currentTime = pos; } catch (e) {}
      if (wasPlaying) { const p = audio.play(); if (p && p.catch) p.catch(() => {}); }
      refreshQualityBadge(curTrack, token);
    };
    audio.addEventListener('loadedmetadata', restore, { once: true });
    setTimeout(() => { if (token === playToken && !audio.readyState) restore(); }, 1500);
    toast('音质已切换：' + label + '（当前歌曲已重新加载）');
  } else {
    toast('音质已切换：' + label + '（下次播放在线歌曲生效）');
  }
}
document.querySelectorAll('#qualityGrid .q-btn').forEach(b => {
  b.addEventListener('click', () => applyQuality(b.dataset.level));
});
document.querySelectorAll('#qualityBar .qb-btn').forEach(b => {
  b.addEventListener('click', () => applyQuality(b.dataset.level));
});
renderQualityGrid();
// 常用代理地址：默认给几个候选，用户保存的地址会自动进列表，可增删、点选即填入
let apiList = load(LS.apiList, null);
if (!Array.isArray(apiList)) {
  apiList = [''];
  save(LS.apiList, apiList);
}
function renderApiPresets() {
  const box = $('apiPresets');
  if (!box) return;
  box.innerHTML = '';
  apiList.forEach((addr, i) => {
    const row = document.createElement('div'); row.className = 'api-item';
    const label = addr ? addr.replace(/^https?:\/\//, '') : '当前站点（默认）';
    const active = addr === (apiBase || '');
    row.innerHTML = '<span class="nm' + (active ? ' active' : '') + '">' + esc(label) + '</span>' +
      '<button class="del" title="移除" data-i="' + i + '">✕</button>';
    row.querySelector('.nm').addEventListener('click', () => { $('apiInput').value = addr; });
    row.querySelector('.del').addEventListener('click', (e) => {
      e.stopPropagation();
      apiList.splice(i, 1); save(LS.apiList, apiList); renderApiPresets();
    });
    box.appendChild(row);
  });
  const add = document.createElement('div'); add.className = 'api-item add';
  add.innerHTML = '<span class="nm">＋ 添加代理地址…</span>';
  add.addEventListener('click', () => {
    const v = prompt('输入代理接口地址（部署了本播放器接口的站点域名，不带 /api 后缀）：', 'https://');
    if (!v) return;
    const clean = v.trim().replace(/\/+$/, '');
    if (apiList.indexOf(clean) < 0) { apiList.push(clean); save(LS.apiList, apiList); renderApiPresets(); }
    $('apiInput').value = clean;
  });
  box.appendChild(add);
}
/* 搜索框 ▾：音源 + 接口代理快切（与设置页共用 searchSource / apiBase） */
function closeProxyQuick() {
  $('proxyQuickMenu').classList.add('hidden');
  $('proxyQuickBtn').classList.remove('on');
}
const PQ_SOURCES = ['netease', 'kugou', 'qq', 'kuwo'];
function renderProxyQuick() {
  const box = $('proxyQuickMenu');
  if (!box) return;
  const cur = apiBase || '';
  const short = a => (a ? a.replace(/^https?:\/\//, '') : '当前站点（默认）');
  const srcName = searchSource === 'auto' ? '自动' : (SRC_LABEL[searchSource] || searchSource);
  let h = '<div class="pq-head"><span>快速切换</span><span>当前音源：' + esc(srcName) + '</span></div>';
  h += '<div class="pq-sec-head"><span>搜索音源</span>' +
       '<button class="pq-auto" id="pqAuto" type="button">↺ 自动</button></div>';
  h += '<div class="pq-src-grid">';
  PQ_SOURCES.forEach(s => {
    h += '<button class="pq-src-btn' + (s === searchSource ? ' on' : '') +
         '" data-src="' + s + '" type="button">' + SRC_LABEL[s] + '</button>';
  });
  h += '</div>';
  h += '<div class="pq-sec-head"><span>接口代理</span><span>' +
       esc(cur ? short(cur) : '本站默认') + '</span></div>';
  apiList.forEach((addr, i) => {
    const on = addr === cur;
    h += '<div class="pq-item' + (on ? ' on' : '') + '" data-i="' + i + '">' +
         '<span class="nm">' + esc(short(addr)) + '</span>' +
         '<span class="ck">' + (on ? '✓' : '') + '</span></div>';
  });
  h += '<div class="pq-add" id="pqAdd">＋ 添加代理地址…</div>';
  box.innerHTML = h;
  box.classList.remove('hidden');
  hideSuggest();                       // 别和搜索联想弹层叠在一起
  box.querySelectorAll('.pq-src-btn').forEach(el => el.addEventListener('click', () => {
    applySource(el.dataset.src);
    closeProxyQuick();
  }));
  $('pqAuto').addEventListener('click', (e) => {
    e.stopPropagation();
    applySource('auto');
    closeProxyQuick();
  });
  box.querySelectorAll('.pq-item').forEach(el => el.addEventListener('click', () => {
    applyProxy(apiList[Number(el.dataset.i)] || '');
  }));
  $('pqAdd').addEventListener('click', () => {
    const v = prompt('输入代理接口地址（部署了本播放器接口的站点域名，不带 /api 后缀）：', 'https://');
    if (!v) return;
    const clean = v.trim().replace(/\/+$/, '');
    if (!clean) return;
    if (apiList.indexOf(clean) < 0) { apiList.push(clean); save(LS.apiList, apiList); renderApiPresets(); }
    applyProxy(clean);
  });
}
function applyProxy(addr) {
  const v = String(addr || '').trim().replace(/\/+$/, '');
  apiBase = v;
  save(LS.api, apiBase);
  if (v && apiList.indexOf(v) < 0) { apiList.push(v); save(LS.apiList, apiList); }
  renderApiPresets();
  if ($('apiInput')) $('apiInput').value = apiBase;
  closeProxyQuick();
  toast(v ? '已切换接口：' + v.replace(/^https?:\/\//, '') : '已恢复本站接口');
  const q = $('searchInput').value.trim();
  if (q) doSearch(q);                  // 搜索失效后切代理，立即用新接口重试
}
$('proxyQuickBtn').addEventListener('click', (e) => {
  e.stopPropagation();
  const m = $('proxyQuickMenu');
  const open = m.classList.contains('hidden');
  if (open) renderProxyQuick(); else closeProxyQuick();
  $('proxyQuickBtn').classList.toggle('on', open);
});
document.addEventListener('click', (e) => {
  const m = $('proxyQuickMenu');
  if (!m || m.classList.contains('hidden')) return;
  if (!e.target.closest('#proxyQuickMenu') && !e.target.closest('#proxyQuickBtn')) closeProxyQuick();
});
function switchSettingsTab(tab) {
  document.querySelectorAll('.set-tab').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
  if (tab === 'cloud') loadCloudUsageOnly();
  $('setCloud').classList.toggle('hidden', tab !== 'cloud');
  $('setLocal').classList.toggle('hidden', tab !== 'local');
  $('setBase').classList.toggle('hidden', tab !== 'base');
  $('setApp').classList.toggle('hidden', tab !== 'app');
  $('settingsSave').classList.toggle('hidden', tab !== 'base');
}
let settingsSubTab = 'base';
function initSettingsPage() {
  $('apiInput').value = apiBase || '';
  renderSourceGrid(); renderApiPresets();
  switchSettingsTab(settingsSubTab);
}
document.querySelectorAll('.set-tab').forEach(b => b.addEventListener('click', () => {
  settingsSubTab = b.dataset.tab;
  switchSettingsTab(settingsSubTab);
}));
// 云端歌曲页的「⬆ 上传云端」：直达设置页并停在云端面板
$('cloudMiniUpload').addEventListener('click', () => {
  settingsSubTab = 'cloud';
  switchTab('settings');
});
$('settingsSave').addEventListener('click', () => {
  let v = ($('apiInput').value || '').trim().replace(/\/+$/, '');
  apiBase = v; save(LS.api, apiBase);
  if (apiList.indexOf(v) < 0) { apiList.push(v); save(LS.apiList, apiList); }
  toast(v ? '已设置接口：' + v : '已恢复为当前站点接口');
});

/* ---------------- Service Worker（含自动更新） ---------------- */
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  window.addEventListener('load', () => {
    try {
      const reg = navigator.serviceWorker.register('sw.js');
      reg.then(r => {
        r.addEventListener('updatefound', () => {
          const nw = r.installing;
          nw.addEventListener('statechange', () => {
            // 新版本就绪：只有当没有在播曲目时才自动刷新，避免切后台回来/恢复播放时被强制刷新打断
            if (nw.state === 'installed' && navigator.serviceWorker.controller && !curTrack) {
              location.reload();
            }
          });
        });
      }).catch(() => {});
    } catch (e) {}
  });
}

/* ---------------- 初始化 ---------------- */
renderLocal();
renderPlaylists();
updateRepeatUI();
updateCloudAuthUI();

// 恢复上次所在页面（默认云端）
(function restoreTab() {
  const t = load(LS.tab, 'cloud');
  // 曾在设置页离开时 t='settings'，旧白名单漏了它导致 switchTab 不执行、云端列表空白。
  // 小说/视频层状态现在也会写回 LS.tab，这里必须允许恢复，否则切出重载会被弹回旧常规页。
  if (LAYER_TABS[t]) {
    // 层的状态变量（abIsOpen / abKind 等）在本文件后半段才声明，
    // 这里直接 switchTab 会撞 TDZ（Cannot access 'abIsOpen' before initialization），
    // 必须等整份脚本执行完再恢复；先恢复层底下的常规页，避免关层后空白。
    setTimeout(() => {
      const base = load('mp_layer_from', 'search');
      switchTab(VIEWS.indexOf(base) >= 0 ? base : 'search', false);
      switchTab(t, false);
    }, 0);
  } else {
    switchTab(VIEWS.indexOf(t) >= 0 ? t : 'cloud', false);
  }
})();
// 后台自动补救旧的 0:00 本地时长（不打断当前页面）
setTimeout(() => repairLocalDurations(), 1500);

// ===== 续播引擎：音频就绪各阶段 + 首次加载，统一触发续播 =====
// 监听 registered once；具体函数定义在播放引擎顶部
audio.addEventListener('loadedmetadata', () => { seekToSavedPos(); if (wantPlaying) attemptResume(); });
audio.addEventListener('canplay', () => { if (wantPlaying) attemptResume(); });

(async function restorePlayback() {
  // 好友点分享链接进来：放分享曲目，跳过"恢复上次播放"避免把歌顶掉
  if (handleShareOpen()) return;
  try {
    if (!queue.length || qi < 0 || qi >= queue.length) return;
    const track = queue[qi];
    // 只有进度确实属于当前曲目才续播；老版本没有 posKey，按旧数据兼容处理
    const savedKey = load(LS.posKey, null);
    restorePos = (savedKey === null || savedKey === trackKey(track)) ? (load(LS.pos, 0) || 0) : 0;
    lastGoodPos = restorePos;
    if (track.type === 'local') {
      const file = await idbGet(track.fileId);
      if (!file) return; // 本地文件已丢失，不主动恢复
    }
    resumeSeeked = false;
    await startTrack(track, false); // 装载曲目但不自动播
    if (wantPlaying) {
      armResumeGestures();
      seekToSavedPos();
      attemptResume(); // 立即尝试；失败则由 loadedmetadata/canplay/手势兜底
    } else {
      try { audio.pause(); } catch (e) {}
    }
  } catch (e) { /* 恢复失败不影响页面使用 */ }
})();

/* 听书：上次「正在听」时被系统回收 / 切后台后重载，自动回到听书页续播。
   延迟一点等音乐播放器初始化完再接管，避免两个声音同时响。 */
setTimeout(() => { try { abAutoRestore(); } catch (e) {} }, 900);

/* ---------------- 访客统计（在线 / 累计） ----------------
   每个设备一个稳定随机 ID 存本地；打开/切前台上报心跳，定时刷新顶栏数字。
   后端以 3 分钟内有心跳算在线。失败静默，不影响播放器。 */
const LS_VISITOR = 'mp_visitor_id';
/* 顶栏数字一律显示云函数返回的真实统计（在线 = 3 分钟内有心跳的设备数，累计 = 历史去重设备数），
   不再加任何展示底数。 */
function visitorId() {
  let id = load(LS_VISITOR, '');
  if (!id || !/^[a-zA-Z0-9_-]{6,64}$/.test(id)) {
    const buf = new Uint8Array(12);
    if (globalThis.crypto && crypto.getRandomValues) crypto.getRandomValues(buf);
    else for (let i = 0; i < buf.length; i++) buf[i] = Math.floor(Math.random() * 256);
    id = Array.from(buf, b => b.toString(16).padStart(2, '0')).join('');
    save(LS_VISITOR, id);
  }
  return id;
}
let statsBusy = false;
async function refreshStats(ping) {
  const pill = $('statsPill');
  if (!pill) return;
  if (statsBusy) return;
  statsBusy = true;
  try {
    const opt = ping
      ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: visitorId() }) }
      : undefined;
    const r = await fetch(api('/api/stats'), opt);
    const d = await r.json();
    if (d && typeof d.online === 'number') {
      $('statsOnline').textContent = d.online;
      $('statsTotal').textContent = d.total;
      pill.classList.remove('hidden');
    }
  } catch (e) { /* 统计失败不影响使用，胶囊保持隐藏 */ }
  finally { statsBusy = false; }
}
refreshStats(true);                                   // 首次打开：上报 + 显示
setInterval(() => { if (!document.hidden) refreshStats(true); }, 60000); // 每分钟心跳
document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshStats(true); }); // 切回前台

/* ---------------- 应用内图文说明层：不新开标签、不离开播放器 ---------------- */
function openGuideLayer() {
  const gl = $('guideLayer');
  if (!gl) return;
  $('guideFrame').src = 'guide.html';
  gl.classList.remove('hidden');
}
function closeGuideLayer() {
  const gl = $('guideLayer');
  if (!gl) return;
  gl.classList.add('hidden');
  $('guideFrame').src = 'about:blank';
}
$('guideOpenBtn').addEventListener('click', (e) => { e.preventDefault(); openGuideLayer(); });
$('guideClose').addEventListener('click', (e) => { e.preventDefault(); closeGuideLayer(); });

// 兜底：页面里任何「新标签 / 外部链接」点击都留在应用内，不跳出去
document.addEventListener('click', (e) => {
  const a = e.target && e.target.closest && e.target.closest('a[href]');
  if (!a) return;
  const href = a.getAttribute('href') || '';
  if (/^https?:\/\//i.test(href)) {
    try {
      if (new URL(href, location.href).origin !== location.origin) { e.preventDefault(); return; }
    } catch (err) { e.preventDefault(); return; }
  }
  if ((a.target || '').toLowerCase() === '_blank') a.target = '_self';
}, true);

/* ---------------- 有声小说：旧题材分类 + 网易云电台全部分类 + 每批30部可换一批 ----------------
   分类集合来自 /api/audiobook/cats（12 个题材分类 group=topic + 19 个网易云官方分类 group=ne）。
   题材分类原样走 /api/audiobook/list?cat=（喜马拉雅前30名、完结优先、官方完结/在更标记），
   换一批时用题材关键词走 /api/audiobook/search?q=&offset= 真翻页；
   电台分类走 /api/audiobook/radio?cateId=&offset=（djradio/hot 按 offset 真翻页）。 */
const AB_HIST_KEY = 'mp_ab_hist';
/* 旧版题材标签条：与云函数 AB_CATS 一一对应，名称/顺序/内容都不动 */
const AB_TOPIC_CATS = [
  { id: 'finish',   name: '完结精选', kw: '完结' },
  { id: 'xuanhuan', name: '玄幻幻想', kw: '玄幻' },
  { id: 'dushi',    name: '都市',     kw: '都市' },
  { id: 'yanqing',  name: '言情',     kw: '言情' },
  { id: 'xuanyi',   name: '悬疑推理', kw: '悬疑' },
  { id: 'wuxia',    name: '武侠仙侠', kw: '武侠' },
  { id: 'lishi',    name: '历史',     kw: '历史' },
  { id: 'nvsheng',  name: '女生最爱', kw: '女生' },
  { id: 'nansheng', name: '男生最爱', kw: '男生' },
  { id: 'mingzhu',  name: '文学名著', kw: '名著' },
  { id: 'guoxue',   name: '国学经典', kw: '国学' },
  { id: 'baogeng',  name: '爆更连载', kw: '连载' }
];
const AB_DEFAULT_CATE = { id: 'finish', name: '完结精选', group: 'topic', kw: '完结' };
let abIsOpen = false, abMode = 'cat', abQuery = '', abToken = 0, abSugToken = 0;
let abCats = [], abCurCate = Object.assign({}, AB_DEFAULT_CATE);
let abCatOffset = 0, abNextOffset = 30, abBatch = 1, abHasMoreBatch = true;
let abSearchOffset = 0, abCatPanelOpen = false;
function abHist() { return load(AB_HIST_KEY, []); }
function abPushHist(q) {
  const h = abHist().filter(x => x !== q);
  h.unshift(q);
  save(AB_HIST_KEY, h.slice(0, 10));
}
/* ---------------- 小说层双标签：有声小说 / 文字小说 ---------------- */
let abKind = load('mp_ab_kind', 'audio');
if (abKind !== 'audio' && abKind !== 'text') abKind = 'audio';
function abSyncKind(forceAudioLoad) {
  const text = abKind === 'text';
  const box = $('abKindTabs');
  if (box) box.querySelectorAll('.dr-tab').forEach(b => b.classList.toggle('active', b.dataset.abKind === abKind));
  $('abCatBtn').style.display = text ? 'none' : '';   // 有声小说分类
  $('txCatBtn').classList.toggle('hidden', !text);   // 文字小说分类（占顶栏右侧空位）
  $('txPane').classList.toggle('hidden', !text);
  $('abBrowse').classList.toggle('hidden', text);
  // 切标签一律回收听书播放页回书单：不能用 toggle('hidden', text)，
  // 否则 audio 模式会把播放页的 hidden 移除，返回键会误判还在播放页而不关层
  $('abPlayerView').classList.add('hidden');
  if (!text) txHideToc();
  txCloseCatPanel();
  fqCloseRecent();                       // 切标签一律收掉最近阅读弹窗
  fqHideSuggest();                       // 切标签收掉书城搜索联想
  if (text) {
    // 上次停在阅读/目录页：本次进来直接回到原位置，不回书城首页。
    // fqBook 在内存里（同一页面切 TAB）就直接恢复视图；重载后为空则按 mp_fq_now 重新取目录续读。
    const now = fqNow && (fqNow.view === 'read' || fqNow.view === 'cat') && fqNow.id ? fqNow : null;
    if (now && !fqBook) {
      const b = { id: now.id, name: now.name, author: now.author, cover: now.cover };
      const j = Math.max(0, Number(now.idx) || 0);
      fqNow = null;
      try { localStorage.removeItem(FQ_NOW_KEY); } catch (e) {}
      fqOpenBook(b, j);                 // 重新拉目录并跳到上次章节
    } else {
      // fqShow('mall') 内部会在书单为空时自动补拉，不用在这里重复触发请求
      fqShow((fqView === 'read' || fqView === 'cat') ? fqView : 'mall');
    }
  } else {
    fqExit();                            // 回有声标签时收掉书城，避免状态串过去
    // 上次离开时停在「在线书城」→ abOpen 会跳过有声书加载；
    // 此时点「有声小说」只切面板会得到空列表，必须补一次加载。
    if (forceAudioLoad || !$('abList').children.length) abLoadCate(0);
  }
  syncLayerNav();
}
$('abKindTabs').addEventListener('click', e => {
  const b = e.target.closest('.dr-tab'); if (!b) return;
  const k = b.dataset.abKind;
  if (k === abKind) return;
  txSaveProgress();
  abKind = k; save('mp_ab_kind', k);
  abSyncKind(true);                      // 面板切换 + 书城/听书加载统一由 abSyncKind 接管
});

/* ---------------- 文字小说：本地 TXT 导入 → 自动分章 → 离线阅读 ----------------
   正文存 IndexedDB（复用本地音乐的文件仓库），元数据/进度存 localStorage，避开 5MB 限制。
   在线书源（番茄免费小说）已由云函数 /api/novel/* 代理接入，见下方在线书城模块。 */
const TX_KEY = 'mp_tx_books', TX_FONT_KEY = 'mp_tx_font';
let txBooks = load(TX_KEY, []);
let txCur = null;
let txFont = load(TX_FONT_KEY, 16);
if (!Array.isArray(txBooks)) txBooks = [];
function txSaveBooks() { save(TX_KEY, txBooks); }

/* 中文 TXT 常为 GBK：先按 UTF-8 解，出现替换字符再按 GBK 解 */
async function txDecode(file) {
  const buf = await file.arrayBuffer();
  let s = new TextDecoder('utf-8').decode(buf);
  if (/\uFFFD/.test(s)) { try { s = new TextDecoder('gbk').decode(buf); } catch (e) {} }
  return s.replace(/\r\n?/g, '\n');
}
/* 自动分章：按「第X章/回/卷…」标题行切；无标题则按 2000 字分段 */
function txSplit(text, name) {
  const re = /^[ \t　]*(第[零〇一二三四五六七八九十百千两0-9]+[章节回卷部篇集][^\n]{0,40}|序[章言幕][^\n]{0,20}|楔子[^\n]{0,20}|尾声|后记|番外[^\n]{0,20})[ \t　]*$/gm;
  const marks = []; let m;
  while ((m = re.exec(text)) !== null) marks.push({ i: m.index, title: m[1].trim() });
  const out = [];
  if (marks.length >= 2) {
    for (let k = 0; k < marks.length; k++) {
      const s = marks[k].i, e = k + 1 < marks.length ? marks[k + 1].i : text.length;
      const body = text.slice(s, e).trim();
      if (body.length > 20) out.push({ title: marks[k].title, text: body });
    }
  }
  if (!out.length) {
    const step = 2000;
    for (let i = 0, n = 1; i < text.length; i += step, n++)
      out.push({ title: '第 ' + n + ' 段', text: text.slice(i, i + step).trim() });
  }
  return out.length ? out : [{ title: name, text: text || '（空文件）' }];
}
async function txImportFiles(files) {
  let ok = 0;
  for (const f of files) {
    if (!f) continue;
    if (f.size > 20 * 1024 * 1024) { toast('「' + f.name + '」超过 20MB，已跳过'); continue; }
    try {
      const raw = await txDecode(f);
      const chapters = txSplit(raw, f.name.replace(/\.txt$/i, ''));
      const id = 'tx_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8);
      await idbPut(id, f);
      txBooks.unshift({ id, name: f.name.replace(/\.txt$/i, ''), size: f.size,
        chapters: chapters.length, added: Date.now(), chapter: 0 });
      ok++;
    } catch (e) { toast('导入失败：' + f.name); }
  }
  txSaveBooks(); txRenderShelf();
  return ok;
}
function txRenderShelf() {
  const box = $('txShelfList'); if (!box) return;
  box.innerHTML = '';
  const emp = $('txEmpty'); if (emp) emp.classList.toggle('hidden', txBooks.length > 0);
  txBooks.forEach(b => {
    const row = document.createElement('div'); row.className = 'tx-book';
    const main = document.createElement('div'); main.className = 'tx-book-main';
    const nm = document.createElement('div'); nm.className = 'tx-book-name'; nm.textContent = b.name;
    const sub = document.createElement('div'); sub.className = 'tx-book-sub';
    sub.textContent = (b.chapters || 0) + ' 章 · ' + ((b.size || 0) / 1024 / 1024).toFixed(1) + ' MB · 读到第 ' + ((b.chapter || 0) + 1) + ' 章';
    main.appendChild(nm); main.appendChild(sub);
    main.addEventListener('click', () => txOpenBook(b.id));
    const del = document.createElement('button');
    del.className = 'tx-book-del'; del.type = 'button'; del.textContent = '✕'; del.title = '删除';
    del.addEventListener('click', async e => {
      e.stopPropagation();
      await idbDel(b.id);
      txBooks = txBooks.filter(x => x.id !== b.id); txSaveBooks(); txRenderShelf();
    });
    row.appendChild(main); row.appendChild(del); box.appendChild(row);
  });
}
async function txOpenBook(id) {
  const meta = txBooks.find(b => b.id === id); if (!meta) return;
  const file = await idbGet(id);
  if (!file) { toast('文件已丢失，请重新导入'); return; }
  const raw = await txDecode(file);
  const chapters = txSplit(raw, meta.name);
  txCur = { id, name: meta.name, chapters, chapter: Math.min(meta.chapter || 0, chapters.length - 1) };
  $('txBookTitle').textContent = meta.name;
  $('txShelf').classList.add('hidden');
  $('txOnline').classList.add('hidden');   // 本地阅读与书城互斥，避免两层叠在一起
  $('txReader').classList.remove('hidden');
  txApplyFont(); txRenderChapter();
}
function txRenderChapter() {
  if (!txCur) return;
  const c = txCur.chapters[txCur.chapter];
  const box = $('txContent'); box.innerHTML = '';
  const h = document.createElement('h3'); h.textContent = c.title; box.appendChild(h);
  const lines = c.text.split('\n'); lines.shift();       // 去掉标题行
  box.appendChild(document.createTextNode(lines.join('\n').trim() || '（本章无内容）'));
  box.scrollTop = 0;
  $('txPrevBtn').disabled = txCur.chapter === 0;
  $('txNextBtn').disabled = txCur.chapter >= txCur.chapters.length - 1;
  txSaveProgress(); txRenderToc();
}
function txSaveProgress() {
  if (!txCur) return;
  const meta = txBooks.find(b => b.id === txCur.id);
  if (meta) { meta.chapter = txCur.chapter; txSaveBooks(); }
}
function txGo(d) {
  if (!txCur) return;
  const n = txCur.chapter + d;
  if (n < 0 || n >= txCur.chapters.length) return;
  txCur.chapter = n; txHideToc(); txRenderChapter();
}
function txCloseReader() {
  txSaveProgress();
  $('txReader').classList.add('hidden');
  $('txShelf').classList.add('hidden');
  fqShow('mall');                    // 关掉本地阅读也回书城，不再显示空书架
  txCur = null; txHideToc(); txRenderShelf();
}
function txRenderToc() {
  const box = $('txToc'); box.innerHTML = '';
  if (!txCur) return;
  txCur.chapters.forEach((c, i) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'tx-toc-item' + (i === txCur.chapter ? ' active' : '');
    b.textContent = (i + 1) + '. ' + c.title;
    b.addEventListener('click', () => { txCur.chapter = i; txHideToc(); txRenderChapter(); });
    box.appendChild(b);
  });
}
function txHideToc() { $('txToc').classList.add('hidden'); }
function txApplyFont() { $('txContent').style.fontSize = txFont + 'px'; $('fqContent').style.fontSize = txFont + 'px'; }

// 本地 TXT 导入按钮已移除（文字小说直达在线书城）；change 监听保留，能力不丢
$('txFileInput').addEventListener('change', async e => {
  const files = Array.from(e.target.files || []);
  if (files.length) {
    toast('正在导入…');
    const n = await txImportFiles(files);
    if (n) toast('已导入 ' + n + ' 本');
  }
  e.target.value = '';
});
$('txBackBtn').addEventListener('click', txCloseReader);
$('txPrevBtn').addEventListener('click', () => txGo(-1));
$('txNextBtn').addEventListener('click', () => txGo(1));
$('txTocBtn').addEventListener('click', () => {
  const box = $('txToc');
  if (box.classList.contains('hidden')) { txRenderToc(); box.classList.remove('hidden'); }
  else txHideToc();
});
$('txFontMinus').addEventListener('click', () => { txFont = Math.max(13, txFont - 1); save(TX_FONT_KEY, txFont); txApplyFont(); });
$('txFontPlus').addEventListener('click', () => { txFont = Math.min(26, txFont + 1); save(TX_FONT_KEY, txFont); txApplyFont(); });

/* ---------------- 在线书城：番茄免费小说（/api/novel/*） ----------------
   书城 / 搜索 → 目录（每批 50 章）→ 正文；与本地 TXT 书架、本地阅读互斥。
   在线正文由云函数代理取得，不落地、不占本地存储。 */
const FQ_PAGE = 50;                        // 目录每批章节数
const FQ_BOOK_PAGE = 30;                   // 书单每批书本数（同有声小说「下 30 部」）
/* ---------------- 在线书城 · 章节朗读（只在 #fqReadView 出现） ----------------
   只读 #fqContent 里的正文文本节点：不读 <h3> 章节标题、不读工具条/翻章按钮等 UI 文字。
   长文本按句切成 ≤150 字小块串行朗读，规避 Chrome 约 15 秒长文本中断与并发 speak 静默忽略。 */
function fqTtsSupported() {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
}
function fqTtsZhVoices() {
  if (!fqTtsSupported()) return [];
  try {
    return (window.speechSynthesis.getVoices() || [])
      .filter(v => /zh|cmn|Chinese|中文/i.test(String(v.lang || '') + ' ' + String(v.name || '')));
  } catch (e) { return []; }
}
function fqTtsPick(gender) {
  const zh = fqTtsZhVoices();
  const maleRe = /kangkang|yunxi|yunjian|yunyang|yunye|yunhao|male|男|liang/i;
  const femaleRe = /huihui|yaoyao|xiaoxiao|xiaoyi|ting-?ting|female|女/i;
  // 没有中文音色：仍尝试默认语音，但靠音高拉开男/女听感
  if (!zh.length) return { voice: null, lang: 'zh-CN', pitch: gender === 'male' ? 0.72 : 1.15, real: false };
  const v = gender === 'male'
    ? zh.find(x => maleRe.test(x.name))
    : (zh.find(x => femaleRe.test(x.name)) || zh.find(x => !maleRe.test(x.name)));
  if (v) return { voice: v, lang: v.lang || 'zh-CN', pitch: gender === 'male' ? 0.95 : 1.05, real: true };
  // 手机端常只有 1 个中文女声：用 pitch 模拟男声（不是真男声，方案里已向用户说明）
  return { voice: zh[0], lang: zh[0].lang || 'zh-CN', pitch: gender === 'male' ? 0.72 : 1.15, real: false };
}
function fqTtsText() {
  const box = $('fqContent'); if (!box) return '';
  const h = box.querySelector('h3');
  if (h && /加载中|加载失败/.test(h.textContent)) return '';
  let out = '';
  for (const n of box.childNodes) if (n.nodeType === 3) out += n.nodeValue;  // 3 = TEXT_NODE
  return out.replace(/\r/g, '').trim();
}
function fqTtsSplit(text, max) {
  max = max || 150;
  const raw = []; let buf = '';
  const flush = () => { if (buf.trim()) { raw.push(buf.trim()); buf = ''; } };
  for (const ch of String(text || '')) {
    buf += ch;
    if (buf.length >= max) { flush(); continue; }
    if (/[。！？!?；;…\n]/.test(ch)) flush();
  }
  flush();
  const out = [];
  for (const s of raw) {
    if (out.length && (out[out.length - 1] + s).length <= max) out[out.length - 1] += s;
    else out.push(s);
  }
  return out.map(s => s.replace(/\s+/g, ' ').trim()).filter(Boolean);
}
function fqTtsRender() {
  const play = $('fqTtsPlay'), voice = $('fqTtsVoice');
  if (!play || !voice) return;
  play.textContent = fqTtsState === 'playing' ? '⏸' : '▶';
  play.classList.toggle('playing', fqTtsState === 'playing');
  play.setAttribute('aria-label', fqTtsState === 'playing' ? '暂停朗读' : '朗读本章');
  voice.textContent = (fqTtsVoice === 'male' ? '男声' : '女声') + ' ▾';
  voice.classList.toggle('male', fqTtsVoice === 'male');
}
/* ---------- 方案 A 补充：切出不停 / 防自动熄屏 / 锁屏信息（12-02） ----------
   原先 visibilitychange 里直接 fqTtsStop()，是「切出就没声」的直接原因。
   现在朗读期间持有 Screen Wake Lock（防自动熄屏）+ 接管 MediaSession；
   切回前台改为「延迟观察 + 只在引擎确实空了才温和补当前块」，全程不 cancel；
   ⚠️ 主动熄屏/锁屏由系统挂起页面，Web Speech API 层无法续播 —— 平台限制，非代码 bug。 */
async function fqTtsAcquireWakeLock() {
  try {
    if (!('wakeLock' in navigator) || fqWakeLock) return;
    fqWakeLock = await navigator.wakeLock.request('screen');
    if (fqWakeLock && fqWakeLock.addEventListener) {
      fqWakeLock.addEventListener('release', () => { fqWakeLock = null; });
    }
  } catch (e) { fqWakeLock = null; }   // 不支持 / 被拒：静默降级，不影响朗读
}
function fqTtsReleaseWakeLock() {
  try { if (fqWakeLock) fqWakeLock.release(); } catch (e) {}
  fqWakeLock = null;
}
/* MediaSession 是全局单例，音乐 setupMediaSession() 与有声 abMediaSession() 也在用。
   朗读期间临时接管，停止时把控件交还回去，避免弄坏它们的锁屏控制。 */
function fqTtsSyncMediaSession() {
  if (!('mediaSession' in navigator)) return;
  try {
    const mm = navigator.mediaSession;
    const h = document.querySelector('#fqContent h3');
    const title = (h && h.textContent || '').trim() || '章节朗读';
    const book = (fqBook && (fqBook.name || fqBook.title)) || '';
    if ('MediaMetadata' in window) {
      mm.metadata = new MediaMetadata({ title: title, artist: book || '口袋音乐 · 在线书城', album: '所有小说可听' });
    }
    mm.playbackState = fqTtsState === 'playing' ? 'playing' : 'paused';
    mm.setActionHandler('play', () => { if (fqTtsState !== 'playing') fqTtsToggle(); });
    mm.setActionHandler('pause', () => { if (fqTtsState === 'playing') fqTtsToggle(); });
    try { mm.setActionHandler('nexttrack', null); mm.setActionHandler('previoustrack', null); } catch (e) {}
  } catch (e) {}
}
function fqTtsRestoreMediaSession() {
  try {
    if (typeof setupMediaSession === 'function' && typeof curTrack !== 'undefined' && curTrack) setupMediaSession(curTrack);
    else if (typeof abMediaSession === 'function') abMediaSession();
  } catch (e) {}
}
/* 12-02 二次修复：「切出还能播、切回反而停」的根因就在这个函数。
   真机上切出后 speechSynthesis 往往仍在正常朗读；切回瞬间 Chrome 会把
   speaking/paused 状态短暂置空、并静默吞掉紧随其后的 speak。旧逻辑立刻
   cancel()+kick() 会把本来正常的当前块打断，接着补读被吞、看门狗把剩余块
   一路空转推进到章末 fqTtsStop() —— 用户感知就是「切回来就停了」。
   改为：延迟观察 400ms 避开切回抖动窗口，只有确认引擎真的空了才温和补读，
   全程不 cancel、不重置断点、不打断任何正在进行的朗读。 */
function fqTtsResumeFromBackground() {
  if (fqTtsState !== 'playing' || !fqTtsSupported()) return;
  clearTimeout(fqTtsResumeTimer);
  const token = fqTtsToken;
  fqTtsResumeTimer = setTimeout(() => {
    if (token !== fqTtsToken || fqTtsState !== 'playing') return;
    let sy; try { sy = window.speechSynthesis; } catch (e) { return; }
    if (sy.speaking || sy.pending) return;                      // 引擎已自行继续，绝不打扰
    if (sy.paused) { try { sy.resume(); } catch (e) {} return; } // 被系统暂停：只 resume，不 cancel
    // 引擎确实空了（队列被清）：只重念当前块，不 cancel、不动其它状态
    const t = ++fqTtsToken;                                     // 让旧的 onend/看门狗失效，避免双重推进
    clearTimeout(fqTtsTimer);
    fqTtsIdx = Math.max(0, fqTtsIdx - 1);
    fqTtsSpeakNext(t, fqTtsPick(fqTtsVoice));
  }, 400);
}
/* 立即打断：Web Speech 的 pause() 会把当前句念完才停、resume() 也常延迟排队；
   cancel() 是唯一即时静音的方式。故「暂停 = cancel + 记住断点」，「继续 = 从断点立刻重开」。 */
function fqTtsCancelNow(keepProgress) {
  fqTtsToken++;                            // 让所有在途 onend/onerror 立即失效
  clearTimeout(fqTtsTimer);
  clearTimeout(fqTtsResumeTimer);          // 撤销未执行的切回观察，暂停/换音色后绝不延迟补读
  fqTtsBlankRetries = 0;
  if (keepProgress) fqTtsIdx = Math.max(0, fqTtsIdx - 1);   // 回退到当前块开头
  else { fqTtsChunks = []; fqTtsIdx = 0; }
  try { if (fqTtsSupported()) window.speechSynthesis.cancel(); } catch (e) {}
}
function fqTtsMuteOthers() {
  // 防串音：暂停音乐 / 有声小说 / 视频；结束后不自动恢复（避免突然响）
  try { audio.pause(); } catch (e) {}
  try { abAudio.pause(); } catch (e) {}
  try { if (typeof feedVideo !== 'undefined') feedVideo.pause(); } catch (e) {}
}
function fqTtsStop() {                     // 彻底停止：退出阅读页 / 翻章 / 切标签
  fqTtsReleaseWakeLock();
  clearTimeout(fqTtsResumeTimer);          // 停止后绝不再因切回观察自动开口
  fqTtsBlankRetries = 0;
  if (fqTtsState === 'idle') { fqTtsRender(); return; }
  fqTtsCancelNow(false);
  fqTtsState = 'idle';
  fqTtsRender();
  fqTtsRestoreMediaSession();              // 把锁屏控件交还音乐 / 有声
}
function fqTtsSpeakNext(token, cfg) {
  if (token !== fqTtsToken || fqTtsState !== 'playing') return;
  if (fqTtsIdx >= fqTtsChunks.length) { fqTtsStop(); return; }
  const text = fqTtsChunks[fqTtsIdx++];
  let done = false;
  const started = Date.now();
  const est = Math.max(5000, text.length * 300);
  let sawSpeaking = false;                 // 本块是否真的开口过：防 Chrome 静默吞掉 speak 后空转到章末
  const fin = () => {
    if (done) return; done = true;
    if (token !== fqTtsToken || fqTtsState !== 'playing') return;   // 被 cancel 打断的旧回调：直接丢弃
    setTimeout(() => fqTtsSpeakNext(token, cfg), 120);
  };
  try {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = cfg.lang; u.voice = cfg.voice; u.pitch = cfg.pitch; u.rate = 1; u.volume = 1;
    u.onend = fin; u.onerror = fin;
    window.speechSynthesis.speak(u);
  } catch (e) { fin(); return; }
  // 看门狗：Android WebView 丢 onend / Chrome 长文本卡住 → 超时强制推进
  const wd = () => {
    if (done || token !== fqTtsToken || fqTtsState !== 'playing') return;
    let sy; try { sy = window.speechSynthesis; } catch (e) { fin(); return; }
    if (sy.speaking || sy.pending || sy.paused) { sawSpeaking = true; fqTtsBlankRetries = 0; }
    if (Date.now() - started > est) { fin(); return; }
    if (Date.now() - started > 1500 && !sy.speaking && !sy.pending && !sy.paused) {
      if (!sawSpeaking && fqTtsBlankRetries < 6) {
        // speak 被静默吞掉（切回前台 / 页面刚恢复常见）：原地重试当前块，
        // 不推进 idx、不一路空转到章末 fqTtsStop()，避免「切回来就停了」。
        done = true;
        fqTtsBlankRetries++;
        fqTtsIdx = Math.max(0, fqTtsIdx - 1);
        const t = ++fqTtsToken;
        clearTimeout(fqTtsTimer);
        setTimeout(() => { if (t === fqTtsToken && fqTtsState === 'playing') fqTtsSpeakNext(t, cfg); }, 300);
        return;
      }
      fin(); return;                       // 真的念完了但 onend 丢了：正常推进下一块
    }
    fqTtsTimer = setTimeout(wd, 800);
  };
  fqTtsTimer = setTimeout(wd, 800);
}
/* 统一「开口」入口：cancel 后留 50ms 让浏览器清干净内部状态，避免 Chrome 吞掉
   cancel 后紧接的 speak；50ms 用户无感，点一下即出声。 */
function fqTtsKick() {
  fqTtsMuteOthers();
  clearTimeout(fqTtsResumeTimer);          // 主动开始/继续：撤销未执行的切回观察，避免叠加开口
  fqTtsBlankRetries = 0;
  const token = ++fqTtsToken;
  clearTimeout(fqTtsTimer);
  try { window.speechSynthesis.cancel(); } catch (e) {}
  fqTtsState = 'playing';
  fqTtsRender();
  fqTtsAcquireWakeLock();                 // 朗读期间保持屏幕常亮（防自动熄屏）
  fqTtsSyncMediaSession();                // 锁屏 / 通知栏显示章节信息与播放控件
  setTimeout(() => {
    if (token !== fqTtsToken || fqTtsState !== 'playing') return;   // 期间被暂停/停止则不再开口
    try { if (window.speechSynthesis.paused) window.speechSynthesis.resume(); } catch (e) {}  // 仅清残留 paused
    fqTtsSpeakNext(token, fqTtsPick(fqTtsVoice));
  }, 50);
}
function fqTtsStart() {
  if (!fqTtsSupported()) { toast('当前浏览器不支持朗读，建议用 Chrome / Safari 打开'); return; }
  const text = fqTtsText();
  if (!text) { toast('正文还没加载好，稍等一下再点'); return; }
  const chunks = fqTtsSplit(text, 150);
  if (!chunks.length) { toast('这一章没有可朗读的正文'); return; }
  fqTtsChunks = chunks; fqTtsIdx = 0;
  fqTtsKick();
}
function fqTtsToggle() {
  if (!fqTtsSupported()) { toast('当前浏览器不支持朗读，建议用 Chrome / Safari 打开'); return; }
  if (fqTtsState === 'playing') {
    fqTtsCancelNow(true);                 // 立刻静音，不等当前块念完
    fqTtsState = 'paused';
    fqTtsRender();
    fqTtsReleaseWakeLock();              // 暂停时不必再占着屏幕常亮
    fqTtsSyncMediaSession();
  } else if (fqTtsState === 'paused') {
    if (!fqTtsChunks.length) { fqTtsStart(); return; }   // 进度意外丢失就重头读
    fqTtsKick();                          // 立刻从断点开口，不等任何残留状态
  } else {
    fqTtsStart();
  }
}
function fqTtsSwitchVoice() {
  fqTtsVoice = fqTtsVoice === 'female' ? 'male' : 'female';
  save(FQ_TTS_VOICE_KEY, fqTtsVoice);
  toast('已切换为' + (fqTtsVoice === 'male' ? '男声' : '女声'));
  if (fqTtsState === 'playing') {
    fqTtsCancelNow(true);                 // 立刻停，换音色后从同一块立刻接着读
    fqTtsState = 'paused';
    fqTtsKick();
  } else {
    fqTtsRender();                        // 暂停中/空闲：只换音色，不擅自出声
  }
}

let fqView = 'off';                       // off | mall | cat | read
let fqBooks = [], fqTabs = [], fqTab = 0, fqOffset = 0, fqNextOffset = 0;
let fqBatch = 1, fqHasMore = false;        // 当前批次 / 是否还有下一批（决定「下 30 本 / 无」）
let fqQ = '', fqBusy = false, fqToken = 0, fqCatToken = 0, fqReadToken = 0, fqSugToken = 0;
let fqBook = null, fqChapters = [], fqShown = 0, fqIdx = 0;
/* 在线书城分类体系：4 档榜单（云函数本地排序）+ 4 个详细分类（走关键词搜索）。
   番茄本身没有这些分类/榜单接口，故用现有频道数据聚合与搜索模拟，不接官网榜单。 */
const FQ_RANKS = [
  { key: 'recommend', name: '推荐榜', note: '推荐频道原序' },
  { key: 'finish', name: '完本榜', note: '仅已完结' },
  { key: 'word', name: '口碑榜', note: '按在读热度' },
  { key: 'score', name: '高分榜', note: '按评分排序' }
];
const FQ_DETAILS = ['文学', '名著', '名人', '国学'];   // 只在分类弹窗的「热门题材」里合并展示
const FQ_HOME_CATS = ['玄幻', '仙侠', '武侠', '科幻', '都市', '言情']; // 书城主页胶囊
const FQ_GENRES = ['玄幻', '都市', '言情', '历史', '悬疑', '科幻', '武侠', '仙侠', '军事', '游戏', '轻小说', '现实'];
let fqMode = 'rank';                      // rank | search
let fqRank = 'recommend';
const FQ_HIST_KEY = 'mp_fq_hist';         // 书城搜索历史（独立，不与有声小说混用），最多 10 条
const FQ_RECENT_KEY = 'mp_fq_recent';
let fqRecent = load(FQ_RECENT_KEY, []);
if (!Array.isArray(fqRecent)) fqRecent = [];
/* 当前读到哪一本/哪一章：与「最近阅读列表」分开存，专门用来切出后原样续读 */
const FQ_NOW_KEY = 'mp_fq_now';
let fqNow = load(FQ_NOW_KEY, null);
let fqClearArmed = 0, fqClearTimer = 0;

function fqShow(view) {
  fqView = view;
  $('txOnline').classList.toggle('hidden', view === 'off');
  $('txShelf').classList.add('hidden');    // 本地书架页永久隐藏：文字小说默认就是书城
  $('txReader').classList.add('hidden');   // 进在线书城一律回收本地阅读页
  $('fqMallView').classList.toggle('hidden', view !== 'mall');
  $('fqCatView').classList.toggle('hidden', view !== 'cat');
  $('fqReadView').classList.toggle('hidden', view !== 'read');
  // 朗读浮动按钮只属于阅读页；离开阅读页立即停，绝不在别处继续念
  const ttsBox = $('fqTts');
  if (ttsBox) ttsBox.classList.toggle('hidden', view !== 'read');
  if (view !== 'read') fqTtsStop();
  // 阅读页正文由 #fqContent 自己滚（flex:1 + overflow-y:auto）。但外层 .ab-layer 是
  // overflow-y:auto 的大滚动容器：从书城列表滚到底部点书时它的 scrollTop 停在底部，
  // 会把整个阅读页一起卷上去，导致打开每章正文从中间开始、顶部工具栏都看不见。
  // 进阅读页/目录页时把外层与正文滚动都归零，保证每章都从标题+开头显示。
  if (view === 'read' || view === 'cat') {
    const layer = $('audioBookLayer'); if (layer) layer.scrollTop = 0;
    $('fqContent').scrollTop = 0;
  }
  if (view !== 'off') fqSaveNow(view);     // 每次视图切换都把「读到哪」写牢
  if (view !== 'mall') fqHideSuggest();
  if (view === 'mall') fqEnsureMall();      // 从正文/目录退回书城：列表若空必须补拉，不能留一片黑
  syncLayerNav();
}
/* 回到书城首页时的兜底补拉。
   常见触发：重载后按 mp_fq_now 直接恢复阅读页 / 从「最近阅读」直接开书——
   这两条路径都不经过书城列表，fqBooks 为空；退回书城时必须补一次榜单/搜索请求。
   已有书单只补渲染状态行，不重复请求；正在加载时交给在途请求渲染。 */
function fqEnsureMall() {
  const box = $('fqList'); if (!box) return;
  if (box.querySelector('.fq-book')) { fqRenderTabs(); fqRenderStatus(); return; }
  if (!fqBusy) fqLoad(false);
}
/* 只写当前这一本，不进最多 30 条的最近阅读列表 */
function fqSaveNow(view) {
  if (!fqBook || !fqBook.id) return;
  try {
    localStorage.setItem(FQ_NOW_KEY, JSON.stringify({
      id: String(fqBook.id), name: fqBook.name || '', author: fqBook.author || '', cover: fqBook.cover || '',
      idx: fqIdx, title: (fqChapters[fqIdx] || {}).title || '', view: view || fqView, ts: Date.now()
    }));
  } catch (e) {}
}
/* 退出/切到有声标签只隐藏面板，保留 fqView、正文 DOM 与章节索引，
   这样切回「在线书城」能直接回到原阅读位置，而不是被重置到书城首页。 */
function fqExit() {
  $('txOnline').classList.add('hidden');
  // 切到「有声小说」标签 / 退出小说层：朗读按钮与朗读本身一起收掉，别处绝不残留
  const tts = $('fqTts'); if (tts) tts.classList.add('hidden');
  fqTtsStop();
  syncLayerNav();
}
function fqLoading(on) { $('fqLoading').classList.toggle('hidden', !on); }

function fqRenderTabs() {
  const box = $('fqTabs'); box.innerHTML = '';
  FQ_RANKS.forEach(r => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'fq-tab' + (fqMode === 'rank' && fqRank === r.key ? ' active' : '');
    b.textContent = r.name;               // 不加🏆图标：与有声小说胶囊同风格
    b.addEventListener('click', () => fqSelectCat('rank', r.key));
    box.appendChild(b);
  });
  FQ_HOME_CATS.forEach(g => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'fq-tab' + (fqMode === 'search' && fqQ === g ? ' active' : '');
    b.textContent = g;
    b.addEventListener('click', () => fqSelectCat('search', g));
    box.appendChild(b);
  });
  box.classList.remove('hidden');
}
function fqSelectCat(mode, key) {
  txCloseCatPanel(); fqCloseRecent(); fqHideSuggest();
  fqMode = mode; fqOffset = 0; fqNextOffset = 0;
  if (mode === 'rank') { fqRank = key; fqQ = ''; $('fqSearchInput').value = ''; }
  else { fqQ = key; $('fqSearchInput').value = key; }
  fqShow('mall'); fqRenderTabs(); fqLoad(false);
}
function fqStatusText() {
  // 同有声小说模式：图标 + 分类名 + 第 N 批，已加载数由 fqRenderStatus 追加
  if (fqMode === 'rank') {
    const r = FQ_RANKS.find(x => x.key === fqRank) || FQ_RANKS[0];
    return '🏆 ' + r.name + ' · 第 ' + fqBatch + ' 批';
  }
  if (fqQ) return '🔎 ' + fqQ + ' · 第 ' + fqBatch + ' 批';
  return '📚 在线书城 · 第 ' + fqBatch + ' 批';
}
function fqRenderStatus() {
  const el = $('fqStatus'); if (el) el.textContent = fqStatusText() + '（已加载 ' + fqBooks.length + ' 本）';
  fqRenderRecentEntry();
}
/* 底部翻页区：同有声小说「下 30 部 / — 已全部加载 —」两位一体。
   有下一批 → 显示「⬇ 下 30 本」按钮；到末尾 → 只显示「无」。 */
function fqUpdateNext() {
  const wrap = $('fqNextWrap'), btn = $('fqNextBtn'), end = $('fqNextEnd');
  if (!wrap) return;
  wrap.classList.toggle('hidden', fqBooks.length === 0);
  if (btn) { btn.classList.toggle('hidden', !fqHasMore || !fqNextOffset); btn.disabled = !!fqBusy; }
  if (end) end.classList.toggle('hidden', !!fqHasMore || !fqBooks.length);
}
function fqRenderBooks(list, append) {
  const box = $('fqList');
  if (!append) box.innerHTML = '';
  (list || []).forEach(b => {
    const row = document.createElement('div'); row.className = 'fq-book';
    const cv = document.createElement('div'); cv.className = 'fq-cover'; cv.textContent = '📖';
    const main = document.createElement('div'); main.className = 'fq-book-main';
    const nm = document.createElement('div'); nm.className = 'fq-book-name'; nm.textContent = b.name || '';
    const sub = document.createElement('div'); sub.className = 'fq-book-sub';
    sub.textContent = [b.author, b.category, b.words ? (Math.round(b.words / 10000) + ' 万字') : '', b.finished ? '完结' : '连载'].filter(Boolean).join(' · ');
    const intro = document.createElement('div'); intro.className = 'fq-book-intro'; intro.textContent = b.intro || '';
    main.appendChild(nm); main.appendChild(sub); main.appendChild(intro);
    row.appendChild(cv); row.appendChild(main);
    row.addEventListener('click', () => fqOpenBook(b));
    box.appendChild(row);
  });
}
async function fqLoad(append) {
  if (fqBusy) return;
  fqBusy = true;
  const t = ++fqToken;
  const add = !!append;
  if (!add) { fqOffset = 0; fqNextOffset = 0; fqBatch = 1; fqHasMore = false; fqLoading(true); $('fqList').innerHTML = ''; }
  else fqBatch = Math.floor(fqOffset / FQ_BOOK_PAGE) + 1;
  const isRank = fqMode === 'rank';
  const url = isRank
    ? '/api/novel/rank?kind=' + encodeURIComponent(fqRank) + '&offset=' + encodeURIComponent(fqOffset)
    : '/api/novel/search?q=' + encodeURIComponent(fqQ) + '&offset=' + encodeURIComponent(fqOffset);
  const label = isRank ? (FQ_RANKS.find(x => x.key === fqRank) || FQ_RANKS[0]).name : (fqQ || '搜索');
  $('fqStatus').textContent = '正在加载「' + label + '」第 ' + fqBatch + ' 批…';
  fqUpdateNext();
  try {
    const r = await fetch(api(url));
    const d = await r.json();
    // 只按 token 判过期：返回时若已切到阅读页，榜单响应也要照常写进列表，
    // 否则用户退回书城那一瞬间响应被丢弃，就再也没人补拉（截图里的空白）。
    if (t !== fqToken) return;
    const list = d.list || [];
    fqBooks = add ? fqBooks.concat(list) : list.slice();
    fqBatch = Math.floor(fqOffset / FQ_BOOK_PAGE) + 1;
    fqNextOffset = Number(d.nextOffset) || 0;
    // 有下一批的判定：云函数明确给了 nextOffset 且本批拿满 30；无则显示「无」
    fqHasMore = !!fqNextOffset && list.length >= FQ_BOOK_PAGE;
    if (!fqHasMore) fqNextOffset = 0;
    fqTabs = d.tabs || fqTabs;
    fqRenderTabs(); fqRenderBooks(list, add); fqRenderStatus(); fqUpdateNext();
    if (!fqBooks.length) {
      $('fqList').innerHTML = '<div class="tx-empty">' + (isRank ? '榜单暂时没取到书' : '没搜到「' + fqQ + '」') + '，换个分类试试</div>';
      fqHasMore = false; fqUpdateNext();
    }
    if (add) { const w = $('fqNextWrap'); if (w) w.scrollIntoView({ block: 'nearest' }); }
  } catch (e) {
    if (!add) $('fqList').innerHTML = '<div class="tx-empty">' + (isRank ? '榜单加载失败' : '搜索失败') + '，请稍后重试</div>';
    fqHasMore = false; fqUpdateNext();
  } finally { fqBusy = false; fqLoading(false); fqUpdateNext(); }
}
function fqLoadMall(append) { fqLoad(append); }   // 旧调用点兼容
async function fqDoSearch(q) {
  const query = String(q || $('fqSearchInput').value || '').trim();
  if (!query) { toast('输入书名或作者'); return; }
  fqPushHist(query);                       // 搜索记忆最多 10 条，同有声小说
  $('fqSearchInput').value = query;
  fqSelectCat('search', query);
}
/* ---- 在线书城搜索历史 + 打字联想（与有声小说同款交互） ---- */
function fqHist() { return load(FQ_HIST_KEY, []); }
function fqPushHist(q) {
  const h = fqHist().filter(x => String(x) !== String(q));
  h.unshift(String(q));
  save(FQ_HIST_KEY, h.slice(0, 10));
}
function fqHideSuggest() {
  fqSugToken++;                            // 作废在途联想响应，避免面板刚关又被旧结果弹开
  const el = $('fqSuggest'); if (el) el.classList.add('hidden');
}
function fqRenderSuggest(items, isHist) {
  const box = $('fqSuggest'); if (!box) return;
  box.innerHTML = '';
  const head = document.createElement('div');
  head.className = 'ab-sg-head';
  head.innerHTML = '<span>' + (isHist ? '搜索历史（最多10条）' : '搜索联想') + '</span>' +
    (isHist ? '<button id="fqClearHist">清空历史</button>' : '');
  box.appendChild(head);
  if (!items.length) box.insertAdjacentHTML('beforeend', '<div class="ab-sg-empty">输入书名或作者开始搜索</div>');
  items.forEach(w => {
    const d = document.createElement('div');
    d.className = 'ab-sg-item';
    d.innerHTML = '<span class="ic">' + (isHist ? '🕘' : '🔎') + '</span><span class="tx"></span>';
    d.querySelector('.tx').textContent = w;
    d.addEventListener('click', e => { e.stopPropagation(); fqDoSearch(w); });
    box.appendChild(d);
  });
  box.classList.remove('hidden');
  const clr = $('fqClearHist');
  if (clr) clr.addEventListener('click', e => {
    e.stopPropagation(); save(FQ_HIST_KEY, []); fqHideSuggest(); toast('搜索历史已清空');
  });
}
async function fqSuggest(q) {
  const my = ++fqSugToken;
  const s = String(q || '').trim();
  if (!s) { fqRenderSuggest(fqHist(), true); return; }
  fqRenderSuggest(fqHist().filter(w => String(w).indexOf(s) >= 0).slice(0, 6), true);
  try {
    const r = await fetch(api('/api/novel/suggest?q=' + encodeURIComponent(s)));
    const list = await r.json();
    if (my !== fqSugToken) return;
    if (Array.isArray(list) && list.length) fqRenderSuggest(list.slice(0, 10), false);
  } catch (e) { /* 联想失败保留本地历史列表 */ }
}
/* ---- 在线书城最近阅读：一本一条，最多 30 条，localStorage 不落云端 ---- */
function fqSaveRecent() {
  try { localStorage.setItem(FQ_RECENT_KEY, JSON.stringify(fqRecent)); } catch (e) {}
}
function fqTouchRecent(b, idx) {
  if (!b || !b.id) return;
  const i = fqRecent.findIndex(x => String(x.id) === String(b.id));
  const rec = i >= 0 ? fqRecent[i] : { id: String(b.id), name: b.name || '', author: b.author || '', cover: b.cover || '', idx: 0, title: '' };
  rec.name = b.name || rec.name; rec.author = b.author || rec.author; rec.cover = b.cover || rec.cover;
  if (typeof idx === 'number') {
    rec.idx = idx;
    const c = fqChapters[idx];
    rec.title = c ? (c.title || ('第 ' + (idx + 1) + ' 章')) : '';
  }
  rec.ts = Date.now();
  if (i >= 0) fqRecent.splice(i, 1);
  fqRecent.unshift(rec);
  if (fqRecent.length > 30) fqRecent.length = 30;
  fqSaveRecent(); fqRenderRecentEntry();
}
function fqDelRecent(id, e) {
  if (e) e.stopPropagation();
  fqRecent = fqRecent.filter(x => String(x.id) !== String(id));
  fqSaveRecent(); fqRenderRecentEntry(); fqRenderRecentModal();
}
function fqRenderRecentEntry() {
  const btn = $('fqRecentBtn'); if (!btn) return;
  const n = fqRecent.length;
  $('fqRecentTitle').textContent = '📖 最近阅读 · 共 ' + n + ' 本';
  const clr = $('fqRecentClear');
  if (clr) {
    clr.textContent = fqClearArmed ? '再点一次清空' : '清空';
    clr.classList.toggle('warn', !!fqClearArmed);
    clr.classList.toggle('hidden', !n);
  }
  // 与有声小说「🎧 最近收听」一致：即使 0 本也常驻，点开给空提示
  btn.textContent = '📖 最近阅读 (' + n + ')'; btn.classList.remove('hidden');
}
function fqRenderRecentModal() {
  const box = $('fqRecentList'); box.innerHTML = '';
  if (!fqRecent.length) {
    box.innerHTML = '<div class="tx-empty">还没有阅读记录，点开一本书就有了</div>'; return;
  }
  fqRecent.forEach(r => {
    const row = document.createElement('div'); row.className = 'fq-recent-item';
    const main = document.createElement('div'); main.className = 'fq-recent-main';
    const nm = document.createElement('div'); nm.className = 'fq-recent-name'; nm.textContent = r.name;
    const sub = document.createElement('div'); sub.className = 'fq-recent-sub';
    sub.textContent = (r.title ? '读到：' + r.title : '未开始阅读') + (r.author ? ' · ' + r.author : '');
    main.appendChild(nm); main.appendChild(sub);
    const del = document.createElement('button'); del.type = 'button'; del.className = 'fq-recent-del'; del.textContent = '删除';
    del.addEventListener('click', e => fqDelRecent(r.id, e));
    row.appendChild(main); row.appendChild(del);
    row.addEventListener('click', () => {
      fqCloseRecent();
      fqShow('cat');
      fqOpenBook({ id: r.id, name: r.name, author: r.author, cover: r.cover }, Math.max(0, Number(r.idx) || 0));
    });
    box.appendChild(row);
  });
  fqRenderRecentEntry();
}
function fqOpenRecent() {
  txCloseCatPanel(); fqClearArmed = 0; clearTimeout(fqClearTimer);
  fqRenderRecentModal(); $('fqRecentModal').classList.remove('hidden');
}
function fqCloseRecent() { $('fqRecentModal').classList.add('hidden'); fqClearArmed = 0; }
$('fqRecentBtn').addEventListener('click', e => { e.stopPropagation(); fqOpenRecent(); });
$('fqRecentClose').addEventListener('click', e => { e.stopPropagation(); fqCloseRecent(); });
$('fqRecentModal').querySelector('.ab-modal-mask').addEventListener('click', fqCloseRecent);
$('fqRecentClear').addEventListener('click', e => {
  e.stopPropagation();
  if (!fqClearArmed) {
    fqClearArmed = 1; fqRenderRecentEntry();
    clearTimeout(fqClearTimer); fqClearTimer = setTimeout(() => { fqClearArmed = 0; fqRenderRecentEntry(); }, 3000);
    return;
  }
  fqRecent = []; fqClearArmed = 0; clearTimeout(fqClearTimer);
  fqSaveRecent(); fqRenderRecentModal(); toast('已清空最近阅读');
});

async function fqOpenBook(b, jumpIdx) {
  fqBook = b; fqChapters = []; fqShown = 0; fqIdx = 0;
  fqShow('cat');
  $('fqCatTitle').textContent = (b.name || '') + ' · ' + (b.author || '');
  $('fqChapters').innerHTML = '<div class="tx-empty">加载目录中…</div>';
  $('fqCatNextWrap').classList.add('hidden');
  // 目录用独立 token：不能和书单 fqToken 共用，否则点书会作废在途书单请求，
  // 退回书城时书单已被清空又没人补拉（就是「返回拉不出内容」的根因之一）。
  const t = ++fqCatToken;
  try {
    const r = await fetch(api('/api/novel/catalog?bookId=' + encodeURIComponent(b.id)));
    const d = await r.json();
    if (t !== fqCatToken || fqView !== 'cat') return;
    fqChapters = d.chapters || [];
    fqBook = d.book || b;
    if (typeof jumpIdx === 'number' && fqChapters.length) {
      fqIdx = Math.min(jumpIdx, fqChapters.length - 1);   // 最近阅读续读
    }
    fqRenderChapters(false);
    if (typeof jumpIdx === 'number' && fqChapters.length) fqRead(fqIdx);
    fqTouchRecent(fqBook, fqIdx);
  } catch (e) {
    $('fqChapters').innerHTML = '<div class="tx-empty">目录加载失败，点「← 书城」重试</div>';
  }
}
function fqRenderChapters(append) {
  const box = $('fqChapters');
  if (!append) box.innerHTML = '';
  const start = append ? fqShown : 0;
  const end = Math.min(start + FQ_PAGE, fqChapters.length);
  for (let i = start; i < end; i++) {
    const c = fqChapters[i];
    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'fq-ch' + (i === fqIdx ? ' active' : '');
    btn.textContent = c.title || ('第 ' + (i + 1) + ' 章');
    btn.addEventListener('click', () => fqRead(i));
    box.appendChild(btn);
  }
  fqShown = end;
  $('fqCatNextWrap').classList.toggle('hidden', fqShown >= fqChapters.length);
  if (!fqChapters.length) box.innerHTML = '<div class="tx-empty">这本书暂时没有章节</div>';
}
async function fqRead(i) {
  if (i < 0 || i >= fqChapters.length) return;
  fqTtsStop();                          // 换章/续读：旧朗读立即停，不串到新章节
  fqIdx = i;
  if (fqBook) fqTouchRecent(fqBook, i);   // 每翻一章更新最近阅读
  fqShow('read');
  $('fqReadTitle').textContent = fqBook.name || '';
  $('fqContent').innerHTML = '<h3>加载中…</h3>';
  $('fqContent').scrollTop = 0;
  txApplyFont();
  const t = ++fqReadToken;
  const c = fqChapters[i];
  try {
    const r = await fetch(api('/api/novel/chapter?bookId=' + encodeURIComponent(fqBook.id) + '&itemId=' + encodeURIComponent(c.itemId)));
    const d = await r.json();
    if (t !== fqReadToken || fqView !== 'read') return;
    const box = $('fqContent'); box.innerHTML = '';
    const h = document.createElement('h3'); h.textContent = d.title || c.title || '';
    box.appendChild(h);
    box.appendChild(document.createTextNode(d.text || '（本章暂无内容）'));
    box.scrollTop = 0;
    $('fqReadTitle').textContent = (fqBook.name || '') + ' · ' + (d.title || '');
  } catch (e) {
    $('fqContent').innerHTML = '<h3>加载失败</h3>请返回目录重试';
  }
}
function fqGo(d) {
  const n = fqIdx + d;
  if (n < 0) { toast('已经是第一章'); return; }
  if (n >= fqChapters.length) { toast('已经是最后一章'); return; }
  fqRead(n);
}
$('fqSearchBtn').addEventListener('click', e => { e.stopPropagation(); fqDoSearch(); });
$('fqSearchInput').addEventListener('focus', () => fqSuggest(''));
$('fqSearchInput').addEventListener('click', e => {
  e.stopPropagation(); if (!$('fqSearchInput').value.trim()) fqSuggest('');
});
$('fqSearchInput').addEventListener('input', () => fqSuggest($('fqSearchInput').value));
$('fqSearchInput').addEventListener('keydown', e => {
  e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); fqDoSearch(); }
});
$('fqSearchInput').addEventListener('search', () => fqDoSearch());
// 点搜索框以外任意位置收起联想，避免盖住书单/分类
document.addEventListener('click', e => {
  if (!e.target.closest('.fq-search-wrap')) fqHideSuggest();
});
$('fqNextBtn').addEventListener('click', () => {
  if (!fqHasMore || !fqNextOffset || fqBusy) return;
  fqOffset = fqNextOffset;
  fqLoad(true);                            // 榜单/搜索统一走 fqLoad 追加下一批 30 本
});
$('fqCatBackBtn').addEventListener('click', () => fqShow('mall'));
$('fqCatNextBtn').addEventListener('click', () => fqRenderChapters(true));
$('fqReadBackBtn').addEventListener('click', () => fqShow('cat'));
$('fqCatJumpBtn').addEventListener('click', () => fqShow('cat'));
$('fqPrevBtn').addEventListener('click', () => fqGo(-1));
$('fqNextChapterBtn').addEventListener('click', () => fqGo(1));
$('fqFontMinus').addEventListener('click', () => { txFont = Math.max(13, txFont - 1); save(TX_FONT_KEY, txFont); txApplyFont(); });
$('fqFontPlus').addEventListener('click', () => { txFont = Math.min(26, txFont + 1); save(TX_FONT_KEY, txFont); txApplyFont(); });
/* 章节朗读：一个圆钮（播放/暂停）+ 上方音色胶囊（男声/女声） */
$('fqTtsPlay').addEventListener('click', e => { e.stopPropagation(); fqTtsToggle(); });
$('fqTtsVoice').addEventListener('click', e => { e.stopPropagation(); fqTtsSwitchVoice(); });
fqTtsRender();                              // 恢复上次选的音色 / 按钮文案
if (fqTtsSupported()) {
  try { window.speechSynthesis.getVoices(); } catch (e) {}  // 触发 getVoices() 异步加载
}
/* 12-02 方案 A：切出页面不再主动停朗读（原来这里一行 fqTtsStop() 就是「切出就没声」的直接原因）。
   ⚠️ 二次修复：切回前台也不能主动 cancel/kick —— 真机切出后引擎常仍在正常朗读，
   切回瞬间状态抖动会误判成「空转」，打断 + 补读被吞 → 空转到章末 stop（「切回就停了」）。
   现在切回只做无害同步（Wake Lock / MediaSession）+ 延迟 400ms 的温和自愈观察。
   主动熄屏/锁屏由系统挂起页面，Web Speech API 层无法续播 —— 平台限制。 */
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    if (fqTtsState === 'playing') fqTtsSyncMediaSession();   // 锁屏信息保持为朗读态
    return;                                                   // 关键：不再 fqTtsStop()
  }
  if (fqTtsState === 'playing') {
    if (!fqWakeLock) fqTtsAcquireWakeLock();                 // 切回后按需重新申请
    fqTtsSyncMediaSession();
    fqTtsResumeFromBackground();
  }
});

/* ---------------- 文字小说分类弹窗（顶栏「📖 分类」） ----------------
   书城频道来自番茄 bookmall tabs；热门题材复用在线搜索，不新增云函数接口。 */
let txCatOpen = false;
function txCloseCatPanel() {
  txCatOpen = false;
  $('txCatModal').classList.add('hidden');
  $('txCatBtn').classList.remove('on');
  $('txCatBtn').textContent = '📖 分类';
}
function txRenderCatPanel() {
  const box = $('txCats'); box.innerHTML = '';
  const head = t => {
    const g = document.createElement('div');
    g.className = 'ab-cat-panel-head sub'; g.textContent = t; box.appendChild(g);
  };
  // 热门题材置顶，原「详细分类」并入这一组；排行榜挪到最下面，按钮只保留「XX榜」四个字
  head('🎯 热门题材');
  FQ_GENRES.concat(FQ_DETAILS).forEach(g => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'ab-cat-item' + (fqMode === 'search' && fqQ === g ? ' active' : '');
    b.textContent = g;
    b.addEventListener('click', e => { e.stopPropagation(); fqSelectCat('search', g); });
    box.appendChild(b);
  });
  head('🏆 排行榜');
  FQ_RANKS.forEach(r => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'ab-cat-item' + (fqMode === 'rank' && fqRank === r.key ? ' active' : '');
    b.textContent = r.name;
    b.addEventListener('click', e => { e.stopPropagation(); fqSelectCat('rank', r.key); });
    box.appendChild(b);
  });
}
function txOpenCatPanel() {
  abCloseCatPanel();               // 与有声小说分类弹窗互斥
  txCatOpen = true;
  $('txCatBtn').classList.add('on');
  $('txCatBtn').textContent = '📖 分类';
  $('txCatModal').classList.remove('hidden');
  txRenderCatPanel();
}
$('txCatBtn').addEventListener('click', e => {
  e.stopPropagation();
  if (txCatOpen) txCloseCatPanel(); else txOpenCatPanel();
});
$('txCatModalClose').addEventListener('click', e => { e.stopPropagation(); txCloseCatPanel(); });
$('txCatModal').querySelector('.ab-modal-mask').addEventListener('click', txCloseCatPanel);

function abOpen(cat) {
  abIsOpen = true;
  focusLayerTab('ab');           // 从任何入口进入都高亮底部「小说」
  abCloseResumeModal();
  $('audioBookLayer').classList.remove('hidden');
  $('abSuggest').classList.add('hidden');
  abShowPlayer(false);           // 每次进来先回书单（横幅显示上次收听）
  abCloseCatPanel();
  abRenderTopicBar();
  // 15 分钟内重复进入且书单还在：跳过重新拉第 1 批，保留滚动位置与已加载批次
  if (abKind !== 'text') {
    if (cat) abSelectCate(cat);
    // key 固定用 cat：无 cat 参数时 abLoadCate(0) 必然切到 cat 模式，避免搜索态 key 漂移
    else enterOrLoad('ab:' + abKind + ':cat:' + (abCurCate.id || ''),
      () => !!$('abList').querySelector('.ab-item'), () => abLoadCate(0));
  }   // 文字小说由 abSyncKind 直接进书城
  abSyncKind();                   // 按上次选的标签显示对应面板 + 加载书城
  syncLayerNav();                 // 书单页：显示底部导航
}
/* 旧版横向题材标签条：常驻、可横滑，点选行为与内容完全不变 */
function abRenderTopicBar() {
  const box = $('abTopicBar');
  box.innerHTML = '';
  AB_TOPIC_CATS.forEach(c => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'ab-cat' + (abMode === 'cat' && abCurCate.group === 'topic' && abCurCate.id === c.id ? ' active' : '');
    b.textContent = c.name;
    b.addEventListener('click', e => {
      e.stopPropagation();
      abSelectCate(Object.assign({ group: 'topic' }, c));
    });
    box.appendChild(b);
  });
}
function abSelectCate(c) {
  abCurCate = Object.assign({}, c);
  abMode = 'cat'; abCatOffset = 0; abBatch = 1;
  $('abSearchInput').value = '';
  abHideSuggest(); abCloseCatPanel();
  abRenderTopicBar();
  abLoadCate(0);
}
function abClose(switching) {
  abIsOpen = false;
  txCloseCatPanel();                    // 退出小说层时收掉文字小说分类弹窗
  fqCloseRecent();                       // 退出小说层时收掉最近阅读弹窗
  fqExit();                              // 退出小说层时收掉在线书城
  txSaveProgress();                  // 退出前把文字小说读到第几章写牢
  abSetWant(false);                  // 用户主动退出听书：不再自动回到这一页
  abCloseResumeModal();
  fqTtsStop();                          // 退出小说层：朗读必须停
  abToken++; abSugToken++; abBookToken++; abPlayToken++;
  try { abAudio.pause(); } catch (e) {}
  abSwitching = false;
  abSaveNow();                       // 退出前把「当前集 + 进度」写牢
  try { abAudio.removeAttribute('src'); abAudio.load(); } catch (e) {}
  $('audioBookLayer').classList.add('hidden');
  $('abSuggest').classList.add('hidden');
  abCloseCatPanel();
  abShowPlayer(false);
  // 层间互切（小说 ↔ 视频）时不做「退出层」收尾：不恢复音乐、不把高亮弹回来源页，
  // 由 switchTab 紧接着打开目标层并校正高亮
  if (!switching) {
    abResumeMusic();                 // 进听书前在放的音乐，退出后接着放
    if (curTrack) { try { setupMediaSession(curTrack); } catch (e) {} }  // 媒体会话交还音乐
    restoreLayerTab();               // 底部高亮回到进入小说前的 TAB
  }
  syncLayerNav();                    // 层已关闭：恢复常规导航
}
function abCloseCatPanel() {
  abCatPanelOpen = false;
  $('abCatModal').classList.add('hidden');
  $('abCatBtn').classList.remove('on');
  $('abCatBtn').textContent = '📚 分类';
}
let abCatsBusy = false;
function abRefreshCats(force) {
  if (abCatsBusy) return;
  // 15 分钟内且已有分类：直接用缓存，不再每次打开都后台刷新
  if (!force && enterFresh('abCats') && abCats.length) return;
  abCatsBusy = true;
  fetch(api('/api/audiobook/cats?_t=' + Date.now())).then(r => r.json()).then(d => {
    if (!Array.isArray(d) || !d.length) return;
    abCats = d;
    enterMark('abCats');
    if (abCatPanelOpen && abIsOpen) abRenderCatPanel();
  }).catch(() => {}).finally(() => { abCatsBusy = false; });
}
function abRenderCatPanel() {
  const box = $('abCats');
  box.innerHTML = '';
  // 标题与关闭已在弹窗标题栏，内容区只保留分组 + 分类项
  const addGroup = (title, arr) => {
    if (!arr.length) return;
    const g = document.createElement('div');
    g.className = 'ab-cat-panel-head sub';
    g.textContent = title + '（' + arr.length + '）';
    box.appendChild(g);
    arr.forEach(c => {
      const b = document.createElement('button');
      b.type = 'button';
      const same = abMode === 'cat' && c.id === abCurCate.id &&
        (c.group || 'ne') === (abCurCate.group || 'ne');
      b.className = 'ab-cat-item' + (same ? ' active' : '');
      b.textContent = c.name;
      b.addEventListener('click', e => {
        e.stopPropagation();
        abSelectCate(Object.assign({ group: 'ne' }, c));
      });
      box.appendChild(b);
    });
  };
  addGroup('🎯 常用题材', abCats.filter(c => c.group === 'topic'));
  addGroup('📚 网易云电台分类', abCats.filter(c => c.group === 'ne'));
  addGroup('🎙️ 评书分类', abCats.filter(c => c.group === 'pingshu'));
}
async function abOpenCatPanel() {
  abCloseResumeModal();            // 与「最近收听」弹窗互斥，避免两层叠在一起
  abCatPanelOpen = true;
  let fresh = false;
  $('abCatBtn').classList.add('on');
  $('abCatBtn').textContent = '📚 分类';
  $('abCatModal').classList.remove('hidden');
  if (!abCats.length) {
    $('abCats').innerHTML = '<div class="ab-cat-panel-head">正在加载分类…</div>';
    try {
      const r = await fetch(api('/api/audiobook/cats'));
      const d = await r.json();
      abCats = Array.isArray(d) && d.length ? d : [Object.assign({}, AB_DEFAULT_CATE)];
      fresh = true;              // 首次已在上面加载，避免同一次打开重复请求
    } catch (e) { abCats = [Object.assign({}, AB_DEFAULT_CATE)]; }
    if (!abCatPanelOpen || !abIsOpen) return;
  }
  abRenderCatPanel();
  if (!fresh) abRefreshCats();   // 之后每次打开都后台刷新，分类随数据源自动更新
}
$('abCatBtn').addEventListener('click', e => {
  e.stopPropagation();
  if (abCatPanelOpen) abCloseCatPanel(); else abOpenCatPanel();
});
$('abCatModalClose').addEventListener('click', e => { e.stopPropagation(); abCloseCatPanel(); });
$('abCatModal').querySelector('.ab-modal-mask').addEventListener('click', abCloseCatPanel);
function abStatusText() {
  if (abMode === 'search')
    return '🔎 搜索「' + abQuery + '」· 第 ' + (Math.floor(abSearchOffset / 30) + 1) + ' 批 · 完结状态按标题推断';
  if (abCurCate.group === 'topic')
    return abBatch === 1
      ? '✅ 完结优先 · ' + abCurCate.name + ' · 推荐前30名'
      : '✅ 完结优先 · ' + abCurCate.name + ' · 第 ' + abBatch + ' 批';
  if (abCurCate.group === 'pingshu') {
    /* 评书分类改为「自动抓取」后 id 变成 ps_<十六进制>，旧 ^ps_a\d+ 判定会让
       「专属 N 部」永远不显示；这里改为排除「最新/其它评书」两个无专属分类。 */
    const isArtist = !/^(ps_latest|ps_other)$/.test(abCurCate.id || '');
    const tail = isArtist ? (abPsOwn ? ' · 专属 ' + abPsOwn + ' 部' : ' · 暂无专属，同类推荐') : '';
    return '🎙️ 评书 · ' + abCurCate.name + ' · 第 ' + abBatch + ' 批' + tail;
  }
  return '📚 ' + abCurCate.name + ' · 第 ' + abBatch + ' 批';
}
function abRender(list, append) {
  const box = $('abList');
  const add = !!append;
  const start = add ? abLastRendered.length : 0;   // 追加前已有条数（仅供追加后滚动定位，列表不再显示序号）
  abPrevCount = start;
  if (!add) {
    abLastRendered = list || [];
    box.innerHTML = '';
  } else {
    abLastRendered = abLastRendered.concat(list || []);
  }
  $('abStatus').textContent = abStatusText() + '（已加载 ' + abLastRendered.length + ' 部）';
  if (!add && !list.length) { box.innerHTML = '<div class="ab-empty">没有找到相关有声小说，换个词试试</div>'; return; }
  const empty = box.querySelector('.ab-empty'); if (empty) empty.remove();
  const progIdx = abProgIndex();          // 听过的书在书单里也标出「接着听」
  (list || []).forEach((x, i) => {
    const row = document.createElement('div');
    const prog = progIdx['id:' + x.id] || progIdx['t:' + (x.title || '')];
    row.className = 'ab-item' + (x.finish === 2 ? ' done' : '') + (prog ? ' heard' : '');
    const badge = x.finish === 2 ? '<span class="ab-badge done">✅ 完结</span>'
      : x.finish === 1 ? '<span class="ab-badge serial">🔄 在更</span>'
      : '<span class="ab-badge unknown">状态未标注</span>';
    const hint = prog
      ? '🎧 接着听 · 第 ' + (prog.serial || 1) + ' 集 · 听到 ' + fmtSec((prog.pos || 0) / 1000)
      : '▶ 点击收听 · 自动下一集 · 记忆进度';
    row.innerHTML =
      '<img class="ab-cover" alt="" loading="lazy" src="' + esc(x.pic || '') + '" onerror="this.style.visibility=\'hidden\'">' +
      '<div class="ab-meta">' +
        '<div class="ab-name">' + esc(x.title || '') + '</div>' +
        '<div class="ab-sub">' + esc(x.author || '未知主播') + (x.tracks ? ' · ' + x.tracks + '集' : '') + '</div>' +
        '<div class="ab-tags">' + badge + (x.finishExact ? '<span class="ab-src">平台标记</span>' : '<span class="ab-src">推断</span>') + (x.source === 'ximalaya' ? '<span class="ab-src">喜马拉雅</span>' : '') + '</div>' +
        '<div class="ab-play-hint">' + hint + '</div>' +
      '</div>';
    row.addEventListener('click', () => { abHideSuggest(); abOpenBook(x); });
    box.appendChild(row);
  });
  abUpdateNext('ab');
}
async function abLoadCate(offset, append) {
  const my = ++abToken;
  const add = !!append;
  abMode = 'cat';
  const off = Math.max(0, Number(offset) || 0);
  abCatOffset = off;
  abBatch = Math.floor(off / 30) + 1;
  const topic = abCurCate.group === 'topic';
  const ps = abCurCate.group === 'pingshu';
  abPsOwn = 0;
  let url;
  if (ps) url = '/api/audiobook/pingshu?key=' + encodeURIComponent(abCurCate.id) + '&offset=' + off + '&_t=' + Date.now();
  else if (topic && off === 0) url = '/api/audiobook/list?cat=' + encodeURIComponent(abCurCate.id);
  else if (topic) url = '/api/audiobook/search?q=' + encodeURIComponent(abCurCate.kw || abCurCate.name) + '&offset=' + off;
  else url = '/api/audiobook/radio?cateId=' + encodeURIComponent(abCurCate.id) + '&offset=' + off;
  if (!ps && off > 0) url += '&_t=' + Date.now();   // 绕开边缘对固定 URL 的旧响应缓存
  $('abLoading').classList.remove('hidden');
  if (!add) $('abList').innerHTML = '';
  $('abStatus').textContent = '正在加载「' + abCurCate.name + '」第 ' + abBatch + ' 批…';
  abSetNextLoading('ab', add);
  try {
    const d = await (await fetch(api(url))).json();
    if (my !== abToken || !abIsOpen) return;
    const list = topic ? (Array.isArray(d) ? d : []) : (Array.isArray(d.list) ? d.list : []);
    if (topic) {
      abNextOffset = off + 30;
      // 第一页走喜马分类榜（可能不足30），但下一批改走 search 还能拿更多，故首屏保留「下30部」
      abHasMoreBatch = off === 0 ? true : list.length >= 30;
    } else {
      if (ps) abPsOwn = Number(d.own) || 0;
      abNextOffset = Number(d.nextOffset) || (off + 30);
      abHasMoreBatch = !!d.hasMore;
    }
    abRender(list, add);
    enterMark('ab:' + abKind + ':' + abMode + ':' + (abCurCate.id || ''));
    if (!list.length && !add) $('abStatus').textContent = '这一类暂时没有更多内容了';
    if (add) abScrollNext('ab');
  } catch (e) {
    if (my === abToken) toast('加载失败，请稍后重试');
  } finally {
    if (my === abToken) { $('abLoading').classList.add('hidden'); abUpdateNext('ab'); }
  }
}
function abNextBatch() {
  abHideSuggest();
  if (!abHasMoreBatch) { toast('已经没有更多了'); return; }
  if (abMode === 'search') {
    if (!abQuery) { toast('先搜索或选一个分类'); return; }
    abDoSearch(abQuery, abSearchOffset + 30, true);
    return;
  }
  abLoadCate(abNextOffset, true);
}
async function abDoSearch(q, offset, append) {
  const query = String(q || $('abSearchInput').value || '').trim();
  if (!query) { toast('请输入书名、主播或题材'); return; }
  const off = Math.max(0, Number(offset) || 0);
  const add = !!append;
  abPushHist(query);
  abMode = 'search'; abQuery = query; abSearchOffset = off;
  $('abSearchInput').value = query;
  abHideSuggest(); abCloseCatPanel();
  abRenderTopicBar();
  try { $('abSearchInput').blur(); } catch (e) {}
  const my = ++abToken;
  $('abLoading').classList.remove('hidden');
  if (!add) $('abList').innerHTML = '';
  $('abStatus').textContent = '正在搜索「' + query + '」第 ' + (Math.floor(off / 30) + 1) + ' 批…';
  abSetNextLoading('ab', add);
  try {
    const su = '/api/audiobook/search?q=' + encodeURIComponent(query) + '&offset=' + off +
      (off > 0 ? '&_t=' + Date.now() : '');
    const r = await fetch(api(su));
    const list = await r.json();
    if (my !== abToken || !abIsOpen) return;
    const arr = Array.isArray(list) ? list : [];
    abHasMoreBatch = arr.length >= 30;
    abNextOffset = off + 30;
    abRender(arr, add);
    if (add) abScrollNext('ab');
  } catch (e) {
    if (my === abToken) toast('搜索失败，请稍后重试');
  } finally {
    if (my === abToken) { $('abLoading').classList.add('hidden'); abUpdateNext('ab'); }
  }
}
function abHideSuggest() { $('abSuggest').classList.add('hidden'); }
function abRenderSuggest(items, isHist) {
  const box = $('abSuggest');
  box.innerHTML = '';
  const head = document.createElement('div');
  head.className = 'ab-sg-head';
  head.innerHTML = '<span>' + (isHist ? '搜索历史（最多10条）' : '搜索联想') + '</span>' +
    (isHist ? '<button id="abClearHist">清空历史</button>' : '');
  box.appendChild(head);
  if (!items.length) box.insertAdjacentHTML('beforeend', '<div class="ab-sg-empty">输入书名或题材开始搜索</div>');
  items.forEach(w => {
    const d = document.createElement('div');
    d.className = 'ab-sg-item';
    d.innerHTML = '<span class="ic">' + (isHist ? '🕘' : '🔎') + '</span><span class="tx"></span>';
    d.querySelector('.tx').textContent = w;
    d.addEventListener('click', (e) => { e.stopPropagation(); abDoSearch(w); });
    box.appendChild(d);
  });
  box.classList.remove('hidden');
  const clr = $('abClearHist');
  if (clr) clr.addEventListener('click', (e) => {
    e.stopPropagation(); save(AB_HIST_KEY, []); abHideSuggest(); toast('搜索历史已清空');
  });
}
async function abSuggest(q) {
  const my = ++abSugToken;
  const s = String(q || '').trim();
  if (!s) { abRenderSuggest(abHist(), true); return; }
  abRenderSuggest(abHist().filter(w => w.indexOf(s) >= 0).slice(0, 6), true);
  try {
    const r = await fetch(api('/api/audiobook/suggest?q=' + encodeURIComponent(s)));
    const list = await r.json();
    if (my !== abSugToken || !abIsOpen) return;
    if (Array.isArray(list) && list.length) abRenderSuggest(list.slice(0, 10), false);
  } catch (e) { /* 联想失败时保留历史列表 */ }
}
// 顶栏 ✕ 已移除：关闭统一走底部 TAB / 系统返回键（switchTab、appBack 内部调用 abClose）
$('abSearchBtn').addEventListener('click', (e) => { e.stopPropagation(); abDoSearch(); });
$('abNextBtn').addEventListener('click', (e) => { e.stopPropagation(); abNextBatch(); });
$('abSearchInput').addEventListener('focus', () => abSuggest(''));
$('abSearchInput').addEventListener('click', () => { if (!$('abSearchInput').value.trim()) abSuggest(''); });
$('abSearchInput').addEventListener('input', () => abSuggest($('abSearchInput').value));
$('abSearchInput').addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); abDoSearch(); } });
$('abSearchInput').addEventListener('search', () => abDoSearch());
$('abStatus').addEventListener('click', abHideSuggest);
$('abList').addEventListener('click', abHideSuggest);
$('abResumeBtn').addEventListener('click', e => { e.stopPropagation(); abOpenResumeModal(); });
$('abResumeModalClose').addEventListener('click', e => { e.stopPropagation(); abCloseResumeModal(); });
$('abResumeModal').querySelector('.ab-modal-mask').addEventListener('click', abCloseResumeModal);
$('abResumeModalClear').addEventListener('click', e => {
  e.stopPropagation();
  if (!abClearArmed) {                    // 二次确认，避免误触清掉全部进度
    abClearArmed = 1;
    clearTimeout(abClearTimer);
    abClearTimer = setTimeout(() => { abClearArmed = 0; abRenderResumeBanner(); }, 4000);
    abRenderResumeBanner();
    return;
  }
  abClearArmed = 0; clearTimeout(abClearTimer);
  save(AB_PROG_KEY, {}); save(AB_LAST_KEY, '');
  toast('已清空全部收听记录');
  abRenderResumeBanner(); abRender(abLastRendered);
});

/* ---------------- 有声小说在线收听：独立音源 / 自动下一集 / 断点续播 ----------------
   音源：网易云电台（云函数 /api/audiobook/play 取集列表、/api/audiobook/url 取直链），
   <audio> 直连 https CDN（支持拖动进度）。进度按「电台 id」存 localStorage，
   下次点同一本自动续播；播完一集自动进入下一集；听书时暂停音乐避免两个声音同时响。 */
const AB_PROG_KEY = 'mp_ab_progress', AB_LAST_KEY = 'mp_ab_last';
const AB_WANT_KEY = 'mp_ab_want';          // 持久化「我想继续听」，页面被系统回收重载后据此自动续播
const AB_PROG_MAX = 30;
const abAudio = $('abAudio');
let abBook = null, abPrograms = [], abCurSerial = 0, abStart = 0, abHasMore = false;
let abPlayToken = 0, abBookToken = 0, abMusicWasPlaying = false, abPendingPos = 0;
let abLastSaveAt = 0, abSwitching = false;
let abWantPlaying = load(AB_WANT_KEY, false) === true, abGoodPos = 0;
function abSetWant(v) { abWantPlaying = !!v; save(AB_WANT_KEY, abWantPlaying); }
/* 列表底部「下 30 部」：有更多才显示按钮，到底显示「已全部加载」。
   两个模块（有声 in / 短剧 dr）共用一组函数，用前缀区分 DOM id。 */
let abPrevCount = 0, drPrevCount = 0;
function abUpdateNext(k) {
  const wrap = $(k + 'NextWrap'), btn = $(k + 'NextBtn'), end = $(k + 'NextEnd');
  if (!wrap || !btn || !end) return;
  const more = k === 'ab' ? abHasMoreBatch : drHasMore;
  const has = (k === 'ab' ? abLastRendered : drLastRendered).length > 0;
  wrap.classList.toggle('hidden', !has);
  btn.classList.toggle('hidden', !more);
  end.classList.toggle('hidden', more || !has);
  btn.disabled = false; btn.textContent = '⬇ 下 30 部';
}
function abSetNextLoading(k, add) {
  if (!add) return;
  const btn = $(k + 'NextBtn'); if (btn) { btn.disabled = true; btn.textContent = '加载中…'; }
}
function abScrollNext(k) {
  // 追加成功后，滚到新加载这批的第一条，让用户立刻看到新内容
  const box = $(k === 'ab' ? 'abList' : 'drList');
  if (!box) return;
  const items = box.querySelectorAll('.ab-item');
  const prev = k === 'ab' ? abPrevCount : drPrevCount;
  if (items[prev] && items[prev].scrollIntoView) items[prev].scrollIntoView({ block: 'start' });
}
let abLastRendered = [], abClearArmed = 0, abClearTimer = 0;
let abPsOwn = 0;                        // 评书分类：本类专属部数（状态行如实显示）

function abProgAll() { return load(AB_PROG_KEY, {}) || {}; }
function abProgGet(rid) { return abProgAll()[String(rid)] || null; }
function abProgSave(rid, o) {
  const all = abProgAll();
  all[String(rid)] = Object.assign({ at: Date.now() }, o);
  const keys = Object.keys(all).sort((a, b) => (all[b].at || 0) - (all[a].at || 0)).slice(0, AB_PROG_MAX);
  const out = {}; keys.forEach(k => { out[k] = all[k]; });
  save(AB_PROG_KEY, out);
  save(AB_LAST_KEY, String(rid));
}
/* 全部听过的书，按最近收听时间倒序 */
function abProgList() {
  const all = abProgAll();
  return Object.keys(all).map(k => all[k])
    .filter(p => p && p.radioId && p.serial > 0)
    .sort((a, b) => (b.at || 0) - (a.at || 0));
}
function abProgIndex() {
  const idx = {};
  abProgList().forEach(p => {
    if (p.bookId) idx['id:' + p.bookId] = p;
    if (p.title) idx['t:' + p.title] = p;
  });
  return idx;
}
function abProgDel(rid) {
  const all = abProgAll();
  delete all[String(rid)];
  save(AB_PROG_KEY, all);
  const rest = abProgList();
  if (load(AB_LAST_KEY, '') === String(rid)) save(AB_LAST_KEY, rest.length ? String(rest[0].radioId) : '');
  abRenderResumeBanner();
  abRender(abLastRendered);
}
function abSerialIdx(s) { return abPrograms.findIndex(p => p.serial === s); }
function abCurProg() { const i = abSerialIdx(abCurSerial); return i >= 0 ? abPrograms[i] : null; }
function abNextStart() { return abPrograms.length ? abPrograms[abPrograms.length - 1].serial : 0; }

function abPauseMusic() {
  abMusicWasPlaying = !!wantPlaying && !audio.paused;
  if (wantPlaying) { wantPlaying = false; save(LS.playing, false); }
  try { audio.pause(); } catch (e) {}
}
function abResumeMusic() {
  if (abMusicWasPlaying && curTrack) { wantPlaying = true; save(LS.playing, true); attemptResume(); }
  abMusicWasPlaying = false;
}
function abShowPlayer(show) {
  if (show) abCloseResumeModal();
  if (abKind === 'text') {          // 文字小说标签下不切听书页，避免把 abBrowse 顶出来
    $('abPlayerView').classList.add('hidden');
    $('abBrowse').classList.add('hidden');
    syncLayerNav();
    return;
  }
  $('abPlayerView').classList.toggle('hidden', !show);
  $('abBrowse').classList.toggle('hidden', show);
  if (!show) abRenderResumeBanner();
  // 听书播放页仍保留底部导航（只有短剧沉浸播放才隐藏）
  syncLayerNav();
}
/* 最近收听：进度本来就是「一本一条」存了最多 30 本，板块收进弹窗，
   由状态行右侧入口按钮唤起；一打开就全部展开（不再有「收起 / 全部」折叠），
   每条可续播 / 删除；「清空」在弹窗标题栏，需二次确认。 */
function abRenderResumeEntry() {
  const btn = $('abResumeBtn');
  const n = abProgList().length;
  $('abResumeModalTitle').textContent = '🎧 最近收听 · 共 ' + n + ' 部';
  const clr = $('abResumeModalClear');   // 标题栏清空按钮：文字 / 确认态 / 显隐随记录数同步
  if (clr) {
    clr.textContent = abClearArmed ? '再点一次清空' : '清空';
    clr.classList.toggle('warn', !!abClearArmed);
    clr.classList.toggle('hidden', !n);
  }
  if (!n) { btn.classList.add('hidden'); return; }
  btn.textContent = '🎧 最近收听 (' + n + ')';
  btn.classList.remove('hidden');
}
function abOpenResumeModal() {
  abCloseCatPanel();               // 与「榜单分类」弹窗互斥
  abClearArmed = 0; clearTimeout(abClearTimer);   // 每次打开重置二次确认
  abRenderResumeBanner();          // 同时刷新入口计数、弹窗标题与清空按钮
  $('abResumeModal').classList.remove('hidden');
}
function abCloseResumeModal() {
  abClearArmed = 0; clearTimeout(abClearTimer);
  $('abResumeModal').classList.add('hidden');
  abRenderResumeEntry();
}
function abRenderResumeBanner() {
  abRenderResumeEntry();
  const box = $('abResumeBox');
  const list = abProgList();
  if (!list.length) { box.innerHTML = ''; box.classList.add('hidden'); return; }
  const show = list;                      // 全部展开：一打开就列出所有听过的书
  // 当前听书层还开着且已有音源时，这本书直接回播放页，不必重新解析书源
  const curId = (abAudio && abAudio.src && abBook && abBook.radioId) ? String(abBook.radioId) : '';
  const isPlaying = !!curId && !abAudio.paused;
  let html = '';                          // 标题与「清空」都在弹窗标题栏，内容区只放卡片
  show.forEach(p => {
    const rid = String(p.radioId);
    const cur = rid === curId;
    html += '<div class="ab-resume' + (cur ? ' cur' : '') + '" data-rid="' + esc(rid) + '">' +
      '<span class="rr-ic">' + (cur ? (isPlaying ? '🎧' : '⏸') : '▶') + '</span>' +
      '<span class="rr-tx"><b>' + esc(p.title || '有声小说') + '</b>' +
        '<small>' + esc(p.epTitle || ('第 ' + (p.serial || 1) + ' 集')) + ' · 听到 ' +
        fmtSec((p.pos || 0) / 1000) + '</small></span>' +
      '<span class="rr-go">' + (cur ? (isPlaying ? '回到播放' : '继续播放') : '接着听 ›') + '</span>' +
      '<button class="rr-del" type="button" data-del="' + esc(rid) + '" aria-label="删除这条记录">✕</button>' +
    '</div>';
  });
  box.innerHTML = html;
  box.classList.remove('hidden');

  // 「收起 / 全部」已移除（默认全展开）；「清空」已移到弹窗标题栏并静态绑定
  box.querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', e => {
    e.stopPropagation(); abProgDel(b.getAttribute('data-del'));
  }));
  box.querySelectorAll('.ab-resume').forEach(row => row.addEventListener('click', e => {
    if (e.target && e.target.closest && e.target.closest('[data-del]')) return;
    abCloseResumeModal();
    const rid = row.getAttribute('data-rid');
    if (rid === curId) {
      abShowPlayer(true);
      if (abAudio.paused) { const pr = abAudio.play(); if (pr && pr.catch) pr.catch(() => {}); }
      return;
    }
    const p = abProgGet(rid);
    if (!p) return;
    abOpenBook({ id: p.bookId || ('ne:' + rid), title: p.title || '有声小说', pic: p.pic || '',
                 author: p.author || '', finish: p.finish || 0 });
  }));
}
function abUpdateBookMeta() {
  if (!abBook) return;
  $('abPvCover').src = abBook.pic || '';
  $('abPvTitle').textContent = abBook.title || '';
  $('abPvAuthor').textContent = (abBook.author ? abBook.author + ' · ' : '') + '共 ' + (abBook.total || 0) + ' 集';
  $('abPvBadge').textContent = abBook.finish === 2 ? '✅ 完结' : abBook.finish === 1 ? '🔄 在更' : '';
  $('abEpCount').textContent = '（已加载 ' + abPrograms.length + ' 集 / 共 ' + (abBook.total || 0) + ' 集）';
}
function abRenderEpisodes() {
  const box = $('abEpList');
  box.innerHTML = '';
  abPrograms.forEach(p => {
    const d = document.createElement('div');
    d.className = 'ab-ep' + (p.serial === abCurSerial ? ' cur' : '');
    d.innerHTML = '<span class="n">第' + p.serial + '集</span><span class="t"></span><span class="d">' + fmtDur(p.duration) + '</span>';
    d.querySelector('.t').textContent = p.title || '';
    d.addEventListener('click', () => abPlaySerial(p.serial, 0));
    box.appendChild(d);
  });
  $('abEpMore').classList.toggle('hidden', !abHasMore);
  abUpdateBookMeta();
}
async function abLoadMore(start, replace) {
  if (!abBook || !abBook.radioId) return false;
  const rid = abBook.radioId;
  $('abPvStatus').textContent = '正在加载更多集…';
  try {
    const srcId = (abBook && abBook.id) ? abBook.id : ('ne:' + rid);
    const r = await fetch(api('/api/audiobook/play?id=' + encodeURIComponent(srcId) +
      '&title=' + encodeURIComponent(abBook.title || '') + '&start=' + start + '&_v=108'));
    const d = await r.json();
    if (!abIsOpen || !abBook || abBook.radioId !== rid || !d.programs || !d.programs.length) return false;
    abStart = d.start; abHasMore = !!d.hasMore;
    if (replace) abPrograms = d.programs.slice();
    else {
      const seen = {}; abPrograms.forEach(p => { seen[p.serial] = 1; });
      d.programs.forEach(p => { if (!seen[p.serial]) { abPrograms.push(p); seen[p.serial] = 1; } });
      abPrograms.sort((a, b) => a.serial - b.serial);
    }
    abRenderEpisodes();
    return true;
  } catch (e) { return false; }
}
/* 书名核心词 + 选集内容校验（与云函数同规则，防旧 CDN 缓存里残留的错配结果）。 */
function abBookCore(t) {
  const raw = String(t || '').trim();
  const mm = /[《【]([^》】]{2,20})[》】]/.exec(raw);
  if (mm) return mm[1].trim();
  return raw.replace(/[《》【】\[\]|｜丨·•\/\\,，。!！?？:：—\-~～]/g, ' ').split(/\s+/)[0].trim().slice(0, 16);
}
function abEpConflict(programs, title) {
  const kw = abBookCore(title);
  if (!kw || kw.length < 2) return false;
  const short = kw.length >= 3 ? kw.slice(0, 2) : kw;
  const ns = (programs || []).slice(0, 10).map(p => String((p && (p.title || p.name)) || ''));
  if (!ns.length) return false;
  if (ns.some(n => n.indexOf(kw) >= 0 || (short.length >= 2 && n.indexOf(short) >= 0))) return false;
  const freq = {};
  ns.forEach(n => {
    const re = /[【《\[]([^】》\]]{2,16})[》】\]]/g; let m;
    while ((m = re.exec(n))) { const k = m[1].trim(); freq[k] = (freq[k] || 0) + 1; }
  });
  const top = Object.keys(freq).sort((a, b) => freq[b] - freq[a])[0];
  if (!top || freq[top] < 2) return false;
  return !(top.indexOf(kw) >= 0 || kw.indexOf(top) >= 0 ||
           (short.length >= 2 && (top.indexOf(short) >= 0 || short.indexOf(top) >= 0)));
}
/* 换台后「艺人」是否对得上：防旧 CDN 缓存里残留的「单田芳的书切成别人播的版本」。
   云函数已做同艺人换台，这里再兜一层，绝不把别人播的当单田芳播出去。 */
function abArtistConflict(d, title) {
  const a = (String(title || '').match(/单田芳|田连元|刘兰芳|连丽如|袁阔成|连阔如|田战义|马长辉|张少佐|王玥波|郭德纲|李庆丰/) || [])[0];
  if (!a || !d || !d.switched) return false;
  return String(d.radioName || '').indexOf(a) < 0;
}
/* 取书源：网易云偶发短时风控会返回空，自动重试 2 次（间隔 1.2s）。
   _t 随机参数避免重试命中同一个被缓存的失败响应。 */
async function abFetchPlay(id, title, start) {
  let last;
  for (let i = 0; i < 3; i++) {
    // 首次用稳定 URL 命中边缘缓存（只缓存成功响应）；失败重试才加随机参数绕过缓存
    const u = api('/api/audiobook/play?id=' + encodeURIComponent(id) +
      '&title=' + encodeURIComponent(title || '') + '&start=' + start +
      (i ? '&_t=' + Date.now() + Math.random() : '&_v=108'));
    try {
      const d = await (await fetch(u)).json();
      if (d && d.programs && d.programs.length) return d;
      last = new Error((d && d.error) || 'empty');
    } catch (e) { last = e; }
    if (i < 2) await new Promise(res => setTimeout(res, 2000));
  }
  throw last || new Error('empty');
}
async function abOpenBook(x) {
  if (!abIsOpen) return;
  const my = ++abBookToken;
  abPauseMusic();
  abShowPlayer(true);
  abPlayToken++;                       // 作废上一本书未返回的取链
  abBook = { id: x.id, title: x.title || '', author: x.author || '', pic: x.pic || '',
             finish: x.finish || 0, total: 0, radioId: '' };
  abPrograms = []; abCurSerial = 0; abStart = 0; abHasMore = false; abSwitching = false;
  try { abAudio.pause(); } catch (e) {}
  $('abEpList').innerHTML = '';
  $('abPvEp').textContent = '—';
  $('abPvStatus').textContent = '正在加载书源…';
  abUpdateBookMeta();
  try {
    let d = await abFetchPlay(x.id, x.title || '', 0);
    if (my !== abBookToken || !abIsOpen) return;
    if (!d.programs || !d.programs.length) throw new Error('empty');
    /* 防旧 CDN 缓存 / 旧云函数结果：选集内容与书名不符时强制回源重试一次；
       仍不符就停在这里，绝不自动播放「标题写白眉大侠、内容放济公大传」。 */
    const mismatch = dd => abEpConflict(dd.programs, abBook.title) || abArtistConflict(dd, abBook.title);
    if (mismatch(d)) {
      $('abPvStatus').textContent = '资源对不上书名/播讲者，正在换可播版本…';
      try {
        const r2 = await fetch(api('/api/audiobook/play?id=' + encodeURIComponent(x.id) +
          '&title=' + encodeURIComponent(abBook.title || '') + '&start=0&force=' + Date.now() + Math.random()));
        const d2 = await r2.json();
        if (d2 && d2.programs && d2.programs.length && !mismatch(d2)) d = d2;
      } catch (e) { /* 保持原结果 */ }
      if (my !== abBookToken || !abIsOpen) return;
      if (mismatch(d)) {
        abPrograms = [];
        $('abPvStatus').textContent = abArtistConflict(d, abBook.title)
          ? '暂无这位播讲者的可播版本，换一本试试' : '这本的资源与书名不符，换一本试试';
        toast('这本暂时听不了，换一本试试');
        return;
      }
    }
    abBook.radioId = String(d.radioId || '');
    abBook.total = d.total || 0;
    abStart = d.start || 0; abHasMore = !!d.hasMore;
    abPrograms = d.programs;
    /* 换了电台就把标题/封面改成实际电台，保证「标题 ↔ 选集」一致；
       id 同步到新电台（可能是喜马拉雅 xm: 官方专辑），后续翻页不会再回到坏电台。
       author 必须保留：让用户看清是谁播的，绝不悄悄把「单田芳」换成别人。 */
    if (d.switched) abBook.id = /^xm:/.test(abBook.radioId) ? abBook.radioId : ('ne:' + abBook.radioId);
    if (d.switched && d.radioName) {
      abBook.title = String(d.radioName).split(/[|｜丨]/)[0].trim().slice(0, 24) || abBook.title;
      if (d.radioPic) abBook.pic = d.radioPic;
      toast('原版已下架，已切到：' + abBook.title);
    } else if (d.switched) toast('原版已下架，已切到可播电台');
    abRenderEpisodes();
    const saved = abProgGet(abBook.radioId);
    if (saved && saved.serial > 0) {
      if (abSerialIdx(saved.serial) >= 0) { abPlaySerial(saved.serial, saved.pos || 0); return; }
      const st = Math.max(0, Math.floor((saved.serial - 1) / 300) * 300);
      const ok = await abLoadMore(st, true);
      if (my !== abBookToken || !abIsOpen) return;
      if (ok && abSerialIdx(saved.serial) >= 0) { abPlaySerial(saved.serial, saved.pos || 0); return; }
    }
    abPlaySerial(abPrograms[0].serial, 0);
  } catch (e) {
    if (my === abBookToken) {
      $('abPvStatus').textContent = '没找到这本书的可播资源，换一本试试';
      toast('这本暂时听不了，换一本试试');
    }
  }
}
function abSaveNow() {
  if (abSwitching || !abBook || !abBook.radioId || !abCurSerial) return;
  const p = abCurProg();
  abProgSave(abBook.radioId, {
    radioId: abBook.radioId, bookId: abBook.id,
    title: abBook.title, pic: abBook.pic, author: abBook.author, finish: abBook.finish,
    serial: abCurSerial, pos: Math.round((abAudio.currentTime || 0) * 1000),
    epTitle: p ? p.title : ''
  });
}
async function abPlaySerial(serial, pos) {
  const my = ++abPlayToken;
  abSwitching = true;                 // 切集期间不写进度，避免旧时间写到新集
  let idx = abSerialIdx(serial);
  if (idx < 0) {
    const st = Math.max(0, Math.floor((serial - 1) / 300) * 300);
    const ok = await abLoadMore(st, true);
    if (my !== abPlayToken || !abIsOpen) return;
    idx = abSerialIdx(serial);
    if (!ok || idx < 0) { abSwitching = false; toast('这一集暂时加载不到'); return; }
  }
  const p = abPrograms[idx];
  abCurSerial = serial;
  $('abPvEp').textContent = '第 ' + p.serial + ' 集 · ' + p.title;
  abRenderEpisodes();
  $('abPvStatus').textContent = '正在获取音频…';
  $('abSeek').value = 0; $('abCurTime').textContent = '0:00'; $('abDur').textContent = fmtDur(p.duration);
  try {
    const r = await fetch(api('/api/audiobook/url?songId=' + encodeURIComponent(p.songId)));
    const d = await r.json();
    if (my !== abPlayToken || !abIsOpen) return;
    if (!d.url) throw new Error('no url');
    abPendingPos = Math.max(0, (Number(pos) || 0) / 1000);
    try { abAudio.pause(); } catch (e) {}
    abAudio.src = d.url;
    abAudio.load();
    abSetWant(true);                 // 标记「想听」：切后台/页面回收后据此自动续播
    abMediaSession();
    const pr = abAudio.play();
    if (pr && pr.catch) pr.catch(() => {
      if (my === abPlayToken) { abSwitching = false; $('abPvStatus').textContent = '点「▶ 播放」开始收听'; }
    });
  } catch (e) {
    if (my === abPlayToken) {
      abSwitching = false;
      $('abPvStatus').textContent = '这一集取不到音频，点「下一集」试试';
      toast('这一集暂无音源，试试下一集');
    }
  }
}
function abNext() {
  if (!abBook || !abPrograms.length) return;
  const i = abSerialIdx(abCurSerial);
  if (i < 0) return;
  if (i + 1 < abPrograms.length) { abPlaySerial(abPrograms[i + 1].serial, 0); return; }
  if (abHasMore) {
    abLoadMore(abNextStart(), false).then(ok => {
      const j = abSerialIdx(abCurSerial);
      if (ok && j >= 0 && j + 1 < abPrograms.length) abPlaySerial(abPrograms[j + 1].serial, 0);
      else toast('已经是最后一集了');
    });
  } else toast('已听完这本书的全部集数');
}
function abPrev() {
  const i = abSerialIdx(abCurSerial);
  if (i > 0) abPlaySerial(abPrograms[i - 1].serial, 0);
  else toast('已经是第一集了');
}
abAudio.addEventListener('loadedmetadata', () => {
  const seek = abPendingPos; abPendingPos = 0;
  if (seek > 0 && isFinite(abAudio.duration) && seek < abAudio.duration - 1) {
    try { abAudio.currentTime = seek; } catch (e) {}
  }
  $('abDur').textContent = fmtSec(abAudio.duration);
  $('abPvStatus').textContent = seek > 0 ? '✅ 已接着上次位置播放' : '正在播放';
  abSwitching = false;
  abSaveNow();
});
abAudio.addEventListener('playing', () => {
  abSwitching = false;
  abSetWant(true);
  $('abPlay').textContent = '⏸ 暂停';
  $('abPvStatus').textContent = '正在播放';
  abMediaSession();
  abRenderResumeBanner();
});
/* pause 不动 want：系统切后台掐断音频也会触发 pause，只有用户主动点暂停才清除意图 */
abAudio.addEventListener('pause', () => { $('abPlay').textContent = '▶ 播放'; abSaveNow(); abMediaSession(); abRenderResumeBanner(); });
abAudio.addEventListener('timeupdate', () => {
  if (isFinite(abAudio.duration) && abAudio.duration > 0)
    $('abSeek').value = Math.round(abAudio.currentTime / abAudio.duration * 1000);
  $('abCurTime').textContent = fmtSec(abAudio.currentTime);
  if ((abAudio.currentTime || 0) > 0.5) abGoodPos = Math.round(abAudio.currentTime * 1000);
  const now = Date.now();
  if (now - abLastSaveAt > 3000) { abLastSaveAt = now; abSaveNow(); }
});
abAudio.addEventListener('ended', () => { abSaveNow(); abNext(); });
abAudio.addEventListener('error', () => {
  abSwitching = false;   // 加载失败也要允许写进度，避免卡在切集状态导致进度永不保存
  if (abAudio.src) $('abPvStatus').textContent = '音频加载失败，点「下一集」试试';
});
$('abPlay').addEventListener('click', () => {
  if (!abAudio.src) { const p = abCurProg(); if (p) abPlaySerial(p.serial, 0); return; }
  if (abAudio.paused) { abSetWant(true); const pr = abAudio.play(); if (pr && pr.catch) pr.catch(() => {}); }
  else { abSetWant(false); abAudio.pause(); }   // 用户主动暂停：不再自动续播
});
$('abPrev').addEventListener('click', abPrev);
$('abNext').addEventListener('click', abNext);
$('abPvBack').addEventListener('click', () => abShowPlayer(false));
$('abEpMore').addEventListener('click', () => abLoadMore(abNextStart(), false));
$('abSeek').addEventListener('input', () => {
  if (!isFinite(abAudio.duration) || abAudio.duration <= 0) return;
  const t = (Number($('abSeek').value) / 1000) * abAudio.duration;
  try { abAudio.currentTime = t; } catch (e) {}
  $('abCurTime').textContent = fmtSec(t);
});
$('abSeek').addEventListener('change', abSaveNow);
/* ---------------- 听书后台续播：切出去再回来不退出、不静音、不从头 ----------------
   手机浏览器切后台会掐断 <audio>、甚至回收页面；旧逻辑只保存进度、不做任何恢复，
   于是「正在播 → 切出去 → 回来」就停在暂停 / 回到首页。这里补四层：
   ① want 持久化 ② 切回前台同步 play ③ 看门狗 ④ 页面重载自动回到听书页续播。 */
function abRecoverPos() {
  if (!abBook || !abCurSerial || abSwitching) return;
  const t = abAudio.currentTime || 0;
  if (t > 0.5) { abGoodPos = Math.round(t * 1000); return; }
  if (abAudio.paused) return;                 // 还没恢复播放，先别 seek
  const saved = abProgGet(abBook.radioId);
  const pos = saved && saved.serial === abCurSerial ? (saved.pos || 0) : abGoodPos;
  const sec = (Number(pos) || 0) / 1000;
  if (sec > 1 && isFinite(abAudio.duration) && sec < abAudio.duration - 1) {
    try { abAudio.currentTime = sec; } catch (e) {}
  }
}
function abResume() {
  if (!abWantPlaying || !abIsOpen || !abBook || !abAudio.src) return;
  if (abAudio.paused) { const p = abAudio.play(); if (p && p.catch) p.catch(() => {}); }
  abRecoverPos();
}
function abMediaSession() {
  if (!('mediaSession' in navigator)) return;
  try {
    const mm = navigator.mediaSession;
    if (typeof MediaMetadata === 'function') mm.metadata = new MediaMetadata({
      title: (abBook && abBook.title) || '有声小说',
      artist: (abBook && abBook.author) || '口袋音乐 · 听书',
      album: '第 ' + abCurSerial + ' 集',
      artwork: (abBook && abBook.pic) ? [{ src: abBook.pic, sizes: '512x512', type: 'image/jpeg' }] : []
    });
    mm.playbackState = abAudio.paused ? 'paused' : 'playing';
    mm.setActionHandler('play', () => { abSetWant(true); const p = abAudio.play(); if (p && p.catch) p.catch(() => {}); });
    mm.setActionHandler('pause', () => { abSetWant(false); abAudio.pause(); });
    mm.setActionHandler('nexttrack', () => abNext());
    mm.setActionHandler('previoustrack', () => abPrev());
  } catch (e) {}
}
/* 页面被系统回收后重新加载：自动回到听书页，并从上次那一集、那个位置继续 */
function abAutoRestore() {
  if (!abWantPlaying) return;
  const last = load(AB_LAST_KEY, '');
  const p = last ? abProgGet(last) : null;
  if (!p || !p.radioId || !p.title) { abSetWant(false); return; }
  wantPlaying = false; save(LS.playing, false);   // 别让音乐和听书抢声音
  try { audio.pause(); } catch (e) {}
  abOpen();
  abOpenBook({ id: p.bookId || ('ne:' + p.radioId), title: p.title,
               pic: p.pic || '', author: p.author || '', finish: p.finish || 0 });
  toast('已接着上次收听继续播放');
}
window.addEventListener('pagehide', abSaveNow);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { abSaveNow(); return; }
  abResume();      // 切回前台：在事件上下文内同步 play，避免被自动播放策略拦
});
window.addEventListener('pageshow', () => { if (abWantPlaying) abResume(); });
setInterval(() => {
  if (document.hidden || !abWantPlaying || !abIsOpen || !abBook || !abAudio.src) return;
  if (abAudio.paused) { const p = abAudio.play(); if (p && p.catch) p.catch(() => {}); }
  abRecoverPos();
}, 1200);

/* ================= 电影（网易公版正片直链）=================
   片源：public.163.com 公版影像典藏，著作权保护期已终止，mp4 直链。
   直链有 Referer 防盗链：页面已设 <meta referrer=no-referrer>，video 再加 referrerpolicy。
   内置片单 MOVIE_LIB + 用户粘贴自定义的存 localStorage；不碰云函数/Blob 额度。 */
const MP_CUSTOM_KEY = 'mp_movie_custom';
let mpCur = null, mpVideo = null, mpPlaying = false;

function mpAll() {
  let custom = [];
  try { custom = JSON.parse(localStorage.getItem(MP_CUSTOM_KEY) || '[]'); } catch (e) { custom = []; }
  if (!Array.isArray(custom)) custom = [];
  const lib = (typeof MOVIE_LIB !== 'undefined' && Array.isArray(MOVIE_LIB)) ? MOVIE_LIB : [];
  return custom.concat(lib);                 // 用户粘贴的排在前面
}
function mpSaveCustom(list) {
  try { localStorage.setItem(MP_CUSTOM_KEY, JSON.stringify(list)); } catch (e) {}
}
function mpFmtDur(sec) {
  sec = Number(sec) || 0;
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s).padStart(2, '0');
}
function movieRenderList() {
  const box = $('mpList');
  if (!box) return;
  const list = mpAll();
  if (!list.length) { box.innerHTML = '<div class="mp-empty">暂无影片，可在上方粘贴 mp4/m3u8 直链添加</div>'; return; }
  box.innerHTML = list.map((m, i) => {
    const year = m.y || (String(m.t || '').match(/(\d{4})/) || [])[1] || '';
    const isCustom = i < (list.length - ((typeof MOVIE_LIB !== 'undefined' && MOVIE_LIB.length) || 0));
    return '<div class="mp-card" data-mp-i="' + i + '">' +
      (m.c ? '<img class="mp-cover" src="' + m.c + '" alt="" loading="lazy">' : '') +
      (isCustom ? '<button class="mp-del" data-mp-del="' + i + '" type="button" aria-label="删除">✕</button>' : '') +
      '<div class="mp-body"><div class="mp-name">' + esc(m.t || m.title || '未命名') + '</div>' +
      '<div class="mp-sub">' + (year ? '<span class="mp-year">' + year + '</span>' : '') +
      '<span>' + mpFmtDur(m.d || m.dur) + '</span>' + (m.desc ? '<span>' + esc(m.desc.slice(0, 12)) + '</span>' : '') +
      '</div></div></div>';
  }).join('');
}
/* 电影/电视剧与短剧共用 drShortsPane + drPlayerView；切换 kind 时重置状态并重载。 */
function drSwitchKind(kind) {
  if (drKind === kind && drCats.length) return;
  if (drKind === 'movie' && kind === 'drama') enterDrop('dr:' + drSrc + ':' + (drCurCat.id || ''));
  if (drKind === 'drama' && kind === 'movie') enterDrop('mv:' + mvType + ':' + (drCurCat.id || ''));
  drKind = kind;
  drShowPlayer(false);
  mpClosePlayer();
  drCats = [];
  drQuery = ''; drMode = 'cat'; drPage = 1;
  $('drSearchInput').value = '';
  $('drSuggest').classList.add('hidden');
  drCloseCatPanel();
  $('moviePane').classList.add('hidden');
  $('drShortsPane').classList.remove('hidden');
  $('drCatBtn').classList.remove('hidden');
  if (kind === 'movie') {
    drCurCat = { id: 'all', name: mvType === 'tv' ? '📺 全部剧集' : '🎬 全部电影' };
    drLoadMvSources();          // 下拉菜单的资源源清单以云函数为准
  }
  else drCurCat = Object.assign({}, DR_DEFAULT_CAT);
  drApplySrcBtn();
  if (!drIsOpen) return;
  fetch(drApi('/cats')).then(r => r.json()).then(d => {
    if (Array.isArray(d) && d.length) {
      drCats = d;
      if (d[0]) drCurCat = { id: d[0].id, name: d[0].name };
    }
    drAfterCats();
    if (drCatPanelOpen && drIsOpen) drRenderCatKindBody();
  }).catch(() => {});
  drLoadCat(drCurCat.id, 1);
}
function movieOpenPane() { drSwitchKind('movie'); }
/* 轻量复位到短剧：drOpen/drClose 调用它；仅从电影模式退出时才清 drCats 让 drOpen 重载短剧分类 */
function movieClosePane() {
  const wasMovie = drKind === 'movie';
  drKind = 'drama';
  if (wasMovie) {
    drCats = [];
    enterDrop('dr:' + drSrc + ':' + (drCurCat.id || ''));  // 丢弃短剧旧缓存：电影内容占用了 drList
    if ($('drList')) $('drList').innerHTML = '';
  }
  if ($('moviePane')) $('moviePane').classList.add('hidden');
  if ($('drShortsPane')) $('drShortsPane').classList.remove('hidden');
  if ($('drCatBtn')) $('drCatBtn').classList.remove('hidden');
  drApplySrcBtn();
}
function mpOpenPlayer(i) {
  const m = mpAll()[i];
  if (!m || !m.u) { toast('该影片直链无效'); return; }
  mpCur = Object.assign({}, m, { idx: i });
  $('mpTitle').textContent = m.t || m.title || '电影';
  $('mpMeta').textContent = (m.desc ? m.desc + ' · ' : '') + '时长 ' + mpFmtDur(m.d || m.dur) + (m.isCustom ? ' · 自定义' : ' · 公版正片');
  $('mpDel').classList.toggle('hidden', i >= mpAll().length - ((typeof MOVIE_LIB !== 'undefined' && MOVIE_LIB.length) || 0));
  $('moviePlayer').classList.remove('hidden');
  syncLayerNav();
  // 动态创建 video：referrerpolicy 必须在设置 src 之前
  const box = $('mpVideoBox');
  box.innerHTML = '';
  const v = document.createElement('video');
  v.setAttribute('playsinline', '');
  v.setAttribute('controls', '');
  v.setAttribute('referrerpolicy', 'no-referrer');
  v.preload = 'auto';
  v.src = m.u;
  box.appendChild(v);
  mpVideo = v;
  mpPlaying = true;
  const p = v.play(); if (p && p.catch) p.catch(() => {});
}
function mpClosePlayer() {
  if (!mpVideo && $('moviePlayer').classList.contains('hidden')) return;
  if (mpVideo) { try { mpVideo.pause(); } catch (e) {} }
  if (mpVideo) { mpVideo.removeAttribute('src'); mpVideo.load(); }
  if (mpVideo && mpVideo.parentNode) mpVideo.parentNode.removeChild(mpVideo);
  mpVideo = null; mpCur = null; mpPlaying = false;
  $('moviePlayer').classList.add('hidden');
  $('mpVideoBox').innerHTML = '';
  syncLayerNav();
}
function mpParseInput(raw) {
  raw = String(raw || '').trim();
  if (!raw) return null;
  // 直接是直链
  if (/^https?:\/\/.+\.(mp4|m3u8)(\?|$)/i.test(raw)) {
    return { t: '自定义影片', u: raw.replace(/^http:/, 'https:'), d: 0, c: '', desc: '自定义直链', isM3u8: /m3u8/i.test(raw) };
  }
  // 网易 vid（V + 8位字母数字，共 9 位）
  const m = raw.match(/\b(V[A-Z0-9]{8})\b/i);
  if (m) return { vid: m[1].toUpperCase() };
  return null;
}
async function mpAddCustom() {
  const raw = $('mpInput').value;
  const parsed = mpParseInput(raw);
  if (!parsed) { toast('请粘贴 mp4/m3u8 直链或网易 vid（如 VJR5DNL20）'); return; }
  let item;
  if (parsed.vid) {
    toast('正在解析 ' + parsed.vid + '…');
    try {
      const r = await fetch('https://so.v.163.com/mobile/getBatchOnlineVideo.do?vidstr=' + encodeURIComponent(parsed.vid));
      const j = await r.json();
      const v = (j.data && j.data.video_list || [])[0];
      if (!v) { toast('未找到该 vid 的影片'); return; }
      const url = (v.m3u8SdUrl || v.mp4SdUrl || '').replace(/^http:/, 'https:');
      if (!url) { toast('该 vid 无可用直链'); return; }
      item = { t: v.title || parsed.vid, u: url, d: Number(v.playlength) || 0,
               c: (v.imgpath || '').replace(/^http:/, 'https:'), desc: (v.description || '自定义').slice(0, 40),
               y: (String(v.title || '').match(/(\d{4})/) || [])[1] || '', isM3u8: /m3u8/.test(url) };
    } catch (e) { toast('解析失败：' + e.message); return; }
  } else {
    item = parsed;
  }
  const custom = mpAll().slice(0, mpAll().length - ((typeof MOVIE_LIB !== 'undefined' && MOVIE_LIB.length) || 0));
  custom.unshift(item);
  mpSaveCustom(custom);
  $('mpInput').value = '';
  movieRenderList();
  toast('已添加：' + (item.t || '影片'));
}
function mpDeleteCustom(i) {
  const libLen = (typeof MOVIE_LIB !== 'undefined' && MOVIE_LIB.length) || 0;
  if (i >= mpAll().length - libLen) { toast('内置影片不可删除'); return; }
  const custom = mpAll().slice(0, mpAll().length - libLen);
  custom.splice(i, 1);
  mpSaveCustom(custom);
  movieRenderList();
  toast('已删除');
}
$('mpList').addEventListener('click', (e) => {
  const del = e.target.closest('[data-mp-del]');
  if (del) { e.stopPropagation(); mpDeleteCustom(Number(del.dataset.mpDel)); return; }
  const card = e.target.closest('[data-mp-i]');
  if (card) mpOpenPlayer(Number(card.dataset.mpI));
});
$('mpAddBtn').addEventListener('click', (e) => { e.stopPropagation(); mpAddCustom(); });
$('mpInput').addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); mpAddCustom(); } });
$('mpBack').addEventListener('click', (e) => { e.stopPropagation(); mpClosePlayer(); });
$('mpDel').addEventListener('click', (e) => {
  e.stopPropagation();
  if (mpCur && typeof mpCur.idx === 'number') { const i = mpCur.idx; mpClosePlayer(); mpDeleteCustom(i); }
});
$('mpVideoBox').addEventListener('click', (e) => { e.stopPropagation(); });

/* ---------------- 免费短剧：搜索 + 分类 + 每批30部（完结优先）+ 在线播放 + 观看记忆 ----------------
   数据：云函数 /api/drama/*（苹果CMS 采集接口），剧集为 m3u8，用 hls.js 直连 CDN 播放。
   <video> 完全动态创建/插拔：只有打开播放页才插入 DOM，退出立刻移除并清源，
   保证其它页面 DOM 里 0 个视频元素（QQ 浏览器嗅探球不会残留）。
   观看进度按剧 id 存 localStorage（最多 30 部），支持续播、自动下一集、最近观看列表。 */
const DR_HIST_KEY = 'mp_dr_hist';
const DR_PROG_KEY = 'mp_dr_progress', DR_LAST_KEY = 'mp_dr_last';
const DR_SRC_KEY = 'mp_dr_src';   // 当前短剧资源源：ffzy（非凡）/ gs（光速）
const DR_PROG_MAX = 30;
const DR_DEFAULT_CAT = { id: 'finish', name: '✅ 完结精选' };
const DR_SRC_LIST = [
  { id: 'ffzy', name: '非凡资源', meta: '分集观看 · 19,000+ 部' },
  { id: 'gs',   name: '光速资源', meta: '整剧播放 · 9 大短剧分类' }
];
let drSrc = (() => { const s = load(DR_SRC_KEY, 'ffzy'); return s === 'gs' ? 'gs' : 'ffzy'; })();
/* drKind：'drama'=免费短剧（非凡/光速），'movie'=电影/电视剧（光速采集站）。
   电影标签复用短剧的浏览层与播放页 DOM，仅接口/分类/历史隔离；drama 模式行为完全不变。 */
let drKind = 'drama';
let mvType = (() => { const t = load('mp_movie_type', 'movie'); return t === 'tv' ? 'tv' : 'movie'; })();  // 电影/电视剧两类
/* 电影/剧集资源源：auto=服务端自动选；lz/bfzy/wj/gs=指定首选源（云函数失败仍兜底）。
   清单由 /api/movie/sources 覆盖，下面是接口未回来时的内置默认，需与云函数 MV_SRC_INFO 一致。 */
const MV_SRC_KEY = 'mp_movie_src';
const MV_SRC_DEFAULT = [
  { id: 'auto', name: '自动（推荐）', meta: '按出口可用性自动选源，挂了自动换' },
  { id: 'lz',   name: '量子资源', meta: '约 16.8 万条 · m3u8 直链' },
  { id: 'bfzy', name: '暴风资源', meta: '约 17.5 万条 · m3u8 直链' },
  { id: 'wj',   name: '无尽资源', meta: '约 12.7 万条 · m3u8 直链' },
  { id: 'gs',   name: '光速资源', meta: '电影约 4.1 万部 · 出口不稳，仅兜底' }
];
function mvSrcValid(s) { return MV_SRC_DEFAULT.some(x => x.id === s); }
let mvSrc = (() => { const s = load(MV_SRC_KEY, 'auto'); return mvSrcValid(s) ? s : 'auto'; })();
let mvSrcList = MV_SRC_DEFAULT.slice();
let mvActiveSrc = '';        // 云函数本次实际生效的源（可能与首选不同 = 自动兜底）
function mvSrcName(id) { const x = mvSrcList.find(s => s.id === id); return x ? x.name.replace('（推荐）', '') : (id || ''); }
function drLoadMvSources() {
  fetch(api('/api/movie/sources')).then(r => r.json()).then(d => {
    if (Array.isArray(d) && d.length && d.every(x => x && x.id && x.name)) mvSrcList = d;
  }).catch(() => {});
}
/* 按 kind 生成接口路径：drama→/api/drama/*，movie→/api/movie/*（带 type + src 参数） */
function drApi(path, extra) {
  if (drKind === 'movie') {
    const q = 'type=' + mvType + '&src=' + encodeURIComponent(mvSrc) + (extra ? '&' + extra : '');
    // 播放接口 movie 不用 type，用 id；其余统一带 type
    if (path.indexOf('/play') >= 0) return api('/api/movie' + path + (extra ? '?' + extra : ''));
    return api('/api/movie' + path + '?' + q);
  }
  const s = 'src=' + drSrc + (extra ? '&' + extra : '');
  return api('/api/drama' + path + '?' + s + (extra ? '' : ''));
}
let drIsOpen = false, drMode = 'cat', drQuery = '', drToken = 0, drSugToken = 0;
let drCats = [], drCurCat = Object.assign({}, DR_DEFAULT_CAT);
let drPage = 1, drHasMore = true, drCatPanelOpen = false;
let drLastRendered = [], drClearArmed = 0, drClearTimer = 0;

/* 播放器状态 */
let drBook = null, drEps = [], drCurEp = 0, drPendingPos = 0;
let drHls = null, drVideo = null, drPlayToken = 0, drBookToken = 0;
let drMusicWasPlaying = false, drLastSaveAt = 0, drSwitching = false, drSwitchTimer = 0;
let drSwipeY = null, drSwipeX = 0, drSwipeT = 0, drLastSwipe = 0;
/* 方案 B 沉浸式：倍速 / 控件自动淡出 / 选集抽屉 / 切集动画 */
const DR_RATES = [1, 1.25, 1.5, 2, 0.75];
const DR_EP_PAGE = 30;                 // 选集抽屉每页 30 集（1-30 / 31-60 / ...）
let drRateVal = 1, drIdleTimer = 0, drEpsOpen = false, drFlashTimer = 0, drEpRange = 0;

/* ---------- 浏览：搜索 / 历史 / 联想 / 分类 / 每批30部 ---------- */
const MV_HIST_KEY = 'mp_movie_hist';
function drHistKey() { return drKind === 'movie' ? MV_HIST_KEY : DR_HIST_KEY; }
function drHist() { return load(drHistKey(), []); }
function drPushHist(q) {
  const h = drHist().filter(x => x !== q);
  h.unshift(q);
  save(drHistKey(), h.slice(0, 10));
}
function drOpen(cat) {
  drIsOpen = true;
  focusLayerTab('dr');           // 从任何入口进入都高亮底部「视频」
  drCloseResumeModal();
  mpClosePlayer();               // 从底部 TAB 重进：关掉电影播放页
  movieClosePane();              // 回到「免费短剧」标签
  $('dramaLayer').classList.remove('hidden');
  $('drSuggest').classList.add('hidden');
  drCurCat = Object.assign({}, DR_DEFAULT_CAT);
  drShowPlayer(false);           // 每次进来先回剧单（显示最近观看）
  drCloseCatPanel();
  if (!drCats.length) {
    fetch(drApi('/cats')).then(r => r.json()).then(d => {
      if (Array.isArray(d) && d.length) drCats = d;
      drAfterCats();
      if (drCatPanelOpen && drIsOpen) drRenderCatPanel();
    }).catch(() => {});
  } else drRenderTopicBar();
  drApplySrcBtn();
  // 15 分钟内重复进入且剧单还在：跳过重新拉第 1 页，保留滚动位置与已加载批次
  if (cat) drLoadCat(cat, 1);     // 指定分类直达：属于主动切换，照常加载
  else if (drMode === 'search') drLoadCat(null, 1);   // 上次停在搜索态：必须重拉分类列表
  else enterOrLoad('dr:' + drSrc + ':' + (drCurCat.id || ''),
    () => !!$('drList').querySelector('.ab-item'), () => drLoadCat(null, 1));
  drSyncTabs();                   // 每次进短剧层默认回到「免费短剧」标签
  syncLayerNav();                 // 剧单页：显示底部导航
}
function drClose(switching) {
  drIsOpen = false;
  drCloseResumeModal();
  mpClosePlayer();                      // 退出视频层：释放电影 video
  movieClosePane();                     // 复位电影面板，下次进来默认短剧
  fqTtsStop();                          // 切到视频层：朗读必须停
  drToken++; drSugToken++; drBookToken++; drPlayToken++;
  drSaveNow();                   // 退出前把「当前集 + 进度」写牢
  drDetachVideo();               // 摘除 <video>，其它页面 DOM 里 0 个视频元素
  drSwitching = false;
  $('dramaLayer').classList.add('hidden');
  $('drSuggest').classList.add('hidden');
  drCloseCatPanel();
  drShowPlayer(false);
  // 层间互切（视频 ↔ 小说）时不做「退出层」收尾，交给 switchTab 收口
  if (!switching) {
    drResumeMusic();             // 进短剧前在放的音乐，退出后接着放
    restoreLayerTab();           // 底部高亮回到进入视频前的 TAB
  }
  syncLayerNav();                // 层已关闭：恢复常规导航
}
/* ---------- 资源切换：短剧=非凡/光速；电影=电影/电视剧 ---------- */
function drSourceLabel() {
  if (drKind === 'movie') return mvType === 'tv' ? '电视剧' : '电影';
  return drSrc === 'gs' ? '光速' : '非凡';
}
function drApplySrcBtn() {
  $('drSrcBtn').textContent = drSourceLabel() + ' ▾';
  const inp = $('drSearchInput');
  if (inp) inp.placeholder = drKind === 'movie' ? '搜索片名 / 题材…' : '搜索剧名 / 题材…';
}
/* 搜索框下方的题材胶囊：随资源源切换，非凡显示非凡全部分类，光速显示光速全部分类。
   样式直接复用有声小说的 .ab-topicbar / .ab-cat，点一下即切分类并回到第 1 批。 */
function drRenderTopicBar() {
  const box = $('drTopicBar'); if (!box) return;
  box.innerHTML = '';
  drCats.forEach(c => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'ab-cat' + (drMode === 'cat' && c.id === drCurCat.id ? ' active' : '');
    b.textContent = c.name;
    b.addEventListener('click', e => {
      e.stopPropagation();
      drSelectCate({ id: c.id, name: c.name });
    });
    box.appendChild(b);
  });
}
function drSelectCate(c) {
  drCurCat = { id: c.id, name: c.name };
  drMode = 'cat'; drQuery = ''; drPage = 1;
  $('drSearchInput').value = '';
  $('drSuggest').classList.add('hidden');
  drCloseCatPanel();
  drRenderTopicBar();
  drLoadCat(c.id, 1);
}
/* 分类数据异步回来后：把 drCurCat 的显示名同步成真实分类名（切源时原来会显示 id），再刷胶囊 */
function drAfterCats() {
  const c = drCats.find(x => x.id === drCurCat.id);
  if (c && c.name !== drCurCat.name) {
    drCurCat.name = c.name;
    if (drMode === 'cat' && $('drStatus').textContent.indexOf('正在加载') < 0)
      $('drStatus').textContent = drStatusText() + '（已加载 ' + drLastRendered.length + ' 部）';
  }
  drRenderTopicBar();
}
const MV_TYPE_LIST = [
  { id: 'movie', name: '🎬 电影', meta: '动作 / 喜剧 / 爱情 / 剧情… 4万+ 部' },
  { id: 'tv',    name: '📺 电视剧', meta: '大陆 / 欧美 / 港澳 / 韩剧… 1.5万+ 部' }
];
function drRenderSrcMenu() {
  const box = $('drSrcMenu');
  box.innerHTML = '';
  const head = document.createElement('div');
  head.className = 'dr-src-head';
  head.textContent = drKind === 'movie' ? '选择类型（切换后重新加载）' : '选择短剧资源源（切换后重新加载）';
  box.appendChild(head);
  if (drKind === 'movie') {
    MV_TYPE_LIST.forEach(s => {
      const it = document.createElement('div');
      it.className = 'dr-src-item' + (s.id === mvType ? ' cur' : '');
      it.innerHTML = '<span class="ic">' + (s.id === mvType ? '✓' : '▶') + '</span>' +
        '<span><span class="tx">' + esc(s.name) + '</span>' +
        '<div class="meta">' + esc(s.meta) + '</div></span>';
      it.addEventListener('click', e => { e.stopPropagation(); drSwitchType(s.id); });
      box.appendChild(it);
    });
    /* 第二段：资源源（可见、可手动切），清单来自 /api/movie/sources */
    const h2 = document.createElement('div');
    h2.className = 'dr-src-head sub';
    h2.textContent = '资源源（切换后重新加载）';
    box.appendChild(h2);
    mvSrcList.forEach(s => {
      const it = document.createElement('div');
      it.className = 'dr-src-item' + (s.id === mvSrc ? ' cur' : '');
      it.innerHTML = '<span class="ic">' + (s.id === mvSrc ? '✓' : '▶') + '</span>' +
        '<span><span class="tx">' + esc(s.name) + '</span>' +
        '<div class="meta">' + esc(s.meta || '') + '</div></span>';
      it.addEventListener('click', e => { e.stopPropagation(); drSwitchMvSrc(s.id); });
      box.appendChild(it);
    });
    return;
  }
  DR_SRC_LIST.forEach(s => {
    const it = document.createElement('div');
    it.className = 'dr-src-item' + (s.id === drSrc ? ' cur' : '');
    it.innerHTML = '<span class="ic">' + (s.id === drSrc ? '✓' : '▶') + '</span>' +
      '<span><span class="tx">' + esc(s.name) + '</span>' +
      '<div class="meta">' + esc(s.meta) + '</div></span>';
    it.addEventListener('click', e => { e.stopPropagation(); drSwitchSrc(s.id); });
    box.appendChild(it);
  });
}
/* 电影/电视剧两类切换：复用短剧切源的收尾逻辑（重置分类/列表/搜索） */
function drSwitchType(next) {
  drCloseSrcMenu();
  if (next === mvType) return;
  mvType = next === 'tv' ? 'tv' : 'movie';
  save('mp_movie_type', mvType);
  drApplySrcBtn();
  toast('已切换到' + (mvType === 'tv' ? '电视剧' : '电影'));
  if (!drIsOpen) return;
  drShowPlayer(false);
  drCats = [];
  drQuery = ''; drMode = 'cat'; drPage = 1;
  $('drSearchInput').value = '';
  $('drSuggest').classList.add('hidden');
  drCloseCatPanel();
  const defCat = mvType === 'tv' ? 'all' : 'all';
  fetch(drApi('/cats')).then(r => r.json()).then(d => {
    if (Array.isArray(d) && d.length) drCats = d;
    drCurCat = Object.assign({}, d && d[0] ? { id: d[0].id, name: d[0].name } : { id: defCat, name: '全部' });
    drAfterCats();
  }).catch(() => {});
  drLoadCat(defCat, 1);
}
/* 电影/剧集资源源切换：与 drSwitchType 同构（重置分类/列表/搜索、清会话缓存、重载第 1 批）。
   指定源失败时云函数仍会按序兜底，实际生效源由列表返回值写进 mvActiveSrc。 */
function drSwitchMvSrc(next, fromCatPanel) {
  drCloseSrcMenu();
  if (!mvSrcValid(next) || next === mvSrc) { if (fromCatPanel) drRenderCatSrcTabs(); return; }
  mvSrc = next;
  save(MV_SRC_KEY, mvSrc);
  mvActiveSrc = '';
  drApplySrcBtn();
  toast(mvSrc === 'auto' ? '已切换到自动选源' : '已切换到' + mvSrcName(mvSrc));
  if (!drIsOpen) return;
  drShowPlayer(false);
  enterDrop('mv:' + mvType + ':' + (drCurCat.id || ''));
  drCats = [];
  drQuery = ''; drMode = 'cat'; drPage = 1;
  $('drSearchInput').value = '';
  $('drSuggest').classList.add('hidden');
  if (fromCatPanel) {
    drRenderCatSrcTabs();
    $('drCats').innerHTML = '<div class="ab-cat-panel-head">正在加载' + esc(mvSrcName(mvSrc)) + '分类…</div>';
  } else drCloseCatPanel();
  fetch(drApi('/cats')).then(r => r.json()).then(d => {
    if (Array.isArray(d) && d.length) drCats = d;
    drCurCat = Object.assign({}, d && d[0] ? { id: d[0].id, name: d[0].name } : { id: 'all', name: '全部' });
    drAfterCats();
    if (drCatPanelOpen && drIsOpen) drRenderCatKindBody();
  }).catch(() => {});
  drLoadCat('all', 1);
}
function drCloseSrcMenu() {
  $('drSrcMenu').classList.add('hidden');
  $('drSrcBtn').classList.remove('on');
}
function drSwitchSrc(next, fromCatPanel) {
  drCloseSrcMenu();
  if (next === drSrc) { if (fromCatPanel) drRenderCatSrcTabs(); return; }
  drSrc = next === 'gs' ? 'gs' : 'ffzy';
  save(DR_SRC_KEY, drSrc);
  drApplySrcBtn();
  toast('已切换到' + drSourceLabel() + '资源');
  if (!drIsOpen) return;
  // 若在播放页，退回剧单
  drShowPlayer(false);
  // 分类按源重载；列表/搜索重置
  drCats = [];
  drQuery = ''; drMode = 'cat';
  $('drSearchInput').value = '';
  $('drSuggest').classList.add('hidden');
  if (fromCatPanel) {
    // 从分类弹窗内切换：弹窗保持打开，标签即时高亮，分类区显示加载中
    drRenderCatSrcTabs();
    $('drCats').innerHTML = '<div class="ab-cat-panel-head">正在加载' + drSourceLabel() + '分类…</div>';
  } else {
    drCloseCatPanel();
  }
  fetch(drApi('/cats')).then(r => r.json()).then(d => {
    if (Array.isArray(d) && d.length) drCats = d;
    drAfterCats();                       // 胶囊条立刻换成当前源的分类，并同步显示名
    if (drCatPanelOpen && drIsOpen) drRenderCatKindBody();
  }).catch(() => {});
  drRenderTopicBar();
  drLoadCat(DR_DEFAULT_CAT.id, 1);   // 切源后统一回到「完结精选」第 1 批
}
/* 顶栏「分类」弹窗：免费短剧题材 + 音乐视频分类共用一个弹窗，顶部按类型切换。
   电影模式下顶部改为「电影 / 电视剧」两类，直接切类型。 */
let drCatKind = 'drama';   // 'drama' | 'video'；电影模式复用为 'movie' | 'tv'
const DR_CAT_KINDS = [{ id: 'drama', name: '免费短剧' }, { id: 'video', name: '音乐视频' }];
const MV_CAT_KINDS = [{ id: 'movie', name: '🎬 电影' }, { id: 'tv', name: '📺 电视剧' }];
function drRenderCatKindTabs() {
  const box = $('drCatKindTabs');
  if (!box) return;
  const kinds = drKind === 'movie' ? MV_CAT_KINDS : DR_CAT_KINDS;
  const cur = drKind === 'movie' ? mvType : drCatKind;
  box.innerHTML = kinds.map(k =>
    '<button type="button" class="dr-cat-kind-tab' + (k.id === cur ? ' active' : '') +
    '" data-kind="' + k.id + '">' + esc(k.name) + '</button>'
  ).join('');
  box.querySelectorAll('.dr-cat-kind-tab').forEach(b => {
    b.addEventListener('click', e => {
      e.stopPropagation();
      const k = b.dataset.kind;
      if (drKind === 'movie') {
        if (k !== mvType) drSwitchType(k);       // 电影模式：切电影/电视剧并重载
        drRenderCatKindTabs();
        return;
      }
      drCatKind = k;
      drRenderCatKindTabs();
      drRenderCatKindBody();
    });
  });
}
function drRenderCatKindShell() {
  // 完整分类表入口：只在电影/剧集分类弹窗标题行显示（截图红框位置）
  $('drCatFullBtn').classList.toggle('hidden', drKind !== 'movie');
  if (drKind === 'movie') {
    $('drCatModalTitle').textContent = mvType === 'tv' ? '📺 电视剧分类' : '🎬 电影分类';
    $('drCatSrcTabs').classList.remove('hidden');  // 电影模式：顶部电影/电视剧 tab + 资源源快切
    drRenderCatSrcTabs();
    return;
  }
  const isVideo = drCatKind === 'video';
  $('drCatModalTitle').textContent = isVideo ? '🎬 音乐视频分类' : '🎬 短剧题材分类';
  $('drCatSrcTabs').classList.toggle('hidden', isVideo);   // 音乐视频没有非凡/光速源之分
  if (!isVideo) drRenderCatSrcTabs();
}
function drRenderVideoCats() {
  const box = $('drCats');
  box.innerHTML = '';
  const head = document.createElement('div');
  head.className = 'ab-cat-panel-head sub';
  head.textContent = '🎬 点击直达音乐视频（' + HOME_VIDEO_CATS.length + '）';
  box.appendChild(head);
  HOME_VIDEO_CATS.forEach((name, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    const page = i + 1;
    b.className = 'ab-cat-item' +
      (!$('videoFeed').classList.contains('hidden') && vfPage === page ? ' active' : '');
    b.textContent = name;
    b.addEventListener('click', e => {
      e.stopPropagation();
      drCloseCatPanel();                 // 先收弹窗，视频层(z-index 138)会盖住顶栏
      if (page === 1) vfOpenFeed(); else vfOpenFeed(page, name);
    });
    box.appendChild(b);
  });
}
/* 分类弹窗最下面：显示当前资源源的真实短剧总量（非凡 t=36 总量 / 光速 9 分类合计）。
   按源缓存 + token 防串，切源时立即刷新，不重复打云函数。 */
let drCountToken = 0;
const drCountCache = {};                 // src -> { total, cats }
/* 已核实快照（2026-12-01 本机直连上游实测）：非凡=短剧大类 t=36 total；
   光速=9 个短剧分类 t=44..52 total 之和。云函数出口取不到实时值时的最后兜底，
   保证分类弹窗底部一定显示真实数量，不出现「暂时没取到 / 0 部」。 */
const DR_COUNT_FALLBACK = {
  ffzy: { total: 19875, cats: 12 },
  gs:   { total: 40246, cats: 11 }
};
function drCountHtml(src, o) {
  if (drKind === 'movie') {
    const label = (mvType === 'tv' ? '电视剧' : '电影') + (mvActiveSrc ? ' · ' + mvSrcName(mvActiveSrc) : '');
    if (!o || !o.total) return '📊 ' + label + ' · 总量暂时没取到，稍后再试';
    return '📊 ' + label + ' · 共 <b>' + Number(o.total).toLocaleString('zh-CN') + '</b> 部 · ' +
      (Number(o.cats) || 0) + ' 个分类';
  }
  const label = (src === 'gs' ? '光速' : '非凡') + '资源';
  if (!o || !o.total) return '📊 ' + label + ' · 总量暂时没取到，稍后再试';
  return '📊 ' + label + ' · 共 <b>' + Number(o.total).toLocaleString('zh-CN') + '</b> 部短剧 · ' +
    (Number(o.cats) || 0) + ' 个分类';
}
function drRenderCatCount() {
  const el = $('drCatCount'); if (!el) return;
  el.classList.toggle('hidden', drCatKind === 'video');
  if (drCatKind === 'video') return;
  const src = drSrc, my = ++drCountToken;
  const ckey = drKind === 'movie' ? 'mv:' + mvSrc + ':' + mvType : src;
  const hit = drCountCache[ckey];
  if (hit) { el.innerHTML = drCountHtml(ckey, hit); return; }
  el.textContent = drKind === 'movie'
    ? '📊 正在统计' + (mvType === 'tv' ? '电视剧' : '电影') + '总量…'
    : '📊 正在统计' + drSourceLabel() + '资源短剧总量…';
  const countUrl = drKind === 'movie'
    ? api('/api/movie/count?type=' + mvType + '&src=' + encodeURIComponent(mvSrc))
    : api('/api/drama/count?src=' + encodeURIComponent(src));
  fetch(countUrl).then(r => r.json()).then(d => {
    if (my !== drCountToken) return;
    if (drKind === 'movie' && mvType !== (d.type || '')) { /* type 已切换，丢弃 */ }
    let o = { total: Number(d.total) || 0, cats: drKind === 'movie' ? (drCats.length || 0) : (Number(d.cats) || 0) };
    // 云函数实时取不到（边缘出口不可达 / 旧实例返回 0）→ 用已核实快照，不显示空白
    if (!o.total && drKind !== 'movie' && DR_COUNT_FALLBACK[src]) o = DR_COUNT_FALLBACK[src];
    if (o.total) drCountCache[ckey] = o;
    el.innerHTML = drCountHtml(ckey, o);
  }).catch(() => {
    if (my !== drCountToken) return;
    if (drKind !== 'movie' && src !== drSrc) return;
    el.innerHTML = drCountHtml(ckey, drKind === 'movie' ? null : DR_COUNT_FALLBACK[src]);
  });
}
function drRenderCatKindBody() {
  drRenderCatKindShell();
  if (drCatKind === 'video') drRenderVideoCats(); else drRenderCatPanel();
  drRenderCatCount();                   // 分类网格下面那行统计
}
/* 分类弹窗里的资源源快切标签：短剧=非凡/光速；电影/剧集=自动+四个采集源 */
function drRenderCatSrcTabs() {
  const box = $('drCatSrcTabs');
  if (!box) return;
  const isMovie = drKind === 'movie';
  const list = isMovie ? mvSrcList : DR_SRC_LIST;
  const cur = isMovie ? mvSrc : drSrc;
  box.innerHTML = list.map(s =>
    '<button type="button" class="dr-cat-src-tab' + (s.id === cur ? ' active' : '') +
    '" data-src="' + esc(s.id) + '">' + esc(s.name.replace('（推荐）', '')) + '</button>'
  ).join('');
  box.querySelectorAll('.dr-cat-src-tab').forEach(b => {
    b.addEventListener('click', e => {
      e.stopPropagation();
      if (isMovie) drSwitchMvSrc(b.dataset.src, true);
      else drSwitchSrc(b.dataset.src, true);
    });
  });
}
$('drSrcBtn').addEventListener('click', e => {
  e.stopPropagation();
  drCloseResumeModal(); drHideSuggest();
  // 只关分类弹窗本身，不动源菜单
  $('drCatModal').classList.add('hidden');
  $('drCatBtn').classList.remove('on');
  $('drCatBtn').textContent = '🎬 分类';
  drCatPanelOpen = false;
  const m = $('drSrcMenu');
  const open = m.classList.contains('hidden');
  m.classList.toggle('hidden', !open);
  $('drSrcBtn').classList.toggle('on', open);
  if (open) drRenderSrcMenu();
});
document.addEventListener('click', e => {
  if (!$('drSrcMenu') || $('drSrcMenu').classList.contains('hidden')) return;
  if (!e.target.closest('#drSrcMenu') && !e.target.closest('#drSrcBtn')) drCloseSrcMenu();
});
function drCloseCatPanel() {
  drCatPanelOpen = false;
  drCatKind = 'drama';                 // 每次打开默认回到「免费短剧」分类
  $('drCatModal').classList.add('hidden');
  $('drCatBtn').classList.remove('on');
  $('drCatBtn').textContent = '🎬 分类';
  drCloseSrcMenu();
}
function drRenderCatPanel() {
  const box = $('drCats');
  box.innerHTML = '';
  // 标题与关闭已在弹窗标题栏，内容区只放分类项
  drCats.forEach(c => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'ab-cat-item' + (drMode === 'cat' && c.id === drCurCat.id ? ' active' : '');
    b.textContent = c.name;
    b.addEventListener('click', e => {
      e.stopPropagation();
      drSelectCate({ id: c.id, name: c.name });
    });
    box.appendChild(b);
  });
}
async function drOpenCatPanel() {
  drCloseResumeModal();            // 与「最近观看」弹窗互斥，避免两层叠在一起
  drCatPanelOpen = true;
  drCatKind = 'drama';             // 每次打开默认停在「免费短剧」分类
  $('drCatBtn').classList.add('on');
  $('drCatBtn').textContent = '🎬 分类';
  $('drCatModal').classList.remove('hidden');
  drRenderCatKindTabs();
  drRenderCatKindShell();
  if (!drCats.length) {
    $('drCats').innerHTML = '<div class="ab-cat-panel-head">正在加载分类…</div>';
    try {
      const r = await fetch(drApi('/cats'));
      const d = await r.json();
      drCats = Array.isArray(d) && d.length ? d : [Object.assign({}, DR_DEFAULT_CAT)];
    } catch (e) { drCats = [Object.assign({}, DR_DEFAULT_CAT)]; }
    drAfterCats();
    if (!drCatPanelOpen || !drIsOpen) return;
  }
  drRenderCatKindBody();
}
$('drCatBtn').addEventListener('click', e => {
  e.stopPropagation();
  if (drCatPanelOpen) drCloseCatPanel(); else drOpenCatPanel();
});
$('drCatModalClose').addEventListener('click', e => { e.stopPropagation(); drCloseCatPanel(); });
$('drCatModal').querySelector('.ab-modal-mask').addEventListener('click', drCloseCatPanel);
function drStatusText() {
  let tag = '[' + drSourceLabel() + '] ';
  if (drKind === 'movie' && mvActiveSrc) {
    // 指定源优先但失败被兜底时，明确标出「已自动切换」，避免界面显示与实际片源不一致
    const fell = mvSrc !== 'auto' && mvActiveSrc !== mvSrc ? '·已兜底' : '';
    tag = '[' + drSourceLabel() + ' · ' + mvSrcName(mvActiveSrc) + fell + '] ';
  }
  if (drMode === 'search') return tag + '🔎 搜索「' + drQuery + '」· 第 ' + drPage + ' 批';
  return tag + '🎬 ' + drCurCat.name + ' · 第 ' + drPage + ' 批';
}
function drRender(list, append) {
  const box = $('drList');
  const add = !!append;
  const start = add ? drLastRendered.length : 0;
  drPrevCount = start;
  if (!add) {
    drLastRendered = list || [];
    box.innerHTML = '';
  } else {
    drLastRendered = drLastRendered.concat(list || []);
  }
  $('drStatus').textContent = drStatusText() + '（已加载 ' + drLastRendered.length + ' 部）';
  if (!add && !list.length) { box.innerHTML = '<div class="ab-empty">这一类暂时没有内容，点「分类」换一类或搜索剧名</div>'; return; }
  const empty = box.querySelector('.ab-empty'); if (empty) empty.remove();
  const progIdx = drProgIndex();          // 看过的剧在列表里也标出「接着看」
  (list || []).forEach((x, i) => {
    const row = document.createElement('div');
    const prog = progIdx['id:' + x.id] || progIdx['t:' + (x.title || '')];
    row.className = 'ab-item' + (x.finish === 2 ? ' done' : '') + (prog ? ' heard' : '');
    const badge = x.finish === 2 ? '<span class="ab-badge done">✅ 完结</span>'
      : x.finish === 1 ? '<span class="ab-badge serial">🔄 在更</span>'
      : '<span class="ab-badge unknown">状态未标注</span>';
    const hint = prog
      ? '🎬 接着看 · ' + esc(prog.epTitle || ('第 ' + (prog.ep || 1) + ' 集')) + ' · 看到 ' + fmtSec(prog.pos || 0)
      : '▶ 点击观看 · 自动下一集 · 记忆进度';
    row.innerHTML =
      '<img class="ab-cover" alt="" loading="lazy" src="' + esc(x.pic || '') + '" onerror="this.style.visibility=\'hidden\'">' +
      '<div class="ab-meta">' +
        '<div class="ab-name">' + esc(x.title || '') + '</div>' +
        '<div class="ab-sub">' + esc(x.remarks || '') + (x.total ? ' · ' + x.total + '集' : '') + (x.actor ? ' · ' + esc(x.actor) : '') + '</div>' +
        '<div class="ab-tags">' + badge + '<span class="ab-src">' + esc(x.type || '短剧') + '</span></div>' +
        '<div class="ab-play-hint">' + hint + '</div>' +
      '</div>';
    row.addEventListener('click', () => { drHideSuggest(); drOpenBook(x); });
    box.appendChild(row);
  });
  abUpdateNext('dr');
}
async function drLoadCat(cat, page, append) {
  const my = ++drToken;
  const add = !!append;
  drMode = 'cat';
  if (cat && !add) {
    if (typeof cat === 'object') drCurCat = { id: cat.id, name: cat.name };  // 弹窗直达
    else {
      const found = drCats.find(c => c.id === cat);
      drCurCat = found ? { id: found.id, name: found.name }
                       : { id: cat, name: (cat === drCurCat.id ? drCurCat.name : cat) };
    }
  }
  drPage = Math.max(1, Number(page) || 1);
  $('drLoading').classList.remove('hidden');
  if (!add) $('drList').innerHTML = '';
  $('drStatus').textContent = '正在加载「' + drCurCat.name + '」第 ' + drPage + ' 批…';
  if (drCatPanelOpen && drCatKind === 'drama') drRenderCatPanel();
  if (!add) drRenderTopicBar();          // 高亮跟随当前分类；搜索态由 drDoSearch 清掉
  abSetNextLoading('dr', add);
  try {
    const r = await fetch(drApi('/list', 'cat=' + encodeURIComponent(drCurCat.id) + '&page=' + drPage));
    const d = await r.json();
    if (my !== drToken || !drIsOpen) return;
    if (drKind === 'movie' && d.src) mvActiveSrc = d.src;
    drHasMore = !!d.hasMore;
    drRender(Array.isArray(d.list) ? d.list : [], add);
    enterMark(drKind === 'movie' ? ('mv:' + mvType + ':' + (drCurCat.id || ''))
                                 : ('dr:' + drSrc + ':' + (drCurCat.id || '')));
    if (add) abScrollNext('dr');
  } catch (e) {
    if (my === drToken) toast('加载失败，请稍后重试');
  } finally {
    if (my === drToken) { $('drLoading').classList.add('hidden'); abUpdateNext('dr'); }
  }
}
function drNextBatch() {
  drHideSuggest();
  if (!drHasMore) { toast('已经没有更多了'); return; }
  if (drMode === 'search') drDoSearch(drQuery, drPage + 1, true);
  else drLoadCat(drCurCat.id, drPage + 1, true);
}
async function drDoSearch(q, page, append) {
  const query = String(q || $('drSearchInput').value || '').trim();
  if (!query) { toast('请输入剧名或题材'); return; }
  const add = !!append;
  drPushHist(query);
  drMode = 'search'; drQuery = query;
  drRenderTopicBar();                    // 搜索态不高亮任何题材胶囊
  drPage = Math.max(1, Number(page) || 1);
  $('drSearchInput').value = query;
  drHideSuggest(); drCloseCatPanel();
  try { $('drSearchInput').blur(); } catch (e) {}
  const my = ++drToken;
  $('drLoading').classList.remove('hidden');
  if (!add) $('drList').innerHTML = '';
  $('drStatus').textContent = '正在搜索「' + query + '」第 ' + drPage + ' 批…';
  abSetNextLoading('dr', add);
  try {
    const r = await fetch(drApi('/search', 'q=' + encodeURIComponent(query) + '&page=' + drPage));
    const d = await r.json();
    if (my !== drToken || !drIsOpen) return;
    if (drKind === 'movie' && d.src) mvActiveSrc = d.src;
    drHasMore = !!d.hasMore;
    const arr = Array.isArray(d.list) ? d.list : [];
    drRender(arr, add);
    if (add) abScrollNext('dr');
  } catch (e) {
    if (my === drToken) toast('搜索失败，请稍后重试');
  } finally {
    if (my === drToken) { $('drLoading').classList.add('hidden'); abUpdateNext('dr'); }
  }
}
function drHideSuggest() { $('drSuggest').classList.add('hidden'); }
function drRenderSuggest(items, isHist) {
  const box = $('drSuggest');
  box.innerHTML = '';
  const head = document.createElement('div');
  head.className = 'ab-sg-head';
  head.innerHTML = '<span>' + (isHist ? '搜索历史（最多10条）' : '搜索联想') + '</span>' +
    (isHist ? '<button id="drClearHist">清空历史</button>' : '');
  box.appendChild(head);
  if (!items.length) box.insertAdjacentHTML('beforeend', '<div class="ab-sg-empty">输入剧名或题材开始搜索</div>');
  items.forEach(w => {
    const d = document.createElement('div');
    d.className = 'ab-sg-item';
    d.innerHTML = '<span class="ic">' + (isHist ? '🕘' : '🔎') + '</span><span class="tx"></span>';
    d.querySelector('.tx').textContent = w;
    d.addEventListener('click', (e) => { e.stopPropagation(); drDoSearch(w, 1); });
    box.appendChild(d);
  });
  box.classList.remove('hidden');
  const clr = $('drClearHist');
  if (clr) clr.addEventListener('click', (e) => {
    e.stopPropagation(); save(drHistKey(), []); drHideSuggest(); toast('搜索历史已清空');
  });
}
async function drSuggest(q) {
  const my = ++drSugToken;
  const s = String(q || '').trim();
  if (!s) { drRenderSuggest(drHist(), true); return; }
  drRenderSuggest(drHist().filter(w => w.indexOf(s) >= 0).slice(0, 6), true);
  try {
    const r = await fetch(drApi('/suggest', 'q=' + encodeURIComponent(s)));
    const list = await r.json();
    if (my !== drSugToken || !drIsOpen) return;
    if (Array.isArray(list) && list.length) drRenderSuggest(list.slice(0, 10), false);
  } catch (e) { /* 联想失败时保留历史列表 */ }
}
// 顶栏 ✕ 已移除：关闭统一走底部 TAB / 系统返回键（switchTab、appBack 内部调用 drClose）
// 顶栏双标签：免费短剧 ↔ 音乐视频（后者打开全屏刷视频层，退出后回到免费短剧）
$('drTabs').addEventListener('click', (e) => {
  const b = e.target.closest('.dr-tab');
  if (!b) return;
  e.stopPropagation();
  const tab = b.dataset.drTab;
  const feedOn = !$('videoFeed').classList.contains('hidden');
  if (tab === 'video') { mpClosePlayer(); if (!feedOn) { if (drKind === 'movie') movieClosePane(); vfOpenFeed(); } }
  else if (tab === 'movie') {
    if (feedOn) vfCloseFeed();
    movieOpenPane();
  } else {
    if (feedOn) vfCloseFeed();
    mpClosePlayer();
    if (drKind === 'movie') drSwitchKind('drama');   // 从电影切回短剧：重载短剧分类/列表
    else movieClosePane();
  }
  drSyncTabs();
});
$('drSearchBtn').addEventListener('click', (e) => { e.stopPropagation(); drDoSearch('', 1); });
$('drNextBtn').addEventListener('click', (e) => { e.stopPropagation(); drNextBatch(); });
$('drSearchInput').addEventListener('focus', () => drSuggest(''));
$('drSearchInput').addEventListener('click', () => { if (!$('drSearchInput').value.trim()) drSuggest(''); });
$('drSearchInput').addEventListener('input', () => drSuggest($('drSearchInput').value));
$('drSearchInput').addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); drDoSearch('', 1); } });
$('drSearchInput').addEventListener('search', () => drDoSearch('', 1));
$('drStatus').addEventListener('click', drHideSuggest);
$('drList').addEventListener('click', drHideSuggest);
$('drResumeBtn').addEventListener('click', e => { e.stopPropagation(); drOpenResumeModal(); });
$('drResumeModalClose').addEventListener('click', e => { e.stopPropagation(); drCloseResumeModal(); });
$('drResumeModal').querySelector('.ab-modal-mask').addEventListener('click', drCloseResumeModal);
$('drResumeModalClear').addEventListener('click', e => {
  e.stopPropagation();
  if (!drClearArmed) {                    // 二次确认，避免误触清掉全部进度
    drClearArmed = 1;
    clearTimeout(drClearTimer);
    drClearTimer = setTimeout(() => { drClearArmed = 0; drRenderResumeBanner(); }, 4000);
    drRenderResumeBanner();
    return;
  }
  drClearArmed = 0; clearTimeout(drClearTimer);
  save(DR_PROG_KEY, {}); save(DR_LAST_KEY, '');
  toast('已清空全部观看记录');
  drRenderResumeBanner(); drRender(drLastRendered);
});

/* ---------- 观看记忆：按剧 id 存最多 30 部 ---------- */
function drProgAll() { return load(DR_PROG_KEY, {}) || {}; }
function drProgGet(id) { return drProgAll()[String(id)] || null; }
function drProgSave(id, o) {
  const all = drProgAll();
  all[String(id)] = Object.assign({ at: Date.now() }, o);
  const keys = Object.keys(all).sort((a, b) => (all[b].at || 0) - (all[a].at || 0)).slice(0, DR_PROG_MAX);
  const out = {}; keys.forEach(k => { out[k] = all[k]; });
  save(DR_PROG_KEY, out);
  save(DR_LAST_KEY, String(id));
}
function drProgList() {
  const all = drProgAll();
  return Object.keys(all).map(k => all[k])
    .filter(p => p && p.id && p.ep > 0)
    .sort((a, b) => (b.at || 0) - (a.at || 0));
}
function drProgIndex() {
  const idx = {};
  drProgList().forEach(p => {
    if (p.id) idx['id:' + p.id] = p;
    if (p.title) idx['t:' + p.title] = p;
  });
  return idx;
}
function drProgDel(id) {
  const all = drProgAll();
  delete all[String(id)];
  save(DR_PROG_KEY, all);
  const rest = drProgList();
  if (load(DR_LAST_KEY, '') === String(id)) save(DR_LAST_KEY, rest.length ? String(rest[0].id) : '');
  drRenderResumeBanner();
  drRender(drLastRendered);
}
function drSaveNow() {
  if (!drIsOpen || !drBook || !drVideo || !drEps.length || drSwitching) return;
  const pos = drVideo.currentTime || 0;
  if (pos <= 0 && !drPendingPos) return;
  drProgSave(drBook.id, {
    id: drBook.id, title: drBook.title, pic: drBook.pic,
    remarks: drBook.remarks, finish: drBook.finish,
    ep: drCurEp + 1, epTitle: (drEps[drCurEp] || {}).name || ('第 ' + (drCurEp + 1) + ' 集'),
    pos: Math.floor(pos)
  });
}
/* 最近观看：板块收进弹窗，一打开就全部展开；「清空」在标题栏，需二次确认 */
function drRenderResumeEntry() {
  const btn = $('drResumeBtn');
  const n = drProgList().length;
  $('drResumeModalTitle').textContent = '🎬 最近观看 · 共 ' + n + ' 部';
  const clr = $('drResumeModalClear');   // 标题栏清空按钮：文字 / 确认态 / 显隐随记录数同步
  if (clr) {
    clr.textContent = drClearArmed ? '再点一次清空' : '清空';
    clr.classList.toggle('warn', !!drClearArmed);
    clr.classList.toggle('hidden', !n);
  }
  if (!n) { btn.classList.add('hidden'); return; }
  btn.textContent = '🎬 最近观看 (' + n + ')';
  btn.classList.remove('hidden');
}
function drOpenResumeModal() {
  drCloseCatPanel();               // 与「短剧题材分类」弹窗互斥
  drClearArmed = 0; clearTimeout(drClearTimer);   // 每次打开重置二次确认
  drRenderResumeBanner();          // 同时刷新入口计数、弹窗标题与清空按钮
  $('drResumeModal').classList.remove('hidden');
}
function drCloseResumeModal() {
  drClearArmed = 0; clearTimeout(drClearTimer);
  $('drResumeModal').classList.add('hidden');
  drRenderResumeEntry();
}
function drRenderResumeBanner() {
  drRenderResumeEntry();
  const box = $('drResumeBox');
  const list = drProgList();
  if (!list.length) { box.innerHTML = ''; box.classList.add('hidden'); return; }
  const show = list;                      // 全部展开：一打开就列出所有看过的剧
  const curId = (drVideo && drVideo.src && drBook) ? String(drBook.id) : '';
  const isPlaying = !!curId && !drVideo.paused;
  let html = '';                          // 标题与「清空」都在弹窗标题栏，内容区只放卡片
  show.forEach(p => {
    const id = String(p.id);
    const cur = id === curId;
    html += '<div class="ab-resume' + (cur ? ' cur' : '') + '" data-id="' + esc(id) + '">' +
      '<span class="rr-ic">' + (cur ? (isPlaying ? '▶' : '⏸') : '▶') + '</span>' +
      '<span class="rr-tx"><b>' + esc(p.title || '短剧') + '</b>' +
        '<small>' + esc(p.epTitle || ('第 ' + (p.ep || 1) + ' 集')) + ' · 看到 ' + fmtSec(p.pos || 0) + '</small></span>' +
      '<span class="rr-go">' + (cur ? (isPlaying ? '回到播放' : '继续播放') : '接着看 ›') + '</span>' +
      '<button class="rr-del" type="button" data-del="' + esc(id) + '" aria-label="删除这条记录">✕</button>' +
    '</div>';
  });
  box.innerHTML = html;
  box.classList.remove('hidden');
  // 「收起 / 全部」已移除（默认全展开）；「清空」已移到弹窗标题栏并静态绑定
  box.querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', e => {
    e.stopPropagation(); drProgDel(b.getAttribute('data-del'));
  }));
  box.querySelectorAll('.ab-resume').forEach(row => row.addEventListener('click', e => {
    if (e.target && e.target.closest && e.target.closest('[data-del]')) return;
    drCloseResumeModal();
    const id = row.getAttribute('data-id');
    if (id === curId) {
      drShowPlayer(true);
      if (drVideo.paused) { const pr = drVideo.play(); if (pr && pr.catch) pr.catch(() => {}); }
      return;
    }
    const p = drProgGet(id);
    if (!p) return;
    drOpenBook({ id: p.id, title: p.title, pic: p.pic, remarks: p.remarks, finish: p.finish, total: 0 }, p);
  }));
}

/* ---------- 在线播放：hls.js + 动态 <video> + 自动下一集 + 断点续播 ---------- */
function drPauseMusic() {
  if (!drMusicWasPlaying && !!wantPlaying && !audio.paused) drMusicWasPlaying = true;
  if (wantPlaying) { wantPlaying = false; save(LS.playing, false); }
  try { audio.pause(); } catch (e) {}
}
function drResumeMusic() {
  if (drMusicWasPlaying && curTrack) { wantPlaying = true; save(LS.playing, true); attemptResume(); }
  drMusicWasPlaying = false;
}
function drShowPlayer(show) {
  if (show) drCloseResumeModal();
  $('drPlayerView').classList.toggle('hidden', !show);
  $('drBrowse').classList.toggle('hidden', show);
  if (!show) {
    drDetachVideo();
    drCloseEps();
    clearTimeout(drIdleTimer);
    $('drPlayerView').classList.remove('idle');
    // 从完整分类表独立页点进去播放，返回时回到独立页原位置（而不是剧单）
    if (typeof mvcResume === 'function') mvcResume();
  } else drWake();
  drRenderResumeBanner();
  // 进入/退出短剧沉浸播放：切换底部导航显隐（show=播放中→隐藏，false=回剧单→恢复）
  syncLayerNav();
}
function drAttachVideo() {
  if (!drVideo) {
    drVideo = document.createElement('video');
    drVideo.id = 'drVideo';
    drVideo.setAttribute('playsinline', '');
    drVideo.setAttribute('webkit-playsinline', '');
    drVideo.setAttribute('preload', 'metadata');
    /* 方案 B：彻底关掉原生 controls，全部控件自绘。
       这样既不会有原生全屏入口（进了系统播放器 DOM 就收不到触摸），
       也不会有原生控制条压在半透明浮层上。倍速由自绘 #drRate 提供。 */
    drVideo.controls = false;
    drVideo.muted = false;
    drVideo.addEventListener('timeupdate', () => {
      if (!drIsOpen || !drBook || drSwitching || !drVideo) return;
      const dur = drVideo.duration || 0;
      if (dur > 0) {
        $('drSeek').value = String(Math.round(drVideo.currentTime / dur * 1000));
        $('drCurTime').textContent = fmtSec(drVideo.currentTime);
        $('drDur').textContent = fmtSec(dur);
      }
      const now = Date.now();
      if (now - drLastSaveAt > 3000) { drLastSaveAt = now; drSaveNow(); }
    });
    drVideo.addEventListener('loadedmetadata', () => {
      drSwitching = false;
      clearTimeout(drSwitchTimer);
      drApplyRate();                    // 换集后 playbackRate 会复位，重新套用倍速
      if (drPendingPos > 0 && drVideo.duration > drPendingPos + 1) {
        try { drVideo.currentTime = drPendingPos; } catch (e) {}
      }
      drPendingPos = 0;
      $('drDur').textContent = fmtSec(drVideo.duration || 0);
      $('drPvStatus').textContent = '正在播放 · 上滑切下一集';
    });
    drVideo.addEventListener('pause', () => { drSaveNow(); $('drPlay').textContent = '▶ 播放'; });
    drVideo.addEventListener('playing', () => {
      $('drPlay').textContent = '⏸ 暂停';
      $('drVideoTip').classList.add('hidden');
      drWake();
    });
    drVideo.addEventListener('ended', () => { if (drIsOpen && !drSwitching) drNextEp(); });
    drVideo.addEventListener('error', () => { $('drPvStatus').textContent = '这一集加载失败，可点选集换一集'; });
  }
  const box = $('drVideoBox');
  if (drVideo.parentNode !== box) box.insertBefore(drVideo, box.firstChild);
  return drVideo;
}
function drDetachVideo() {
  try { if (drHls) { drHls.destroy(); drHls = null; } } catch (e) {}
  if (drVideo) {
    try { drVideo.pause(); } catch (e) {}
    try { drVideo.removeAttribute('src'); drVideo.load(); } catch (e) {}
    if (drVideo.parentNode) drVideo.parentNode.removeChild(drVideo);
  }
  const tip = $('drVideoTip');
  if (tip) { tip.classList.remove('hidden'); tip.textContent = '准备播放…'; }
}
function drRenderEpisodes() {
  const bar = $('drEpRanges'), box = $('drEpList');
  bar.innerHTML = ''; box.innerHTML = '';
  $('drEpCount').textContent = '（共 ' + drEps.length + ' 集' + (drBook && drBook.total ? ' / 标注 ' + drBook.total + ' 集' : '') + '）';
  if (!drEps.length) { box.innerHTML = '<div class="ab-empty">这部剧暂无可播剧集，换一部试试</div>'; return; }
  const pages = Math.ceil(drEps.length / DR_EP_PAGE);
  drEpRange = Math.floor(drCurEp / DR_EP_PAGE);   // 切集后自动落在当前集所在范围
  for (let p = 0; p < pages; p++) {
    const s = p * DR_EP_PAGE + 1, e = Math.min((p + 1) * DR_EP_PAGE, drEps.length);
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'dr-ep-range' + (p === drEpRange ? ' active' : '');
    b.textContent = s + '-' + e;
    b.addEventListener('click', (ev) => {
      ev.stopPropagation();
      drEpRange = p;
      drRenderEpGrid();
    });
    bar.appendChild(b);
  }
  drRenderEpGrid();
}
function drRenderEpGrid() {
  const bar = $('drEpRanges'), box = $('drEpList');
  bar.querySelectorAll('.dr-ep-range').forEach((b, i) => b.classList.toggle('active', i === drEpRange));
  box.innerHTML = '';
  const start = drEpRange * DR_EP_PAGE, end = Math.min(start + DR_EP_PAGE, drEps.length);
  for (let i = start; i < end; i++) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'dr-ep-num' + (i === drCurEp ? ' cur' : '');
    b.textContent = String(i + 1);
    b.title = drEps[i].name + (i === drCurEp ? ' · 正在播放' : ' · 点击播放');
    b.addEventListener('click', (ev) => {
      ev.stopPropagation();
      drPlayEp(i, 0);
      drCloseEps();
    });
    box.appendChild(b);
  }
}
function drPlayEp(i, pos) {
  if (!drBook || !drEps.length) return;
  drSaveNow();                    // 切集前把上一集进度写牢
  drSwitching = true;             // 切集期间禁止 timeupdate 把 0 写进新集
  /* 兜底：hls 加载失败时 loadedmetadata 不会来，必须复位，否则后续进度保存/切集全被卡住 */
  clearTimeout(drSwitchTimer);
  drSwitchTimer = setTimeout(() => { drSwitching = false; }, 2500);
  const my = ++drPlayToken;
  drCurEp = Math.max(0, Math.min(drEps.length - 1, Number(i) || 0));
  drPendingPos = Math.max(0, Number(pos) || 0);
  const ep = drEps[drCurEp];
  $('drPvEp').textContent = ep.name + ' · 共 ' + drEps.length + ' 集';
  $('drPvStatus').textContent = '正在加载视频…';
  $('drPlay').textContent = '⏸ 暂停';
  $('drSeek').value = '0';
  $('drCurTime').textContent = '0:00';
  $('drDur').textContent = '0:00';
  $('drVideoTip').classList.remove('hidden');
  $('drVideoTip').textContent = '正在加载「' + ep.name + '」…';
  drRenderEpisodes();
  const v = drAttachVideo();
  try { if (drHls) { drHls.destroy(); drHls = null; } } catch (e) {}
  try { v.pause(); } catch (e) {}
  const url = ep.url;
  if (window.Hls && Hls.isSupported()) {
    const hls = new Hls({ enableWorker: true });
    drHls = hls;
    hls.loadSource(url);
    hls.attachMedia(v);
    hls.on(Hls.Events.MANIFEST_PARSED, () => {
      if (my !== drPlayToken || !drIsOpen) return;
      const pr = v.play();
      if (pr && pr.catch) pr.catch(() => {
        /* 浏览器拒绝「有声自动播放」时，短静音重试一次，起来后立刻恢复音量。
           滑动切集 / 按钮切集都走这里，避免「集数切了但没声音」。 */
        if (my !== drPlayToken || !drIsOpen) return;
        try {
          const wasMuted = v.muted;
          v.muted = true;
          const p2 = v.play();
          if (p2 && p2.then) p2.then(() => {
            if (my === drPlayToken) v.muted = wasMuted;
          }).catch(() => {
            if (my === drPlayToken) {
              v.muted = wasMuted;
              $('drPvStatus').textContent = '点一下播放按钮开始';
            }
          });
          else v.muted = wasMuted;
        } catch (e) {
          try { v.muted = false; } catch (e2) {}
          $('drPvStatus').textContent = '点一下播放按钮开始';
        }
      });
    });
    hls.on(Hls.Events.ERROR, (evt, data) => {
      if (!data || !data.fatal || my !== drPlayToken) return;
      $('drPvStatus').textContent = '视频加载失败，可点选集重试或换下一集';
      $('drVideoTip').classList.remove('hidden');
      $('drVideoTip').textContent = '加载失败，点下方选集重试';
    });
  } else if (v.canPlayType('application/vnd.apple.mpegurl')) {
    v.src = url;                 // iOS Safari 原生 HLS
    const pr = v.play(); if (pr && pr.catch) pr.catch(() => {});
  } else {
    $('drPvStatus').textContent = '当前浏览器不支持 m3u8 播放';
  }
  drProgSave(drBook.id, {
    id: drBook.id, title: drBook.title, pic: drBook.pic,
    remarks: drBook.remarks, finish: drBook.finish,
    ep: drCurEp + 1, epTitle: ep.name, pos: drPendingPos
  });
}
function drNextEp() {
  if (drCurEp + 1 < drEps.length) drPlayEp(drCurEp + 1, 0);
  else { toast('已经是最后一集'); $('drPvStatus').textContent = '全剧已播完'; }
}
function drPrevEp() {
  if (drCurEp > 0) drPlayEp(drCurEp - 1, 0);
  else toast('已经是第一集');
}
async function drOpenBook(x, prog) {
  const my = ++drBookToken;
  drPauseMusic();
  drShowPlayer(true);
  $('drPvTitle').textContent = x.title || '免费短剧';
  $('drImmTitle').textContent = x.title || '免费短剧';   // 沉浸式顶部栏剧名
  $('drPvCover').src = x.pic || '';
  $('drPvSub').textContent = (x.remarks || '') + (x.total ? ' · ' + x.total + '集' : '');
  $('drPvBadge').textContent = x.finish === 2 ? '✅ 已完结' : x.finish === 1 ? '🔄 更新中' : '';
  $('drPvEp').textContent = '—';
  $('drPvStatus').textContent = '正在读取剧集列表…';
  $('drEpList').innerHTML = '';
  $('drEpCount').textContent = '';
  drBook = { id: String(x.id), title: x.title || '', pic: x.pic || '', remarks: x.remarks || '', finish: x.finish || 0, total: x.total || 0 };
  drEps = []; drCurEp = 0; drPendingPos = 0;
  drAttachVideo();
  try {
    // 带上片名：电影多源跨源兜底时云函数用它校验同 id 是否同一部片，避免边缘多实例缓存不共享导致播错片
    // 完整分类表独立页的条目带采集源前缀（lz/bfzy/wj/gs），一律走 /api/movie/play，
    // 不依赖 drKind 当前是短剧还是电影，避免独立页播放时误调到短剧接口。
    const playUrl = (drKind === 'movie' || /^(lz|bfzy|wj|gs):/.test(String(x.id || '')))
      ? api('/api/movie/play?id=' + encodeURIComponent(drBook.id) + '&title=' + encodeURIComponent(drBook.title || ''))
      : drApi('/play', 'id=' + encodeURIComponent(drBook.id) + '&title=' + encodeURIComponent(drBook.title || ''));
    const r = await fetch(playUrl);
    const d = await r.json();
    if (my !== drBookToken || !drIsOpen) return;
    drEps = Array.isArray(d.eps) ? d.eps : [];
    drBook.title = d.title || drBook.title;
    drBook.pic = d.pic || drBook.pic;
    drBook.remarks = d.remarks || drBook.remarks;
    drBook.finish = d.finish || drBook.finish;
    drBook.total = d.total || drBook.total;
    if (!drEps.length) {
      $('drPvStatus').textContent = d.msg || '这部剧暂无可播剧集，换一部试试';
      drRenderEpisodes();
      return;
    }
    const p = prog || drProgGet(drBook.id);
    let startEp = 0, startPos = 0;
    if (p) {
      startEp = Math.max(0, Math.min(drEps.length - 1, (Number(p.ep) || 1) - 1));
      startPos = Math.max(0, Number(p.pos) || 0);
    }
    drPlayEp(startEp, startPos);
  } catch (e) {
    if (my === drBookToken) $('drPvStatus').textContent = '剧集列表加载失败，请返回重试';
  }
}
$('drPvBack').addEventListener('click', (e) => { e.stopPropagation(); drSaveNow(); drShowPlayer(false); });
$('drPrev').addEventListener('click', (e) => { e.stopPropagation(); drPrevEp(); });
$('drNext').addEventListener('click', (e) => { e.stopPropagation(); drNextEp(); });
/* ---------- 方案 B 沉浸式控件 ---------- */
function drApplyRate() {
  try { if (drVideo && drVideo.playbackRate !== drRateVal) drVideo.playbackRate = drRateVal; } catch (e) {}
}
function drCycleRate() {
  const i = DR_RATES.indexOf(drRateVal);
  drRateVal = DR_RATES[(i + 1) % DR_RATES.length];
  $('drRate').textContent = (Number.isInteger(drRateVal) ? drRateVal.toFixed(1) : drRateVal) + 'x';
  drApplyRate();
  toast('播放速度 ' + $('drRate').textContent);
  drWake();
}
function drWake() {
  const pv = $('drPlayerView');
  pv.classList.remove('idle');
  clearTimeout(drIdleTimer);
  drIdleTimer = setTimeout(() => {
    if (!drIsOpen || pv.classList.contains('hidden') || drEpsOpen) return;
    if (drVideo && drVideo.paused) return;      // 暂停时保留控件，方便操作
    pv.classList.add('idle');
  }, 3500);
}
function drToggleEps() {
  drEpsOpen = !drEpsOpen;
  $('drPlayerView').classList.toggle('eps-open', drEpsOpen);
  $('drPlayerView').classList.remove('idle');
  clearTimeout(drIdleTimer);
  if (!drEpsOpen) drWake();
}
function drCloseEps() {
  if (!drEpsOpen) return;
  drEpsOpen = false;
  $('drPlayerView').classList.remove('eps-open');
  drWake();
}
function drFlashEp(dir, text) {
  const box = $('drVideoBox'), f = $('drEpFlash');
  clearTimeout(drFlashTimer);
  box.classList.remove('dr-swap-up', 'dr-swap-down');
  f.classList.remove('flash-up', 'flash-down');
  void f.offsetWidth;                 // 强制重排，让动画每次都能重放
  f.textContent = text;
  f.classList.remove('hidden');
  f.classList.add(dir === 'up' ? 'flash-up' : 'flash-down');
  box.classList.add(dir === 'up' ? 'dr-swap-up' : 'dr-swap-down');
  drFlashTimer = setTimeout(() => {
    f.classList.add('hidden');
    f.classList.remove('flash-up', 'flash-down');
    box.classList.remove('dr-swap-up', 'dr-swap-down');
  }, 900);
}
function drTogglePlay() {
  if (!drVideo) return;
  if (drVideo.paused) { const pr = drVideo.play(); if (pr && pr.catch) pr.catch(() => {}); }
  else drVideo.pause();
}
$('drPlay').addEventListener('click', (e) => { e.stopPropagation(); drTogglePlay(); });
$('drEpBtn').addEventListener('click', (e) => { e.stopPropagation(); drToggleEps(); });
$('drEpClose').addEventListener('click', (e) => { e.stopPropagation(); drCloseEps(); });
$('drRate').addEventListener('click', (e) => { e.stopPropagation(); drCycleRate(); });
/* 任何触摸都唤醒控件（capture 阶段，浮层/抽屉上的触摸也算） */
$('drPlayerView').addEventListener('touchstart', drWake, { passive: true, capture: true });
$('drSeek').addEventListener('input', () => {
  if (!drVideo || !drVideo.duration) return;
  try { drVideo.currentTime = drVideo.duration * (Number($('drSeek').value) / 1000); } catch (e) {}
});

/* ---------- 视频区上下滑切集（方案 A） ----------
   只在 #drVideoBox 内的透明手势层生效：不碰下方选集列表的滚动，
   不碰进度条/按钮；box 带 data-no-back，避开全局「左右滑返回」。
   上滑 = 下一集，下滑 = 上一集；短按 = 播放/暂停；600ms 节流防一次快滑连跳多集。 */
const drGesture = $('drGesture'), drSwipeHint = $('drSwipeHint');
function drSwipeShow(txt) { drSwipeHint.textContent = txt; drSwipeHint.classList.remove('hidden'); }
function drSwipeHide() { drSwipeHint.classList.add('hidden'); }
drGesture.addEventListener('touchstart', (e) => {
  if (e.touches.length !== 1 || !drIsOpen || !drEps.length) return;
  drSwipeY = e.touches[0].clientY;
  drSwipeX = e.touches[0].clientX;
  drSwipeT = Date.now();
}, { passive: true });
drGesture.addEventListener('touchmove', (e) => {
  if (drSwipeY == null) return;
  const dy = e.touches[0].clientY - drSwipeY;
  const dx = e.touches[0].clientX - drSwipeX;
  // 纵向滑动时阻止页面跟着滚（.ab-player 是可滚动容器）
  if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx) * 1.2 && e.cancelable) e.preventDefault();
  if (Math.abs(dy) > 28 && Math.abs(dy) > Math.abs(dx) * 1.2)
    drSwipeShow(dy < 0 ? '↑ 松手播下一集' : '↓ 松手播上一集');
  else drSwipeHide();
}, { passive: false });
drGesture.addEventListener('touchend', (e) => {
  if (drSwipeY == null) return;
  const dy = e.changedTouches[0].clientY - drSwipeY;
  const dx = e.changedTouches[0].clientX - drSwipeX;
  const dt = Date.now() - drSwipeT;
  drSwipeY = null;
  drSwipeHide();
  // 手势层挡住了原生单击，短按补回播放/暂停
  if (Math.abs(dy) < 12 && Math.abs(dx) < 12 && dt < 350) { drTogglePlay(); return; }
  // 只认明显纵向且位移 >=50px；斜滑、横向、轻碰都不切集
  if (Math.abs(dy) < 50 || Math.abs(dy) < Math.abs(dx) * 1.2) return;
  const now = Date.now();
  if (now - drLastSwipe < 600) return;
  drLastSwipe = now;
  const before = drCurEp;
  if (dy < 0) drNextEp(); else drPrevEp();
  if (drCurEp !== before)
    drFlashEp(dy < 0 ? 'up' : 'down',
      (dy < 0 ? '↑ ' : '↓ ') + '第 ' + (drCurEp + 1) + ' 集 / 共 ' + drEps.length + ' 集');
}, { passive: true });
drGesture.addEventListener('touchcancel', () => { drSwipeY = null; drSwipeHide(); }, { passive: true });
drApplySrcBtn();   // 初始化短剧源按钮（记住上次选择）
document.addEventListener('visibilitychange', () => { if (document.hidden) drSaveNow(); });
window.addEventListener('pagehide', () => drSaveNow());

/* ================= 完整分类表独立页 =================
   入口：电影分类弹窗顶栏「📋 完整分类表」（标题右侧、✕ 左侧）。
   站内全屏层：只切 hidden，不改 URL / 不 pushState / 不 new tab / 不 window.open，
   层根带 data-no-back 复用全局横滑守卫 → 不跳出网站。
   数据全部实时取自上游：/api/movie/fullcats（195 个分类，一个不排除）、
   /api/movie/facets（年份/语言/地区候选，按源自动开放）、
   /api/movie/full（每批 50、累计 500 封顶）；点条目 → /api/movie/play → hls.js。 */
const MVC_DIMS = [
  { id: 'cats', name: '全部分类' }, { id: 'year', name: '年份' },
  { id: 'lang', name: '语言' }, { id: 'area', name: '地区' }
];
const MVC_SRC_FALLBACK = [
  { id: 'lz', name: '量子资源' }, { id: 'bfzy', name: '暴风资源' },
  { id: 'wj', name: '无尽资源' }, { id: 'gs', name: '光速资源' }
];
let mvc = {
  data: null, facets: null, src: 'lz', dim: 'cats', adultOpen: false, filter: '',
  sel: null, page: 1, items: [], total: 0, capped: false, hasMore: false,
  token: 0, resume: false
};
function mvcSrcName(id) {
  const x = (mvc.data && mvc.data.sources || MVC_SRC_FALLBACK).find(s => s.id === id);
  return x ? x.name : (id || '');
}
function mvcDimOk(dim) {
  if (!dim || dim === 'cats') return true;
  return !!(mvc.facets && mvc.facets.supported && mvc.facets.supported.indexOf(dim) >= 0);
}
function mvcOpen() {
  drCloseCatPanel();                 // 先收分类弹窗
  $('mvCatalogLayer').classList.remove('hidden');
  mvc.resume = false; mvc.dim = 'cats'; mvc.sel = null; mvc.filter = '';
  $('mvcatFilter').value = '';
  mvcBackHome();
  mvcLoadData(true);
}
function mvcClose() {
  $('mvCatalogLayer').classList.add('hidden');
  mvc.resume = false;
  if (drIsOpen) drOpenCatPanel();    // 回到电影分类弹窗，返回链不断
  syncLayerNav();
}
function mvcResume() {
  if (!mvc.resume) return false;
  mvc.resume = false;
  $('mvCatalogLayer').classList.remove('hidden');
  return true;
}
function mvcBackHome() {
  $('mvcatHome').classList.remove('hidden');
  $('mvcatListPane').classList.add('hidden');
  $('mvCatalogLayer').scrollTop = 0;
  mvcRenderHome();
}
async function mvcLoadData(force) {
  mvc.data = null; mvc.facets = null; mvc.autoSwitched = '';
  $('mvcatStatus').textContent = '正在实时读取四源分类表…';
  try {
    const fc = await fetch(api('/api/movie/fullcats' + (force ? '?_=' + Date.now() : ''))).then(x => x.json());
    mvc.data = fc && Array.isArray(fc.cats) ? fc : null;
    // 出口对某域名间歇 fetch failed 时自动避开该源，避免默认源一进来就空白
    const st = (mvc.data && mvc.data.sourceStatus) || {};
    if (mvc.data && st[mvc.src] && !st[mvc.src].ok) {
      const alt = (mvc.data.sources || []).find(s => st[s.id] && st[s.id].ok);
      if (alt) { mvc.autoSwitched = mvcSrcName(mvc.src); mvc.src = alt.id; }
    }
    mvc.facets = await fetch(api('/api/movie/facets?src=' + encodeURIComponent(mvc.src) +
      (force ? '&_=' + Date.now() : ''))).then(x => x.json());
  } catch (e) { mvc.data = null; }
  if (!mvc.data || !mvc.data.cats.length) {
    $('mvcatStatus').textContent = '上游分类表暂时取不到，点右上 ↻ 重试';
    $('mvcatHome').innerHTML = '<div class="mvcat-empty">分类表读取失败（不影响原有电影页）。<br>稍后点右上 ↻ 重新读取。</div>';
    return;
  }
  if (!mvcDimOk(mvc.dim)) mvc.dim = 'cats';
  mvcRenderSrcTabs(); mvcRenderDimTabs(); mvcRenderHome();
  const t = new Date(mvc.data.ts || Date.now());
  const hh = String(t.getHours()).padStart(2, '0') + ':' + String(t.getMinutes()).padStart(2, '0');
  let s = '共 ' + mvc.data.total + ' 个分类 · ' + (mvc.data.sources || []).length + ' 个资源源 · 实时取自上游 · ' + hh;
  if (mvc.autoSwitched) s = '⚠️ ' + mvc.autoSwitched + ' 上游暂时不可达，已自动切到 ' + mvcSrcName(mvc.src) + ' · ' + s;
  const st2 = (mvc.data && mvc.data.sourceStatus) || {};
  if (Object.keys(st2).some(k => st2[k] && st2[k].fallback))
    s += ' · 不可达源分类名由已核实快照补齐，片单仍实时请求';
  if (mvc.dim !== 'cats') s += ' · ' + MVC_DIMS.find(d => d.id === mvc.dim).name + '维度由 ' + mvcSrcName(mvc.src) + ' 提供';
  else if (!mvc.facets || !mvc.facets.supported.length)
    s += ' · ' + mvcSrcName(mvc.src) + '上游不支持年份/语言/地区，维度只开放「全部分类」';
  $('mvcatStatus').textContent = s;
}
function mvcRenderSrcTabs() {
  const box = $('mvcatSrcTabs');
  const list = (mvc.data && mvc.data.sources) || MVC_SRC_FALLBACK;
  const st = (mvc.data && mvc.data.sourceStatus) || {};
  box.innerHTML = list.map(s =>
    '<button type="button" class="mvcat-tab' + (s.id === mvc.src ? ' active' : '') +
    (st[s.id] && !st[s.id].ok ? ' off' : '') +
    '" data-src="' + esc(s.id) + '">' + esc(s.name) + '</button>').join('');
  box.querySelectorAll('.mvcat-tab').forEach(b => b.addEventListener('click', async e => {
    e.stopPropagation();
    if (b.dataset.src === mvc.src) return;
    if (st[b.dataset.src] && !st[b.dataset.src].ok) toast(mvcSrcName(b.dataset.src) + ' 上游暂时不可达，稍后点 ↻ 重试');
    mvc.src = b.dataset.src;
    mvcRenderSrcTabs();
    await mvcLoadData(false);
  }));
}
function mvcRenderDimTabs() {
  const box = $('mvcatDimTabs');
  box.innerHTML = MVC_DIMS.map(d =>
    '<button type="button" class="mvcat-tab' + (d.id === mvc.dim ? ' active' : '') +
    (mvcDimOk(d.id) ? '' : ' off') + '" data-dim="' + d.id + '">' + esc(d.name) + '</button>').join('');
  box.querySelectorAll('.mvcat-tab').forEach(b => b.addEventListener('click', e => {
    e.stopPropagation();
    const d = b.dataset.dim;
    if (!mvcDimOk(d)) { toast(mvcSrcName(mvc.src) + '上游不支持' + MVC_DIMS.find(x => x.id === d).name + '维度，切到量子/暴风资源即可'); return; }
    mvc.dim = d; mvc.filter = ''; $('mvcatFilter').value = '';
    mvcRenderDimTabs(); mvcBackHome();
  }));
}
function mvcCell(label, small, cur, fn) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'mvcat-cell' + (cur ? ' cur' : '');
  b.innerHTML = esc(label) + (small ? '<small>' + esc(small) + '</small>' : '');
  b.addEventListener('click', e => { e.stopPropagation(); fn(); });
  return b;
}
function mvcRenderHome() {
  const box = $('mvcatHome');
  box.innerHTML = '';
  if (!mvc.data) return;
  if (mvc.dim !== 'cats') {
    const vals = (mvc.facets && mvc.facets[mvc.dim]) || [];
    const g = document.createElement('div'); g.className = 'mvcat-group';
    const h = document.createElement('div'); h.className = 'mvcat-group-h';
    h.innerHTML = esc(mvcSrcName(mvc.src)) + ' · ' + esc(MVC_DIMS.find(d => d.id === mvc.dim).name) +
      ' <small>' + vals.length + ' 项 · 每项各 500 部</small>';
    g.appendChild(h);
    if (!vals.length) {
      const e = document.createElement('div'); e.className = 'mvcat-empty';
      e.textContent = '该资源源上游不返回此维度数据，切到量子资源 / 暴风资源即可。';
      g.appendChild(e);
    } else {
      const grid = document.createElement('div'); grid.className = 'mvcat-grid';
      vals.forEach(v => grid.appendChild(mvcCell(v, '点开片单', false,
        () => mvcOpenList({ src: mvc.src, t: 0, dim: mvc.dim, v: v,
          name: MVC_DIMS.find(d => d.id === mvc.dim).name + ' · ' + v }))));
      g.appendChild(grid);
    }
    box.appendChild(g);
    return;
  }
  const kw = mvc.filter.trim().toLowerCase();
  const cats = mvc.data.cats.filter(c => !kw || (c.name + ' ' + c.srcName + ' ' + c.tid).toLowerCase().indexOf(kw) >= 0);
  const normal = cats.filter(c => !c.adult), adult = cats.filter(c => c.adult);
  const sources = (mvc.data.sources || MVC_SRC_FALLBACK);
  sources.forEach(s => {
    const arr = normal.filter(c => c.src === s.id);
    if (!arr.length) return;
    const g = document.createElement('div'); g.className = 'mvcat-group';
    const h = document.createElement('div'); h.className = 'mvcat-group-h';
    h.innerHTML = esc(s.name) + ' <small>' + arr.length + ' 个分类 · 每个分类各 500 部</small>';
    g.appendChild(h);
    const grid = document.createElement('div'); grid.className = 'mvcat-grid';
    // 格子不显示上游 type_id 编号：那只是采集站分类号（如动作片 #21），
    // 常被误读成「该分类只有 21 部」；真实片量在点开后的片单元信息里显示。
    arr.forEach(c => grid.appendChild(mvcCell(c.name, '', false,
      () => mvcOpenList({ src: c.src, t: c.tid, dim: '', v: '',
        name: c.srcName + ' · ' + c.name }))));
    g.appendChild(grid);
    box.appendChild(g);
  });
  if (adult.length) {
    const g = document.createElement('div'); g.className = 'mvcat-group';
    const f = document.createElement('button');
    f.type = 'button'; f.className = 'mvcat-fold';
    f.textContent = (mvc.adultOpen ? '▾ 收起' : '▸ 展开') + ' 成人向分类（' + adult.length + '）· 第三方采集站元数据，你已知情';
    f.addEventListener('click', e => { e.stopPropagation(); mvc.adultOpen = !mvc.adultOpen; mvcRenderHome(); });
    g.appendChild(f);
    if (mvc.adultOpen) {
      const grid = document.createElement('div'); grid.className = 'mvcat-grid'; grid.style.marginTop = '8px';
      // 成人向组跨源混合，只保留源名作区分，同样去掉 #编号
      adult.forEach(c => grid.appendChild(mvcCell(c.name, c.srcName, false,
        () => mvcOpenList({ src: c.src, t: c.tid, dim: '', v: '',
          name: c.srcName + ' · ' + c.name }))));
      g.appendChild(grid);
    }
    box.appendChild(g);
  }
  if (!normal.length && !adult.length) box.innerHTML = '<div class="mvcat-empty">没有匹配「' + esc(mvc.filter) + '」的分类</div>';
}
function mvcOpenList(sel) {
  mvc.sel = sel; mvc.page = 1; mvc.items = []; mvc.capped = false;
  $('mvcatHome').classList.add('hidden');
  $('mvcatListPane').classList.remove('hidden');
  $('mvcatLpTitle').textContent = sel.name;
  $('mvCatalogLayer').scrollTop = 0;
  mvcLoad(false);
}
async function mvcLoad(append) {
  const s = mvc.sel; if (!s) return;
  const my = ++mvc.token;
  $('mvcatLoading').classList.remove('hidden');
  $('mvcatMore').classList.add('hidden');
  const q = 'src=' + encodeURIComponent(s.src) + (s.t ? '&t=' + s.t : '') +
    (s.dim ? '&dim=' + s.dim + '&v=' + encodeURIComponent(s.v) : '') + '&page=' + mvc.page;
  try {
    const d = await fetch(api('/api/movie/full?' + q)).then(r => r.json());
    if (my !== mvc.token) return;
    const arr = Array.isArray(d.list) ? d.list : [];
    mvc.items = append ? mvc.items.concat(arr) : arr;
    if (mvc.items.length > 500) mvc.items = mvc.items.slice(0, 500);
    mvc.total = Number(d.total) || 0;
    mvc.capped = !!d.capped || mvc.items.length >= 500;
    mvc.hasMore = !!d.hasMore && !mvc.capped && arr.length > 0;
    mvcRenderItems();
    // 出口挂了时服务端会自动切到可达源出片，这里显示「实际源」并标注切换，避免用户以为空白
    const realSrc = d.src || s.src, realName = mvcSrcName(realSrc);
    let meta = realName + ' · 该分类上游共 ' + mvc.total.toLocaleString('zh-CN') +
      ' 部 · 已加载 ' + mvc.items.length + ' 部 · 本分类最多可加载 500 部 · 实时读取';
    if (d.switched) meta = '⚠️ ' + mvcSrcName(s.src) + ' 上游暂时不可达，已自动切到 ' + realName + ' 出片 · ' + meta;
    if (d.dimDropped) meta += ' · 该源不支持所选维度，已按对应分类出片';
    $('mvcatLpMeta').textContent = meta;
    $('mvcatMore').classList.toggle('hidden', !mvc.hasMore);
    $('mvcatEnd').classList.toggle('hidden', mvc.hasMore);
    $('mvcatEnd').textContent = mvc.capped
      ? '— 已达本分类 500 部上限（该分类上游共 ' + mvc.total.toLocaleString('zh-CN') + ' 部）· 换个分类或资源源继续看 —'
      : (mvc.items.length ? '— 该源该分类暂无更多片源 —'
        : '— 四个资源源当前都取不到片源，稍后点 ↻ 重试 —');
    if (!append) $('mvCatalogLayer').scrollTop = 0;
  } catch (e) {
    if (my === mvc.token) $('mvcatLpMeta').textContent = '片单读取失败，点「← 分类表」返回重试';
  } finally {
    if (my === mvc.token) $('mvcatLoading').classList.add('hidden');
  }
}
function mvcRenderItems() {
  const box = $('mvcatItems');
  box.innerHTML = '';
  mvc.items.forEach((x, i) => {
    const row = document.createElement('div');
    row.className = 'mvcat-item';
    row.innerHTML =
      '<span class="mvcat-num">' + (i + 1) + '</span>' +
      '<img class="mvcat-cover" alt="" loading="lazy" src="' + esc(x.pic || '') +
        '" onerror="this.style.visibility=\'hidden\'">' +
      '<div class="mvcat-imeta">' +
        '<div class="mvcat-iname">' + esc(x.title || '') + '</div>' +
        '<div class="mvcat-isub">' + esc([x.remarks, x.type, x.time].filter(Boolean).join(' · ')) + '</div>' +
        '<div class="mvcat-play">▶ 点击直接播放（实时取 m3u8）</div>' +
      '</div>';
    row.addEventListener('click', e => { e.stopPropagation(); mvcPlay(x); });
    box.appendChild(row);
  });
}
function mvcPlay(x) {
  $('mvCatalogLayer').classList.add('hidden');
  mvc.resume = true;                 // drShowPlayer(false) 时自动回到独立页
  drOpenBook(x);                     // 复用现有 hls.js 播放页与 /api/movie/play
}
function mvcMore() { if (mvc.hasMore && !mvc.capped) { mvc.page++; mvcLoad(true); } }

$('drCatFullBtn').addEventListener('click', e => { e.stopPropagation(); mvcOpen(); });
$('mvcatBack').addEventListener('click', e => {
  e.stopPropagation();
  if (!$('mvcatListPane').classList.contains('hidden')) mvcBackHome(); else mvcClose();
});
$('mvcatReload').addEventListener('click', e => { e.stopPropagation(); mvcLoadData(true); });
$('mvcatLpBack').addEventListener('click', e => { e.stopPropagation(); mvcBackHome(); });
$('mvcatMore').addEventListener('click', e => { e.stopPropagation(); mvcMore(); });
$('mvcatFilter').addEventListener('input', () => { mvc.filter = $('mvcatFilter').value || ''; if (mvc.dim === 'cats') mvcRenderHome(); });

/* ---------------- 词曲全解 ----------------
   云端/本地/搜索/歌单/播放页共用：每首歌一份，按「歌名+歌手」归一化身份，
   因此同一首歌不管来自云端(C:)、本地(L:)还是搜索(N:)，看到的都是同一份解析和评论。
   正文保存走 adminHeaders()（复用云端管理密码），评论公开、昵称选填。
   数据都在 EdgeOne Blob，所有访客共享可见。 */
const noteState = { song: '', label: '', text: '', editing: false, busy: false };
function noteSongId(t) {
  if (!t) return '';
  const title = String(t.title || t.name || '').trim().toLowerCase().replace(/\s+/g, ' ');
  const artist = String(t.artist || '').trim().toLowerCase().replace(/\s+/g, ' ');
  if (!title) return '';
  return 'S:' + title + '|' + artist;   // 云函数 hash 后做 Blob key，长度与特殊字符都安全
}
function noteSongLabel(t) {
  if (!t) return '还没有播放歌曲';
  return (t.title || t.name || '未命名') + (t.artist ? ' · ' + t.artist : '');
}
function noteFmtTime(ts) {
  if (!ts) return '';
  const d = new Date(ts), p = n => String(n).padStart(2, '0');
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
}
function noteHtml(s) { return esc(s).replace(/\n/g, '<br>'); }
function noteRenderBody(updatedAt) {
  const el = $('noteBody');
  if (noteState.text.trim()) {
    el.innerHTML = '<div class="note-text">' + noteHtml(noteState.text) + '</div>' +
      (updatedAt ? '<div class="note-updated">更新于 ' + esc(noteFmtTime(updatedAt)) + '</div>' : '');
  } else {
    el.innerHTML = '<div class="note-empty">还没有词曲全解内容' +
      (isUnlocked() ? '，点右上角「✎ 编辑」写第一篇' : '') + '</div>';
  }
}
function noteRenderComments(items) {
  const box = $('noteCmtList');
  $('noteCmtCount').textContent = items.length;
  if (!items.length) { box.innerHTML = '<div class="note-empty">还没有评论，来说第一句</div>'; return; }
  box.innerHTML = items.slice().reverse().map(x =>
    '<div class="note-cmt"><div class="note-cmt-h"><b>' + esc(x.nick || '匿名') +
    '</b><span>' + esc(noteFmtTime(x.at)) + '</span></div>' +
    '<div class="note-cmt-t">' + noteHtml(x.text || '') + '</div></div>').join('');
}
async function noteLoad(song, label) {
  if (!song) return;
  noteState.song = song;
  noteState.label = label || '';
  $('noteSong').textContent = noteState.label;
  $('noteBody').innerHTML = '<div class="mvcat-loading">加载中…</div>';
  $('noteCmtList').innerHTML = '<div class="mvcat-loading">加载中…</div>';
  try {
    const q = encodeURIComponent(song);
    const [a, b] = await Promise.all([
      fetch(api('/api/notes?song=' + q)).then(r => r.json()),
      fetch(api('/api/notes/comments?song=' + q)).then(r => r.json())
    ]);
    noteState.text = a.text || '';
    noteRenderBody(a.updatedAt);
    noteRenderComments(b.items || []);
  } catch (e) {
    $('noteBody').textContent = '内容加载失败，稍后重试';
    $('noteCmtList').textContent = '评论加载失败';
  }
}
/* 网络诠释：独立区块，自动抓取网易云真实资料 + 可选 AI 归纳。
   不写 noteBody（那是只有管理员能编辑的正文），也不参与评论。 */
async function noteAutoLoad(song, track) {
  const box = $('noteAuto');
  if (!box) return;
  const head = '<div class="note-auto-h">🌐 网络诠释</div>';
  box.innerHTML = head + '<div class="mvcat-loading">正在整理网络资料…</div>';
  try {
    let u = api('/api/notes/auto?song=' + encodeURIComponent(song));
    if (track && (track.type === 'netease' || track.src === 'netease') && track.id) {
      const nid = String(track.id).replace(/[^0-9]/g, '').slice(0, 20);
      if (nid) u += '&id=' + nid;
    }
    const j = await fetch(u).then(r => r.json());
    if (!j.ok || !j.material) {
      box.innerHTML = head + '<div class="note-empty">' + esc(j.msg || '暂时没有找到这首歌的网络资料') + '</div>';
      return;
    }
    const m = j.material, d = m.detail || {};
    let h = '<div class="note-auto-h">🌐 网络诠释 <span class="note-auto-src">网易云公开资料' +
      (j.cached ? ' · 已缓存' : '') + '</span></div>';
    if (j.interpretation) {
      h += '<div class="note-auto-txt">' + noteHtml(j.interpretation) + '</div>' +
        '<div class="note-auto-tag">AI 依据真实资料归纳</div>';
    }
    const facts = [];
    if (d.alias) facts.push('<b>背景</b> ' + esc(d.alias));
    if (d.album) facts.push('<b>专辑</b> ' + esc(d.album));
    if (d.artist) facts.push('<b>演唱</b> ' + esc(d.artist));
    if (facts.length) h += '<div class="note-auto-facts">' + facts.join(' · ') + '</div>';
    if (m.lyric) h += '<div class="note-auto-sub">歌词节选</div><div class="note-auto-lyric">' +
      noteHtml(m.lyric.slice(0, 400)) + (m.lyric.length > 400 ? '…' : '') + '</div>';
    if (m.comments && m.comments.length) {
      h += '<div class="note-auto-sub">听众怎么说</div>' + m.comments.map(c =>
        '<div class="note-auto-cmt">' + noteHtml(c.text) + '<span>— ' + esc(c.nick) + '</span></div>').join('');
    }
    if (!j.interpretation) h += '<div class="note-auto-hint">以上为网络真实资料整理' +
      (j.llm === 'unconfigured' ? ' · AI 归纳未启用' : '') + '</div>';
    box.innerHTML = h;
  } catch (e) {
    box.innerHTML = head + '<div class="note-empty">网络资料加载失败，稍后再试</div>';
  }
}
function noteCloseEditor() {
  noteState.editing = false;
  $('noteEditor').classList.add('hidden');
  $('noteBody').classList.remove('hidden');
  $('noteEditBtn').classList.toggle('hidden', !isUnlocked());
}
function noteOpen(t) {
  // 兼容直接绑在 click 上（会收到 event）：只认带 title 的曲目对象，否则回退当前播放
  const track = (t && typeof t === 'object' && (t.title || t.name)) ? t : curTrack;
  if (!track) { toast('先播放一首歌，再打开词曲全解'); return; }
  const song = noteSongId(track);
  if (!song) { toast('这首歌没有歌名，无法打开词曲全解'); return; }
  $('noteLayer').classList.remove('hidden');
  noteCloseEditor();
  noteLoad(song, noteSongLabel(track));
  noteAutoLoad(song, track);
}
function noteClose() { $('noteLayer').classList.add('hidden'); noteCloseEditor(); }
function noteStartEdit() {
  if (!isUnlocked()) { toast('请到「设置 → 云端」点「🔑 管理解锁」'); return; }
  noteState.editing = true;
  $('noteText').value = noteState.text;
  $('noteEditor').classList.remove('hidden');
  $('noteBody').classList.add('hidden');
  $('noteEditBtn').classList.add('hidden');
  $('noteText').focus();
}
async function noteSave() {
  if (noteState.busy) return;
  noteState.busy = true;
  const text = $('noteText').value;
  try {
    const r = await fetch(api('/api/notes?song=' + encodeURIComponent(noteState.song)), {
      method: 'POST', headers: adminHeaders(), body: JSON.stringify({ text })
    });
    const j = await r.json();
    if (!r.ok || j.error) toast(j.msg || (j.error === 'unauthorized' ? '管理解锁已过期，请重新解锁' : '保存失败'));
    else { noteState.text = text; noteRenderBody(j.updatedAt); noteCloseEditor(); toast('已保存'); }
  } catch (e) { toast('保存失败，检查网络后重试'); }
  finally { noteState.busy = false; }
}
async function noteSend() {
  if (noteState.busy) return;
  const text = $('noteCmtText').value.trim();
  if (!text) { toast('先写点内容'); return; }
  noteState.busy = true;
  try {
    const q = encodeURIComponent(noteState.song);
    const r = await fetch(api('/api/notes/comments?song=' + q), {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nick: $('noteNick').value.trim(), text })
    });
    const j = await r.json();
    if (!r.ok || j.error) toast(j.msg || '评论失败');
    else {
      $('noteCmtText').value = '';
      const b = await fetch(api('/api/notes/comments?song=' + q)).then(x => x.json());
      noteRenderComments(b.items || []);
      toast('评论已发表');
    }
  } catch (e) { toast('评论失败，检查网络后重试'); }
  finally { noteState.busy = false; }
}
$('playerTitle').addEventListener('click', () => noteOpen());
$('noteClose').addEventListener('click', noteClose);
$('noteEditBtn').addEventListener('click', noteStartEdit);
$('noteCancel').addEventListener('click', noteCloseEditor);
$('noteSave').addEventListener('click', noteSave);
$('noteCmtSend').addEventListener('click', noteSend);
