/* ============================================================
   口袋音乐播放器 · 云端代理 (EdgeOne Makers Cloud Function)
   ------------------------------------------------------------
   纯手机端使用，与任何台式机/笔记本无关。
   手机浏览器直接请求本函数的 /api/* 接口即可搜索、取链、播放网易云，
   以及歌词兜底。部署在 EdgeOne 边缘节点，手机用流量或 WiFi 都能访问。

   路由：
     GET /api/search?q=歌名&limit=20   搜索网易云
     GET /api/url?id=123               取播放直链（JSON）
     GET /api/audio?id=123&title=&artist=  代理音频流（支持 Range，可直连 <audio>）
     GET /api/hot?chart=old          经典老歌榜（chart: hot/douyin/new/old）
     GET /api/audiobook/cats         网易云电台官方全部分类（19 个）
     GET /api/audiobook/radio?cateId=&offset=  某分类每批 30 部（offset 真翻页）
     GET /api/audiobook/list?cat=    旧版喜马拉雅分类前30名（兼容保留）
     GET /api/audiobook/pingshu?key=&offset=   评书分类（分类名自动抓取生成），每批30部
     GET /api/audiobook/search?q=&offset=  有声小说搜索（支持翻页）
     GET /api/audiobook/suggest?q=   有声小说搜索联想
     GET /api/audiobook/play?id=&title=&start=  有声小说集列表（网易云电台，正序，含 songId）
     GET /api/audiobook/url?songId=  有声小说单集可播直链（https）
     GET /api/drama/cats          免费短剧题材分类（非凡 12 / 光速 11）
     GET /api/drama/count?src=   某资源源短剧总量统计（真实上游 total）
     GET /api/drama/list?cat=&page=   某分类每批 30 部（完结优先，page 真翻页）
     GET /api/drama/search?q=&page=   免费短剧搜索（每批 30 部）
     GET /api/drama/suggest?q=    免费短剧搜索联想（真实剧名）
     GET /api/drama/play?id=      单部剧详情 + 全部剧集 m3u8 直链
     GET /api/drama/probe         云函数出口可达性自检
     GET /api/novel/probe         在线书源（番茄免费小说）可达性自检
     GET /api/novel/mall?tab=&offset=   在线书城推荐（含分类 tab 与翻页）
     GET /api/novel/rank?kind=&offset=  四档榜单（recommend/finish/word/score，本地筛选排序）
     GET /api/novel/search?q=&offset=   在线搜书
     GET /api/novel/suggest?q=      在线书城打字联想（真实书名，最多10条）
     GET /api/novel/catalog?bookId=     书目详情 + 全部分章
     GET /api/novel/chapter?bookId=&itemId=  单章正文
     GET /api/lyric?id=123            LRC 歌词原文
   ============================================================ */
import crypto from 'crypto';
import { getStore } from '@edgeone/pages-blob';
/* ===== 番茄免费小说在线书源（openfanqie 0.1.0 bundle 内联，零第三方依赖） =====
   仅用 Node 内置模块；设备档案走内存单例，不落盘。仅供学习/个人使用。 */
import { randomBytes } from "node:crypto";
import { createHash as createHash2 } from "node:crypto";
import { gzipSync } from "node:zlib";

import { createCipheriv, createHash } from "node:crypto";
import { Buffer as Buffer2 } from "node:buffer";
import { createHash as createHash3 } from "node:crypto";
import { randomBytes as randomBytes2 } from "node:crypto";
import { createCipheriv as createCipheriv2, createDecipheriv, randomUUID } from "node:crypto";
import { gunzipSync } from "node:zlib";
const FQ = (function(){
const mkdir = async () => {}, readFile = async () => "", writeFile = async () => {}, dirname = (p) => "";
// .tmp_probe/pkg/package/src/protocol/app.js
var APP = {
  package: "com.dragon.read",
  versionName: "6.1.7.32",
  versionCode: "61732",
  aid: "1967",
  appName: "novelapp",
  devicePlatform: "android",
  // 实测匿名设备可直连的 API 主机（读接口）。
  apiHost: "api5-normal-sinfonlinea.fqnovel.com",
  // 设备注册主机。
  registerHost: "log5-applog-lq.fqnovel.com",
  registerPath: "/service/2/device_register/"
};
var PATHS = {
  bookmallTab: "/reading/bookapi/bookmall/tab/v",
  bookmallCellChange: "/reading/bookapi/bookmall/cell/change/v",
  searchTab: "/reading/bookapi/search/tab/v",
  searchSuggest: "/reading/bookapi/search/suggest/v1/",
  directory: "/reading/bookapi/directory/all_items/v",
  readerFull: "/reading/reader/full/v",
  readerBatchFull: "/reading/reader/batch_full/v",
  registerKey: "/reading/crypt/registerkey"
};

// .tmp_probe/pkg/package/src/client.js


// .tmp_probe/pkg/package/src/protocol/device.js

var DEFAULT_DEVICE = {
  brand: "Xiaomi",
  model: "23127PN0CC",
  osVersion: "14",
  osApi: 34,
  build: "UKQ1.230804.001",
  resolution: "1200*2670",
  dpi: 460,
  // 渠道串 = 厂商_aid_abi；番茄 aid 是 1967。
  channel: "xiaomi_1967_64"
};
function resolveDevice(device = {}) {
  const d = { ...DEFAULT_DEVICE };
  for (const [k, v] of Object.entries(device || {})) {
    if (v !== void 0 && v !== null && v !== "") d[k] = v;
  }
  return d;
}
function userAgent(device = {}) {
  const d = resolveDevice(device);
  return APP.package + "/" + APP.versionCode + " (Linux; U; Android " + d.osVersion + "; zh_CN; " + d.model + "; Build/" + d.build + "; Cronet/TTNetVersion:8d40f833 2026-03-03 QuicVersion:21ac1950 2025-11-18)";
}
function uuidV4() {
  const b = randomBytes(16);
  b[6] = b[6] & 15 | 64;
  b[8] = b[8] & 63 | 128;
  const h = b.toString("hex");
  return h.slice(0, 8) + "-" + h.slice(8, 12) + "-" + h.slice(12, 16) + "-" + h.slice(16, 20) + "-" + h.slice(20);
}
function newInstallIdentity() {
  return {
    cdid: uuidV4(),
    openudid: randomBytes(8).toString("hex"),
    clientudid: uuidV4(),
    oaid: uuidV4(),
    reqId: uuidV4()
  };
}

// .tmp_probe/pkg/package/src/protocol/query.js
function deviceQueryPairs(identity) {
  const d = resolveDevice(identity.device);
  return [
    ["iid", identity.installId],
    ["device_id", identity.deviceId],
    ["ac", "wifi"],
    ["channel", d.channel],
    ["aid", APP.aid],
    ["app_name", APP.appName],
    ["cdid", identity.cdid],
    ["version_code", APP.versionCode],
    ["version_name", APP.versionName],
    ["device_platform", APP.devicePlatform],
    ["os", "android"],
    ["ssmix", "a"],
    ["device_type", d.model],
    ["device_brand", d.brand],
    ["language", "zh"],
    ["os_api", String(d.osApi)],
    ["os_version", d.osVersion],
    ["manifest_version_code", APP.versionCode],
    ["resolution", d.resolution],
    ["dpi", String(d.dpi)],
    ["update_version_code", APP.versionCode],
    ["host_abi", "arm64-v8a"],
    ["dragon_device_type", "phone"],
    ["pv_player", APP.versionCode],
    ["compliance_status", "0"],
    ["need_personal_recommend", "1"],
    ["player_so_load", "1"],
    ["is_android_pad_screen", "0"],
    ["openudid", identity.openudid]
  ];
}
function readingRequestId(ticketMillis, randomInt) {
  return String(ticketMillis) + "-" + String(Math.abs(Math.trunc(randomInt)));
}

// .tmp_probe/pkg/package/src/protocol/register.js


// .tmp_probe/pkg/package/src/protocol/ttEncrypt.js

var ttEncryptConstant = Buffer.from("4dd4c2e6b83162090e52b3c7a6733ba41cb2462b829ab58a196b39db57177524f49baf7f08e8d68d26a72e37c1a95a2f1f05a51892aef2949732b62a38aadd58", "hex");
var ttEncryptPrefix = Buffer.from("3176c9b6d71579d7e82179c9e7cbde787b54d541bad3b15f2e8fed92293fa25a", "hex");
function sha512(data) {
  return createHash("sha512").update(data).digest();
}
function ttEncrypt(input) {
  const prefixHash = sha512(ttEncryptPrefix);
  const keyIV = sha512(Buffer.concat([prefixHash, ttEncryptConstant]));
  const digest = sha512(input);
  const plain = Buffer.concat([digest, Buffer.from(input)]);
  const padding = 16 - plain.length % 16;
  const padded = Buffer.alloc(plain.length + padding, padding);
  plain.copy(padded);
  const cipher = createCipheriv("aes-128-cbc", keyIV.subarray(0, 16), keyIV.subarray(16, 32));
  cipher.setAutoPadding(false);
  const encrypted = Buffer.concat([cipher.update(padded), cipher.final()]);
  return Buffer.concat([Buffer.from([116, 99, 5, 16, 0, 0]), ttEncryptPrefix, encrypted]);
}

// .tmp_probe/pkg/package/src/protocol/register.js
function buildBootstrapOAID(id, issuedAtMillis) {
  return {
    req_id: id,
    hw_id_version_code: "0",
    take_ms: "6",
    is_track_limited: "false",
    query_times: "1",
    id,
    time: String(issuedAtMillis)
  };
}
var HEADER_ORDER = [
  "display_name",
  "update_version_code",
  "manifest_version_code",
  "app_version_minor",
  "aid",
  "channel",
  "package",
  "app_version",
  "version_code",
  "os",
  "os_version",
  "os_api",
  "device_model",
  "device_brand",
  "device_manufacturer",
  "cpu_abi",
  "language",
  "timezone",
  "access",
  "region",
  "tz_name",
  "tz_offset",
  "cdid",
  "openudid",
  "clientudid",
  "ipv6_list",
  "sim_serial_number",
  "oaid",
  "oaid_may_support",
  "req_id",
  "device_platform",
  "guest_mode",
  "is_system_app",
  "sdk_flavor",
  "device_id",
  "install_id"
];
function registerHeader(profile, nowMillis) {
  const d = resolveDevice(profile.device);
  const now = new Date(nowMillis);
  const tzOffsetMinutes = -now.getTimezoneOffset();
  return {
    display_name: "\u756A\u8304\u514D\u8D39\u5C0F\u8BF4",
    update_version_code: 61732,
    manifest_version_code: 61732,
    app_version_minor: APP.versionName,
    aid: 1967,
    channel: d.channel,
    package: APP.package,
    app_version: APP.versionName,
    version_code: 61732,
    os: "Android",
    os_version: d.osVersion,
    os_api: d.osApi,
    device_model: d.model,
    device_brand: d.brand,
    device_manufacturer: d.brand,
    cpu_abi: "arm64-v8a",
    language: "zh",
    timezone: 8,
    access: "wifi",
    region: "CN",
    tz_name: "Asia/Shanghai",
    tz_offset: 28800,
    cdid: profile.cdid,
    openudid: profile.openudid,
    clientudid: profile.clientudid,
    ipv6_list: [],
    sim_serial_number: [],
    oaid: buildBootstrapOAID(profile.oaid, nowMillis - 200),
    oaid_may_support: true,
    req_id: profile.reqId,
    device_platform: APP.devicePlatform,
    guest_mode: 0,
    is_system_app: 0,
    sdk_flavor: "china",
    device_id: "0",
    install_id: "0",
    // 下面两项仅用于保持 tz 计算变量被使用（与客户端一致，固定东八区）。
    ...tzOffsetMinutes === 480 ? {} : {}
  };
}
function orderedJSON(values, preferred) {
  const keys = [];
  const seen = /* @__PURE__ */ new Set();
  for (const k of preferred) {
    if (k in values) {
      keys.push(k);
      seen.add(k);
    }
  }
  const rest = Object.keys(values).filter((k) => !seen.has(k)).sort();
  return "{" + keys.concat(rest).map((k) => JSON.stringify(k) + ":" + JSON.stringify(values[k])).join(",") + "}";
}
function buildBootstrapPlaintext(header, generatedAtMillis) {
  const copy = { ...header };
  if (!copy.ipv6_list) copy.ipv6_list = [];
  if (!copy.sim_serial_number) copy.sim_serial_number = [];
  return Buffer.from(
    '{"magic_tag":"ss_app_log","header":' + orderedJSON(copy, HEADER_ORDER) + ',"_gen_time":' + generatedAtMillis + "}",
    "utf8"
  );
}
function buildRegisterBody(profile, nowMillis) {
  const plain = buildBootstrapPlaintext(registerHeader(profile, nowMillis), nowMillis);
  const gz = gzipSync(plain, { level: 6 });
  return ttEncrypt(gz);
}
function contentMd5(body) {
  return createHash2("md5").update(body).digest("hex").toUpperCase();
}

// .tmp_probe/pkg/package/src/sign/const.js

var SBOX_B64 = "+n0Ia5xZs0sEXznQOEqRmQBnpiCf9U2Ccybu3xhmgzOAAxn72f6uqqmwUsYL83klTni0NqxdGieeiNu9PGPsSRXBMB/cuFbUbM3KCUPINaPvHvSW0vwOcnuUhNHqRVpiAj/TEoE0K91+5ijypUYTATsh9mE3KSoN7Yyvv51cuyR2D3XkU4nhmI2xmmVwT1RMWKtub4sjxAcRDLrPoKSO2AU9FLLadMPX577Wf95IFj6FkKFVt3dCIsmGUC4X+WQxLJvxbRxEaOPpqJOXyzJX6+Vxaq3AzMfF/WAdoi1Hp+JRaV56zgpBtpWP97mH4DoGEIq1+FvV8LyS/3wvwugbQOwb2r26mJEMsiuDQTRn+wrYdrVGBVlhI3WQhyrjUBVMrLF5667llUcEaPCGPVGLD8qO5LlO8hKCvA7V9+8oJc9bXelqVQLhM76T5/WtnT45JKji+hdX0HoNCDDWuKON/QeaxB5uImSX0h2wv0VmP2zd2yeApxHcpsVS+MC2yFwAc2B7oBkTqsk1SEvTpM2fmfMQREBUfin0Bh+iq6EvPPavhWI2IX9e3yAas7Tm/3KEj2UmlFp36kN4x0rMLBRrxuh0U/zUHM4xcAMYjJY4MonxOl/X+alpt2M3WMI7w3HLnpIBigtNiJu7T21v4P6lSd5WFgntnMEt7oF92XzRLkJbTcGmXepE/UVOG6E/0YnhfS+q26utWcuxzpooyeD2cDlK1/8w9d28VzsRjbLuALbmGlp8+d7EzS6Au7lMpZ+ECMZvQmzwJ+eLOpxR+2chdUExp8ogQyq3v9l68rX4jCwjg0+PYKAEEzcU4wHFY2ZcdIHfWL1okD3SszT0GZMyKdZJrg1L2AeerB4tC0C4crp2EHGo5FYdSP7lwkeR2ocmnR+Ia8CYviUJlzOjhRZef9xuVOn3qcjow3fQgivsAmKKkg4+sA8F8/GWeDiGNhg8JM8KtFPMYWWkx5TVFX5t73kiNRJqjlIGVXtGZFCV4gzt0xcDopuZ6xz8r9Rzafpf9ywev8jh8592gHFIqpStZPuJxmDDMrNN0uBE3V+oscdoIzTJbRJ/t+sVvqnReJOgDJKk10fjisJwqyZBmnmn2BSFj8BvVtCMEbkuPOKdzw7eA11GPs04Qw8zWtkaZWwiO/wwpojqN6K0jY5RnNZA7vn4hPSul+nKCkVnVwQvg1zVxcSCtqORmB9KrJaBbssbCQivGJVJfVTt+hYxOtq4ZvWl8f4QAQZ0zGPffCgl9s6yT4vlvIdpu4YhBwA25wtQWZsc6GJYGWHyvSdeuh3mmUI9DSq13Fsp8C1MU3tqc04/df9LoTUXVXI5INOw/e8C7Hd+5CvbkMEFnnrUUmskEw==";
var BRANCH2_ORDERS_HEX = "0f0704000908030a060b050d0e010c020f05080c0009020103070e060b0a0d04060500070c000a04080f010b0d09020e060b02050403080101070a000d0c090e0d070e0f0b0208030c0509010004060a0d0902060f0b0a040807000c0503010e0c090f07060f030e020d0405010b0a000c050a090e0802040407030f01060b000b0f0408020a0700090d06010e03050c0b060a0508020c03070f0e090d0001040906080f050800040a0b030d01020c0e090d0c0604070a03030f00080105020e01000d0f090a0b0e0402080703060c0501080a0c0f0905060b000304020e070d04080f000c0f0e0d0a01060207090503040205080d0b0a0606000e0f070c09030a08040f000b01060d0c0709030e05020a070b050f00020e0108030d0c0609040d070f08050f06040b0a0e0c090002030d0c020704010b0e0e08060f09050003";
var MEDUSA_SIGN_KEY_HEX = "8ebdfa3806ecc5cee79423e6029ed82540bc2218bb7eaef71cb691f7aa8aa2f5";
var MEDUSA_AES_KEY_HEX = "f1593376766ea98d34f31b057a9d5be4";
var MEDUSA_AES_IV_HEX = "1fe109a4125283f418de9e051a969e12";
function sbox() {
  return Buffer2.from(SBOX_B64, "base64");
}
function branch2Orders() {
  return Buffer2.from(BRANCH2_ORDERS_HEX, "hex");
}
function medusaSignKey() {
  return Buffer2.from(MEDUSA_SIGN_KEY_HEX, "hex");
}
function medusaAESKey() {
  return Buffer2.from(MEDUSA_AES_KEY_HEX, "hex");
}
function medusaAESIV() {
  return Buffer2.from(MEDUSA_AES_IV_HEX, "hex");
}
var gorgonSDKVersion = 67503104;
var appID = "1967";
var channelID = "1588093228";
var branch2SV = [
  2813263392,
  1900671446,
  1206176263,
  3920990055,
  2478384350,
  3323252981,
  951050479,
  2998644083,
  3796124867,
  2637884571,
  3749394404,
  3635506496,
  4172034488,
  1991878923,
  836252654,
  2503986788,
  892704164,
  1175044411,
  915558408,
  2355956005,
  1576386935,
  486274347,
  2320476144,
  290235230,
  2173958532,
  2054850355,
  829076693,
  1008783305,
  2799191123,
  974671884,
  2039399546,
  2544331560,
  1724186518,
  1366385731,
  231930939,
  3043585447,
  3152755397,
  1548997124,
  3542485198,
  1920580076,
  4095250127,
  4158100443,
  858571921,
  2876681749,
  2615928615,
  413143940,
  1542060199,
  1603315540,
  968254400,
  912735363,
  2090005780,
  2642253015,
  3806910890,
  1602133673,
  2059224401,
  1453196762,
  1084380722,
  1039509925,
  3132325248,
  1161987804,
  1063079544,
  64468829,
  2986232567,
  2779457187
];

// .tmp_probe/pkg/package/src/sign/prim.js

var MASK64 = (1n << 64n) - 1n;
function rol32(value, count) {
  const n = count & 31;
  const v = value >>> 0;
  if (n === 0) return v;
  return (v << n | v >>> 32 - n) >>> 0;
}
function ror32(value, count) {
  const n = count & 31;
  const v = value >>> 0;
  if (n === 0) return v;
  return (v >>> n | v << 32 - n) >>> 0;
}
function ror64(value, count) {
  const v = BigInt(value) & MASK64;
  const n = BigInt(count) & 63n;
  if (n === 0n) return v;
  return (v >> n | v << 64n - n) & MASK64;
}
function add64(a, b) {
  return BigInt(a) + BigInt(b) & MASK64;
}
function bitReverse(value) {
  let result = 0;
  for (let i = 0; i < 8; i++) {
    result = (result << 1 | value >> i & 1) & 255;
  }
  return result;
}
function zigzag(value) {
  const v = BigInt(value);
  const left = v << 1n & MASK64;
  const sign = v < 0n ? MASK64 : 0n;
  return left ^ sign;
}
function le32(value) {
  const buf = Buffer.alloc(4);
  buf.writeUInt32LE(value >>> 0, 0);
  return buf;
}
function be32(value) {
  const buf = Buffer.alloc(4);
  buf.writeUInt32BE(value >>> 0, 0);
  return buf;
}
function md5Raw(value) {
  return createHash3("md5").update(value).digest();
}
function getIV(iv, data) {
  let value = iv >>> 0;
  for (let i = 0; i < data.length; i++) {
    const b = data[i];
    if ((i & 1) === 0) {
      value = (value >>> 4 ^ value ^ value << 6 ^ b) >>> 0;
      continue;
    }
    const inner = (value >>> 7 ^ value ^ (b | value << 12)) >>> 0;
    value = ~inner >>> 0;
  }
  return value;
}
function sumMD5(data) {
  let check = 539100192;
  for (let i = 0; i < 12; i++) {
    let temp;
    if ((i & 1) === 0) {
      temp = (check >>> 3 ^ check) >>> 0;
      check = (data[i] ^ check << 7) >>> 0;
    } else {
      temp = (check >>> 5 ^ check) >>> 0;
      check = ~(data[i] | check << 11) >>> 0;
    }
    check = (check ^ temp) >>> 0;
  }
  return ((check | 4) ^ 16777216) >>> 0;
}

// .tmp_probe/pkg/package/src/sign/gorgon.js
function rc4Gorgon(data, key) {
  const s = new Uint8Array(256);
  for (let i2 = 0; i2 < 256; i2++) s[i2] = i2;
  let j = 0;
  for (let i2 = 0; i2 < 256; i2++) {
    j = j + s[i2] + key[i2 % key.length] & 255;
    s[i2] = s[j];
  }
  const out = Buffer.alloc(data.length);
  let i = 0;
  j = 0;
  for (let n = 0; n < data.length; n++) {
    i++;
    const x = s[i & 255];
    j += x;
    const y = s[j & 255];
    s[i & 255] = y;
    out[n] = data[n] ^ s[y + y & 255];
  }
  return out;
}
function xGorgon(query, body, hasBody, khronos, random) {
  const queryMD5 = md5Raw(Buffer.from(query, "utf8"));
  let bodyMD5 = Buffer.alloc(16);
  if (hasBody) bodyMD5 = md5Raw(body);
  const input = Buffer.concat([
    queryMD5.subarray(0, 4),
    bodyMD5.subarray(0, 4),
    Buffer.from([0, 0, 0, 0]),
    le32(gorgonSDKVersion),
    be32(khronos >>> 0)
  ]);
  const r = random >>> 0;
  const key = Buffer.from([
    74,
    64,
    22,
    r >>> 8 & 255,
    71,
    108,
    1,
    r & 255
  ]);
  const out = rc4Gorgon(input, key);
  const n = out.length;
  for (let i = 0; i < n; i++) {
    const value = out[i];
    const swapped = (value >> 4 | value << 4) & 255;
    const next = i + 1 < n ? out[i + 1] : out[0];
    out[i] = ~(bitReverse(next ^ swapped) ^ 20) & 255;
  }
  const result = Buffer.concat([
    Buffer.from([132, 4, r & 255, r >>> 8 & 255, 64, 1]),
    out
  ]);
  return result.toString("hex");
}

// .tmp_probe/pkg/package/src/sign/helios.js
function diffuse(words) {
  const table = [words[0]];
  let b0 = words[0];
  let b8 = words[1];
  const queue = words.slice(2);
  for (let i = 0n; i < 34n; i++) {
    let x8 = add64(ror64(b8, 8n), b0) ^ i;
    queue.push(x8);
    x8 ^= ror64(b0, 61n);
    table.push(x8);
    b0 = x8;
    b8 = queue[0];
    queue.shift();
  }
  return table;
}
function heliosPad(khronos) {
  const text2 = Buffer.from(String(khronos >>> 0) + "-" + channelID + "-" + appID, "utf8");
  const fill = 16 - text2.length % 16;
  const size = Math.floor((text2.length + 1 + 15) / 16) * 16;
  const out = Buffer.alloc(size, fill);
  text2.copy(out);
  return out;
}
function assembleHelios(khronos, random) {
  const r = random >>> 0;
  const seed = Buffer.concat([le32(r), Buffer.from(appID, "utf8")]);
  const digest = md5Raw(seed);
  const ascii = Buffer.from(digest.toString("hex"), "latin1");
  const words = [];
  for (let i = 0; i < 4; i++) words.push(ascii.readBigUInt64LE(i * 8));
  const table = diffuse(words);
  const padded = heliosPad(khronos);
  const output = [];
  for (let off = 0; off < padded.length; off += 16) {
    let a = padded.readBigUInt64LE(off);
    let b = padded.readBigUInt64LE(off + 8);
    for (const t of table.slice(0, 34)) {
      b = t ^ add64(a, ror64(b, 8n));
      a = b ^ ror64(a, 61n);
    }
    const ab = Buffer.alloc(16);
    ab.writeBigUInt64LE(a, 0);
    ab.writeBigUInt64LE(b, 8);
    output.push(ab);
  }
  return Buffer.concat([le32(r), ...output]).toString("base64");
}

// .tmp_probe/pkg/package/src/sign/aes.js
var aesCon2 = [
  [1, 0, 2, 3],
  [2, 0, 3, 1],
  [0, 1, 3, 2],
  [1, 0, 2, 3]
];
var aesOrder = [
  [0, 9, 14, 11, 4, 13, 2, 7, 8, 1, 6, 15, 12, 5, 10, 3],
  [0, 9, 14, 15, 4, 13, 2, 7, 8, 1, 6, 3, 12, 5, 10, 11],
  [0, 9, 14, 7, 4, 13, 2, 11, 8, 1, 6, 3, 12, 5, 10, 15],
  [0, 9, 14, 11, 4, 13, 2, 7, 8, 1, 6, 15, 12, 5, 10, 3]
];
var aesInitWord = [3389152732, 2185086278, 3376547203, 3264750175];
function xorBytes(a, b) {
  const out = Buffer.from(a);
  for (let i = 0; i < out.length; i++) out[i] ^= b[i % b.length];
  return out;
}
function expandAES(key, word) {
  const init = aesInitWord[word] >>> 0;
  const all = sbox();
  const box = all.subarray(word * 256, word * 256 + 256);
  const le = Buffer.alloc(4);
  le.writeUInt32LE(init, 0);
  const initial = Buffer.alloc(16);
  for (let i = 0; i < 4; i++) le.copy(initial, i * 4);
  const expanded = Buffer.alloc(48);
  for (let i = 0; i < 16; i++) expanded[i] = initial[i] ^ key[i];
  let rounds = 8;
  for (let i = 4; i < 12; i++) {
    const at = 4 * (i - 1);
    let a = expanded[at];
    let b = expanded[at + 1];
    let c = expanded[at + 2];
    let d = expanded[at + 3];
    if ((i & 3) === 0) {
      const t = (init >>> (rounds & 24) ^ box[b]) & 255;
      b = box[c];
      c = box[d];
      d = box[a];
      a = t;
    }
    rounds = rounds + 2 >>> 0;
    expanded[at + 4] = a ^ expanded[at - 12];
    expanded[at + 5] = b ^ expanded[at - 11];
    expanded[at + 6] = c ^ expanded[at - 10];
    expanded[at + 7] = d ^ expanded[at - 9];
  }
  const keys = [];
  for (let i = 0; i < 12; i++) {
    keys.push([expanded[i * 4], expanded[i * 4 + 1], expanded[i * 4 + 2], expanded[i * 4 + 3]]);
  }
  return keys;
}
function addCon(state, keys, con2) {
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++) {
      state[i][j] ^= keys[i][con2[j]];
    }
  }
}
function sub(a, state) {
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++) state[i][j] = a.box[state[i][j]];
  }
  const old = state.map((row) => row.slice());
  for (let i = 0; i < 4; i++) state[i] = old[a.con2[i]].slice();
}
function shift(a, state) {
  const flat = new Array(16);
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++) flat[i * 4 + j] = state[i][j];
  }
  for (let i = 0; i < 16; i++) state[i / 4 | 0][i % 4] = flat[a.order[i]];
}
function shiftCon(state, con2) {
  const old = state.map((row) => row.slice());
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++) state[i][j] = old[i][con2[j]];
  }
}
function xt(x) {
  let v = x << 1 & 255;
  if ((x & 128) !== 0) v ^= 27;
  return v;
}
function mixColumns(state) {
  for (let i = 0; i < 4; i++) {
    const t = state[0][i] ^ state[1][i] ^ state[2][i] ^ state[3][i];
    const u = state[0][i];
    state[0][i] ^= t ^ xt(state[0][i] ^ state[1][i]);
    state[1][i] ^= t ^ xt(state[1][i] ^ state[2][i]);
    state[2][i] ^= t ^ xt(state[2][i] ^ state[3][i]);
    state[3][i] ^= t ^ xt(state[3][i] ^ u);
  }
}
function block(a, value) {
  const state = [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]];
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++) state[i][j] = value[i * 4 + j];
  }
  const keys = a.keys;
  addCon(state, keys.slice(0, 4), a.con2);
  for (let i = 1; i < 3; i++) {
    sub(a, state);
    shift(a, state);
    if (i === 1) {
      shiftCon(state, a.con2);
      mixColumns(state);
    }
    addCon(state, keys.slice(i * 4, i * 4 + 4), a.con2);
  }
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++) state[i][j] ^= keys[4 + i][j];
  }
  const out = Buffer.alloc(16);
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++) out[i * 4 + j] = state[i][j];
  }
  return out;
}
function newAESV3(key, khronos) {
  const word = khronos & 3;
  const all = sbox();
  return {
    box: all.subarray(word * 256, word * 256 + 256),
    con2: aesCon2[word],
    order: aesOrder[word],
    keys: expandAES(key, word)
  };
}
function aesEncrypt(data, iv, khronos) {
  const source = Buffer.from(data);
  const plaintext = Buffer.alloc(32);
  for (let i = 0; i < 31; i++) {
    const at = i * 8;
    const n0 = source[at] >> 4 & 2;
    const n1 = n0 | source[at + 1] & 64;
    const n2 = n1 | source[at + 2] >> 2 & 1;
    const n3 = n2 | source[at + 3] << 3 & 255 & 128;
    const n4 = n3 | source[at + 4] >> 1 & 4;
    const n5 = n4 | source[at + 5] << 3 & 255 & 16;
    const n6 = n5 | source[at + 6] << 5 & 255 & 32;
    plaintext[i] = n6 | source[at + 7] >> 4 & 8;
  }
  plaintext[31] = 1;
  const aes = newAESV3(medusaAESKey(), khronos >>> 0);
  let previous = Buffer.from(iv);
  const blocks = [];
  for (let off = 0; off < 32; off += 16) {
    const value = block(aes, xorBytes(plaintext.subarray(off, off + 16), previous));
    blocks.push(value);
    previous = value;
  }
  const blockBytes = Buffer.concat(blocks);
  const out = source;
  for (let i = 0; i < 31; i++) {
    const at = i * 8;
    const k = blockBytes[i];
    out[at] = out[at] & 223 | k << 4 & 32;
    out[at + 1] = out[at + 1] & 191 | k & 64;
    out[at + 2] = out[at + 2] & 251 | k << 2 & 4;
    out[at + 3] = out[at + 3] & 239 | k >> 3 & 16;
    out[at + 4] = out[at + 4] & 247 | k + k & 255 & 8;
    out[at + 5] = out[at + 5] & 253 | k >> 3 & 2;
    out[at + 6] = out[at + 6] & 254 | k >> 5 & 1;
    out[at + 7] = out[at + 7] & 127 | k << 4 & 128;
  }
  return Buffer.concat([Buffer.from([blockBytes[31]]), out]);
}
function encryptMedusa(data, khronos) {
  return aesEncrypt(data, medusaAESIV(), khronos);
}

// .tmp_probe/pkg/package/src/sign/f13.js
var branch0IV = [3299313024, 3015769401, 3314308742, 3383376807, 4121406962, 2520526545];
var branch0TT = [
  3954593711,
  128638146,
  3476129727,
  3759225087,
  1829502207,
  1513137086,
  3021657656,
  873991864,
  4063488879,
  2980414668,
  3435335111,
  1204935505,
  3579204574,
  1890078625,
  1464286226,
  4151247496,
  738688778,
  3658336976,
  4223168364,
  4257533696,
  1753874957,
  3866543782,
  2362848139,
  440175886,
  3437801579,
  1792077067,
  2689738519,
  3698437251,
  579197809,
  3585400230,
  1936688720,
  1700802668,
  1635574438,
  3827515774,
  172024131,
  1414414386,
  2296380202,
  1902910176,
  1279687304,
  95566771,
  3788552294,
  3131301048,
  2922607827,
  3275233872,
  386070363,
  4268598120,
  4038381384,
  1309670328,
  1923797261,
  650459709,
  4072464630,
  3025499521,
  1243971549,
  2352054946,
  2869640070,
  1029569300,
  1326462516,
  3548074711,
  1146027798,
  3943314385,
  1822977902,
  2640807,
  137919738,
  1605596550
];
var branch0Init = [
  2059030472,
  1729520903,
  1677982208,
  873419055,
  984304912,
  3005047866,
  2874125293,
  2152413264
];
var branch0Rounds = [
  [101, 5, 7, 6, 3, 2, 1, 0, 5, 4, 3],
  [96, 0, 6, 7, 5, 3, 2, 1, 5, 4, 4],
  [96, 7, 6, 2, 1, 4, 0, 5, 4, 3, 5],
  [99, 3, 6, 2, 4, 5, 1, 0, 0, 7, 6],
  [96, 0, 5, 6, 7, 3, 1, 2, 5, 4, 4],
  [100, 2, 0, 3, 5, 4, 6, 7, 2, 1, 5]
];
function branchOf(query, bodyMD5, ts) {
  let iv = getIV(539167016, query);
  iv = getIV(iv, bodyMD5);
  iv = getIV(iv, ts);
  const low = iv & 15;
  return low - (low * 171 >>> 9) * 3 >>> 0;
}
function expandWords(data) {
  const di = [];
  for (let off = 0; off + 4 <= data.length; off += 4) di.push(data.readUInt32BE(off) >>> 0);
  let di0 = di[0];
  for (let i = 0; i < 112; i++) {
    const di1 = di[i + 1];
    const di14 = di[i + 14];
    const r1 = (rol32(di1, 14) ^ rol32(di1, 25) ^ di1 >>> 3) >>> 0;
    const r2 = (rol32(di14, 13) ^ rol32(di14, 15) ^ di14 >>> 10) >>> 0;
    di.push(di0 + di[i + 9] + r1 + r2 >>> 0);
    di0 = di1;
  }
  return di;
}
function mixRounds(state, rounds, di, tt, ivV1) {
  for (let i = 0; i < rounds[0]; i++) {
    const base = ivV1 + i >>> 0;
    const w = di[base & 127];
    const idx = (k) => rounds[k];
    const n1 = ((state[idx(3)] ^ state[idx(4)]) & state[idx(1)] ^ state[idx(3)]) >>> 0;
    const n2 = (rol32(state[idx(1)], 26) ^ rol32(state[idx(1)], 21) ^ rol32(state[idx(1)], 7)) >>> 0;
    const n4 = w + n1 + n2 + tt[base & 63] + state[idx(5)] >>> 0;
    const n5 = (rol32(state[idx(2)], 30) ^ rol32(state[idx(2)], 19) ^ rol32(state[idx(2)], 10)) >>> 0;
    const n6 = (state[idx(2)] & state[idx(6)] | (state[idx(2)] | state[idx(6)]) & state[idx(7)]) >>> 0;
    const n7 = n5 + n6 >>> 0;
    const old = state[idx(9)];
    const last = state[state.length - 1];
    state = [last, ...state.slice(0, -1)];
    state[idx(10)] = n7 + n4 >>> 0;
    state[idx(8)] = old + n4 >>> 0;
  }
  return state;
}
function branch0F13(querySM3, bodyMD5, ts, khronos, ivV0) {
  const ivV1 = branch0IV[Math.min(ivV0, branch0IV.length - 1)] >>> 0;
  const countV1 = ivV1 + khronos + 1 & 255;
  const countV2 = ivV1 + khronos >>> 0;
  const tt = branch0TT.map((v) => ror32(v, countV1));
  const n0 = countV2 + 2 & 7;
  const seed = [250, 69, 97, 215];
  const pad = Buffer.alloc(seed.length);
  for (let i = 0; i < seed.length; i++) {
    const combined = seed[i] | seed[i] << 8;
    pad[i] = combined >> n0 & 255;
  }
  const data = Buffer.concat([
    querySM3,
    bodyMD5,
    ts,
    pad,
    Buffer.from("00000000000001a0", "hex")
  ]);
  const di = expandWords(data);
  const init = branch0Init.map((v) => ror32(v, countV2 & 31));
  const d = mixRounds(init.slice(), branch0Rounds[ivV0], di, tt, ivV1);
  const ret = Buffer.alloc(32);
  for (let i = 0; i < 8; i++) ret.writeUInt32BE(d[i] + init[i] >>> 0, i * 4);
  for (let i = 0; i < 16; i++) ret[i] ^= ret[16 + i];
  return Buffer.concat([ret.subarray(0, 16), le32(sumMD5(ret.subarray(0, 16)))]);
}
function md5V3Step(kind, a, b, c, d, m, shift2, constant) {
  let f;
  if (kind === 0) f = (b & c | ~b & d) >>> 0;
  else if (kind === 1) f = (b & d | c & ~d) >>> 0;
  else if (kind === 2) f = (b ^ c ^ d) >>> 0;
  else f = (c ^ (b | ~d)) >>> 0;
  return b + rol32(a + f + m + constant >>> 0, shift2) >>> 0;
}
function md5SumV3(message, countV2, orders, countV1) {
  const sv = branch2SV.map((v) => ror32(v, countV1));
  const start = [
    ror32(2044785403, countV2),
    ror32(3367314800, countV2),
    ror32(3955423437, countV2),
    ror32(2081443219, countV2)
  ];
  const endCount = countV2 + 6 & 255;
  const end = [
    ror32(431900774, endCount),
    ror32(3898181300, endCount),
    ror32(3785044590, endCount),
    ror32(1909577684, endCount)
  ];
  const m = [];
  for (let i = 0; i < 16; i++) m.push(message.readUInt32LE(i * 4) >>> 0);
  let a = start[0];
  let b = start[1];
  let c = start[2];
  let d = start[3];
  const run = (kind, shifts, offset) => {
    for (let i = 0; i < 16; i++) {
      const phase = i & 3;
      const w = m[orders[offset + i]];
      const k = sv[offset + i];
      if (phase === 0) a = md5V3Step(kind, a, b, c, d, w, shifts[i], k);
      else if (phase === 1) d = md5V3Step(kind, d, a, b, c, w, shifts[i], k);
      else if (phase === 2) c = md5V3Step(kind, c, d, a, b, w, shifts[i], k);
      else b = md5V3Step(kind, b, c, d, a, w, shifts[i], k);
    }
  };
  run(0, [7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22], 0);
  run(1, [5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20], 16);
  run(2, [4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23], 32);
  run(3, [6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21], 48);
  const words = Buffer.concat([
    le32((start[0] + a >>> 0 ^ end[0]) >>> 0),
    le32((start[1] + b >>> 0 ^ end[1]) >>> 0),
    le32((start[2] + c >>> 0 ^ end[2]) >>> 0),
    le32((start[3] + d >>> 0 ^ end[3]) >>> 0)
  ]);
  return Buffer.concat([words, le32(sumMD5(words))]);
}
function branch2F13(iv, querySM3, bodyMD5, ts, khronos) {
  const v = (iv & 13) * 86;
  const ivV0 = (v >>> 15 & 255) + (v >>> 8 & 255) >>> 0;
  const n1s = [2306929307, 3948190847, 2961647323, 3557602790, 3908393444];
  const n1 = n1s[Math.min(ivV0, n1s.length - 1)] >>> 0;
  const countV1 = n1 + khronos + 1 & 255;
  const countV2 = n1 + khronos >>> 0;
  const shift2 = countV2 + 5 & 7;
  const seed = [132, 150, 119, 157, 212, 21, 11, 248];
  const pad = Buffer.alloc(seed.length);
  for (let i = 0; i < seed.length; i++) {
    const combined = seed[i] | seed[i] << 8;
    pad[i] = combined >> shift2 & 255;
  }
  const input = Buffer.concat([
    querySM3,
    bodyMD5,
    ts,
    pad,
    Buffer.from("a0010000", "hex")
  ]);
  const all = branch2Orders();
  const begin = ivV0 << 6;
  return md5SumV3(input, countV2, all.subarray(begin, begin + 64), countV1);
}
function hashF13(querySM3, bodyMD5, ts, khronos) {
  let iv = getIV(539167016, querySM3);
  iv = getIV(iv, bodyMD5);
  iv = getIV(iv, ts);
  const low = iv & 15;
  const ivV0 = low * 171 >>> 9;
  const branch = low - ivV0 * 3 >>> 0;
  if (branch === 2) return branch2F13(iv, querySM3, bodyMD5, ts, khronos >>> 0);
  if (branch !== 0) {
    const summed = Buffer.concat([querySM3, bodyMD5]);
    return Buffer.concat([querySM3.subarray(0, 16), bodyMD5, le32(sumMD5(summed))]);
  }
  return branch0F13(querySM3, bodyMD5, ts, khronos >>> 0, ivV0);
}

// .tmp_probe/pkg/package/src/sign/proto.js
function varint(value) {
  let v = BigInt(value);
  const out = [];
  while (v > 127n) {
    out.push(Number(v & 127n | 128n));
    v >>= 7n;
  }
  out.push(Number(v));
  return Buffer.from(out);
}
function protoKey(tag, wire) {
  return varint(BigInt(tag) << 3n | BigInt(wire));
}
function protoBytes(tag, body) {
  if (body == null || body.length === 0) return Buffer.alloc(0);
  const data = Buffer.from(body);
  return Buffer.concat([protoKey(tag, 2), varint(BigInt(data.length)), data]);
}
function protoString(tag, s) {
  return protoBytes(tag, Buffer.from(s, "utf8"));
}
function protoSInt(tag, value) {
  return Buffer.concat([protoKey(tag, 0), varint(zigzag(value))]);
}
function protoFloat(tag, value) {
  const bits = Buffer.alloc(4);
  bits.writeFloatLE(value, 0);
  return Buffer.concat([protoKey(tag, 5), bits]);
}

// .tmp_probe/pkg/package/src/sign/sm3.js
function sm3FF(j, x, y, z) {
  if (j < 16) return (x ^ y ^ z) >>> 0;
  return (x & y | x & z | y & z) >>> 0;
}
function sm3GG(j, x, y, z) {
  if (j < 16) return (x ^ y ^ z) >>> 0;
  return (x & y | ~x & z) >>> 0;
}
function sm3P0(x) {
  return (x ^ rol32(x, 9) ^ rol32(x, 17)) >>> 0;
}
function sm3P1(x) {
  return (x ^ rol32(x, 15) ^ rol32(x, 23)) >>> 0;
}
function sm3Pad(msg) {
  const bitLen = BigInt(msg.length) * 8n;
  const parts = [msg, Buffer.from([128])];
  let len = msg.length + 1;
  while ((len + 8) % 64 !== 0) {
    parts.push(Buffer.from([0]));
    len++;
  }
  const lenb = Buffer.alloc(8);
  lenb.writeBigUInt64BE(bitLen, 0);
  parts.push(lenb);
  return Buffer.concat(parts);
}
function sm3(msg) {
  const h = [
    1937774191,
    1226093241,
    388252375,
    3666478592,
    2842636476,
    372324522,
    3817729613,
    2969243214
  ];
  const padded = sm3Pad(Buffer.from(msg));
  const w = new Array(68);
  const wp = new Array(64);
  for (let off = 0; off < padded.length; off += 64) {
    const block2 = padded.subarray(off, off + 64);
    for (let i = 0; i < 16; i++) w[i] = block2.readUInt32BE(i * 4) >>> 0;
    for (let j = 16; j < 68; j++) {
      const x = (w[j - 16] ^ w[j - 9] ^ rol32(w[j - 3], 15)) >>> 0;
      w[j] = (sm3P1(x) ^ rol32(w[j - 13], 7) ^ w[j - 6]) >>> 0;
    }
    for (let j = 0; j < 64; j++) wp[j] = (w[j] ^ w[j + 4]) >>> 0;
    let a = h[0];
    let b = h[1];
    let c = h[2];
    let d = h[3];
    let e = h[4];
    let f = h[5];
    let g = h[6];
    let hh = h[7];
    for (let j = 0; j < 64; j++) {
      const tj = j < 16 ? 2043430169 : 2055708042;
      const ss1 = rol32(rol32(a, 12) + e + rol32(tj, j) >>> 0, 7);
      const ss2 = (ss1 ^ rol32(a, 12)) >>> 0;
      const tt1 = sm3FF(j, a, b, c) + d + ss2 + wp[j] >>> 0;
      const tt2 = sm3GG(j, e, f, g) + hh + ss1 + w[j] >>> 0;
      d = c;
      c = rol32(b, 9);
      b = a;
      a = tt1;
      hh = g;
      g = rol32(f, 19);
      f = e;
      e = sm3P0(tt2);
    }
    h[0] = (h[0] ^ a) >>> 0;
    h[1] = (h[1] ^ b) >>> 0;
    h[2] = (h[2] ^ c) >>> 0;
    h[3] = (h[3] ^ d) >>> 0;
    h[4] = (h[4] ^ e) >>> 0;
    h[5] = (h[5] ^ f) >>> 0;
    h[6] = (h[6] ^ g) >>> 0;
    h[7] = (h[7] ^ hh) >>> 0;
  }
  const out = Buffer.alloc(32);
  for (let i = 0; i < 8; i++) out.writeUInt32BE(h[i], i * 4);
  return out;
}

// .tmp_probe/pkg/package/src/sign/medusa.js
function xmxor(data, key) {
  const n = data.length;
  const encoded = Buffer.alloc(n);
  for (let i = 0; i < n; i++) {
    const at = i * 4 & 28;
    const d0 = key[at];
    const d1 = key[at + 1];
    let d2 = ((data[i] << 4 | data[i] >> 4) & 255) + d0 & 255;
    d2 = ~d2 & 255 ^ d1;
    d2 = (d2 << 3 | d2 >> 5) & 255;
    d2 = d2 + d1 & 255;
    d2 ^= d0;
    encoded[n - i - 1] = ~d2 & 255;
  }
  const last = encoded[n - 1] ^ encoded[n - 2];
  const first = encoded[0];
  encoded[0] = ~last + first & 255;
  encoded[1] = (encoded[0] ^ encoded[n - 1] ^ 254) + encoded[1] & 255;
  const shifted = (encoded[1] << 3 | encoded[1] >> 5) & 255;
  const fix2 = (last - first ^ (shifted ^ 2)) & 255;
  encoded[2] = encoded[2] + fix2 & 255;
  for (let i = 0; i < n - 4; i++) {
    const sh = (encoded[i + 2] << 3 | encoded[i + 2] >> 5) & 255;
    const temp = sh ^ encoded[i + 1] ^ i + 3 & 255;
    encoded[i + 3] = ~temp + encoded[i + 3] & 255;
  }
  encoded[n - 1] ^= encoded[n - 2];
  let sum = 0;
  for (let i = 1; i < n; i++) sum = sum + encoded[i] >>> 0;
  encoded[0] = (encoded[0] ^ encoded[1]) + (sum & 255) & 255;
  return encoded;
}
function keyHash(signKey, random) {
  const r = random >>> 0;
  const hash = sm3(Buffer.concat([signKey, le32(r), signKey]));
  const d1 = r >>> 16 & 255;
  let d2 = (d1 << 11 | r >>> 24) >>> 0;
  d2 = (d2 ^ d1 >>> 5) >>> 0;
  d2 = (d2 ^ d1) >>> 0;
  d2 = ~d2 >>> 0;
  return { hash, seed: le32(d2) };
}
function deviceProto(deviceID) {
  return Buffer.concat([
    protoSInt(1, 1),
    protoSInt(2, 2),
    protoString(3, appID),
    protoString(4, deviceID),
    protoString(5, "Ai6svO3PyrwDOUSmO6ZcResxu"),
    protoString(6, "!noperm!"),
    protoSInt(7, -888888),
    protoSInt(8, -888888),
    protoSInt(9, 3),
    protoSInt(10, -888888),
    protoString(11, "!notset!"),
    protoString(12, "Asia/Shanghai,8"),
    protoString(13, "zh_CN"),
    protoSInt(14, 4),
    protoFloat(16, 255.24993896484375),
    protoFloat(17, 35.58599090576172),
    protoFloat(18, 3.467449188232422),
    protoFloat(19, 3.467449188232422),
    protoFloat(20, 255.1754913330078),
    protoFloat(21, 42.17544174194336),
    protoString(22, "16"),
    protoSInt(23, 41),
    protoSInt(24, 36),
    protoSInt(25, 1728388016635),
    protoSInt(26, 1728388016635),
    protoSInt(27, 1728388016635),
    protoSInt(28, 1728388016637),
    protoSInt(29, -1),
    protoString(30, "25053RT47C"),
    protoString(31, "Redmi"),
    protoString(32, "25053RT47C"),
    protoString(33, "25053RT47C"),
    protoString(34, "Xiaomi"),
    protoString(35, "Redmi"),
    protoString(36, "Redmi"),
    protoSInt(38, 31)
  ]);
}
function indexByte(s, c) {
  for (let i = 0; i < s.length; i++) if (s.charCodeAt(i) === c) return i;
  return -1;
}
function assembleMedusa(rawURL, body, hasBody, khronos, deviceID, versionName, entropy) {
  let bodyMD5 = Buffer.alloc(16);
  if (hasBody) bodyMD5 = md5Raw(body);
  const q = indexByte(rawURL, 63);
  const queryRaw = q >= 0 ? rawURL.slice(q + 1) : "";
  const querySM3 = sm3(Buffer.from(queryRaw, "utf8"));
  const ts = le32(khronos >>> 0);
  const queryBodyTS = hashF13(querySM3, bodyMD5, ts, khronos >>> 0);
  const check = ((querySM3[0] & 63) << 14 | 402653185 | (queryBodyTS[0] & 63) << 8) >>> 0;
  const nested = Buffer.concat([
    protoSInt(1, 111),
    protoSInt(2, 10),
    protoSInt(3, 694367),
    protoSInt(5, 586952199)
  ]);
  const nested13 = Buffer.concat([
    protoSInt(1, entropy.NowSecs),
    protoSInt(2, -2),
    protoSInt(4, 200)
  ]);
  const env = Buffer.concat([
    protoSInt(1, entropy.EnvLaunch),
    protoSInt(2, 146331399),
    protoSInt(3, 146331396),
    protoSInt(5, 7),
    protoString(6, "v04.06.04.03-bugfix"),
    protoSInt(7, entropy.EnvPID),
    protoBytes(12, deviceProto(deviceID)),
    protoBytes(13, nested13),
    protoString(14, versionName)
  ]);
  const queryHash = sm3(Buffer.concat([
    Buffer.from(queryRaw, "utf8"),
    bodyMD5,
    Buffer.from("none", "utf8")
  ]));
  const fixed1 = Buffer.from("f7e85ffad7d7dc3bd62ac87057cf6118", "hex");
  const fixed2 = Buffer.from("4001000000000000", "hex");
  const message = Buffer.concat([
    protoBytes(1, fixed1),
    protoSInt(2, 3),
    protoSInt(3, entropy.MessageRandom >>> 0),
    protoString(4, appID),
    protoString(5, deviceID),
    protoString(6, channelID),
    protoString(7, versionName),
    protoString(8, "v04.06.04-ml-android"),
    protoSInt(9, 67503104),
    protoBytes(10, fixed2),
    protoSInt(12, khronos >>> 0),
    protoBytes(13, queryBodyTS),
    protoBytes(14, querySM3.subarray(0, 6)),
    protoBytes(15, nested),
    protoString(16, "AXYQOS6n2m60x1fVZHIrH3iol"),
    protoSInt(17, khronos >>> 0),
    protoBytes(19, queryHash),
    protoString(20, "none"),
    protoSInt(21, 312),
    protoBytes(23, env),
    protoString(24, '{"cmr":16777216,"cmr2":16777216,"un_h":1879194040,"vpn":0,"kd":0,"fkd":3672518972,"pd":-1872573247,"dyn":"","do":0,"tk":true}')
  ]);
  const { hash, seed } = keyHash(medusaSignKey(), entropy.Random >>> 0);
  let transformed = Buffer.concat([fixed2, xmxor(message, hash)]);
  for (let i = 0, j = transformed.length - 1; i < j; i++, j--) {
    const tmp = transformed[i];
    transformed[i] = transformed[j];
    transformed[j] = tmp;
  }
  for (let i = 0; i < transformed.length; i++) transformed[i] ^= seed[~i & 3];
  const packed = Buffer.concat([
    Buffer.from([53]),
    le32(entropy.PackedRandom >>> 0),
    le32(check),
    transformed,
    Buffer.from([entropy.Random >>> 16 & 255, entropy.Random >>> 24 & 255])
  ]);
  const encrypted = encryptMedusa(packed, khronos >>> 0);
  const version = Buffer.from("03000000f7e85ffad7d7dc3bd62ac87057cf6118", "hex");
  const prefix = Buffer.alloc(20);
  for (let i = 0; i < 5; i++) {
    const v = version.readUInt32LE(i * 4);
    le32((v ^ khronos >>> 0) >>> 0).copy(prefix, i * 4);
  }
  const out = Buffer.concat([
    prefix,
    Buffer.from([entropy.Random & 255, entropy.Random >>> 8 & 255, 0, 1]),
    encrypted
  ]);
  return out.toString("base64");
}

// .tmp_probe/pkg/package/src/sign/request.js

var UNRESERVED = "-_.!~*'()";
function encodeComponent(value) {
  const bytes = Buffer.from(String(value), "utf8");
  let out = "";
  for (const c of bytes) {
    const alpha = c >= 65 && c <= 90 || c >= 97 && c <= 122 || c >= 48 && c <= 57;
    if (alpha || UNRESERVED.includes(String.fromCharCode(c))) out += String.fromCharCode(c);
    else out += "%" + c.toString(16).toUpperCase().padStart(2, "0");
  }
  return out;
}
function encodeQuery(pairs) {
  return pairs.map(([k, v]) => encodeComponent(k) + "=" + encodeComponent(v)).join("&");
}
function drawEntropy(nowMillis) {
  const buf = randomBytes2(16);
  const n = buf.readBigUInt64LE(0);
  return {
    EnvLaunch: 100 + Number(n % 21n),
    EnvPID: 10001 + buf.readUInt16LE(8) % 2e3,
    NowSecs: Math.trunc(Number(nowMillis) / 1e3),
    MessageRandom: buf.readUInt32LE(0) >>> 0,
    Random: buf.readUInt32LE(4) >>> 0,
    PackedRandom: buf.readUInt32LE(8) >>> 0,
    GorgonRandom: buf.readUInt16LE(12),
    HeliosRandom: buf.readUInt32LE(12) >>> 0
  };
}
function copyEntropy(entropy, nowMillis) {
  if (entropy == null) return drawEntropy(nowMillis);
  return {
    EnvLaunch: entropy.EnvLaunch ?? 0,
    EnvPID: entropy.EnvPID ?? 0,
    NowSecs: entropy.NowSecs ?? 0,
    MessageRandom: entropy.MessageRandom ?? 0,
    Random: entropy.Random ?? 0,
    PackedRandom: entropy.PackedRandom ?? 0,
    GorgonRandom: entropy.GorgonRandom ?? 0,
    HeliosRandom: entropy.HeliosRandom ?? 0
  };
}
function signRequest(path, pairs, nowMillis, deviceID, versionName, body, entropy) {
  const ent = copyEntropy(entropy, nowMillis);
  const hasBody = body != null;
  let bodyMD5 = Buffer.alloc(16);
  if (hasBody) bodyMD5 = md5Raw(body);
  const base = BigInt(nowMillis);
  let query = "";
  let ticket = 0n;
  let khronos = 0;
  for (let offset = 0n; offset < 32n; offset++) {
    ticket = base + offset;
    khronos = Number(ticket / 1000n) >>> 0;
    const withTicket = pairs.map(([k, v]) => [k, v]);
    withTicket.push(["ts", String(khronos)]);
    withTicket.push(["_rticket", ticket.toString()]);
    query = encodeQuery(withTicket);
    const sum = sm3(Buffer.from(query, "utf8"));
    if (branchOf(sum, bodyMD5, le32(khronos)) !== 1) break;
  }
  if (ent.NowSecs === 0) ent.NowSecs = khronos;
  const rawURL = "https://reading.snssdk.com" + path + "?" + query;
  const headers = {
    Accept: "application/json; charset=utf-8,application/x-protobuf",
    "x-xs-from-web": "0",
    "x-ss-req-ticket": ticket.toString(),
    "x-tt-request-tag": "t=0;n=0",
    "sdk-version": "2",
    "passport-sdk-version": "50561",
    "x-vc-bdturing-sdk-version": "3.7.2.cn",
    "x-khronos": String(khronos),
    "x-ladon": be32(khronos).toString("base64"),
    "x-argus": le32(khronos).toString("base64"),
    "x-gorgon": xGorgon(query, body, hasBody, khronos, ent.GorgonRandom >>> 0),
    "x-helios": assembleHelios(khronos, ent.HeliosRandom >>> 0),
    "x-medusa": assembleMedusa(rawURL, body, hasBody, khronos, deviceID, versionName, ent),
    "x-tt-dt": ""
  };
  if (hasBody) {
    headers["Content-Type"] = "application/json; charset=UTF-8";
    headers["x-ss-stub"] = md5Raw(body).toString("hex").toUpperCase();
  }
  return { query, headers };
}
function signGET(pairs, nowMillis, deviceID, versionName, entropy) {
  return signRequest("/reading/bookapi/search/tab/v", pairs, nowMillis, deviceID, versionName, null, entropy);
}
function signPOST(path, pairs, nowMillis, deviceID, versionName, body, entropy) {
  return signRequest(path, pairs, nowMillis, deviceID, versionName, body, entropy);
}

// .tmp_probe/pkg/package/src/crypt/book.js


var REGISTER_KEY = Buffer.from("ac25c67ddd8f38c1b37a2348828e222e", "hex");
function pad16Utf8(s) {
  let t = String(s == null ? "" : s);
  while (t.length < 16) t += "0";
  if (t.length > 16) t = t.slice(0, 16);
  return Buffer.from(t, "utf8");
}
function hexToKey(s) {
  const raw = Buffer.from(String(s), "hex");
  if (raw.length === 16 || raw.length === 32) return raw;
  return pad16Utf8(s).subarray(0, 16);
}
function le64(value) {
  const b = Buffer.alloc(8);
  b.writeBigUInt64LE(BigInt.asUintN(64, BigInt(value)), 0);
  return b;
}
function aesCbcEncrypt(plain, key, iv) {
  const c = createCipheriv2(key.length === 32 ? "aes-256-cbc" : "aes-128-cbc", key, iv);
  return Buffer.concat([c.update(plain), c.final()]);
}
function aesCbcDecrypt(ct, key, iv) {
  const d = createDecipheriv(key.length === 32 ? "aes-256-cbc" : "aes-128-cbc", key, iv);
  return Buffer.concat([d.update(ct), d.final()]);
}
function buildRegisterKeyContent(deviceId, userId) {
  const plain = Buffer.concat([le64(deviceId), le64(userId)]);
  const ivStr = randomUUID().slice(0, 16);
  const ct = aesCbcEncrypt(plain, REGISTER_KEY, Buffer.from(ivStr, "utf8"));
  return {
    content: Buffer.concat([Buffer.from(ivStr, "utf8"), ct]).toString("base64"),
    iv: ivStr
  };
}
function decryptRegisteredKey(keyB64) {
  const raw = Buffer.from(String(keyB64), "base64");
  if (raw.length <= 16) throw new Error("registerkey: key too short");
  const iv = raw.subarray(0, 16);
  const ct = raw.subarray(16);
  return aesCbcDecrypt(ct, REGISTER_KEY, iv).toString("hex").toUpperCase();
}
function decryptChapterContent(contentB64, contentKeyHex, compressStatus = 0) {
  const raw = Buffer.from(String(contentB64), "base64");
  if (raw.length <= 16) throw new Error("chapter: content too short");
  const iv = raw.subarray(0, 16);
  const ct = raw.subarray(16);
  let plain = aesCbcDecrypt(ct, hexToKey(contentKeyHex), iv);
  if (compressStatus === 1) {
    try {
      plain = gunzipSync(plain);
    } catch {
    }
  }
  return plain.toString("utf8");
}
var NAMED = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ldquo: "\u201C", rdquo: "\u201D", lsquo: "\u2018", rsquo: "\u2019", hellip: "\u2026", mdash: "\u2014", ndash: "\u2013", middot: "\xB7" };
function decodeEntities(s) {
  return s.replace(/&(?:#(\d{1,7})|#x([0-9a-f]{1,6})|([a-z]{2,8}));/gi, (m, dec, hex, name) => {
    if (name) return NAMED[name.toLowerCase()] ?? m;
    const code = dec ? Number(dec) : parseInt(hex, 16);
    return code > 0 && code <= 1114111 ? String.fromCodePoint(code) : m;
  });
}
function markupToText(markup) {
  const paragraphs = [];
  const re = /<p\b[^>]*>([\s\S]*?)<\/p>/g;
  let m;
  while ((m = re.exec(markup)) !== null) {
    const text2 = decodeEntities(m[1].replace(/<[^>]+>/g, "")).trim();
    if (text2) paragraphs.push(text2);
  }
  if (paragraphs.length === 0) {
    const text2 = decodeEntities(markup.replace(/<[^>]+>/g, "")).trim();
    if (text2) paragraphs.push(...text2.split(/\n+/).filter(Boolean));
  }
  return paragraphs;
}

// .tmp_probe/pkg/package/src/client.js
var ApiError = class extends Error {
  constructor(code, message, path, context = {}) {
    const where = path ? " @ " + path : "";
    const body = context.body ? " | " + String(context.body).replace(/\s+/g, " ").slice(0, 400) : "";
    super((message || "\u8BF7\u6C42\u5931\u8D25") + " (code=" + code + ")" + where + body);
    this.name = "ApiError";
    this.code = code;
    this.path = path;
    this.status = context.status;
    this.body = context.body;
  }
};
function emptyProfile(device) {
  return {
    ...newInstallIdentity(),
    deviceId: "",
    installId: "",
    ttreq: "",
    storeRegion: "",
    storeRegionSrc: "",
    createdAt: (/* @__PURE__ */ new Date()).toISOString(),
    device: resolveDevice(device)
  };
}
var Client = class {
  #profile = null;
  #registering = null;
  constructor(options = {}) {
    this.profilePath = options.profilePath || null;
    this.apiOrigin = (options.apiOrigin || "https://" + APP.apiHost).replace(/\/+$/, "");
    this.registerOrigin = (options.registerOrigin || "https://" + APP.registerHost).replace(/\/+$/, "");
    this.device = resolveDevice(options.device);
    this.fetchImpl = options.fetch || globalThis.fetch;
    this.logger = options.logger || null;
    this.timeoutMs = options.timeoutMs || 2e4;
  }
  // ---------- profile ----------
  async loadProfile() {
    if (this.#profile) return this.#profile;
    if (this.profilePath) {
      try {
        const raw = await readFile(this.profilePath, "utf8");
        this.#profile = { ...emptyProfile(this.device), ...JSON.parse(raw) };
        return this.#profile;
      } catch (err) {
        if (err.code !== "ENOENT") throw err;
      }
    }
    this.#profile = emptyProfile(this.device);
    return this.#profile;
  }
  async saveProfile() {
    if (!this.profilePath || !this.#profile) return;
    await mkdir(dirname(this.profilePath), { recursive: true });
    await writeFile(this.profilePath, JSON.stringify(this.#profile, null, 2));
  }
  get identity() {
    const p = this.#profile;
    return {
      deviceId: p.deviceId,
      installId: p.installId,
      cdid: p.cdid,
      openudid: p.openudid,
      device: resolveDevice(p.device || this.device)
    };
  }
  // ---------- 设备注册 ----------
  async ensureGuest() {
    const p = await this.loadProfile();
    if (p.deviceId && p.installId && p.deviceId !== "0" && p.installId !== "0") return p;
    if (!this.#registering) {
      this.#registering = this.#register().finally(() => {
        this.#registering = null;
      });
    }
    return this.#registering;
  }
  async #register() {
    const p = await this.loadProfile();
    const now = Date.now();
    const body = buildRegisterBody(p, now);
    const query = new URLSearchParams({ req_id: p.reqId, tt_data: "a" }).toString();
    const headers = {
      "User-Agent": userAgent(p.device || this.device),
      "Content-Type": "application/octet-stream;tt-data=a",
      "log-encode-type": "gzip",
      "sdk-version": "2",
      "passport-sdk-version": "5051452",
      "x-vc-bdturing-sdk-version": "4.0.3.cn",
      "x-ss-dp": APP.aid,
      "X-SS-STUB": contentMd5(body)
    };
    const url = this.registerOrigin + APP.registerPath + "?" + query;
    this.logger?.("POST " + url);
    const res = await this.#fetchWithTimeout(url, { method: "POST", headers, body });
    const text2 = await res.text();
    if (!res.ok) throw new ApiError(res.status, "device_register HTTP " + res.status, APP.registerPath);
    let parsed;
    try {
      parsed = JSON.parse(text2);
    } catch {
      throw new ApiError(-1, "device_register \u8FD4\u56DE\u975E JSON", APP.registerPath);
    }
    const rawId = String(parsed.device_id_str ?? parsed.device_id ?? "");
    const rawInstall = String(parsed.install_id_str ?? parsed.install_id ?? "");
    if (!rawId || rawId === "0" || !rawInstall || rawInstall === "0") {
      throw new ApiError(-1, "\u533F\u540D\u6CE8\u518C\u672A\u8FD4\u56DE device_id/install_id", APP.registerPath);
    }
    p.deviceId = rawId;
    p.installId = rawInstall;
    this.#applyCookies(res, p);
    await this.saveProfile();
    return p;
  }
  #applyCookies(res, p) {
    const list = typeof res.headers.getSetCookie === "function" ? res.headers.getSetCookie() : [];
    for (const line of list) {
      const m = /^\s*([^=;]+)=([^;]*)/.exec(line);
      if (!m) continue;
      const name = m[1].trim();
      const value = m[2].trim();
      if (name === "ttreq") p.ttreq = value;
      else if (name === "store-region") p.storeRegion = value;
      else if (name === "store-region-src") p.storeRegionSrc = value;
    }
  }
  // ---------- 请求 ----------
  #guestCookie(p) {
    return [
      "store-region=" + (p.storeRegion || ""),
      "store-region-src=" + (p.storeRegionSrc || ""),
      "install_id=" + p.installId,
      "ttreq=" + (p.ttreq || "")
    ].join("; ");
  }
  #baseHeaders(p, extra = {}) {
    const headers = {
      "User-Agent": userAgent(p.device || this.device),
      "x-ss-dp": APP.aid,
      lc: "101",
      Cookie: this.#guestCookie(p),
      "Accept-Encoding": "gzip",
      ...extra
    };
    for (const [k, v] of Object.entries(headers)) {
      if (v === "" || v === void 0 || v === null) delete headers[k];
    }
    return headers;
  }
  async #fetchWithTimeout(url, init) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      return await this.fetchImpl(url, { ...init, signal: controller.signal });
    } finally {
      clearTimeout(timer);
    }
  }
  // 签名并发送一次 GET。extraPairs 追加在设备参数之后（顺序参与签名）。
  async get(path, extraPairs = [], { parseJSON = true } = {}) {
    const p = await this.ensureGuest();
    const ticket = Date.now();
    const pairs = [...deviceQueryPairs(this.identity), ...extraPairs];
    const { query, headers } = signGET(pairs, ticket, p.deviceId, APP.versionName, null);
    const url = this.apiOrigin + path + "?" + query;
    const allHeaders = this.#baseHeaders(p, {
      ...headers,
      "x-reading-request": readingRequestId(ticket, Math.floor(Math.random() * 2147483647))
    });
    this.logger?.("GET " + url);
    const res = await this.#fetchWithTimeout(url, { method: "GET", headers: allHeaders });
    return this.#readResponse(res, path, parseJSON);
  }
  // 签名并发送一次 POST JSON。body 会被序列化一次并原样签名/发送。
  async post(path, extraPairs = [], bodyObject = {}, { parseJSON = true } = {}) {
    const p = await this.ensureGuest();
    const ticket = Date.now();
    const body = Buffer.from(JSON.stringify(bodyObject), "utf8");
    const pairs = [...deviceQueryPairs(this.identity), ...extraPairs];
    const { query, headers } = signPOST(path, pairs, ticket, p.deviceId, APP.versionName, body, null);
    const url = this.apiOrigin + path + "?" + query;
    const allHeaders = this.#baseHeaders(p, {
      ...headers,
      "x-reading-request": readingRequestId(ticket, Math.floor(Math.random() * 2147483647))
    });
    this.logger?.("POST " + url);
    const res = await this.#fetchWithTimeout(url, { method: "POST", headers: allHeaders, body });
    return this.#readResponse(res, path, parseJSON);
  }
  async #readResponse(res, path, parseJSON) {
    const buf = Buffer.from(await res.arrayBuffer());
    const bodyText = buf.toString("utf8");
    if (!res.ok) {
      throw new ApiError(res.status, "HTTP " + res.status, path, { status: res.status, body: bodyText });
    }
    if (!parseJSON) return buf;
    let json;
    try {
      json = JSON.parse(bodyText);
    } catch {
      throw new ApiError(-1, "\u54CD\u5E94\u4E0D\u662F JSON", path, { status: res.status, body: bodyText });
    }
    const code = json.code;
    if (code !== void 0 && code !== 0 && code !== "0") {
      throw new ApiError(code, json.message || json.msg || "", path, { status: res.status, body: bodyText });
    }
    return json.data !== void 0 ? json.data : json;
  }
  // ---------- 加密密钥 ----------
  // 注册（或读取）本设备的内容密钥。返回值是大写 hex 字符串。
  async registerContentKey(userId = "0", keyVersion = 0) {
    const p = await this.ensureGuest();
    const { content } = buildRegisterKeyContent(p.deviceId, userId);
    const data = await this.post(PATHS.registerKey, [], { content, keyver: keyVersion });
    if (!data || !data.key) throw new ApiError(-1, "registerkey \u672A\u8FD4\u56DE key", PATHS.registerKey);
    const keyHex = decryptRegisteredKey(data.key);
    this.contentKey = { keyHex, keyVersion: data.keyver, userId };
    return this.contentKey;
  }
};

// .tmp_probe/pkg/package/src/api.js
var SEARCH_TABS = {
  all: 1,
  // 综合
  community: 4,
  drama: 11,
  // 短剧
  comic: 8,
  audio: 2,
  // 听书
  book: 3,
  // 书籍
  fullText: 5,
  user: 6
};
function collectBooks(cells, out = []) {
  if (!Array.isArray(cells)) return out;
  for (const cell of cells) {
    if (!cell) continue;
    const books = cell.book_data || cell.bookData;
    if (Array.isArray(books)) {
      for (const b of books) out.push(normalizeBook(b));
    }
    if (Array.isArray(cell.cell_data)) collectBooks(cell.cell_data, out);
  }
  return out;
}
function text(value) {
  if (value === void 0 || value === null) return "";
  return String(value);
}
function num(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}
function coverFormat(url) {
  const m = /~[^~]*?\.(\w+)(?:\?|$)/.exec(url || "");
  return m ? m[1].toLowerCase() : "";
}
function normalizeBook(raw = {}) {
  return {
    bookId: text(raw.book_id),
    title: text(raw.book_name || raw.original_book_name),
    author: text(raw.author),
    // 列表页的 abstract 会被截断到约 100 字，book_abstract_v2 才是完整简介。
    abstract: text(raw.book_abstract_v2) || text(raw.abstract),
    shortAbstract: text(raw.abstract),
    category: text(raw.category),
    categoryTags: text(raw.pure_category_tags),
    tags: text(raw.tags),
    wordCount: num(raw.word_number),
    score: num(raw.score),
    readCount: num(raw.read_count),
    readCountText: text(raw.read_cnt_text),
    rankScore: text(raw.rank_score),
    serialCount: num(raw.serial_count),
    contentChapterNumber: num(raw.content_chapter_number),
    lastChapterTitle: text(raw.last_chapter_title),
    lastChapterItemId: text(raw.last_chapter_item_id),
    lastPublishTime: num(raw.last_publish_time),
    firstChapterItemId: text(raw.first_chapter_item_id),
    firstChapterTitle: text(raw.first_chapter_title),
    creationStatus: text(raw.creation_status),
    // 实测：0 的书最近更新在 500 天前（完结），1 的都在 0~1 天内（连载）。
    isFinished: text(raw.creation_status) === "0",
    updateStatus: text(raw.update_status),
    isEbook: text(raw.is_ebook) === "1",
    exclusive: text(raw.exclusive) === "1",
    vipBook: text(raw.vip_book) === "1",
    ttsStatus: text(raw.tts_status),
    lengthType: text(raw.length_type),
    source: text(raw.source),
    coverUrl: text(raw.thumb_url || raw.expand_thumb_url),
    coverUrlHd: text(raw.expand_thumb_url || raw.thumb_url),
    coverFormat: coverFormat(raw.expand_thumb_url || raw.thumb_url),
    bookType: text(raw.book_type),
    gender: text(raw.gender),
    url: text(raw.url),
    raw
  };
}
function normalizeChapter(raw = {}, index = -1) {
  return {
    itemId: text(raw.item_id),
    title: text(raw.title).trim(),
    index,
    volumeName: text(raw.volume_name),
    wordNumber: num(raw.chapter_word_number),
    chapterType: text(raw.chapter_type),
    contentMd5: text(raw.content_md5),
    version: text(raw.version),
    isReview: raw.is_review === true,
    firstPassTime: num(raw.first_pass_time)
  };
}
var FanqieClient = class extends Client {
  // 书城。tabType 0=推荐（实测），offset 为翻页偏移。
  async bookmall({ tabType = 0, offset = 0, tabIndex = 0 } = {}) {
    const data = await this.get(PATHS.bookmallTab, [
      ["tab_type", String(tabType)],
      ["offset", String(offset)],
      ["tab_index", String(tabIndex)],
      ["client_req_type", "3"]
    ]);
    const tabItems = data.tab_item || [];
    const books = collectBooks(tabItems.flatMap((t) => t.cell_data || []));
    const first = tabItems[0] || {};
    return {
      books,
      tabs: tabItems.map((t) => ({ tabType: t.tab_type, title: t.title })),
      nextOffset: num(first.next_offset),
      hasMore: first.has_more === true || first.has_more === 1,
      sessionId: text(first.session_id),
      clientTemplate: text(first.client_template),
      raw: data
    };
  }
  // 搜索。tab 可传 SEARCH_TABS 的名字或数字。
  async search(keyword, { tab = 1, offset = 0, count = 10 } = {}) {
    if (!keyword) throw new Error("search: \u7F3A\u5C11\u5173\u952E\u8BCD");
    const tabType = typeof tab === "string" ? SEARCH_TABS[tab] ?? 1 : tab;
    const data = await this.get(PATHS.searchTab, [
      ["query", keyword],
      ["offset", String(offset)],
      ["count", String(count)],
      ["tab_type", String(tabType)],
      ["search_source", "1"],
      ["tab_name", "feed"],
      ["user_is_login", "0"]
    ]);
    const tabs = data.search_tabs || [];
    const selected = tabs.find((t) => t.tab_type === tabType) || tabs[0] || {};
    const books = collectBooks(selected.data || []);
    return {
      books,
      tabType,
      tabs: tabs.map((t) => ({ tabType: t.tab_type, title: t.title })),
      selectedTabIndex: num(data.selected_tab_idx),
      raw: data
    };
  }
  // 目录 + 书籍信息。tabType 0 才会返回章节列表（实测）。
  async catalog(bookId) {
    const data = await this.get(PATHS.directory, [
      ["book_id", String(bookId)],
      ["need_book_info", "1"],
      ["tab_type", "0"]
    ]);
    const items = data.item_data_list || [];
    return {
      book: data.book_info ? normalizeBook(data.book_info) : null,
      chapters: items.map((it, i) => normalizeChapter(it, i)),
      volumes: data.catalog_data || null,
      raw: data
    };
  }
  async bookInfo(bookId) {
    const { book } = await this.catalog(bookId);
    return book;
  }
  // 单章正文：自动处理'密钥过期'（crypt_status=2）并解密。
  async chapter(bookId, itemId, { paragraphs = true } = {}) {
    const pairs = [["book_id", String(bookId)], ["item_id", String(itemId)]];
    let data = await this.get(PATHS.readerFull, pairs);
    if (num(data.crypt_status) === 2) {
      await this.#ensureKey(num(data.key_version));
      data = await this.get(PATHS.readerFull, pairs);
    }
    const contentKey = await this.#ensureKey(num(data.key_version));
    const markup = decryptChapterContent(data.content, contentKey, num(data.compress_status));
    const lines = paragraphs ? markupToText(markup) : [markup];
    return {
      itemId: String(itemId),
      title: text(data.title).trim(),
      keyVersion: num(data.key_version),
      cryptStatus: num(data.crypt_status),
      compressed: num(data.compress_status) === 1,
      paragraphs: lines,
      text: lines.join("\n")
    };
  }
  // 按章节序号取正文（0 起）。
  async readChapterByIndex(bookId, index = 0) {
    const { chapters } = await this.catalog(bookId);
    if (index < 0 || index >= chapters.length) throw new Error("\u7AE0\u8282\u5E8F\u53F7\u8D8A\u754C: " + index);
    const ch = chapters[index];
    const body = await this.chapter(bookId, ch.itemId);
    return { ...body, chapter: ch };
  }
  // 取可用于某个 key_version 的内容密钥。
  // 服务端把 keyver 当作"客户端已持有的版本"，传一个它没发过的版本会返回
  // "req.keyver not support"，所以默认用 0 让服务端分配，只有 0 被拒时才带上具体版本。
  async #ensureKey(version) {
    if (this.contentKey && (version === 0 || this.contentKey.keyVersion === version)) {
      return this.contentKey.keyHex;
    }
    if (!this.#keyTried) this.#keyTried = /* @__PURE__ */ new Set();
    if (this.contentKey && this.#keyTried.has(version)) {
      return this.contentKey.keyHex;
    }
    this.#keyTried.add(version);
    try {
      const key = await this.registerContentKey("0", 0);
      return key.keyHex;
    } catch (err) {
      if (version !== 0) {
        const key = await this.registerContentKey("0", version);
        return key.keyHex;
      }
      throw err;
    }
  }
  #keyTried = null;
};

return { FanqieClient, SEARCH_TABS, normalizeBook, normalizeChapter };
})();



/* ---------- 网易云 weapi 加密（第三方播放器通用做法，Node 内置 crypto 即可） ---------- */
const MODULUS = '00e0b509f6259df8642dbc35662901477df22677ec152b5ff68ace615bb7b725152b3ab17a876aea8a5aa76d2e417629ec4ee341f56135fccf695280104e0312ecbda92557c93870114af6c9d05c4f7f0c3685b7a46bee255932575cce10b424d813cfe4875d3e82047b97ddef52741d546b8e289dc6935b3ece0462db0a22b8e7';
const PUBKEY = '010001';
const SECRET = '0CoJUm6Qyw8W8jud';
const IV = '0102030405060708';
const UA = {
  'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15',
  'Referer': 'https://music.163.com/'
};
// 部分关键词（如「跑步」）用手机 UA 查取链时网易云只给 30 秒试听，
// 桌面 UA 能拿到完整歌曲，单独给这类榜单使用，不影响其它榜单。
const UA_DESKTOP = { 'User-Agent': 'Mozilla/5.0', 'Referer': 'https://music.163.com/' };

function randKey(n) {
  const k = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let s = '';
  for (let i = 0; i < n; i++) s += k[Math.floor(Math.random() * k.length)];
  return s;
}
function aesEncrypt(text, key) {
  const c = crypto.createCipheriv('aes-128-cbc', Buffer.from(key), Buffer.from(IV));
  return c.update(text, 'utf8', 'base64') + c.final('base64');
}
function rsaEncrypt(text) {
  text = text.split('').reverse().join('');
  const bi = BigInt('0x' + Buffer.from(text, 'utf8').toString('hex'));
  const e = (bi ** BigInt('0x' + PUBKEY) % BigInt('0x' + MODULUS)).toString(16).padStart(256, '0');
  return e;
}
function weapi(data) {
  const t = JSON.stringify(data);
  const sk = randKey(16);
  const p1 = aesEncrypt(t, SECRET);
  const p2 = aesEncrypt(p1, sk);
  return { params: p2, encSecKey: rsaEncrypt(sk) };
}

/* 统一出站请求：带超时，避免边缘节点 socket 挂起 */
function fetchT(url, opts, ms) {
  opts = Object.assign({}, opts || {});
  opts.signal = AbortSignal.timeout(ms || 12000);
  return fetch(url, opts);
}

async function neteasePost(api, data) {
  const body = new URLSearchParams(weapi(data)).toString();
  const r = await fetchT('https://music.163.com' + api, {
    method: 'POST',
    headers: Object.assign({ 'Content-Type': 'application/x-www-form-urlencoded' }, UA),
    body
  });
  return r.json();
}

/* ---------- 搜索：优先 weapi，失败回退未加密接口 ---------- */
async function searchSongs(q, limit) {
  limit = Math.min(Math.max(parseInt(limit) || 20, 1), 50);
  let songs = null;
  try {
    const j = await neteasePost('/weapi/cloudsearch/get', { s: q, type: 1, limit, offset: 0 });
    if (j && j.result && j.result.songs) songs = j.result.songs;
  } catch (e) { /* ignore, try fallback */ }
  if (!songs) {
    try {
      const r = await fetchT('https://music.163.com/api/search/get?type=1&s=' +
        encodeURIComponent(q) + '&limit=' + limit, { headers: UA });
      const j = await r.json();
      if (j && j.result && j.result.songs) songs = j.result.songs;
    } catch (e) { /* ignore */ }
  }
  if (!songs) return [];
  return songs.map(function (s) {
    return {
      id: String(s.id),
      title: s.name,
      artist: (s.artists || []).map(function (a) { return a.name; }).join('/'),
      album: (s.album && s.album.name) || '',
      pic: (s.album && (s.album.picUrl || s.album.blurPicUrl)) || '',
      duration: s.duration || 0,
      src: 'netease'
    };
  });
}

/* ---------- 榜单推荐：热歌榜 / 抖音榜 / 新歌榜 / 经典老歌（剔除 30/45 秒试听） ---------- */
const CHART_CONF = {
  // —— 网易云官方榜单（id 实测可取到 10~200 首完整歌曲）——
  hot: { id: '3778678' },              // 热歌榜
  douyin: { id: '2250011882' },        // 抖音榜
  new: { id: '3779629' },              // 新歌榜
  soar: { id: '19723756' },            // 飙升榜
  origin: { id: '2884035' },           // 原创榜
  net: { id: '6723173524' },           // 网络热歌榜
  guofeng: { id: '5059642708' },       // 国风榜
  folk: { id: '5059661515' },          // 民谣榜
  rock: { id: '5059633707' },          // 摇滚榜
  acg: { id: '71385702' },             // ACG 榜
  kr: { id: '745956260' },             // 韩语榜
  jp: { id: '5059644681' },            // 日语榜
  west: { id: '2809513713' },          // 欧美热歌榜
  classic: { id: '71384707' },         // 古典榜
  electro: { id: '1978921795' },       // 电音榜
  rap: { id: '991319590' },            // 中文说唱榜
  billboard: { id: '60198' },          // 美国 Billboard 榜
  uk: { id: '180106' },                // UK 排行榜
  ktv: { id: '21845217' },             // KTV 唛榜
  // —— 曲风 / 关键词榜（无官方单榜，用关键词搜索凑满整榜）——
  old: { search: '经典老歌', pages: 2, desktop: true },
  yue: { search: '粤语经典', pages: 2, desktop: true },
  gufeng2: { search: '古风歌曲', pages: 2, desktop: true },
  en: { search: '英文歌曲', pages: 2, desktop: true },
  light: { search: '轻音乐', pages: 2, desktop: true },
  sad: { search: '伤感情歌', pages: 2, desktop: true },
  huaijiu: { search: '怀旧金曲', pages: 2, desktop: true },
  dj: { search: 'DJ' },                // 旧 DJ 榜保留兼容
  run: { search: '跑步', pages: 2, desktop: true }
};
const srvChartCache = {};
async function getChartTracks(chart) {
  const conf = CHART_CONF[chart] || CHART_CONF.hot;
  const C = conf.desktop ? UA_DESKTOP : UA;
  const cached = srvChartCache[chart];
  if (cached && Date.now() - cached.at < 6 * 3600 * 1000) return cached.list;
  let tracks = null;
  if (conf.search) {
    const found = {};
    const grab = async (headers) => {
      for (let page = 0; page < (conf.pages || 1); page++) {
        try {
          const r = await fetchT('https://music.163.com/api/search/get/web?s=' + encodeURIComponent(conf.search) +
            '&type=1&limit=100&offset=' + (page * 100), { headers });
          const j = await r.json();
          (j && j.result && Array.isArray(j.result.songs) ? j.result.songs : []).forEach(function (s) {
            found[s.id] = s;
          });
        } catch (e) { /* ignore */ }
      }
    };
    await grab(C);
    // 连续切换多个榜单时网易云会短时风控、返回空歌曲列表：换一套 UA 退避重试一轮，
    // 避免用户刚好点到空榜；服务端只缓存成功结果，重试仍空则下次点会重新取。
    if (!Object.keys(found).length) {
      await new Promise(function (r) { setTimeout(r, 1200); });
      await grab(C === UA_DESKTOP ? UA : UA_DESKTOP);
    }
    tracks = Object.keys(found).map(function (k) { return found[k]; });
  } else {
    try {
      const r = await fetchT('https://music.163.com/api/playlist/detail?id=' + conf.id, { headers: UA });
      const j = await r.json();
      if (j && j.result && Array.isArray(j.result.tracks)) tracks = j.result.tracks;
    } catch (e) { /* fallback below */ }
    if (!tracks) {
      try {
        const j = await neteasePost('/weapi/v3/playlist/detail', { id: conf.id, n: 300 });
        if (j && j.playlist && Array.isArray(j.playlist.tracks)) tracks = j.playlist.tracks;
      } catch (e) { /* ignore */ }
    }
  }
  if (!tracks || !tracks.length) return [];
  // 榜单标注时长是完整版；实际播放源可能是 30/45 秒试听，必须查取链接口
  const info = {};
  try {
    const ids = tracks.map(function (s) { return String(s.id); });
    for (let i = 0; i < ids.length; i += 50) {
      const chunk = ids.slice(i, i + 50);
      const u = 'https://music.163.com/api/song/enhance/player/url?ids=' +
        encodeURIComponent(JSON.stringify(chunk)) + '&br=128000';
      const rr = await fetchT(u, { headers: C });
      const jj = await rr.json();
      (jj.data || []).forEach(function (d) { info[d.id] = d; });
    }
  } catch (e) { /* 查不到就用 fee 兜底 */ }
  const checked = Object.keys(info).length > 0;
  const list = tracks.filter(function (s) {
    const d = info[s.id];
    if (!d) return checked ? false : (s.fee !== 1 && (!s.duration || s.duration >= 60000));
    const playable = d.time > 0 ? d.time : (s.duration || 0);
    const trialEnd = d.freeTrialInfo ? (d.freeTrialInfo.end || 0) : 0;
    return playable >= 60000 && trialEnd < 60000 && (!s.duration || s.duration >= 60000);
  }).map(function (s) {
    const d = info[s.id];
    return {
      id: String(s.id),
      title: s.name,
      artist: (s.artists || []).map(function (a) { return a.name; }).join('/'),
      album: (s.album && s.album.name) || '',
      pic: ((s.album && (s.album.picUrl || s.album.blurPicUrl)) || '').replace(/^http:/, 'https:'),
      duration: (d && d.time > 0) ? d.time : (s.duration || 0),
      src: 'netease'
    };
  });
  srvChartCache[chart] = { at: Date.now(), list: list };
  return list;
}
async function hotSongs(limit, offset, chart) {
  limit = Math.min(Math.max(parseInt(limit) || 10, 1), 200);
  offset = Math.max(parseInt(offset) || 0, 0);
  const list = await getChartTracks(chart);
  return list.slice(offset, offset + limit);
}

/* ---------- 有声小说（喜马拉雅分类榜为主，网易云电台兜底） ----------
   /api/audiobook/list?cat=   分类前30名，finish: 2=完结 1=在更 0=未标注；完结版优先
   /api/audiobook/search?q=   按书名/关键词搜索（网易云电台；完结状态按标题推断）
   /api/audiobook/suggest?q=  联想：喜马拉雅热词 + 内置题材词 + 网易云电台标题
   说明：喜马拉雅搜索接口需登录且全量风控，故搜索/联想走网易云；
        分类榜匿名可用（自带 albumFinishTag 完结标记，与 simple.isFinished 一致）。
        云函数出口若访问不了喜马拉雅，自动回退网易云电台分类榜，保证功能不空白。 */
const AB_CATS = {
  finish:   { label: '完结精选', sub: '',        ne: '10001' },
  xuanhuan: { label: '玄幻幻想', sub: 'reci233', ne: '10001' },
  dushi:    { label: '都市',     sub: 'reci235', ne: '10001' },
  yanqing:  { label: '言情',     sub: 'reci231', ne: '3' },
  xuanyi:   { label: '悬疑推理', sub: 'reci232', ne: '3080097' },
  wuxia:    { label: '武侠仙侠', sub: 'reci238', ne: '10001' },
  lishi:    { label: '历史',     sub: 'reci234', ne: '3080098' },
  nvsheng:  { label: '女生最爱', sub: 'reci346', ne: '3' },
  nansheng: { label: '男生最爱', sub: 'reci348', ne: '10001' },
  mingzhu:  { label: '文学名著', sub: 'reci1157', ne: '3148096' },
  // 国学经典原 reci1159 实测只剩 8 部且多为「AI导读」；改 jingdian(经典) 28 部、含诗经/儒林外史/佛经解读
  guoxue:   { label: '国学经典', sub: 'jingdian', ne: '3080098' },
  // 爆更连载原 reci1069 实测只剩 6 部；改 reci1173(小说) 30 部，标签同步改名避免误导
  baogeng:  { label: '热门小说', sub: 'reci1173', ne: '10001' }
};
const AB_UA_M = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36',
  'Referer': 'https://m.ximalaya.com/',
  'Accept': 'application/json, text/plain, */*'
};
function abPic(c) {
  if (!c) return '';
  if (/^https?:/.test(c)) return String(c).replace(/^http:/, 'https:');
  return 'https://imagev2.xmcdn.com/' + String(c).replace(/^\/+/, '');
}
// 仅用于网易云电台（无完结字段）：从标题/简介推断
function abGuessFinish(text) {
  const t = String(text || '');
  if (/完结|完本|全集|全本|已完|大结局|完整版|全书/.test(t)) return 2;
  if (/连载|更新中|持续更新|每日更新|爆更|未完结|正在更新|同步更新/.test(t)) return 1;
  return 0;
}
function abMapXm(a, rank) {
  const info = a.albumInfo || {}, stat = a.statCountInfo || {}, anchor = a.anchorInfo || {};
  const tag = info.albumFinishTag;
  return {
    id: 'xm:' + (a.id || info.id),
    title: info.title || '',
    author: anchor.nickname || '',
    intro: info.shortIntro || info.salePoint || '',
    pic: abPic(info.cover),
    tracks: stat.trackCount || 0,
    play: stat.playCount || 0,
    finish: (tag === 0 || tag === 1 || tag === 2) ? tag : 0,
    finishExact: true,
    // albumPayType=1 是付费/VIP 专辑：匿名取到的 playUrl 只是 redirect 落地页，
    // 最终跳到 http:// 音频（HTTPS 页面会被浏览器拦截），点进去必然「取不到音频」。
    // 分类榜自带这个字段，直接在书单层剔除，只给用户能免费听的书。
    paid: Number(info.albumPayType) === 1,
    rank: rank + 1,
    source: 'ximalaya'
  };
}
async function abListFromXm(cat) {
  const conf = AB_CATS[cat] || AB_CATS.finish;
  const q = ['categoryCode=youshengshu', 'pageNum=1', 'pageSize=30'];
  if (conf.sub) q.push('subCategoryCode=' + encodeURIComponent(conf.sub));
  const r = await fetchT('https://m.ximalaya.com/m-revision/page/category/queryCategoryPage?' + q.join('&'),
    { headers: AB_UA_M }, 9000);
  const j = await r.json();
  const fp = j && j.data && j.data.firstPageCategoryAlbums;
  const arr = (fp && Array.isArray(fp.albumBriefDetailInfos)) ? fp.albumBriefDetailInfos : [];
  if (!arr.length) throw new Error('xm list empty');
  return arr.slice(0, 30).map(abMapXm);
}
function abMapNe(d, i) {
  return {
    id: 'ne:' + d.id,
    title: d.name || '',
    author: (d.dj && d.dj.nickname) || '',
    intro: d.desc || '',
    pic: String(d.picUrl || '').replace(/^http:/, 'https:'),
    tracks: d.programCount || 0,
    play: d.subCount || 0,
    finish: abGuessFinish((d.name || '') + ' ' + (d.desc || '')),
    finishExact: false,
    rank: i + 1,
    source: 'netease'
  };
}
async function abListFromNe(cat) {
  const conf = AB_CATS[cat] || AB_CATS.finish;
  const r = await fetchT('https://music.163.com/api/djradio/hot?cateId=' + conf.ne + '&limit=30&offset=0',
    { headers: UA }, 9000);
  const j = await r.json();
  const arr = Array.isArray(j.djRadios) ? j.djRadios : [];
  if (!arr.length) throw new Error('ne list empty');
  return arr.slice(0, 30).map(abMapNe);
}
/* 网易云电台官方全部分类：category/get 实时拉取，失败用实测的 19 类兜底。
   djradio/hot 的 offset 真翻页（喜马拉雅分类榜 pageNum 被忽略，无法换批），
   每批内部串行补齐到 30 部，返回 nextOffset / hasMore 让前端「换一批」。 */
const AB_NE_CATS_FALLBACK = [
  { id: '10001', name: '有声书' }, { id: '3088097', name: '广播剧' }, { id: '3080097', name: '故事' },
  { id: '3148096', name: '文学出版' }, { id: '3080098', name: '人文历史' }, { id: '11', name: '知识' },
  { id: '3', name: '情感' }, { id: '2', name: '音乐播客' }, { id: '8', name: '脱口秀' },
  { id: '2001', name: '创作翻唱' }, { id: '10002', name: '电音' }, { id: '3001', name: '二次元' },
  { id: '14', name: '明星专区' }, { id: '6', name: '生活' }, { id: '13', name: '亲子' },
  { id: '3087096', name: '资讯' }, { id: '3083097', name: '娱乐' }, { id: '3088098', name: '相声曲艺' },
  { id: '3081098', name: '其他' }
];
let abNeCatsCache = null, abNeCatsAt = 0;
async function abGetNeCats() {
  if (abNeCatsCache && Date.now() - abNeCatsAt < 30 * 60 * 1000) return abNeCatsCache;
  try {
    const r = await fetchT('https://music.163.com/api/djradio/category/get', { headers: UA }, 8000);
    const j = await r.json();
    const list = (j.categories || []).filter(c => c && c.id != null && c.name)
      .map(c => ({ id: String(c.id), name: String(c.name) }));
    if (list.length) {
      list.sort((a, b) => (a.id === '10001' ? -1 : (b.id === '10001' ? 1 : 0)));
      abNeCatsCache = list; abNeCatsAt = Date.now();
      return list;
    }
  } catch (e) { /* 用内置清单 */ }
  return abNeCatsCache || AB_NE_CATS_FALLBACK;
}
/* 分类集合：把旧版 12 个题材分类与网易云电台 19 个官方分类合并返回。
   题材项 group=topic（内容仍走 /api/audiobook/list?cat=，保持原样），
   电台项 group=ne（内容走 /api/audiobook/radio，可按 offset 换批）。
   不改 abGetNeCats 本身，避免影响 abRadioList 的 cats[0] 兜底。 */
const AB_TOPIC_KW = {
  finish: '完结', xuanhuan: '玄幻', dushi: '都市', yanqing: '言情', xuanyi: '悬疑',
  wuxia: '武侠', lishi: '历史', nvsheng: '女生', nansheng: '男生',
  mingzhu: '名著', guoxue: '国学', baogeng: '小说'
};
/* 实测空壳的网易云电台分类（娱乐/其他为 0，其余 1–3 部），从「分类」入口剔除，
   避免用户点进去空白；不删 abGetNeCats 本身，abRadioList 的 cats[0] 兜底不受影响。 */
const AB_NE_EMPTY = {
  '3087096': 1, // 资讯
  '3083097': 1, // 娱乐
  '3088098': 1, // 相声曲艺
  '3080097': 1, // 故事
  '3081098': 1, // 其他
  '3080098': 1, // 人文历史
  '3148096': 1, // 文学出版
  '3088097': 1  // 广播剧
};
async function abAllCats() {
  const ne = await abGetNeCats();
  const topic = Object.keys(AB_CATS).map(k => ({
    id: k, name: AB_CATS[k].label, group: 'topic', kw: AB_TOPIC_KW[k] || AB_CATS[k].label
  }));
  return topic
    .concat(ne.filter(c => !AB_NE_EMPTY[String(c.id)]).map(c => ({ id: String(c.id), name: String(c.name), group: 'ne' })))
    .concat((await psAutoCats()).cats);
}

/* ---------- 评书分类：分类名「自动抓取、不指定」+ 静态可播池 ----------
   /api/audiobook/pingshu?key=<分类id>&offset=   每批 30 部，返回 {list,hasMore,nextOffset,own}
   分类名不再写死任何艺人/书目：运行时用通用检索词（不含任何指定名字）抓网易云电台，
   从电台标题自动归纳高频艺人名与《》书名，按权重排序取前 10 项 + 最新评书 + 其它评书。
   抓取失败（网易云短时风控）时，用 PS_STATIC 的标题按同一算法自动归纳兜底。
   「自动更新」：本地池里带 source 标记的新数据源（如喜马拉雅）标题也参与归纳，
   新书上架后其书名会自动进入分类候选；内容池指纹一变，分类缓存立即失效重算，
   不必等缓存过期、也不用改任何写死名单。分类 id 由 kw 编码，实例重启也不会错位。
   PS_STATIC：一次性抓取烘焙的电台池（ne: id，点开零解析、已通过内容校验），
   分类内容仍走这个池，零实时请求、不空白、不播错书。
   分类内容＝标题/作者确实含分类名的「专属」书，不跨类补足、不凑数（v104 起）；
   书名类分类把艺人明确 / 官方免费专辑版本排最前；own 如实返回专属部数。 */
/* 通用检索词：不含任何艺人/书名，符合「不指定」；抓回来的电台名才是分类来源 */
const PS_QUERY_WORDS = ['评书', '长篇评书', '评书全集', '经典评书'];
/* 噪声词：抓取结果里「散打/经典/系列/庆丰文化/过的那些」等不是有效分类名 */
const PS_STOP = /评书|经典|系列|全集|合集|散打|文化|有声|电台|官方|正版|大全|精选|升级版|无删减|长篇|全本|播讲|讲古|相声|小说|故事|中国|传统|名家|名著|儿童|粤语|电视|爆款|同款|新版|完整|高清|持续|更新|那些|女流|过的|初田|老郭|精汇|演义相声|粤语讲古|主题曲|片头|配乐|第[一二三四五六七八九十0-9]|共[0-9]/;
/* id 直接把分类名编码进去（每字 4 位十六进制）：云函数多实例各自抓取、
   PS_AUTO 内存缓存可能不一致，只靠「id→cat 表」查会落空并退化成不相干书单。
   自包含后 abPingshuList 可从 id 还原 kw，与实例缓存无关。 */
function psId(k) {
  let h = '';
  for (let i = 0; i < k.length; i++) h += k.charCodeAt(i).toString(16).padStart(4, '0');
  return 'ps_' + h;
}
function psKwFromId(id) {
  const v = String(id || '');
  if (!/^ps_([0-9a-f]{4})+$/.test(v)) return '';
  try {
    let out = '', hex = v.slice(3);
    for (let i = 0; i < hex.length; i += 4) out += String.fromCharCode(parseInt(hex.slice(i, i + 4), 16));
    return out;
  } catch (e) { return ''; }
}
/* 分类名必须像「艺人名 / 书名」，且池里至少 2 本名副其实的专属内容。
   旧规则只要任一条目含该词就生成，于是出现「百年风云 / 虞舜大传」这类只有 1 本、
   点开全靠跨类灌水的空壳分类，以及「连璧 / 今夜连连看」这类同音字噪声。 */
function psCountOwn(k) {
  if (!k) return 0;
  let n = 0; const seen = {};
  for (const arr of Object.values(PS_STATIC)) for (const x of arr) {
    if ((x.title || '').includes(k) || (x.author || '').includes(k)) {
      if (!seen[x.id]) { seen[x.id] = 1; n++; }
    }
  }
  return n;
}
const PS_NAME_OK = /评书|演义|传|侠|三国|水浒|岳|隋唐|封神|白眉|童林|三侠|五义|英雄|风云|传奇|剑|将|志|案|杨家|呼家|大明|乱世|七杰|连环|薛|曾国藩|李自成|于成龙|单田芳|田连元|刘兰芳|连丽如|袁阔成|连阔如|田战义|马长辉|张少佐|王玥波|郭德纲|李庆丰/;
function psHasContent(k) {
  return !!k && PS_NAME_OK.test(k) && psCountOwn(k) >= 2;
}
/* 从电台标题自动归纳分类名：《》书名权重高；开头人名 /「X评书」/「|X|」也计入 */
function psExtract(names) {
  const score = {};
  const bump = (k, w) => {
    k = String(k || '').trim();
    if (!k || k.length < 2 || k.length > 6 || PS_STOP.test(k)) return;
    score[k] = (score[k] || 0) + (w || 1);
  };
  (names || []).forEach(raw => {
    const n = String(raw || '');
    let m;
    const rb = /《([^》]{2,10})》/g;
    while ((m = rb.exec(n))) bump(m[1], 3);
    const found = new Set();
    [/^([\u4e00-\u9fa5]{2,4})(?:评书|《|【|\||｜|·|\s)/,
     /([\u4e00-\u9fa5]{2,4})评书/,
     /[|｜]([\u4e00-\u9fa5]{2,4})[|｜]/].forEach(p => {
      const q = new RegExp(p.source, 'g'); let mm;
      while ((mm = q.exec(n))) found.add(mm[1]);
    });
    found.forEach(k => bump(k, 2));
  });
  return Object.keys(score).sort((a, b) => (score[b] - score[a]) || a.localeCompare(b, 'zh'));
}
/* 本地内容池里「非网易云源」的标题也参与自动归纳：新接入的数据源上架后，
   其书名会自动成为分类候选（只取带 source 标记的条目，避免烘焙池噪声混入）。 */
function psPoolNames() {
  const out = [];
  for (const arr of Object.values(PS_STATIC)) {
    for (const x of arr) {
      if (x && x.source && x.source !== 'netease' && x.title) out.push(String(x.title));
    }
  }
  return [...new Set(out)];
}
/* 内容池指纹：条目新增/下架/换源时让分类缓存立刻失效并重算，
   实现「数据源一变，分类自动更新」，而不是死等缓存过期。 */
function psPoolFp() {
  let n = 0, h = 2166136261;
  for (const arr of Object.values(PS_STATIC)) for (const x of arr) {
    n++;
    const t = String(x.id || '') + '|' + String(x.title || '') + '|' + String(x.source || '');
    for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619) >>> 0;
  }
  return n + ':' + h.toString(36);
}
let PS_AUTO = null;
async function psGrabRadios() {
  const jobs = PS_QUERY_WORDS.map(async q => {
    try {
      const r = await fetchT('https://music.163.com/api/search/get/web?s=' + encodeURIComponent(q) +
        '&type=1009&limit=50&offset=0', { headers: UA_DESKTOP }, 5000);
      const j = await r.json();
      return ((j.result && Array.isArray(j.result.djRadios)) ? j.result.djRadios : [])
        .map(d => String((d && d.name) || ''));
    } catch (e) { return []; }
  });
  const all = await Promise.all(jobs);
  return [...new Set(all.flat().filter(Boolean))];
}
async function psAutoCats() {
  const fp = psPoolFp();
  if (PS_AUTO && PS_AUTO.fp === fp && Date.now() - PS_AUTO.at < 2 * 3600 * 1000) return PS_AUTO;
  let names = [];
  try {
    names = await Promise.race([
      psGrabRadios(),
      new Promise(res => setTimeout(() => res([]), 6000))
    ]);
  } catch (e) { /* 走兜底 */ }
  if (!names.length) {
    /* 实时抓取被风控：用已抓取烘焙池的标题按同一算法归纳（仍不写死） */
    for (const arr of Object.values(PS_STATIC)) for (const x of arr) names.push(String(x.title || ''));
  }
  /* 自动更新：新数据源（非 netease）的书名作为「必选候选」排在最前，
     保证新上架的书一定能在分类里直达；其余仍由实时抓取自动归纳，不写死名单。
     只取前 4 部，避免整份名单被单一来源占满；每项仍须通过 psHasContent。 */
  const poolBooks = [];
  for (const t of psPoolNames()) {
    const book = String(t).split(/[|｜]/)[0].trim();
    if (book && book.length >= 2 && book.length <= 6 && !PS_STOP.test(book) &&
        !poolBooks.includes(book) && psHasContent(book)) poolBooks.push(book);
  }
  let labels = [...new Set(poolBooks.slice(0, 4).concat(psExtract(names.concat(psPoolNames()))))];
  if (labels.length < 6) {
    const pool = [];
    for (const arr of Object.values(PS_STATIC)) for (const x of arr) pool.push(String(x.title || ''));
    labels = [...new Set(labels.concat(psExtract(pool)))];
  }
  /* 过滤：① 池里无专属内容的不生成 ② 近义去重 */
  const uniq = [];
  for (const n of labels.filter(psHasContent)) {
    if (!uniq.some(u => u.includes(n) || n.includes(u))) uniq.push(n);
  }
  if (uniq.length < 6) {
    for (const k of Object.keys(PS_STATIC)) {
      if (uniq.length >= 14) break;
      if (!psHasContent(k)) continue;               // 空壳分类不再回填
      if (!uniq.some(u => u.includes(k) || k.includes(u))) uniq.push(k);
    }
  }
  const top = uniq.slice(0, 14);
  const cats = top.map(n => ({ id: psId(n), name: n, kw: n, group: 'pingshu' }))
    .concat([{ id: 'ps_latest', name: '最新评书', kw: '', group: 'pingshu' },
             { id: 'ps_other', name: '其它评书', kw: '', group: 'pingshu' }]);
  PS_AUTO = { cats, excludes: top, poolKeys: Object.keys(PS_STATIC), at: Date.now(), fp };
  return PS_AUTO;
}
const XM_STATIC = [{"id":"xm:233991","title":"百年风云 | 单田芳经典","author":"单田芳","pic":"https://imagev2.xmcdn.com/storages/62dc-audiofreehighqps/E8/90/GKwRIMAHHpThAAKTVgGxG9S_.jpeg","tracks":200,"totalCount":200,"isPaid":false,"finish":2,"source":"ximalaya"},{"id":"xm:9030336","title":"封神演义 | 单田芳经典","author":"单田芳","pic":"https://imagev2.xmcdn.com/storages/7b24-audiofreehighqps/F6/FA/GKwRINsFfk1aABhIfAD9zybJ.png","tracks":142,"totalCount":142,"isPaid":false,"finish":2,"source":"ximalaya"},{"id":"xm:18945935","title":"曾国藩 | 单田芳经典","author":"单田芳","pic":"https://imagev2.xmcdn.com/storages/b215-audiofreehighqps/1B/7F/GMCoOSYHGDhqAAOWFAGuWUpI.jpeg","tracks":200,"totalCount":200,"isPaid":false,"finish":2,"source":"ximalaya"},{"id":"xm:236453","title":"说岳后传 | 单田芳经典","author":"单田芳","pic":"https://imagev2.xmcdn.com/storages/3d21-audiofreehighqps/05/C8/GKwRIaIHHpUVAALGHwGxHAQU.jpeg","tracks":86,"totalCount":86,"isPaid":false,"finish":2,"source":"ximalaya"},{"id":"xm:236371","title":"七杰小五义 | 单田芳经典","author":"单田芳","pic":"https://imagev2.xmcdn.com/storages/b2b4-audiofreehighqps/80/4D/CMCoOSYEsZqjAAdG8QDAw9YL.jpg","tracks":81,"totalCount":81,"isPaid":false,"finish":1,"source":"ximalaya"},{"id":"xm:236370","title":"连环套 | 单田芳经典","author":"单田芳","pic":"https://imagev2.xmcdn.com/storages/e805-audiofreehighqps/7E/E7/GKwRIasFfkYoABWJwQD9zHjL.png","tracks":120,"totalCount":120,"isPaid":false,"finish":2,"source":"ximalaya"},{"id":"xm:235242","title":"薛丁山征西 | 单田芳经典","author":"单田芳","pic":"https://imagev2.xmcdn.com/storages/4c11-audiofreehighqps/B0/91/CMCoOSMEsZtDAAc9lADAxBIr.jpg","tracks":100,"totalCount":100,"isPaid":false,"finish":2,"source":"ximalaya"},{"id":"xm:9031768","title":"清官于成龙 | 单田芳经典","author":"单田芳","pic":"https://fdfs.xmcdn.com/storages/8089-audiofreehighqps/93/F8/CKwRIJEE5r1QAAM-6QDU-9-b.jpeg","tracks":103,"totalCount":103,"isPaid":false,"finish":2,"source":"ximalaya"},{"id":"xm:234715","title":"李自成 | 单田芳经典","author":"单田芳","pic":"https://fdfs.xmcdn.com/storages/f121-audiofreehighqps/D8/CD/CMCoOSME5r1wAAONFADU-_Fi.jpeg","tracks":120,"totalCount":120,"isPaid":false,"finish":2,"source":"ximalaya"},{"id":"xm:9046684","title":"大河风流 | 单田芳经典","author":"单田芳","pic":"https://imagev2.xmcdn.com/storages/be54-audiofreehighqps/1D/43/CKwRIRwEtKIVAA8w7gDB7puz.png","tracks":101,"totalCount":101,"isPaid":false,"finish":1,"source":"ximalaya"},{"id":"xm:31814713","title":"全聚德传奇 | 单田芳评书","author":"单田芳","pic":"https://imagev2.xmcdn.com/group64/M05/CF/B6/wKgMc137CR_SzvFSAAQGY6lfhM4182.jpg","tracks":50,"totalCount":50,"isPaid":false,"finish":2,"source":"ximalaya"},{"id":"xm:9044584","title":"深宫惊变 | 单田芳经典","author":"单田芳","pic":"https://imagev2.xmcdn.com/group48/M05/2F/3C/wKgKnFufEtKgMi-aAACYzNO9M1c127.jpg","tracks":51,"totalCount":51,"isPaid":false,"finish":2,"source":"ximalaya"},{"id":"xm:234701","title":"老店风云 | 单田芳经典","author":"单田芳","pic":"https://imagev2.xmcdn.com/group48/M08/B5/D6/wKgKlVufC_ySUqq3AAKuM6r9_x8597.jpg","tracks":80,"totalCount":80,"isPaid":false,"finish":2,"source":"ximalaya"},{"id":"xm:18945905","title":"民国英烈 | 单田芳经典","author":"单田芳","pic":"https://imagev2.xmcdn.com/group50/M08/79/AC/wKgKmVvNd0-ziGYUAAAj1McLktw065.jpg","tracks":150,"totalCount":150,"isPaid":false,"finish":2,"source":"ximalaya"},{"id":"xm:245265","title":"羊神 | 单田芳经典","author":"单田芳","pic":"https://imagev2.xmcdn.com/group47/M04/53/4B/wKgKk1ufDlmieT1lAAJf3wvBQpQ193.jpg","tracks":40,"totalCount":40,"isPaid":false,"finish":2,"source":"ximalaya"},{"id":"xm:3196","title":"西游记 | 单田芳经典","author":"单田芳","pic":"https://imagev2.xmcdn.com/storages/eee5-audiofreehighqps/FD/23/CMCoOR8EilHzAALalgCy65vl.jpeg","tracks":101,"totalCount":101,"isPaid":false,"finish":1,"source":"ximalaya"},{"id":"xm:51491808","title":"三国演义（125回）|单田芳经典","author":"单田芳","pic":"https://imagev2.xmcdn.com/storages/a9d9-audiofreehighqps/87/B4/CMCoOScEzrDCAAKdVQDL3eHT.jpeg","tracks":125,"totalCount":125,"isPaid":false,"finish":2,"source":"ximalaya"}];
const PS_STATIC = {"单田芳":[{"id":"ne:977165311","title":"《童林传》——单田芳","author":"五亿探长536","pic":"https://p2.music.126.net/Si09O7rO756JdVXErG6vdQ==/109951167531235129.jpg","tracks":169,"play":58,"finish":0},{"id":"ne:1485838067","title":"单田芳评书《白眉大侠》","author":"用户4873961342","pic":"https://p1.music.126.net/s6mezix1XYo5eJS_PZ1P1Q==/109951172645508108.jpg","tracks":495,"play":89,"finish":0},{"id":"ne:1211756873","title":"单田芳评书（官方正版）：乱世枭雄","author":"杰外动漫","pic":"https://p2.music.126.net/NgIWLlTOcxeohROgy_vPRA==/109951169889503151.jpg","tracks":200,"play":4585,"finish":0},{"id":"ne:989569322","title":"盛世奇闻录|咸言睡语话康熙|单田芳|郭德纲同款评书","author":"中畿文化","pic":"https://p1.music.126.net/ic9Wjs20jtlt1bG_MHEmVQ==/109951168620539084.jpg","tracks":100,"play":196,"finish":0}],"田连元":[{"id":"ne:1494431987","title":"连璧","author":"超级女虾","pic":"https://p2.music.126.net/yWs_nYvKl4g_IMwXOkPugw==/109951173478276203.jpg","tracks":21,"play":15,"finish":0},{"id":"ne:1499432118","title":"连璧 261004午 丫米","author":"EverythingWillFlow7","pic":"https://p2.music.126.net/wGUSkRg37jDrsmj_jZK_Dw==/109951174060622030.jpg","tracks":24,"play":15,"finish":0},{"id":"ne:998826381","title":"［连缘同人］部分连缘同人曲搬运","author":"天顶下的浮舟","pic":"https://p2.music.126.net/GS3NhtADRwdqnGC-0uN9sw==/109951169464150790.jpg","tracks":1854,"play":122,"finish":0},{"id":"ne:1226193568","title":"连璧 0531 樵仟","author":"Stelia094","pic":"https://p2.music.126.net/1-hVTA_6ziCN40TJ5yGF4w==/109951171379086747.jpg","tracks":21,"play":52,"finish":0},{"id":"ne:239","title":"花田","author":"花田电台","pic":"https://p2.music.126.net/BRWe7Yd9YBDE0hezdk7AJQ==/6657542906867510.jpg","tracks":66,"play":8182,"finish":0},{"id":"ne:970308861","title":"连花清瘟胶囊","author":"骷骷骷骷佧","pic":"https://p2.music.126.net/rGfniCgCq6mKiQpfiiDHZw==/109951167810317580.jpg","tracks":227,"play":7900,"finish":0},{"id":"ne:1479896991","title":"张元英","author":"朴彩英MoM","pic":"https://p2.music.126.net/bluEZhuCBL-DB4UtpDS_KQ==/109951174133461059.jpg","tracks":257,"play":4,"finish":0},{"id":"ne:995359243","title":"连诗雅精选","author":"DJ雪伟","pic":"https://p2.music.126.net/AEoRYBNhstrmH_GfZ6WQ3A==/109951168973853819.jpg","tracks":14,"play":45,"finish":0},{"id":"ne:981395798","title":"逍遥种田女之良田万亩|精品多人剧|古代种田","author":"福绵绵_19Hz","pic":"https://p2.music.126.net/EOU6ER6tzEmE3IoRmwZ6Lg==/109951167909796705.jpg","tracks":30,"play":126,"finish":0},{"id":"ne:961184306","title":"天元","author":"今天又没睡醒z","pic":"https://p2.music.126.net/gyNFxtsxhkYqC5cipSBvLg==/109951170975035729.jpg","tracks":15,"play":160,"finish":0},{"id":"ne:1434009","title":"二次元音乐连播","author":"雅马达","pic":"https://p2.music.126.net/tp9YRZ7BKoyCdZvHrpuuYA==/2925800442903266.jpg","tracks":7,"play":14,"finish":0},{"id":"ne:793012422","title":"连连看3 原声bgm","author":"wqy王庆岩","pic":"https://p2.music.126.net/Al3dGa9mmX8d45FYM-YZHA==/109951163966050217.jpg","tracks":5,"play":35,"finish":0},{"id":"ne:1002508383","title":"［连缘同人］【ATOMYK】Len'en Arranges","author":"天顶下的浮舟","pic":"https://p2.music.126.net/64sUZauPLqFtxv7jxPi0Sw==/109951169435437240.jpg","tracks":135,"play":35,"finish":0},{"id":"ne:995326237","title":"元神","author":"雷电影_haT7","pic":"https://p2.music.126.net/SEh35gwnKlXBVTW895bXgA==/109951169048174091.jpg","tracks":82,"play":0,"finish":0},{"id":"ne:973506639","title":"连缘部分同人曲","author":"Cine_Hamal","pic":"https://p2.music.126.net/4wRTOzDdHCeVqF3YKj1KTw==/109951167206209995.jpg","tracks":15,"play":57,"finish":0},{"id":"ne:997444617","title":"［连缘同人］【TFNT】Len'en Arranges","author":"天顶下的浮舟","pic":"https://p2.music.126.net/eXGwAzQ17B2vEgdQ6-tn9g==/109951169155302168.jpg","tracks":36,"play":9,"finish":0},{"id":"ne:999075827","title":"［连缘同人］连缘永模拟","author":"天顶下的浮舟","pic":"https://p2.music.126.net/THEdolFhFAEyphPDrkvlCA==/109951169268148116.jpg","tracks":11,"play":13,"finish":0},{"id":"ne:1210855577","title":"［连缘同人］【Occult Miko】Len'enArrange","author":"天顶下的浮舟","pic":"https://p2.music.126.net/DHLQWl5_xmTjZlClYLC2Jg==/109951169841835979.jpg","tracks":110,"play":7,"finish":0}],"刘兰芳":[{"id":"ne:1486002046","title":"刘兰芳评书《虞舜大传》","author":"Musiclittlegiant","pic":"https://p2.music.126.net/6Qj4sNTS0KRSaqdT9TYrxw==/109951172664542447.jpg","tracks":161,"play":76,"finish":2},{"id":"ne:1487156049","title":"刘兰芳","author":"be_the_light_of_you","pic":"https://p2.music.126.net/dqDbZqrVYimmO8vMLXNEpg==/109951172751803234.jpg","tracks":117,"play":22,"finish":0},{"id":"ne:969455626","title":"刘兰芳书说新斗罗","author":"新斗罗大陆手游","pic":"https://p2.music.126.net/MIRfxjnrwltRj2Xu75BzEw==/109951166677335689.jpg","tracks":11,"play":268,"finish":0},{"id":"ne:982591608","title":"刘兰芳评说江湖","author":"新斗罗大陆手游","pic":"https://p2.music.126.net/wXlsLErTOjf47491IFLL0A==/109951168041382187.jpg","tracks":2,"play":8,"finish":0},{"id":"ne:1213124538","title":"刘兰芳说水浒","author":"musicahyuan","pic":"https://p2.music.126.net/63SxAb6SFv1rAspNgwC1YQ==/109951169954014749.jpg","tracks":141,"play":2,"finish":0}],"连丽如":[{"id":"ne:331765063","title":"大隋唐（连丽如）","author":"刘xy1","pic":"https://p2.music.126.net/Ic-RGhtf5bfyJ2eYkgBkDQ==/1410673420809374.jpg","tracks":390,"play":2817,"finish":0},{"id":"ne:976388481","title":"连丽如评书《东周列国》","author":"WilliamTong屮","pic":"https://p2.music.126.net/Rh-u2l4cqqYqJTe37MhN9Q==/109951167414802868.jpg","tracks":60,"play":749,"finish":0},{"id":"ne:1221457718","title":"连丽如-东汉演义","author":"一起背书包","pic":"https://p2.music.126.net/VEzw3hNgMFqSrG3mm9v9Kg==/109951170587527061.jpg","tracks":244,"play":118,"finish":0},{"id":"ne:976335466","title":"连丽如《三国演义》现场版","author":"WilliamTong屮","pic":"https://p2.music.126.net/VO0lK9vSKsHAzNAWZmNyPg==/109951167414355326.jpg","tracks":55,"play":234,"finish":0},{"id":"ne:1501464993","title":"今夜连连看","author":"今夜连连看","pic":"https://p2.music.126.net/tu6fNFT0IQNl3fSy5k1Bpg==/109951174224752002.jpg","tracks":29,"play":285,"finish":0},{"id":"ne:971611273","title":"连丽如 经典评书 龙图公案 第1~25回","author":"止水无形","pic":"https://p2.music.126.net/QeYdBOlxUIIpmbjn0Yp_CQ==/109951164401684872.jpg","tracks":1,"play":5,"finish":0},{"id":"ne:1224500621","title":"华语如歌","author":"放歌师傅ADD","pic":"https://p2.music.126.net/Uu-jwsikehFue3JUZRhoFg==/109951171025374011.jpg","tracks":46,"play":155,"finish":0},{"id":"ne:996114337","title":"越剧·陈丽君合集","author":"Dragon-Celeste","pic":"https://p2.music.126.net/M3plA-2G4SrkWmH4jFolNQ==/109951169022355551.jpg","tracks":151,"play":6096,"finish":0},{"id":"ne:1484879992","title":"连璧 卉律","author":"Pinacoladaaa_","pic":"https://p2.music.126.net/ecWh3rsE7vEYQbAIxLt7_w==/109951172556312255.jpg","tracks":22,"play":127,"finish":0},{"id":"ne:982652409","title":"连丽如 经典评书 大隋唐 第004回","author":"意守神","pic":"https://p2.music.126.net/V7vAjAcRboQwDBeiFZBVfA==/109951165558430441.jpg","tracks":1,"play":1,"finish":0},{"id":"ne:980678341","title":"连丽如经典评书赠绨袍","author":"lxlllmh","pic":"https://p2.music.126.net/lcrrKKFvbSnUZ9WsqW5Xcg==/109951167841433143.jpg","tracks":1,"play":1,"finish":0},{"id":"ne:998438242","title":"【越剧·陈丽君】唱段集锦","author":"青山一闭无年月","pic":"https://p2.music.126.net/E0VlLE4lfdNbIkHR6323TA==/109951169223661647.jpg","tracks":152,"play":2137,"finish":0},{"id":"ne:961221433","title":"妙语连珠","author":"乔乔小宝贝呀","pic":"https://p2.music.126.net/qlnznaMozpTIDOFOx34hTg==/109951165928379084.jpg","tracks":1560,"play":1916,"finish":0},{"id":"ne:1494431987","title":"连璧","author":"超级女虾","pic":"https://p2.music.126.net/yWs_nYvKl4g_IMwXOkPugw==/109951173478276203.jpg","tracks":21,"play":15,"finish":0},{"id":"ne:992204274","title":"连丽如 经典评书 侠义英雄传 第1回","author":"墨墨清宝","pic":"https://p2.music.126.net/V7vAjAcRboQwDBeiFZBVfA==/109951165558430441.jpg","tracks":1,"play":1,"finish":0},{"id":"ne:984435659","title":"连丽如 经典评书 大隋唐 第451","author":"诺斯特兰","pic":"https://p2.music.126.net/V7vAjAcRboQwDBeiFZBVfA==/109951165558430441.jpg","tracks":1,"play":1,"finish":0},{"id":"ne:963431572","title":"连名带姓","author":"_Miranda--","pic":"https://p2.music.126.net/n8wXIw-8ZfsLZ9EKKlUsjw==/109951166122971707.jpg","tracks":1,"play":157,"finish":0},{"id":"ne:1210910509","title":"女人如玉","author":"爱听剧场","pic":"https://p2.music.126.net/RnctLRyVLfxdO2LS2NeBeg==/109951172249921190.jpg","tracks":151,"play":191,"finish":0},{"id":"ne:995359243","title":"连诗雅精选","author":"DJ雪伟","pic":"https://p2.music.126.net/AEoRYBNhstrmH_GfZ6WQ3A==/109951168973853819.jpg","tracks":14,"play":45,"finish":0},{"id":"ne:979797549","title":"步步惊心丽","author":"婉小橙","pic":"https://p2.music.126.net/Zi_yloePqX2h2h0qIcpi9g==/109951168686594806.jpg","tracks":12,"play":153,"finish":0},{"id":"ne:1483557032","title":"古丽","author":"庐山欢乐巧克力蛋卷","pic":"https://p2.music.126.net/J0FfsRUGfOEHAavZtgvkug==/109951172461071971.jpg","tracks":422,"play":5,"finish":0},{"id":"ne:972224427","title":"美丽说","author":"在这呢你看见了吗","pic":"https://p2.music.126.net/2ElcLIfVea6C3E8k1GsftQ==/109951167092390964.jpg","tracks":1,"play":6,"finish":0},{"id":"ne:982045324","title":"女人如玉","author":"雁栖鸣工作室","pic":"https://p2.music.126.net/JgDWrFQlMPPUKRVH5yfE9w==/109951167962084365.jpg","tracks":115,"play":59,"finish":0},{"id":"ne:1218261649","title":"古再丽123","author":"GuzalnurHasan","pic":"https://p2.music.126.net/dOLLS0-RCDX-vvW22-7Cgg==/109951171344579360.jpg","tracks":7,"play":10,"finish":0},{"id":"ne:969394892","title":"步步惊心丽","author":"山茶馆子","pic":"https://p2.music.126.net/qoIcArOXjhH3X-cvOCSTiQ==/109951166668409579.jpg","tracks":11,"play":378,"finish":0},{"id":"ne:791674368","title":"九如FM","author":"九如FM","pic":"https://p2.music.126.net/itFeP6jlkiDYH_ZaN2B7KA==/109951163543714912.jpg","tracks":58,"play":1767,"finish":0},{"id":"ne:959771285","title":"如也","author":"米什末","pic":"https://p2.music.126.net/oy9F4s3-VB4RDO4d1KT7iw==/109951165818334195.jpg","tracks":42,"play":10,"finish":0},{"id":"ne:1221064","title":"如也","author":"淑言","pic":"https://p1.music.126.net/ALSFicya5KTsUwCQ4sVrGQ==/528865102376489.jpg","tracks":13,"play":13,"finish":0},{"id":"ne:343165052","title":"如野","author":"是阿静静静啊","pic":"https://p1.music.126.net/DhnjYj7ZZc_s7tnnP2ZpJw==/3426078243102453.jpg","tracks":27,"play":3,"finish":0}],"马长辉":[{"id":"ne:974214436","title":"徐泽辉","author":"在依然翠绿的林间","pic":"https://p1.music.126.net/hz22VX-k4WUIaT2gpEcl9g==/109951168480195077.jpg","tracks":332,"play":564,"finish":0},{"id":"ne:1220874502","title":"吒辉专辑","author":"吒辉","pic":"https://p1.music.126.net/T9TceCI_meb86Nj2D_cAkA==/109951170523103994.jpg","tracks":47,"play":433,"finish":0},{"id":"ne:991099760","title":"董宇辉","author":"一口馨","pic":"https://p1.music.126.net/Yk5hzak_l84tiv1LbSayag==/109951168690363054.jpg","tracks":136,"play":1595,"finish":0},{"id":"ne:996985449","title":"顾嘉辉精选","author":"DJ雪伟","pic":"https://p1.music.126.net/9ILBAmA-nfqUNbBuycZBWw==/109951169066012547.jpg","tracks":23,"play":58,"finish":0},{"id":"ne:984421757","title":"韩耀辉","author":"Bounciii","pic":"https://p1.music.126.net/ABsg3HZ9uxpBfpYEjDe4aw==/109951168204450615.jpg","tracks":31,"play":177,"finish":0},{"id":"ne:1211979490","title":"董宇辉","author":"我是坏蛋我怕谁上善若水厚德载物","pic":"https://p1.music.126.net/mURhFweWv_H1WESyCFHjGA==/109951169895080898.jpg","tracks":19,"play":9,"finish":0},{"id":"ne:792005381","title":"暖阳之辉","author":"N暖阳之辉","pic":"https://p1.music.126.net/wAZcpRbiFyJ1rQ1m5gDCjQ==/109951163626716234.jpg","tracks":6,"play":7,"finish":0},{"id":"ne:349655479","title":"令辉学长深夜电台","author":"令辉学长","pic":"https://p1.music.126.net/cOYC5H5TC-GQruls_TW5qw==/109951164897278033.jpg","tracks":112,"play":629,"finish":0},{"id":"ne:346646080","title":"辉子的电台","author":"默寻月","pic":"https://p1.music.126.net/oqdYKBi-u5OvG2GmQszvRQ==/18645518185507682.jpg","tracks":6,"play":17,"finish":0},{"id":"ne:349489227","title":"长文电台","author":"再也听不到你叫我的名字","pic":"https://p1.music.126.net/w6LJ-BW6So2jT4P3jjfWMQ==/18861022462946046.jpg","tracks":39,"play":36,"finish":0},{"id":"ne:979802441","title":"景辉_Irony","author":"冰割叶切_","pic":"https://p1.music.126.net/Mb7tQdC9m9fxQ7r-0zc2EQ==/109951167757563973.jpg","tracks":13,"play":17,"finish":0}],"袁阔成":[{"id":"ne:1264003","title":"死生契阔，与子成说","author":"欧巴结婚了","pic":"https://p1.music.126.net/VtM91-icAAOu3N7r3GOFYw==/2944492139643853.jpg","tracks":1,"play":1,"finish":0},{"id":"ne:982816549","title":"袁成俊","author":"Y成俊Y","pic":"https://p1.music.126.net/foEYQitIIzl3BB-5jkRhHg==/109951168059196035.jpg","tracks":69,"play":0,"finish":0},{"id":"ne:972562581","title":"袁成磊ade的播客","author":"袁成磊ade","pic":"https://p1.music.126.net/1l4myygxpN6L08C2zQS8ig==/109951167116075570.jpg","tracks":8,"play":0,"finish":0},{"id":"ne:996517275","title":"死生契阔与子成说","author":"沫云VV","pic":"https://p1.music.126.net/9MkYTtxgMsgQTNQo_SFQIw==/109951169037604134.jpg","tracks":2,"play":0,"finish":0},{"id":"ne:994678560","title":"死生契阔，与子成说","author":"句号999","pic":"https://p1.music.126.net/yoEDCoWdwBqrCPRJd_pRrw==/109951168894433082.jpg","tracks":18,"play":3,"finish":0},{"id":"ne:984150748","title":"袁志成创作手札","author":"用户8187760152","pic":"https://p1.music.126.net/ocUaxHCEM6f67l7GB8LgFg==/109951166698765049.jpg","tracks":10,"play":0,"finish":0},{"id":"ne:989348349","title":"Vol.174 游隼：如何成为一个活得宽阔的人","author":"囧二娃","pic":"https://p1.music.126.net/VEEU7G8aPD_9PnzKIg7lxw==/109951168552484378.jpg","tracks":1,"play":0,"finish":0},{"id":"ne:992573324","title":"电视剧 琉璃（成毅、袁冰妍）","author":"紫蓝粉_zlf_","pic":"https://p1.music.126.net/bOkeLCQHW-X_KvELQlO5xA==/109951168738962179.jpg","tracks":11,"play":1620,"finish":0},{"id":"ne:958604050","title":"《琉璃》成毅袁冰妍十生十世痴恋","author":"人生如梦_JUoE","pic":"https://p1.music.126.net/fugjW6fJh8V4BWdNiZ0p-g==/109951165234787770.jpg","tracks":1,"play":0,"finish":0},{"id":"ne:958450969","title":"《琉璃》成毅袁冰妍十生十世痴恋","author":"阿小姐2009","pic":"https://p1.music.126.net/kaLWhFFG7Ww_y_aK8K3sxA==/109951165364477448.jpg","tracks":9,"play":12,"finish":0},{"id":"ne:957638942","title":"在这个时代，你也可以成为和袁隆平比肩的“","author":"不能这样的","pic":"https://p1.music.126.net/eJFDm_Kuaq56faAA1Xosjw==/109951163910803048.jpg","tracks":1,"play":0,"finish":0},{"id":"ne:986219456","title":"中国广阔地域文化的形成","author":"瑣碎狂欢","pic":"https://p1.music.126.net/PTI0dwQaKH75VmUX_RgPaA==/109951168427736131.jpg","tracks":4,"play":3,"finish":0},{"id":"ne:959520382","title":"袁一琦会成为神七的","author":"JELinaZ761","pic":"https://p1.music.126.net/CY6OBiD_rjMC09E431yh_A==/109951165334884242.jpg","tracks":9,"play":0,"finish":0},{"id":"ne:1222814503","title":"袁一琦成都演唱会live","author":"日落出逃月光闪耀","pic":"https://p1.music.126.net/696sntt41QYCiy0m5xrExQ==/109951170674266374.jpg","tracks":24,"play":12,"finish":0},{"id":"ne:970749594","title":"henry lau","author":"与子成说此生契阔","pic":"https://p1.music.126.net/icaKo5jb3s_ZHXhlz396aA==/109951166932592315.jpg","tracks":1,"play":0,"finish":0},{"id":"ne:976484377","title":"好听","author":"袁成赟_WDEV","pic":"https://p1.music.126.net/VZLrNR2sZgrB8Er7QDYk2Q==/109951167445038422.jpg","tracks":1,"play":0,"finish":0},{"id":"ne:961069373","title":"帕拉梅拉专用","author":"龙成袁","pic":"https://p1.music.126.net/XY1vdllBYMxQUlDZQNEqlw==/109951166338754627.jpg","tracks":64,"play":0,"finish":0},{"id":"ne:958330806","title":"湛江Dj细粒_全粤语Club音乐气氛上头_黑街之","author":"袁应成-","pic":"https://p1.music.126.net/tiSlhTiAbf7R3fVwgIZfuA==/109951165675863251.jpg","tracks":1,"play":0,"finish":0},{"id":"ne:986836284","title":"三好精选","author":"契阔-成说","pic":"https://p1.music.126.net/XVYiBixQZ4IeFXXomvR7AA==/109951168487323063.jpg","tracks":1,"play":0,"finish":0},{"id":"ne:963518225","title":"许嵩来电：聆听呼吸和内心，如爱一直延续","author":"做个阔耐放荡不羁撩妹成瘾的仙女","pic":"https://p1.music.126.net/HCDEpc3Pt4-fvg3n-YAqCw==/109951166117365847.jpg","tracks":1,"play":0,"finish":0},{"id":"ne:962322042","title":"那些你很冒险的梦 修炼爱情","author":"阔爱的袁袁","pic":"https://p1.music.126.net/75QKv5X7uYF1awvm_ojDzg==/109951163979915688.jpg","tracks":1,"play":0,"finish":0},{"id":"ne:962351021","title":"那些你很冒险的梦 修炼爱情","author":"阔爱的袁袁","pic":"https://p1.music.126.net/75QKv5X7uYF1awvm_ojDzg==/109951163979915688.jpg","tracks":2,"play":0,"finish":0},{"id":"ne:979579376","title":"ZeeNunew海景","author":"与子成说此生契阔","pic":"https://p1.music.126.net/W9jj0G-z3hBTFmJHYMrxqA==/109951167749042144.jpg","tracks":1,"play":0,"finish":0},{"id":"ne:980192644","title":"哈哈哈","author":"袁延成","pic":"https://p1.music.126.net/DEoyjDASTNQiqz9R7IaoqQ==/109951167801476286.jpg","tracks":2,"play":0,"finish":0},{"id":"ne:981156311","title":"德.拉.普洱 de La Pure","author":"袁成逸","pic":"https://p1.music.126.net/I7revkDdQYmliuSKY2D4Ng==/109951171016915579.jpg","tracks":2,"play":0,"finish":0},{"id":"ne:962452952","title":"琦琦","author":"想变成袁小班","pic":"https://p1.music.126.net/6SDm42o7Qh81NjlQhO_I7w==/109951163115825411.jpg","tracks":171,"play":0,"finish":0}],"连阔如":[{"id":"ne:1501464993","title":"今夜连连看","author":"今夜连连看","pic":"https://p1.music.126.net/tu6fNFT0IQNl3fSy5k1Bpg==/109951174224752002.jpg","tracks":29,"play":285,"finish":0},{"id":"ne:331765063","title":"大隋唐（连丽如）","author":"刘xy1","pic":"https://p1.music.126.net/Ic-RGhtf5bfyJ2eYkgBkDQ==/1410673420809374.jpg","tracks":390,"play":2817,"finish":0},{"id":"ne:976388481","title":"连丽如评书《东周列国》","author":"WilliamTong屮","pic":"https://p1.music.126.net/Rh-u2l4cqqYqJTe37MhN9Q==/109951167414802868.jpg","tracks":60,"play":749,"finish":0},{"id":"ne:1227128487","title":"妙宇连朱","author":"大宇朱","pic":"https://p2.music.126.net/j6qjRcvJ0d2Oyb4K8HUNwg==/109951171436179611.jpg","tracks":9,"play":2001,"finish":0},{"id":"ne:961221433","title":"妙语连珠","author":"乔乔小宝贝呀","pic":"https://p2.music.126.net/qlnznaMozpTIDOFOx34hTg==/109951165928379084.jpg","tracks":1560,"play":1916,"finish":0},{"id":"ne:1221457718","title":"连丽如-东汉演义","author":"一起背书包","pic":"https://p2.music.126.net/VEzw3hNgMFqSrG3mm9v9Kg==/109951170587527061.jpg","tracks":244,"play":118,"finish":0},{"id":"ne:1500017987","title":"一张相片（连麻）","author":"宇宙第一谢霸天","pic":"https://p2.music.126.net/Duv-5Q68gOVRIzoHAc0rWA==/109951174111858810.jpg","tracks":3,"play":83,"finish":0},{"id":"ne:1219058493","title":"海阔天空live","author":"往死里学统计与概率","pic":"https://p2.music.126.net/TeWsppj-KbB_JvD603jMYA==/109951170366746624.jpg","tracks":1,"play":27,"finish":0},{"id":"ne:976335466","title":"连丽如《三国演义》现场版","author":"WilliamTong屮","pic":"https://p2.music.126.net/VO0lK9vSKsHAzNAWZmNyPg==/109951167414355326.jpg","tracks":55,"play":234,"finish":0},{"id":"ne:995359243","title":"连诗雅精选","author":"DJ雪伟","pic":"https://p2.music.126.net/AEoRYBNhstrmH_GfZ6WQ3A==/109951168973853819.jpg","tracks":14,"play":45,"finish":0},{"id":"ne:1768015","title":"海阔试车","author":"海阔试车","pic":"https://p2.music.126.net/ohq_jYk660zW4DYU-yRLUg==/7750457465108961.jpg","tracks":196,"play":137,"finish":0},{"id":"ne:794669435","title":"连淮伟的留声机","author":"白江遥","pic":"https://p2.music.126.net/zhkjp-yypHULy68bisjdIQ==/109951164913292484.jpg","tracks":12,"play":24,"finish":0},{"id":"ne:793012422","title":"连连看3 原声bgm","author":"wqy王庆岩","pic":"https://p2.music.126.net/Al3dGa9mmX8d45FYM-YZHA==/109951163966050217.jpg","tracks":5,"play":35,"finish":0},{"id":"ne:1222875526","title":"手柄断连","author":"NADYAY","pic":"https://p2.music.126.net/NkcYjeEZIahFmXO3FxS9zQ==/109951170676613672.jpg","tracks":8,"play":330,"finish":0},{"id":"ne:349434074","title":"聆听连续","author":"聆听连续","pic":"https://p2.music.126.net/4GTrx0p3wozEHKx8byBQng==/18643319162422779.jpg","tracks":184,"play":94,"finish":0},{"id":"ne:526943677","title":"阔以Radio","author":"阔以Radio","pic":"https://p2.music.126.net/Zji41aQmHwT-dt7KhijFeQ==/109951163520835903.jpg","tracks":57,"play":115,"finish":0},{"id":"ne:1005409375","title":"Bobbynopeace-8连杀","author":"好好挂住","pic":"https://p2.music.126.net/YK84PAaPzNdzageh3Lh1_g==/109951169627182062.jpg","tracks":1,"play":16,"finish":0},{"id":"ne:965931528","title":"连麻Swimming","author":"Firemovie","pic":"https://p2.music.126.net/B-VXsFtskOvnTDIqg6zZoQ==/109951172598842328.jpg","tracks":10,"play":57,"finish":0},{"id":"ne:1003262424","title":"如图","author":"heAD_0N","pic":"https://p2.music.126.net/92jmitdKXSKpoMI1pG-lPA==/109951170733041014.jpg","tracks":87,"play":78,"finish":0},{"id":"ne:959771285","title":"如也","author":"米什末","pic":"https://p2.music.126.net/oy9F4s3-VB4RDO4d1KT7iw==/109951165818334195.jpg","tracks":42,"play":10,"finish":0},{"id":"ne:526656605","title":"如晤","author":"Dillon__","pic":"https://p2.music.126.net/zB48zbJc2f5ScxEWHRkTKA==/109951163135472599.jpg","tracks":80,"play":31,"finish":0},{"id":"ne:981361417","title":"坐井说天阔","author":"罐装尸体","pic":"https://p2.music.126.net/hRzmEcOg0oe4MDK2_U2UwQ==/109951167902544679.jpg","tracks":17,"play":26,"finish":0},{"id":"ne:1221064","title":"如也","author":"淑言","pic":"https://p2.music.126.net/ALSFicya5KTsUwCQ4sVrGQ==/528865102376489.jpg","tracks":13,"play":13,"finish":0},{"id":"ne:343165052","title":"如野","author":"是阿静静静啊","pic":"https://p2.music.126.net/DhnjYj7ZZc_s7tnnP2ZpJw==/3426078243102453.jpg","tracks":27,"play":3,"finish":0},{"id":"ne:794412655","title":"连淮伟的vlog连载中","author":"我有一个太阳啊","pic":"https://p2.music.126.net/bcittyIYcJlD-MJLjctiWw==/109951164657932437.jpg","tracks":26,"play":50,"finish":1}],"田战义":[{"id":"ne:969651475","title":"罗翔谈意义","author":"你见到的每个人都随身携带着粪便","pic":"https://p1.music.126.net/j48aErOE8heRNAj85R_gFw==/109951166714615892.jpg","tracks":14,"play":83952,"finish":0},{"id":"ne:1218075631","title":"隋唐演义","author":"说书人臧汝德","pic":"https://p1.music.126.net/HQbf6cnyLa6S7k-tR5N36A==/109951170323339038.jpg","tracks":149,"play":221,"finish":0},{"id":"ne:986346426","title":"侠义道","author":"Autism_wx","pic":"https://p1.music.126.net/6qDcBxRj0Z6zoJGDFjcwlQ==/109951168438339663.jpg","tracks":29,"play":83,"finish":0},{"id":"ne:988781291","title":"隋唐演义","author":"儿童听书","pic":"https://p1.music.126.net/to_23Awblrhqkj8_6J93rA==/109951168575327265.jpg","tracks":100,"play":343,"finish":0},{"id":"ne:1228041617","title":"隋唐演义","author":"北方文艺出版社","pic":"https://p1.music.126.net/AKhQLs6FKUAcM5AARvI40Q==/109951171535841421.jpg","tracks":202,"play":52,"finish":0},{"id":"ne:968722957","title":"松学义Remix","author":"松学义_Music","pic":"https://p1.music.126.net/5_SoQt8wXWhC02vfpNs38g==/109951168992951946.jpg","tracks":21,"play":105,"finish":0},{"id":"ne:239","title":"花田","author":"花田电台","pic":"https://p1.music.126.net/BRWe7Yd9YBDE0hezdk7AJQ==/6657542906867510.jpg","tracks":66,"play":8182,"finish":0},{"id":"ne:959098854","title":"decalcomanie 田柾国","author":"kkkkssuga","pic":"https://p1.music.126.net/bSgiJjwEMwBJ6Sf6s-Giaw==/109951164930350494.jpg","tracks":16,"play":111,"finish":0},{"id":"ne:988826300","title":"小五义","author":"儿童听书","pic":"https://p1.music.126.net/kdSpslZF1IXHpvPnT1T-2g==/109951168575884412.jpg","tracks":124,"play":55,"finish":0},{"id":"ne:994734610","title":"田耕纪ost","author":"玛栗爱逃跑","pic":"https://p2.music.126.net/GVeM0VZxcR1iIVGgQRteKQ==/109951168896878252.jpg","tracks":6,"play":1741,"finish":0},{"id":"ne:792892393","title":"平田義久の作品","author":"鯨飴","pic":"https://p2.music.126.net/cuijg2c7WElcc-qH32RYJA==/109951163907662979.jpg","tracks":41,"play":193,"finish":0},{"id":"ne:1228742488","title":"春田镇决战全曲目收录","author":"箫来新兴爵士","pic":"https://p2.music.126.net/OE1LzfJGM1rX3SiuPGqvGQ==/109951172566906421.jpg","tracks":30,"play":11,"finish":0},{"id":"ne:792004459","title":"義将军〔Music.〕","author":"義将军音乐博客","pic":"https://p2.music.126.net/7FT4Ceziie7ZcA43zqnhyQ==/3257852954155296.jpg","tracks":79,"play":79,"finish":0},{"id":"ne:995162268","title":"义和团","author":"BluesMan1985","pic":"https://p2.music.126.net/vuQS7Ixzm_LdEoAqtHHoOQ==/109951168929166358.jpg","tracks":1,"play":21,"finish":0},{"id":"ne:1220019986","title":"意义不大","author":"蒲悦是花名","pic":"https://p2.music.126.net/hLjDxBzXSBEkWYA_-4IKWQ==/109951170429406017.jpg","tracks":98,"play":10,"finish":0},{"id":"ne:349366960","title":"语义词典","author":"语义词典","pic":"https://p2.music.126.net/s-fzJUdON90BYZx-hI3Ndg==/109951165675047611.jpg","tracks":15,"play":2,"finish":0}],"张少佐":[{"id":"ne:994965267","title":"张少佐《黄杨传》","author":"一起背书包","pic":"https://p2.music.126.net/3NtQIdGiGvygvZsDpUGYtw==/109951168914894393.jpg","tracks":100,"play":31,"finish":0},{"id":"ne:995005257","title":"张少佐《福尔摩斯》","author":"一起背书包","pic":"https://p2.music.126.net/A-6u6pvLTM1ZyFSsffYMvg==/109951168914933159.jpg","tracks":60,"play":52,"finish":0},{"id":"ne:349950459","title":"刘少雄","author":"台大公开课","pic":"https://p2.music.126.net/RcR8tJUGc6s-H8aL637CAg==/18828037115994026.jpg","tracks":51,"play":6620,"finish":0},{"id":"ne:970282283","title":"风流少帅张学良","author":"寒川文化","pic":"https://p2.music.126.net/YaQ9NMW-hWPGCMyIAhdZFA==/109951166864461743.jpg","tracks":14,"play":494,"finish":0},{"id":"ne:1005316610","title":"音乐剧雄狮少年粤语版2024佐末","author":"吉艹加历","pic":"https://p2.music.126.net/sWDZ0cFfJqxvjQ_DeqLH3Q==/109951169642329918.jpg","tracks":16,"play":137,"finish":0},{"id":"ne:1498084017","title":"阿佐con","author":"葡萄蘿蔔","pic":"https://p2.music.126.net/32oYz6Zl4plMWtLGnDH_Ug==/109951173881261454.jpg","tracks":21,"play":41,"finish":0},{"id":"ne:527219577","title":"左佐和右佑的电台","author":"左佐和右佑","pic":"https://p2.music.126.net/sXGSL_yulCaEFJ3-pgjoZA==/3232564186059041.jpg","tracks":8,"play":15275,"finish":0},{"id":"ne:791624479","title":"佐菲唠饼","author":"Zoffy大饼-CasterCrewX-CrewRF","pic":"https://p2.music.126.net/MTC_J48BxXWWezJhqxbXsQ==/18889609765823501.jpg","tracks":6,"play":215,"finish":0},{"id":"ne:794151389","title":"佐恩电台","author":"佐恩电台","pic":"https://p2.music.126.net/Ku5T9aByjhQvoEjzdikkOg==/109951164805459734.jpg","tracks":46,"play":641,"finish":0},{"id":"ne:974823590","title":"佐助声音","author":"北庭苏祈","pic":"https://p2.music.126.net/8YNDOF6C2WxTJKSXAR3kiA==/109951167302001283.jpg","tracks":1,"play":65,"finish":0},{"id":"ne:796665903","title":"江少","author":"九浪C","pic":"https://p2.music.126.net/dZrpWJWfFSxukz2THJppOg==/109951165580563459.jpg","tracks":19,"play":6,"finish":0},{"id":"ne:338950060","title":"张爱玲《多少恨》","author":"昵称你妹夫啊","pic":"https://p2.music.126.net/DzF3e010cPVKp7AT5hecnA==/3265549567689549.jpg","tracks":9,"play":298,"finish":0},{"id":"ne:1004887254","title":"音乐剧雄狮少年粤语版阿佐+许乐+唐阿猫","author":"诸君我喜欢阿猫","pic":"https://p2.music.126.net/LhxFFTa2BC-ON9X-4_gfVA==/109951169592802949.jpg","tracks":22,"play":224,"finish":0},{"id":"ne:795004429","title":"你也喜欢高天佐吗","author":"烈日歌","pic":"https://p2.music.126.net/yyEKLjZFDp8Oay7GylU3-A==/109951165152413161.jpg","tracks":12,"play":151,"finish":0},{"id":"ne:1001536467","title":"雄狮少年 粤语1.0版 佐阿娟","author":"今日吃咗未123","pic":"https://p2.music.126.net/8UNMHVZpqVBYG1F3fSqyAw==/109951169399569913.jpg","tracks":4,"play":107,"finish":0},{"id":"ne:973376237","title":"嚣张狂少 | 武力强化 干翻全场","author":"广东畅读","pic":"https://p2.music.126.net/_n92J9B5R9Z-iMbtKRj10g==/109951167543904256.jpg","tracks":1364,"play":15,"finish":0},{"id":"ne:793803365","title":"是你的牯岭街少年张震","author":"Efunnnn","pic":"https://p2.music.126.net/_TpdSrfc3jwqiNT5d04DzQ==/109951164321603921.jpg","tracks":49,"play":302,"finish":0},{"id":"ne:791718426","title":"阿佐蓝","author":"阿佐蓝女孩","pic":"https://p2.music.126.net/T66wuKXHbUViwgQoqUoIBA==/109951163763225048.jpg","tracks":62,"play":37,"finish":0}],"王玥波":[{"id":"ne:1215391532","title":"王玥波聊斋志异全集","author":"A-Mr金","pic":"https://p2.music.126.net/wxolhv7hvxnrGD7N0E8uFg==/109951170120417408.jpg","tracks":774,"play":877,"finish":2},{"id":"ne:999164256","title":"王玥波 水浒 280回","author":"血液倒流","pic":"https://p2.music.126.net/VfQoMGhePoB-yhyjDMD-ew==/109951169247468504.jpg","tracks":280,"play":2468,"finish":2},{"id":"ne:995169656","title":"王玥波-聊斋系列（第一合集）","author":"一起背书包","pic":"https://p2.music.126.net/j4be-A3rw4uo09TcgZU1WQ==/109951168939968336.jpg","tracks":158,"play":1216,"finish":0},{"id":"ne:994607240","title":"王玥波-永庆升平系列","author":"一起背书包","pic":"https://p2.music.126.net/JuAJaXT9goon_st4-pPwXQ==/109951168886826812.jpg","tracks":89,"play":606,"finish":0},{"id":"ne:995156678","title":"王玥波-聊斋系列（第二合集）","author":"一起背书包","pic":"https://p2.music.126.net/IUpQ6W0J94-uncUr5h4s6g==/109951168940733559.jpg","tracks":129,"play":759,"finish":0},{"id":"ne:998866529","title":"王玥波-薛丁山征西","author":"一起背书包","pic":"https://p2.music.126.net/giFnXWUO1siQFNwOK5THLg==/109951169244694257.jpg","tracks":35,"play":224,"finish":0},{"id":"ne:998872584","title":"王玥波-侠义英雄传","author":"一起背书包","pic":"https://p2.music.126.net/ZQB2JwG2KPLwU-Z2FVUHng==/109951169245301216.jpg","tracks":90,"play":223,"finish":0},{"id":"ne:994653989","title":"王玥波-君臣斗","author":"一起背书包","pic":"https://p2.music.126.net/LQc03wXRK_x_xZ2qIx2oyg==/109951168906373075.jpg","tracks":35,"play":311,"finish":0},{"id":"ne:994687954","title":"（上）王玥波-大隋唐（1-120）","author":"一起背书包","pic":"https://p2.music.126.net/NGn0VPt03sLuLQ7OzRKJIg==/109951168906445117.jpg","tracks":120,"play":1207,"finish":0},{"id":"ne:994672024","title":"王玥波-薛礼征东","author":"一起背书包","pic":"https://p2.music.126.net/y2Fk9sOdERkHJb5eQEJqzw==/109951168907556376.jpg","tracks":56,"play":246,"finish":0},{"id":"ne:995233823","title":"王玥波-聊斋系列（第五合集）","author":"一起背书包","pic":"https://p1.music.126.net/aA_YR4GDISFOpAskF0VkdA==/109951168944539424.jpg","tracks":156,"play":654,"finish":0},{"id":"ne:1213952509","title":"王玥波-雍正剑侠图第九部","author":"一起背书包","pic":"https://p1.music.126.net/JhHI9xJxpR2I4zZxxRJ_9Q==/109951169989957257.jpg","tracks":33,"play":468,"finish":0},{"id":"ne:997433703","title":"王玥波-雍正剑侠图第八部","author":"一起背书包","pic":"https://p1.music.126.net/r2tVkEFr-SfPWbCYq3SjgA==/109951169169514000.jpg","tracks":88,"play":691,"finish":0},{"id":"ne:1225562520","title":"王玥波《聊斋志异》","author":"精品播客","pic":"https://p1.music.126.net/_JJoxqk_9B7nYVQ-c85RoQ==/109951171301247895.jpg","tracks":68,"play":678,"finish":0},{"id":"ne:994990358","title":"王玥波-雍正剑侠图第七部","author":"一起背书包","pic":"https://p1.music.126.net/9C7dhOlbIJWcfrg-06Neww==/109951168917969869.jpg","tracks":161,"play":768,"finish":0},{"id":"ne:994676934","title":"王玥波-马寿出世+广泰回家","author":"一起背书包","pic":"https://p1.music.126.net/hCIFU4gXakHbxJ-l6u9Ksw==/109951168905426776.jpg","tracks":14,"play":170,"finish":0},{"id":"ne:995242756","title":"王玥波-聊斋系列（第四合集）","author":"一起背书包","pic":"https://p1.music.126.net/wpSW8re1IzuvLKo6kFHPCA==/109951168942404687.jpg","tracks":106,"play":586,"finish":0},{"id":"ne:994703029","title":"（下）王玥波-大隋唐（121-238）","author":"一起背书包","pic":"https://p1.music.126.net/pimr3NNux_lXJkYe6sNQiQ==/109951168906534727.jpg","tracks":118,"play":738,"finish":0},{"id":"ne:995195729","title":"王玥波-聊斋系列（第三合集）","author":"一起背书包","pic":"https://p1.music.126.net/dgeasMjw3WnogkIj2uXKwA==/109951168941671954.jpg","tracks":128,"play":588,"finish":0},{"id":"ne:997427135","title":"王玥波-水浒传（上）","author":"一起背书包","pic":"https://p1.music.126.net/Wx13GXJWtwAREzJmURe2tw==/109951169169593439.jpg","tracks":150,"play":759,"finish":0},{"id":"ne:1218126791","title":"王玥波聊斋","author":"胡燕利","pic":"https://p1.music.126.net/cwCKe8-V3vK2V7RZ2e0KnA==/109951170338085284.jpg","tracks":704,"play":29,"finish":0},{"id":"ne:527518684","title":"王玥波评书","author":"龙福九州","pic":"https://p1.music.126.net/ErcHbAvi52MxHxr53-c6Kg==/19189776440199930.jpg","tracks":1056,"play":3102,"finish":0},{"id":"ne:995006262","title":"王玥波-雍正剑侠图第二部","author":"一起背书包","pic":"https://p2.music.126.net/vtAvSOGj5irltFXSEcbsfg==/109951168915059596.jpg","tracks":47,"play":631,"finish":0},{"id":"ne:995017259","title":"王玥波-雍正剑侠图第一部","author":"一起背书包","pic":"https://p2.music.126.net/9SS5AuFWrdqryQx-dvB3rg==/109951168914982947.jpg","tracks":50,"play":1044,"finish":0},{"id":"ne:995042322","title":"王玥波-雍正剑侠图第四部","author":"一起背书包","pic":"https://p2.music.126.net/DRYl-OAtaeb2sIzDhBF0rA==/109951168916957825.jpg","tracks":49,"play":659,"finish":0},{"id":"ne:998887291","title":"王玥波-水浒传（下）","author":"一起背书包","pic":"https://p2.music.126.net/rUJPw5TQISy7a3CGWxF22w==/109951169239373988.jpg","tracks":101,"play":508,"finish":0},{"id":"ne:994993301","title":"王玥波-雍正剑侠图第六部","author":"一起背书包","pic":"https://p2.music.126.net/og8EfdNXYrvpyJiccOfdAQ==/109951168916957906.jpg","tracks":36,"play":539,"finish":0},{"id":"ne:994945309","title":"王玥波-雍正剑侠图第五部","author":"一起背书包","pic":"https://p2.music.126.net/C7CYX3wkv83a64XvFxeOhw==/109951168916961736.jpg","tracks":52,"play":592,"finish":0},{"id":"ne:995020266","title":"王玥波-雍正剑侠图第三部","author":"一起背书包","pic":"https://p2.music.126.net/sEq_rPjagroCtJuoPp8fug==/109951168915062536.jpg","tracks":41,"play":587,"finish":0},{"id":"ne:995249626","title":"王玥波-聊斋系列（第六合集）","author":"一起背书包","pic":"https://p2.music.126.net/cPMsRYFd9Ewks2RCMIYbRA==/109951168963565333.jpg","tracks":27,"play":569,"finish":0}],"杨家将":[{"id":"ne:1228059542","title":"杨家将全传","author":"北方文艺出版社","pic":"https://p2.music.126.net/U-vfsVrTMSE6-dy_byk7pA==/109951171536084579.jpg","tracks":107,"play":104,"finish":2},{"id":"ne:1483649998","title":"杨家将全传|忠君爱国|邵荣军评书","author":"华音传媒","pic":"https://p1.music.126.net/e3iLqXyn5IgNapXl30m-7w==/109951172449637712.jpg","tracks":107,"play":16,"finish":2},{"id":"ne:795021946","title":"评书杨家将","author":"丁振宝","pic":"https://p1.music.126.net/93sZANVi38Zdurij3b42OA==/109951165231203300.jpg","tracks":3,"play":59,"finish":2},{"id":"ne:992747253","title":"八声甘州之云起（明末杨家将）","author":"一路听天下听听","pic":"https://p1.music.126.net/LUwoRXeKd9Y4OMbSwWBjaA==/109951168744121043.jpg","tracks":166,"play":17,"finish":2},{"id":"ne:1487588035","title":"杨家将全集缺","author":"武棂","pic":"https://p1.music.126.net/wWPYfB9mJPZCGbVvSHr_vg==/109951172827200246.jpg","tracks":102,"play":1,"finish":2},{"id":"ne:1228019560","title":"杨家将|精品有声","author":"北方文艺出版社","pic":"https://p2.music.126.net/74aCZz0QZEOcTBDDiKN2iA==/109951171535795770.jpg","tracks":34,"play":47,"finish":0},{"id":"ne:1228059626","title":"杨家将（北疆传奇）","author":"北方文艺出版社","pic":"https://p2.music.126.net/adOoPd4txi9UYUVl5k2TkQ==/109951171536083705.jpg","tracks":50,"play":13,"finish":0},{"id":"ne:1485838070","title":"大宋五虎将|杨家将外传|经典|李庆丰评书","author":"华音传媒","pic":"https://p2.music.126.net/PV8FqbRG41LiwD2cXDTiZw==/109951172645510522.jpg","tracks":284,"play":68,"finish":0},{"id":"ne:976455418","title":"杨家将","author":"卡尔博学","pic":"https://p2.music.126.net/M79mYsOOOZe1-VVyECL28w==/109951167434121806.jpg","tracks":120,"play":123,"finish":0},{"id":"ne:995216387","title":"杨家将","author":"烟花与笙歌","pic":"https://p2.music.126.net/VxIAwW7ADyKI_qCdEk68ig==/109951168933316096.jpg","tracks":258,"play":122,"finish":0},{"id":"ne:1485838069","title":"神话杨家将|杨家将正传|大破天门阵|传奇|李庆丰评书","author":"华音传媒","pic":"https://p1.music.126.net/O9MiLLi8k9f3MJCqdJH1uQ==/109951172645501411.jpg","tracks":421,"play":62,"finish":0},{"id":"ne:2240020","title":"杨家将粤语评书","author":"听粤语666","pic":"https://p1.music.126.net/fK3qdAPMrMXAZxkVXWKpcg==/2899412164986772.jpg","tracks":138,"play":508,"finish":0},{"id":"ne:1221445751","title":"张悦楷讲杨家将","author":"桃花换小鱼干叭","pic":"https://p1.music.126.net/lKKiGcSCcHBhqb8QC_Zljg==/109951170592021266.jpg","tracks":439,"play":33,"finish":0},{"id":"ne:969866617","title":"杨家将","author":"周瑞堂_1445","pic":"https://p1.music.126.net/o1ujWlkaV5i7YVZZj655ug==/109951166746139469.jpg","tracks":5,"play":5,"finish":0},{"id":"ne:980021352","title":"杨家将","author":"云村村民161995245759567","pic":"https://p1.music.126.net/JweceGG_VNXOfp93Jxn7Ow==/109951167553678970.jpg","tracks":117,"play":1,"finish":0},{"id":"ne:794289496","title":"满门忠烈杨家将，巾帼英雄报国心，豫剧《鹤发丹心》全唱段欣赏","author":"晓峰音乐原创歌曲制作","pic":"https://p1.music.126.net/k_Saz0t9iYm43g63Js2cag==/109951164501234684.jpg","tracks":17,"play":40,"finish":0},{"id":"ne:968924150","title":"郭德纲-西河大鼓-杨家将","author":"京剧猫呦","pic":"https://p1.music.126.net/7jlVpIlKJDM8MMx4G9rIeQ==/18596040162263084.jpg","tracks":8,"play":13,"finish":0},{"id":"ne:994035590","title":"于魁智【杨家将·失空斩·伍子胥】全部唱段","author":"粉墙花影","pic":"https://p1.music.126.net/-XghwJT3bwdXKd9VrL28mA==/109951168880386343.jpg","tracks":52,"play":21,"finish":0},{"id":"ne:1216770493","title":"忠烈杨家将","author":"野外的蔻蔻那","pic":"https://p1.music.126.net/Iqcgr1QF1VjCM-LAvR7uaQ==/109951170197674582.jpg","tracks":1,"play":6,"finish":0},{"id":"ne:964544156","title":"郭德纲-西河大鼓-杨家将","author":"七星小鱼儿_u7LF","pic":"https://p1.music.126.net/9fWxsV8CQztM-HsVtOLP4w==/18778559093010864.jpg","tracks":12,"play":1,"finish":0},{"id":"ne:958559309","title":"王鹤文京胡独奏《杨家将》","author":"云村村民161272247138821","pic":"https://p1.music.126.net/kOb-V3oayJ6icdzHqfQXOQ==/109951164516238785.jpg","tracks":1,"play":1,"finish":0},{"id":"ne:1223138689","title":"童声儿歌 徐子轩 杨家将 快乐阳光2023 原版","author":"阿拉蕾的单单","pic":"https://p1.music.126.net/8JS45u6vXDCyZEmgWQlT8g==/109951169078643321.jpg","tracks":1,"play":0,"finish":0},{"id":"ne:997545403","title":"《杨家将》第一部 第01集","author":"云村村民167084105597867","pic":"https://p1.music.126.net/JweceGG_VNXOfp93Jxn7Ow==/109951167553678970.jpg","tracks":1,"play":0,"finish":0},{"id":"ne:981009331","title":"原来是杨家将把名姓改换，","author":"静心16503351315","pic":"https://p1.music.126.net/5Gse7tp0hlEPNOKuo07ORA==/109951167860435197.jpg","tracks":1,"play":0,"finish":0},{"id":"ne:979115147","title":"相声1","author":"杨家将baby1802","pic":"https://p1.music.126.net/wqSzXYdSCcCUhjkZgu1WHw==/109951166998192136.jpg","tracks":21,"play":0,"finish":0},{"id":"ne:962861243","title":"基础包 1-句子1","author":"回家杨家将","pic":"https://p1.music.126.net/cu7AiatY0TmuA1TcQ0_FcQ==/109951164215109731.jpg","tracks":1,"play":0,"finish":0},{"id":"ne:998864413","title":"One Chance (Speed Up x1.6)","author":"杨家将7","pic":"https://p1.music.126.net/6nuYK0CVBFE3aslWtsmCkQ==/109951165472872790.jpg","tracks":1,"play":0,"finish":0},{"id":"ne:960091892","title":"All the Times - Rhythm Doctor OST 中文版","author":"东汉杨家将","pic":"https://p1.music.126.net/qAlzskb4wyAzsBukkKd6cw==/109951163685581360.jpg","tracks":1,"play":0,"finish":0},{"id":"ne:965110307","title":"作业歌单一","author":"杨家将ZYX","pic":"https://p1.music.126.net/mDlSb6HkzFAK59O3HXl6qA==/109951164648833550.jpg","tracks":6,"play":0,"finish":0},{"id":"ne:986003304","title":"Prosperity（繁荣）","author":"杨家将7","pic":"https://p1.music.126.net/SwVVBmOv3Lha6N7kOGy8Vg==/109951168146102147.jpg","tracks":1,"play":0,"finish":0}],"三侠五义":[{"id":"ne:1001479559","title":"包公案包拯龙图公案三侠五义-陈丽君评书","author":"龙门风物","pic":"https://p1.music.126.net/DNv8iQ3m_fyw0u0XkhLkLg==/109951169400688677.jpg","tracks":173,"play":21,"finish":2},{"id":"ne:995221245","title":"续三侠五义","author":"石金声","pic":"https://p2.music.126.net/fvEYBHG2FTjZtsZoC-RvJw==/109951168928687800.jpg","tracks":66,"play":6,"finish":2},{"id":"ne:1216655965","title":"三侠五义|白眉大侠前传&徐良|武侠经典","author":"华音传媒","pic":"https://p1.music.126.net/6lBbeP7rrEnkrQTzEKcXyQ==/109951170194328763.jpg","tracks":298,"play":290,"finish":0},{"id":"ne:988770859","title":"三侠五义","author":"儿童听书","pic":"https://p1.music.126.net/fY1dDKYAa-Bpq_gH2sMNIQ==/109951168590875402.jpg","tracks":120,"play":110,"finish":0},{"id":"ne:527639718","title":"三国演义","author":"华音传媒","pic":"https://p1.music.126.net/HhNqYQEPrt-UhYTb-Argtg==/109951167986008163.jpg","tracks":275,"play":74306,"finish":0},{"id":"ne:1484819038","title":"三侠五义|有声精品","author":"呱呱有声","pic":"https://p1.music.126.net/PcF0g8aRaKjJPvzYu8tkqQ==/109951172560199679.jpg","tracks":322,"play":22,"finish":0},{"id":"ne:977258837","title":"三侠五义","author":"北方文艺出版社","pic":"https://p1.music.126.net/oEJZaPsGGfknvS9H8daYBg==/109951167551228988.jpg","tracks":317,"play":331,"finish":0},{"id":"ne:1486110026","title":"三侠五义，开局反派小王爷","author":"云廷剧社","pic":"https://p1.music.126.net/xEOyy-_YUIvMJpP04zCPYQ==/109951172660121571.jpg","tracks":285,"play":8,"finish":0},{"id":"ne:333954201","title":"三侠剑","author":"话匣子听书18","pic":"https://p1.music.126.net/yFs6r20146W8HQTu1KCbBg==/1419469517696277.jpg","tracks":20,"play":1014,"finish":0},{"id":"ne:1211068540","title":"三国演义","author":"说书人臧汝德","pic":"https://p1.music.126.net/ABYh-rNtEOs7ZxQY0V80Ag==/109951169848762157.jpg","tracks":659,"play":705,"finish":0},{"id":"ne:996027526","title":"三国不演义","author":"读客熊猫君官方","pic":"https://p1.music.126.net/ZPia4C7PnhSFx0Gh9gJ6Zw==/109951169012343123.jpg","tracks":253,"play":1263,"finish":0},{"id":"ne:526206587","title":"三国演义","author":"岳麓书社","pic":"https://p1.music.126.net/CG-1kzN8PQuKsHUMii1NNQ==/109951163063806362.jpg","tracks":121,"play":4657,"finish":0},{"id":"ne:1228059646","title":"三侠五义|精品","author":"北方文艺出版社","pic":"https://p1.music.126.net/nCE7ptaOvtrBshm0Nvc0Tw==/109951171536080764.jpg","tracks":218,"play":20,"finish":0},{"id":"ne:1494003988","title":"三国演义","author":"Zephyr-ZX","pic":"https://p2.music.126.net/gHsqkhXzaM7Whd-CsXLYZg==/109951173448511473.jpg","tracks":360,"play":112,"finish":0},{"id":"ne:984147196","title":"三国演义","author":"用户8187819663","pic":"https://p2.music.126.net/LZdlnLVW-6GW8f6sIpNp7A==/109951165385453617.jpg","tracks":36,"play":55,"finish":0},{"id":"ne:963105339","title":"三国演义","author":"为了追寻的快乐","pic":"https://p2.music.126.net/ynhlpfslq2zHhNfjBXgpmA==/5989039836829725.jpg","tracks":68,"play":116,"finish":0},{"id":"ne:1004192704","title":"三国演义","author":"是阿布塔呀","pic":"https://p2.music.126.net/mdAvB52qhjjihkNLNWlUAA==/109951169567449718.jpg","tracks":52,"play":255,"finish":0},{"id":"ne:959000041","title":"三侠五义","author":"马老师滴真皮沙发","pic":"https://p2.music.126.net/Z5NbkBSekYsck0xJxGcGVw==/109951167133968467.jpg","tracks":11,"play":95,"finish":0},{"id":"ne:349422383","title":"三侠五义","author":"MissingUlyn","pic":"https://p2.music.126.net/ggdACUK6rf6EiPSo9Fq8eA==/18568552371722682.jpg","tracks":28,"play":640,"finish":0},{"id":"ne:1212026636","title":"三侠五义","author":"夏諾夫鴿羅得","pic":"https://p2.music.126.net/3T-K1b86vqQGwq8eY10xhg==/109951169900768840.jpg","tracks":130,"play":0,"finish":0},{"id":"ne:957644709","title":"三侠五义","author":"魂消香断有谁怜","pic":"https://p2.music.126.net/AIxBFDrQxbvY6N_sSm_jHg==/109951164715597321.jpg","tracks":2,"play":1,"finish":0},{"id":"ne:791853482","title":"《三侠五义》","author":"水青1g","pic":"https://p2.music.126.net/2jWZei4Cw3g0nav-4mUaQg==/109951163569874850.jpg","tracks":2,"play":155,"finish":0},{"id":"ne:1002835423","title":"细说《三侠五义》包公案包拯龙图公案","author":"龙门风物","pic":"https://p2.music.126.net/rW55BF83dyGGJxTSQ9Fpqw==/109951169454058062.jpg","tracks":193,"play":22,"finish":0},{"id":"ne:796977784","title":"三侠五义026","author":"飞天玉虎_7avw","pic":"https://p2.music.126.net/cs3nZVEwLDqh0YkpnPDLxQ==/109951166084176160.jpg","tracks":9,"play":0,"finish":0},{"id":"ne:988826300","title":"小五义","author":"儿童听书","pic":"https://p2.music.126.net/kdSpslZF1IXHpvPnT1T-2g==/109951168575884412.jpg","tracks":124,"play":55,"finish":0},{"id":"ne:986346426","title":"侠义道","author":"Autism_wx","pic":"https://p2.music.126.net/6qDcBxRj0Z6zoJGDFjcwlQ==/109951168438339663.jpg","tracks":29,"play":83,"finish":0},{"id":"ne:796824026","title":"三国演义配乐（史上最全）","author":"赢大侠","pic":"https://p2.music.126.net/7mbe1buCTafLZcSbKC1wCA==/109951168553084847.jpg","tracks":242,"play":291,"finish":0},{"id":"ne:333954186","title":"七剑十三侠","author":"话匣子听书16","pic":"https://p2.music.126.net/uzRT9qe73vScbeHZmgC2fg==/1400777819942270.jpg","tracks":252,"play":522,"finish":0},{"id":"ne:1211467774","title":"白话三国演义","author":"联合读创FM","pic":"https://p2.music.126.net/LWGrgnUjiVJ2KWwJkCsm6w==/109951169865774488.jpg","tracks":123,"play":2369,"finish":0}],"岳飞传":[{"id":"ne:526203596","title":"水浒传","author":"岳麓书社","pic":"https://p1.music.126.net/ItDdVnnMokcP5VXGE6gnag==/109951167848007492.jpg","tracks":121,"play":5799,"finish":2},{"id":"ne:990883580","title":"岳云鹏相声合集","author":"忧郁的悟空仔","pic":"https://p1.music.126.net/Sy_MsJjMCCDDx4Mo9S6zLw==/109951168673979511.jpg","tracks":30,"play":10399,"finish":2},{"id":"ne:984407420","title":"水浒传 | 名著经典","author":"亿听传媒","pic":"https://p1.music.126.net/kXdv5bW7MVa4N0zgXKVVtA==/109951168193480623.jpg","tracks":192,"play":2386,"finish":2},{"id":"ne:981461402","title":"水浒传｜精品有声","author":"有声书频道","pic":"https://p1.music.126.net/NpAciXuV5a_8ucYyE43FCA==/109951167917130986.jpg","tracks":281,"play":756,"finish":2},{"id":"ne:1228059549","title":"岳飞传|精品","author":"北方文艺出版社","pic":"https://p1.music.126.net/tGA0wNNOrBn9CO7Hzh6Ujg==/109951171536079730.jpg","tracks":23,"play":55,"finish":0},{"id":"ne:1228059629","title":"岳飞传（岳飞的血与泪）","author":"北方文艺出版社","pic":"https://p1.music.126.net/1Wlpo5JE5chW8WkOFoJSiQ==/109951171536078917.jpg","tracks":71,"play":27,"finish":0},{"id":"ne:1216655975","title":"岳飞传｜李庆丰文化评书","author":"华音传媒","pic":"https://p1.music.126.net/60YbChrNha_9DjmnG747Ig==/109951170194326821.jpg","tracks":162,"play":285,"finish":0},{"id":"ne:1221463806","title":"岳飞全传","author":"鹤乡文化书场","pic":"https://p1.music.126.net/ItUWCnR9GIpPrnPViVBuaQ==/109951170595754817.jpg","tracks":440,"play":172,"finish":0},{"id":"ne:980142089","title":"岳飞","author":"有声派","pic":"https://p1.music.126.net/iFrbo01H7h5gGM6sPL52rg==/109951167796947001.jpg","tracks":43,"play":45,"finish":0},{"id":"ne:1501452984","title":"岳飞传|清嫣说唱评书|英雄传奇|华音剧社","author":"华音传媒","pic":"https://p1.music.126.net/x7Tj1jFTrry3ymD2mgzaVg==/109951174224731978.jpg","tracks":64,"play":3,"finish":0},{"id":"ne:796279625","title":"岳飞传 | 宋健诚","author":"宋健诚","pic":"https://p1.music.126.net/_hNC-hcPeIkhCDdRGGoYow==/109951165543210843.jpg","tracks":98,"play":723,"finish":0},{"id":"ne:988835914","title":"说岳全传","author":"儿童听书","pic":"https://p1.music.126.net/GKpwUfg-5ybpOXrvNKSzbA==/109951168593169592.jpg","tracks":80,"play":107,"finish":0},{"id":"ne:976455410","title":"说岳全传","author":"卡尔博学","pic":"https://p1.music.126.net/eNmeWKs88ruRS_RDroZXvQ==/109951167434117398.jpg","tracks":81,"play":100,"finish":0},{"id":"ne:1498994993","title":"岳飞传","author":"牛斗-human","pic":"https://p1.music.126.net/0MHLOTtW_Ziasj1ESRV0lA==/109951173981140781.jpg","tracks":101,"play":1,"finish":0},{"id":"ne:1000884303","title":"《岳飞传》（推荐）","author":"龙门风物","pic":"https://p1.music.126.net/H0uuZkb6LmEyajbHxGmF9w==/109951169353934740.jpg","tracks":30,"play":15,"finish":0},{"id":"ne:982791391","title":"岳飞传丨还珠楼主著","author":"晨蒙故事会","pic":"https://p1.music.126.net/8dMpKBEC4chS2g35f1M7Pg==/109951168053883369.jpg","tracks":100,"play":44,"finish":0},{"id":"ne:995301575","title":"岳云鹏","author":"窝削惹","pic":"https://p1.music.126.net/Ci8tVvd37sCJU2rXuxeUFw==/109951168963232558.jpg","tracks":128,"play":5196,"finish":0},{"id":"ne:1211030547","title":"水浒传","author":"说书人臧汝德","pic":"https://p1.music.126.net/lc6v8I1_QjqxNbTc1zPp2w==/109951169848750435.jpg","tracks":446,"play":844,"finish":0},{"id":"ne:959571285","title":"岳云鹏孙越相声入睡集","author":"挖鼻噶的熊","pic":"https://p1.music.126.net/6tKZNxGU-Hg3WE6i5ZQ83Q==/109951167406085037.jpg","tracks":349,"play":8463,"finish":0},{"id":"ne:1221463808","title":"苏东坡传","author":"鹤乡文化书场","pic":"https://p1.music.126.net/tGMToZqbOlUWl2g1oXK7WA==/109951170595747996.jpg","tracks":202,"play":411,"finish":0},{"id":"ne:1484819032","title":"水浒传|有声书精品","author":"呱呱有声","pic":"https://p1.music.126.net/sC387RmCmg-q0mbcS0e0HA==/109951172560199197.jpg","tracks":523,"play":111,"finish":0},{"id":"ne:984407421","title":"说岳全传 | 名著经典","author":"亿听传媒","pic":"https://p1.music.126.net/6nU0YdeTpzF2NdSstiCgOQ==/109951168193478653.jpg","tracks":80,"play":103,"finish":0},{"id":"ne:963397297","title":"Seinfeld宋飞正传美剧原声","author":"Jaesye","pic":"https://p1.music.126.net/wa63Cg1dhXO9iDFdi8FUbQ==/109951174260171053.jpg","tracks":168,"play":246,"finish":0},{"id":"ne:1228059636","title":"水浒传|有声精品","author":"北方文艺出版社","pic":"https://p1.music.126.net/VUPn3Nd0aT7yQnvpc1gIGA==/109951171536077471.jpg","tracks":279,"play":43,"finish":0},{"id":"ne:993148504","title":"揭开真实历史背后的岳飞北伐","author":"樘司徒","pic":"https://p1.music.126.net/epymTwKXFBG5hPNXjkrrOQ==/109951168824372638.jpg","tracks":4,"play":423,"finish":0},{"id":"ne:979397823","title":"岳云鹏孙越相声","author":"鱼酱呀-","pic":"https://p1.music.126.net/QJZBn4g_humtj0_mpCvOvg==/109951167740633794.jpg","tracks":26,"play":105,"finish":0},{"id":"ne:1494346987","title":"水浒传","author":"Zephyr-ZX","pic":"https://p1.music.126.net/Q2NiVyXm6ivKRD8FwUpjZg==/109951173453029488.jpg","tracks":48,"play":45,"finish":0},{"id":"ne:980161773","title":"岳云鹏高清相声精选（持续更新）","author":"夜空中最亮的星星糖","pic":"https://p1.music.126.net/VHAJz50Q_vnQRledw8WkLg==/109951167788533510.jpg","tracks":165,"play":6101,"finish":1}],"大明英烈":[{"id":"ne:1221463835","title":"大明全史","author":"鹤乡文化书场","pic":"https://p2.music.126.net/99u9uwS3YT8GkVwLP6-kvg==/109951170595761615.jpg","tracks":100,"play":348,"finish":0},{"id":"ne:1215847499","title":"大明权臣","author":"陪你悦读多人剧","pic":"https://p2.music.126.net/c6KrehcGSB0emlfAKu7JZw==/109951170165843994.jpg","tracks":2366,"play":80,"finish":0},{"id":"ne:982989211","title":"大明王朝","author":"煎饼果子我好爱","pic":"https://p2.music.126.net/6rjNZG1iXyG9y85LRmS9hA==/109951168103003467.jpg","tracks":151,"play":131,"finish":0},{"id":"ne:1489597048","title":"大明王朝","author":"凤鸣工作室","pic":"https://p2.music.126.net/uJsQ0F8TH4zxrTCUoHJc5Q==/109951173060100639.jpg","tracks":330,"play":46,"finish":0},{"id":"ne:963898165","title":"大明春色","author":"瓜子听书","pic":"https://p2.music.126.net/P8HR1BxosYG--y9M4qATAw==/109951166152259705.jpg","tracks":865,"play":106,"finish":0},{"id":"ne:1218108517","title":"大明风华","author":"一路向远方L","pic":"https://p2.music.126.net/ZgTVRsewZCh2fyEueFzW6g==/109951170312486561.jpg","tracks":52,"play":26,"finish":0},{"id":"ne:968907706","title":"大明劫","author":"用户名被清除","pic":"https://p2.music.126.net/WAipXFk6p6iL9TD2jUB7aA==/109951166618130742.jpg","tracks":3,"play":75,"finish":0},{"id":"ne:1209966584","title":"大明皇太孙","author":"奇创有声","pic":"https://p2.music.126.net/ttB4fKQXeOI4DLZnVx1v0g==/109951169793610666.jpg","tracks":113,"play":51,"finish":0},{"id":"ne:1499562010","title":"北大英烈","author":"北京大学","pic":"https://p2.music.126.net/Avmj0aRNGwrT46e0Vk66GA==/109951174005454104.jpg","tracks":50,"play":35,"finish":0},{"id":"ne:1484892087","title":"大明朱高煦","author":"阅文听书","pic":"https://p1.music.126.net/88BcD8SRHxc_x0Eh1GTMLA==/109951172613479420.jpg","tracks":21,"play":33,"finish":0},{"id":"ne:1487874018","title":"大明朱标","author":"鹤乡文化书场","pic":"https://p1.music.126.net/sOdD9W09kEkpQektL6Pcmw==/109951172899638623.jpg","tracks":1071,"play":6,"finish":0},{"id":"ne:969924434","title":"大明狂婿","author":"雁栖鸣工作室","pic":"https://p1.music.126.net/lxKu_sGy6tLfIWdEvM-lkg==/109951166768504049.jpg","tracks":1021,"play":54,"finish":0},{"id":"ne:975847529","title":"大明海枭","author":"用户1654851781","pic":"https://p1.music.126.net/IOcPz4GPPesTL56dWnWJtw==/109951167407437713.jpg","tracks":15,"play":29,"finish":0},{"id":"ne:1004289495","title":"大明社稷王","author":"阅友有声","pic":"https://p1.music.126.net/oT2GWMPDE2DuQ2sWu-bHbA==/109951169545654048.jpg","tracks":137,"play":14,"finish":0},{"id":"ne:964220831","title":"大明恶贼","author":"雁栖鸣工作室","pic":"https://p1.music.126.net/KUc_0LueM8Y9G7y0UmpOww==/109951166180320372.jpg","tracks":205,"play":121,"finish":0},{"id":"ne:993140251","title":"大明奇冤","author":"小春的羊","pic":"https://p1.music.126.net/F4g3_CuIBhZppAKKM_f4iQ==/109951168814176065.jpg","tracks":34,"play":16,"finish":0},{"id":"ne:1226007488","title":"大明法医","author":"呱呱有声","pic":"https://p1.music.126.net/aT7aUm8wJUBEOTLXz4U8zw==/109951171354681785.jpg","tracks":436,"play":19,"finish":0},{"id":"ne:962612715","title":"大明江山图","author":"爱听剧场","pic":"https://p1.music.126.net/324HISgfxOhctQG7OSppMg==/109951166046174396.jpg","tracks":50,"play":99,"finish":0},{"id":"ne:976484478","title":"大明皇族","author":"优声传媒工作室","pic":"https://p1.music.126.net/jo7m5VjaVZA1ztfrwQ6rDA==/109951167450103377.jpg","tracks":50,"play":55,"finish":0},{"id":"ne:962601696","title":"大明诏","author":"爱听剧场","pic":"https://p1.music.126.net/Ij8wWYhHvqg-zFV3hviIkw==/109951166046195273.jpg","tracks":67,"play":36,"finish":0},{"id":"ne:987283566","title":"大明武夫|穿越历史|热血军事|多人有声剧","author":"且听芸声工作室","pic":"https://p1.music.126.net/WocJE0jqESfD3bHN1dk9pA==/109951168615995740.jpg","tracks":2762,"play":4353,"finish":0},{"id":"ne:994029568","title":"《大明风华》","author":"你在看孤独的风景zzZ","pic":"https://p1.music.126.net/QpCEqNhDQeapLUPNpoTcyw==/109951168918313955.jpg","tracks":66,"play":532,"finish":0},{"id":"ne:1003267353","title":"大明王朝1566","author":"霹雳之天机","pic":"https://p1.music.126.net/pNNhPo6iVE6dxMJtnfLqPw==/109951169487730879.jpg","tracks":46,"play":209,"finish":0},{"id":"ne:981362728","title":"大明是个什么朝|明朝那些事","author":"水白头","pic":"https://p1.music.126.net/VPO7jgtTdfXICWiK4VpwLA==/109951167911817391.jpg","tracks":170,"play":3421,"finish":0},{"id":"ne:1232523505","title":"大明：大孙朱雄英，老朱扶我春庭雪|权谋","author":"一路听天下听听","pic":"https://p1.music.126.net/OagBstNgRybCAcBBNbRcXQ==/109951172181998703.jpg","tracks":1007,"play":68,"finish":0},{"id":"ne:1485754994","title":"家侄崇祯，打造大明日不落丨历史权谋丨救国","author":"酷匠听书","pic":"https://p1.music.126.net/tH8sOY3C7RLlEFRUYRNusQ==/109951172621669151.jpg","tracks":1986,"play":109,"finish":0},{"id":"ne:1487996999","title":"崇祯重启大明","author":"鹤乡文化书场","pic":"https://p1.music.126.net/x-z-gewOpWOZWCSlpASRKw==/109951173496681629.jpg","tracks":1875,"play":32,"finish":0},{"id":"ne:981519359","title":"大明狠人朱棣","author":"有声书频道","pic":"https://p1.music.126.net/QQxuCS-uexdKNIG3IENQSw==/109951167915345110.jpg","tracks":73,"play":115,"finish":0}],"呼家将":[{"id":"ne:1228059542","title":"杨家将全传","author":"北方文艺出版社","pic":"https://p2.music.126.net/U-vfsVrTMSE6-dy_byk7pA==/109951171536084579.jpg","tracks":107,"play":104,"finish":2},{"id":"ne:795021946","title":"评书杨家将","author":"丁振宝","pic":"https://p2.music.126.net/93sZANVi38Zdurij3b42OA==/109951165231203300.jpg","tracks":3,"play":59,"finish":2},{"id":"ne:1483649998","title":"杨家将全传|忠君爱国|邵荣军评书","author":"华音传媒","pic":"https://p2.music.126.net/e3iLqXyn5IgNapXl30m-7w==/109951172449637712.jpg","tracks":107,"play":16,"finish":2},{"id":"ne:971999406","title":"呼家将01","author":"这是随便起的一个名字","pic":"https://p2.music.126.net/1BsSN-fraKqkZTsgBgTt9g==/109951164017159699.jpg","tracks":1,"play":1,"finish":0},{"id":"ne:976455418","title":"杨家将","author":"卡尔博学","pic":"https://p2.music.126.net/M79mYsOOOZe1-VVyECL28w==/109951167434121806.jpg","tracks":120,"play":123,"finish":0},{"id":"ne:995216387","title":"杨家将","author":"烟花与笙歌","pic":"https://p2.music.126.net/VxIAwW7ADyKI_qCdEk68ig==/109951168933316096.jpg","tracks":258,"play":122,"finish":0},{"id":"ne:333954207","title":"罗家将","author":"话匣子听书18","pic":"https://p2.music.126.net/v2u9W3LaHDEEVNUpj2piFw==/1421668540924640.jpg","tracks":10,"play":48,"finish":0},{"id":"ne:1216655967","title":"隋唐演义|薛刚反唐|薛家将|经典评书","author":"华音传媒","pic":"https://p2.music.126.net/vmr8eNVr3B-Qp0rOhzlKEg==/109951170194331115.jpg","tracks":558,"play":1911,"finish":0},{"id":"ne:1485838070","title":"大宋五虎将|杨家将外传|经典|李庆丰评书","author":"华音传媒","pic":"https://p2.music.126.net/PV8FqbRG41LiwD2cXDTiZw==/109951172645510522.jpg","tracks":284,"play":68,"finish":0},{"id":"ne:971516273","title":"将军请接嫁","author":"博易听书","pic":"https://p2.music.126.net/qUNMPohthGNNYSwH5xUVIQ==/109951167783296071.jpg","tracks":356,"play":1122,"finish":0},{"id":"ne:980365263","title":"回家","author":"匠声听书","pic":"https://p2.music.126.net/fnNZauFFh4UX_Cm4xhllnw==/109951167805979287.jpg","tracks":45,"play":69,"finish":0},{"id":"ne:1228019560","title":"杨家将|精品有声","author":"北方文艺出版社","pic":"https://p2.music.126.net/74aCZz0QZEOcTBDDiKN2iA==/109951171535795770.jpg","tracks":34,"play":47,"finish":0},{"id":"ne:2240020","title":"杨家将粤语评书","author":"听粤语666","pic":"https://p2.music.126.net/fK3qdAPMrMXAZxkVXWKpcg==/2899412164986772.jpg","tracks":138,"play":508,"finish":0},{"id":"ne:1000059266","title":"历代名将","author":"海角冰河","pic":"https://p2.music.126.net/mzQDT0hwixMSv-5fYPjbEA==/109951169300317234.jpg","tracks":80,"play":90,"finish":0},{"id":"ne:793083575","title":"一家电台","author":"hcflying","pic":"https://p2.music.126.net/C-zHDiyiTGtrdiEgFQYjGA==/109951164006747284.jpg","tracks":18,"play":320,"finish":0},{"id":"ne:1224067354","title":"四合院：家父镇国大将，全院破防","author":"飞卢听书","pic":"https://p2.music.126.net/FHBbcA4nQ2Ck9KVm4nE21w==/109951170974087792.jpg","tracks":1020,"play":51,"finish":0},{"id":"ne:1228025718","title":"薛家将|李庆丰讲述薛家英勇传奇","author":"华音传媒","pic":"https://p2.music.126.net/XM692mgvudKFJGPWVKRGMw==/109951171706026959.jpg","tracks":192,"play":75,"finish":0},{"id":"ne:999639304","title":"将军家的丫头","author":"一路听天下听听","pic":"https://p2.music.126.net/RXd6tzaN5pJPXr4nhV6LFA==/109951169295114083.jpg","tracks":387,"play":46,"finish":0},{"id":"ne:1485838069","title":"神话杨家将|杨家将正传|大破天门阵|传奇|李庆丰评书","author":"华音传媒","pic":"https://p2.music.126.net/O9MiLLi8k9f3MJCqdJH1uQ==/109951172645501411.jpg","tracks":421,"play":62,"finish":0},{"id":"ne:1211396966","title":"将军令","author":"BooJack","pic":"https://p2.music.126.net/6pRkLeXQZP4NbMJeE9szLA==/109951169874341604.jpg","tracks":1,"play":214,"finish":0},{"id":"ne:966540305","title":"将进酒","author":"猫小妖六六","pic":"https://p2.music.126.net/nhK42KdxoGRyA2_e1zDB0w==/109951166480797253.jpg","tracks":22,"play":49,"finish":0},{"id":"ne:332082077","title":"败将","author":"被爱也会流眼泪","pic":"https://p2.music.126.net/i4FNEZ0v3BOWZ2KeS1THkw==/109951165948155527.jpg","tracks":109,"play":45,"finish":0},{"id":"ne:996773305","title":"将军家的彪悍小娘子","author":"博易听书","pic":"https://p2.music.126.net/RjQYOkSJoY_p8HQnDdm5_g==/109951169058763754.jpg","tracks":705,"play":56,"finish":0},{"id":"ne:1221463836","title":"名将传：古代名将和军事家的人生传奇","author":"鹤乡文化书场","pic":"https://p2.music.126.net/GkZ10i1OeOvM_IyXQk1bXA==/109951170595762571.jpg","tracks":281,"play":26,"finish":0},{"id":"ne:1225324535","title":"《天将雄师》电影原声带","author":"HIFILIB","pic":"https://p1.music.126.net/LIKCtCYaF5pCwm-nfFh0uQ==/109951171288364749.jpg","tracks":18,"play":11,"finish":0},{"id":"ne:5901002","title":"将夜","author":"落跑薯条","pic":"https://p1.music.126.net/DkbZ-jfl00E5Ij0pyspTZw==/3305131955224545.jpg","tracks":9,"play":476,"finish":0},{"id":"ne:979058337","title":"冷面将军：娘子喊你回家种田","author":"竹石文化","pic":"https://p1.music.126.net/4CA9qeW1xppez48WmnAzCQ==/109951167704456913.jpg","tracks":428,"play":14,"finish":0},{"id":"ne:994035590","title":"于魁智【杨家将·失空斩·伍子胥】全部唱段","author":"粉墙花影","pic":"https://p1.music.126.net/-XghwJT3bwdXKd9VrL28mA==/109951168880386343.jpg","tracks":52,"play":21,"finish":0},{"id":"ne:992054303","title":"将进酒","author":"Absinthe_diamond","pic":"https://p1.music.126.net/3UAf2kit5PLlb-ENEkhwSg==/109951170941966718.jpg","tracks":4,"play":22,"finish":0}],"封神演义":[{"id":"ne:1493032044","title":"米小圈水浒传济公笑传封神演义西游记哪吒传","author":"枕边童书馆","pic":"https://p2.music.126.net/IVkr2xNyDuwJrZ9YFSjVqw==/109951169253884848.jpg","tracks":474,"play":694,"finish":2},{"id":"ne:526516690","title":"封神演义 原著播读","author":"水青1g","pic":"https://p2.music.126.net/557B75PFWbAo75YlGdbhfA==/109951163098398923.jpg","tracks":206,"play":2981,"finish":2},{"id":"ne:993663251","title":"白话封神演义|多人有声剧","author":"失控剧场","pic":"https://p2.music.126.net/fExTc0RMuZlwI23p6JzTpA==/109951168845065363.jpg","tracks":277,"play":543,"finish":2},{"id":"ne:1001582236","title":"《封神演义》封神榜姜子牙哪吒二郎神妲己","author":"龙门风物","pic":"https://p2.music.126.net/oMlLWl11xyTAvcP6hGYaog==/109951169392331486.jpg","tracks":366,"play":262,"finish":2},{"id":"ne:333954166","title":"《封神演义》","author":"话匣子听书14","pic":"https://p2.music.126.net/sjKA66BtqfGLmakmPFKCwQ==/1394180750280228.jpg","tracks":160,"play":1348,"finish":2},{"id":"ne:1228502626","title":"封神演义·儿童趣听版","author":"西红柿有声","pic":"https://p1.music.126.net/ne9UXmGHV9MQ2LExHEsAfg==/109951171896991358.jpg","tracks":250,"play":1485,"finish":0},{"id":"ne:527674594","title":"封神演义","author":"华音传媒","pic":"https://p2.music.126.net/jPVpxTfqrWJkdQyp-RKjSw==/109951163462185855.jpg","tracks":213,"play":5214,"finish":0},{"id":"ne:1208215547","title":"哪吒之魔童乱世·封神演义|狮子老爸","author":"狮子老爸讲故事","pic":"https://p2.music.126.net/AWTB431nBgZl65454GeG1Q==/109951170092425629.jpg","tracks":306,"play":3430,"finish":0},{"id":"ne:1487887025","title":"封神榜|封神演义|恐龙叔叔爆笑神话故事","author":"恐龙叔叔讲故事","pic":"https://p2.music.126.net/Ifw-2pCvKZz-YHCm4ZG6rA==/109951172908719787.jpg","tracks":156,"play":98,"finish":0},{"id":"ne:1228502622","title":"封神演义少儿版｜哪吒闹海｜小熊爸爸讲故事","author":"晚安宝贝-甜梦安安","pic":"https://p2.music.126.net/hFO1LQM4yxll6FwGdtYBfA==/109951171896994801.jpg","tracks":56,"play":779,"finish":0},{"id":"ne:1223618541","title":"封神演义（少儿版）|爆笑多人有声剧|封神榜","author":"小耳朵亲子故事","pic":"https://p2.music.126.net/z2JdeeeheJbfrioVVZ3XBw==/109951170828044869.jpg","tracks":320,"play":407,"finish":0},{"id":"ne:1211752977","title":"封神演义|精品有声书","author":"墨点畅听","pic":"https://p2.music.126.net/SO3Vysk4bNDXHT_oqfEprQ==/109951169892286863.jpg","tracks":27,"play":1136,"finish":0},{"id":"ne:970727042","title":"女流说书——封神演义","author":"女流","pic":"https://p2.music.126.net/_KoUo_Og7KyqvmOnOl4abQ==/109951166940888599.jpg","tracks":21,"play":4899,"finish":0},{"id":"ne:1220761523","title":"（免费试听版）封神演义|哪吒闹海|神话故事","author":"小耳朵亲子故事","pic":"https://p2.music.126.net/JJZ3uDWJbhrPndcX9330IA==/109951170522002603.jpg","tracks":18,"play":572,"finish":0},{"id":"ne:1221463843","title":"封神演义多人有声剧","author":"鹤乡文化书场","pic":"https://p2.music.126.net/TzK5HSeGQ32trgrNUXrGuA==/109951170595758743.jpg","tracks":267,"play":99,"finish":0},{"id":"ne:1218154622","title":"封神演义","author":"说书人臧汝德","pic":"https://p2.music.126.net/hbABinzNQYSsdjE53_FFEw==/109951170323284816.jpg","tracks":157,"play":95,"finish":0},{"id":"ne:1494248034","title":"封神演义","author":"Zephyr-ZX","pic":"https://p2.music.126.net/MDxOI3K3nMieYpruJgI-Hw==/109951173476240642.jpg","tracks":138,"play":165,"finish":0},{"id":"ne:976369928","title":"封神演义【Carbook】","author":"卡尔博学","pic":"https://p2.music.126.net/CGziHoOeCDrqPGBg7MfZfA==/109951167434151025.jpg","tracks":81,"play":182,"finish":0},{"id":"ne:1221407615","title":"哪吒|电影外的传奇|封神演义&封神榜精华|李庆丰文化评书","author":"华音传媒","pic":"https://p2.music.126.net/1y73X7Nmeon-Ngra6lCjnw==/109951170566511941.jpg","tracks":169,"play":39,"finish":0},{"id":"ne:971230492","title":"封神演义原文演播-晨蒙先生演播 许仲琳著","author":"晨蒙故事会","pic":"https://p2.music.126.net/GKaeQEjsCM6SWkglZfB9Lg==/109951167786467527.jpg","tracks":361,"play":122,"finish":0},{"id":"ne:1491980049","title":"儿童版《武王伐纣外史》| 封神演义","author":"格子酱讲绘本","pic":"https://p2.music.126.net/Ua2S7OcVlYhKK0ZGGms0pg==/109951173282663110.jpg","tracks":28,"play":87,"finish":0},{"id":"ne:793173459","title":"封神演义_女流","author":"耳日阳","pic":"https://p2.music.126.net/i9VBc9_CsFbcehsYXYuXag==/109951164067885171.jpg","tracks":125,"play":1936,"finish":0},{"id":"ne:1232468542","title":"封神演义前传｜原创评书｜上古洪荒｜张观澜","author":"说评书的张观澜","pic":"https://p2.music.126.net/j3mEQXTiRSfjLqrUj0oG8A==/109951172197385757.jpg","tracks":308,"play":37,"finish":0},{"id":"ne:1002572422","title":"封神演义爱藏版","author":"闪光男爵","pic":"https://p2.music.126.net/F5xZggxyF0q2Lx5W7v4iHQ==/109951169437842500.jpg","tracks":20,"play":40,"finish":0},{"id":"ne:1497738987","title":"封神演义120讲：神仙打架·争的是人间权力","author":"吉生学堂","pic":"https://p2.music.126.net/_9VKC4X00L0uUz1ew8VkNw==/109951173831354712.jpg","tracks":157,"play":3,"finish":0},{"id":"ne:1228059643","title":"封神演义|精品","author":"北方文艺出版社","pic":"https://p2.music.126.net/h7FqGZJ_CfEQYQjmDJml5Q==/109951171536088092.jpg","tracks":189,"play":7,"finish":0},{"id":"ne:1210037542","title":"《武庚纪》原著动漫解读","author":"大灰狼解读","pic":"https://p2.music.126.net/7ohHjgGuIV1xR8ttvDJ88A==/109951169796879539.jpg","tracks":7,"play":13,"finish":0}],"说岳全传":[{"id":"ne:1228059542","title":"杨家将全传","author":"北方文艺出版社","pic":"https://p1.music.126.net/U-vfsVrTMSE6-dy_byk7pA==/109951171536084579.jpg","tracks":107,"play":104,"finish":2},{"id":"ne:990883580","title":"岳云鹏相声合集","author":"忧郁的悟空仔","pic":"https://p1.music.126.net/Sy_MsJjMCCDDx4Mo9S6zLw==/109951168673979511.jpg","tracks":30,"play":10399,"finish":2},{"id":"ne:1003243373","title":"大话西游记原著全本 | 老岳雷子沉浸式演说","author":"复古宇航员FM","pic":"https://p1.music.126.net/Wru8cCZgnpDc9s-uNettsw==/109951169486552854.jpg","tracks":208,"play":1890,"finish":2},{"id":"ne:988835914","title":"说岳全传","author":"儿童听书","pic":"https://p2.music.126.net/GKpwUfg-5ybpOXrvNKSzbA==/109951168593169592.jpg","tracks":80,"play":107,"finish":0},{"id":"ne:984407421","title":"说岳全传 | 名著经典","author":"亿听传媒","pic":"https://p1.music.126.net/6nU0YdeTpzF2NdSstiCgOQ==/109951168193478653.jpg","tracks":80,"play":103,"finish":0},{"id":"ne:1211467753","title":"蒋介石全传","author":"联合读创FM","pic":"https://p1.music.126.net/8p6OcnvqNKlrWo-8yGsjbQ==/109951169865776855.jpg","tracks":219,"play":724,"finish":0},{"id":"ne:976455410","title":"说岳全传","author":"卡尔博学","pic":"https://p1.music.126.net/eNmeWKs88ruRS_RDroZXvQ==/109951167434117398.jpg","tracks":81,"play":100,"finish":0},{"id":"ne:1211467764","title":"张作霖全传","author":"联合读创FM","pic":"https://p1.music.126.net/lluAPJ1Swe4uM9WaCiaz4Q==/109951169865784147.jpg","tracks":153,"play":610,"finish":0},{"id":"ne:1211467763","title":"张学良全传","author":"联合读创FM","pic":"https://p1.music.126.net/5BufVaDAsLDjEbd79id6sg==/109951169865784655.jpg","tracks":167,"play":347,"finish":0},{"id":"ne:1221463806","title":"岳飞全传","author":"鹤乡文化书场","pic":"https://p1.music.126.net/ItUWCnR9GIpPrnPViVBuaQ==/109951170595754817.jpg","tracks":440,"play":172,"finish":0},{"id":"ne:1480155036","title":"曾国藩全传","author":"广东人民出版社有声书","pic":"https://p1.music.126.net/hnB7FUPKvRvXpXOxG9Alqw==/109951172236869047.jpg","tracks":138,"play":291,"finish":0},{"id":"ne:1211467758","title":"孙中山全传","author":"联合读创FM","pic":"https://p1.music.126.net/AoWM2O9m69YeEW9ML-lF_Q==/109951169865779326.jpg","tracks":161,"play":135,"finish":0},{"id":"ne:1483217031","title":"李鸿章全传","author":"广东人民出版社有声书","pic":"https://p1.music.126.net/DPCR5DHqrKrEN85rfY_P5g==/109951172406405685.jpg","tracks":148,"play":48,"finish":0},{"id":"ne:1211467750","title":"戴笠全传","author":"联合读创FM","pic":"https://p1.music.126.net/scKIIE8AsFolDob8QFJS1A==/109951169865780246.jpg","tracks":192,"play":40,"finish":0},{"id":"ne:1211467761","title":"袁世凯全传","author":"联合读创FM","pic":"https://p1.music.126.net/bZs3r6KBPRAmvHATLDP3DQ==/109951169865782689.jpg","tracks":189,"play":55,"finish":0},{"id":"ne:988781922","title":"济公全传","author":"儿童听书","pic":"https://p1.music.126.net/OKW6fd1fAZlYW1-Yz18_tw==/109951168593073780.jpg","tracks":244,"play":74,"finish":0},{"id":"ne:1211467755","title":"毛人凤全传","author":"联合读创FM","pic":"https://p1.music.126.net/tVdpbJ5SaGk230ogzIjdvA==/109951169865777342.jpg","tracks":176,"play":25,"finish":0},{"id":"ne:1211467760","title":"阎锡山全传","author":"联合读创FM","pic":"https://p1.music.126.net/DIZSDpvFhVtco4Ik7LhwxQ==/109951169865785609.jpg","tracks":145,"play":33,"finish":0},{"id":"ne:1211467757","title":"宋子文全传","author":"联合读创FM","pic":"https://p1.music.126.net/_leOCgJGiWpS_yrC-StAzA==/109951169865782686.jpg","tracks":104,"play":22,"finish":0},{"id":"ne:1216655975","title":"岳飞传｜李庆丰文化评书","author":"华音传媒","pic":"https://p1.music.126.net/60YbChrNha_9DjmnG747Ig==/109951170194326821.jpg","tracks":162,"play":285,"finish":0},{"id":"ne:980142089","title":"岳飞","author":"有声派","pic":"https://p1.music.126.net/iFrbo01H7h5gGM6sPL52rg==/109951167796947001.jpg","tracks":43,"play":45,"finish":0},{"id":"ne:796279625","title":"岳飞传 | 宋健诚","author":"宋健诚","pic":"https://p1.music.126.net/_hNC-hcPeIkhCDdRGGoYow==/109951165543210843.jpg","tracks":98,"play":723,"finish":0},{"id":"ne:1223463496","title":"张震岳精选","author":"DJ雪伟","pic":"https://p1.music.126.net/jtOTfZq3RUhVNqEfwF_TgA==/109951170777525517.jpg","tracks":16,"play":139,"finish":0},{"id":"ne:1228059549","title":"岳飞传|精品","author":"北方文艺出版社","pic":"https://p2.music.126.net/tGA0wNNOrBn9CO7Hzh6Ujg==/109951171536079730.jpg","tracks":23,"play":55,"finish":0},{"id":"ne:960193441","title":"『传说』","author":"塔拉坦talntae","pic":"https://p2.music.126.net/WWntpkEMt3MVlhSqvrB-WQ==/109951168937880283.jpg","tracks":481,"play":2867,"finish":0},{"id":"ne:331648050","title":"中国皇帝全传","author":"Grac-e","pic":"https://p2.music.126.net/5rEOrDzhb6gpYezwghUlNA==/3385396311060272.jpg","tracks":6,"play":1371,"finish":0},{"id":"ne:1000884303","title":"《岳飞传》（推荐）","author":"龙门风物","pic":"https://p2.music.126.net/H0uuZkb6LmEyajbHxGmF9w==/109951169353934740.jpg","tracks":30,"play":15,"finish":0},{"id":"ne:343984056","title":"中国古代皇帝全传","author":"深蓝多蓝","pic":"https://p2.music.126.net/ejN82zL2wjBPEGqklQHkAA==/19198572533230611.jpg","tracks":20,"play":34,"finish":0},{"id":"ne:980161773","title":"岳云鹏高清相声精选（持续更新）","author":"夜空中最亮的星星糖","pic":"https://p1.music.126.net/VHAJz50Q_vnQRledw8WkLg==/109951167788533510.jpg","tracks":165,"play":6101,"finish":1}],"隋唐演义":[{"id":"ne:1231632558","title":"隋唐演义|精品","author":"亿听传媒","pic":"https://p1.music.126.net/le8EmbPsVIRoAcuJnCQLkA==/109951172153159856.jpg","tracks":158,"play":313,"finish":2},{"id":"ne:1502786994","title":"狮子老爸《隋唐演义》","author":"DarkSany","pic":"https://p2.music.126.net/Wy9K_JwIPXCF9MKyiDM_Og==/109951174281993729.jpg","tracks":1347,"play":0,"finish":2},{"id":"ne:1487887024","title":"隋唐演义少儿版","author":"恐龙叔叔讲故事","pic":"https://p1.music.126.net/rTLRWRQQy8O38CDbjAUyVQ==/109951172908716801.jpg","tracks":139,"play":69,"finish":0},{"id":"ne:1216655967","title":"隋唐演义|薛刚反唐|薛家将|经典评书","author":"华音传媒","pic":"https://p1.music.126.net/vmr8eNVr3B-Qp0rOhzlKEg==/109951170194331115.jpg","tracks":558,"play":1911,"finish":0},{"id":"ne:1228041617","title":"隋唐演义","author":"北方文艺出版社","pic":"https://p1.music.126.net/AKhQLs6FKUAcM5AARvI40Q==/109951171535841421.jpg","tracks":202,"play":52,"finish":0},{"id":"ne:1213987498","title":"隋唐演义·狮子老爸|乱世英雄的逆袭之路","author":"狮子老爸讲故事","pic":"https://p1.music.126.net/CaAiscLG6otKRHbKvfc7ug==/109951169991999174.jpg","tracks":1895,"play":2364,"finish":0},{"id":"ne:988781291","title":"隋唐演义","author":"儿童听书","pic":"https://p1.music.126.net/to_23Awblrhqkj8_6J93rA==/109951168575327265.jpg","tracks":100,"play":343,"finish":0},{"id":"ne:1218075631","title":"隋唐演义","author":"说书人臧汝德","pic":"https://p1.music.126.net/HQbf6cnyLa6S7k-tR5N36A==/109951170323339038.jpg","tracks":149,"play":221,"finish":0},{"id":"ne:1484859995","title":"隋唐演义后传","author":"广东畅读","pic":"https://p2.music.126.net/Q70tqzajcfXAAgWtCKk2_w==/109951172555897849.jpg","tracks":361,"play":7,"finish":0},{"id":"ne:1496973068","title":"免费|隋唐演义·狮子老爸|乱世英雄逆袭之路","author":"狮子老爸讲故事","pic":"https://p2.music.126.net/rJlfO8ChouI4FJYZrPWI9A==/109951173744940960.jpg","tracks":416,"play":427,"finish":0},{"id":"ne:1228078697","title":" 隋唐不演义|李庆丰演义好汉英雄传","author":"华音传媒","pic":"https://p2.music.126.net/xYvG5qYPOPp_w5tet8Xp7g==/109951171706126324.jpg","tracks":232,"play":97,"finish":0},{"id":"ne:995486281","title":"隋唐演义","author":"萌多i呀","pic":"https://p2.music.126.net/vlpK4sPlRfjywbRX9Y_Ycw==/109951168975221226.jpg","tracks":574,"play":2,"finish":0},{"id":"ne:976849302","title":"隋唐演义","author":"dongjingdino","pic":"https://p2.music.126.net/skt_Yy3-tXcQ3Mm9PgrXag==/109951167476840378.jpg","tracks":9,"play":0,"finish":0},{"id":"ne:1224173583","title":"隋唐演义|原文演播","author":"阿文有声故事","pic":"https://p2.music.126.net/lO97wMjvEMwb2hLyIEt5Sg==/109951170988073314.jpg","tracks":139,"play":2,"finish":0},{"id":"ne:961977325","title":"隋唐演义008","author":"那是我的小太阳","pic":"https://p2.music.126.net/qktf4vlnOXgnIYTRB544vQ==/109951167162216649.jpg","tracks":2,"play":1,"finish":0},{"id":"ne:1002519533","title":"大隋唐演义","author":"龙门风物","pic":"https://p2.music.126.net/lKyCJ97FsqCc0io7l37Msg==/109951169438463995.jpg","tracks":193,"play":7,"finish":0},{"id":"ne:973585611","title":"班城骆驼版《隋唐演义》","author":"班城骆驼","pic":"https://p2.music.126.net/2p2m9r1GGqKz8ZEvJO7Gpg==/109951167222606383.jpg","tracks":20,"play":10,"finish":0},{"id":"ne:962662735","title":"西河大鼓-隋唐演义","author":"没酸菜的翠花D","pic":"https://p2.music.126.net/ESmpoQfvo4ov94a_0pwdkw==/109951163366321577.jpg","tracks":12,"play":11,"finish":0},{"id":"ne:961012055","title":"隋唐演义18","author":"钻石丨眼泪","pic":"https://p2.music.126.net/acSlQoXE0v_1AsUiO8saPQ==/109951164081940787.jpg","tracks":1,"play":0,"finish":0},{"id":"ne:961222339","title":"隋唐演义001","author":"成长气候","pic":"https://p2.music.126.net/DuGD0oQ5xqfjVrFSTTBIXQ==/109951173639273913.jpg","tracks":3,"play":0,"finish":0},{"id":"ne:795975212","title":"隋唐演义001","author":"民谣爱好者a","pic":"https://p2.music.126.net/G4RDHmfh_z5HAyRDYkCLaA==/18760966906977556.jpg","tracks":2,"play":0,"finish":0},{"id":"ne:958477595","title":"隋唐演义002","author":"爱自由ing","pic":"https://p2.music.126.net/eQX-N_xyd4epuMkjlKOYIQ==/109951166052491967.jpg","tracks":2,"play":0,"finish":0},{"id":"ne:796670681","title":"隋唐演义004","author":"牙签当拐杖","pic":"https://p2.music.126.net/xA1Vs7lTWP0j78D4mcmaSQ==/109951169974083819.jpg","tracks":11,"play":0,"finish":0}],"白眉大侠":[{"id":"ne:1485838067","title":"《白眉大侠全传》经典版|爆款|李庆丰评书","author":"华音传媒","pic":"https://p1.music.126.net/s6mezix1XYo5eJS_PZ1P1Q==/109951172645508108.jpg","tracks":495,"play":149,"finish":0},{"id":"ne:1483649997","title":"白眉传奇|白眉大侠|武侠|邵荣军评书","author":"华音传媒","pic":"https://p1.music.126.net/hgTuejWCe3kPLFQTRMDHBA==/109951172449636312.jpg","tracks":398,"play":48,"finish":0},{"id":"ne:1216655965","title":"三侠五义|白眉大侠前传&徐良|武侠经典","author":"华音传媒","pic":"https://p1.music.126.net/6lBbeP7rrEnkrQTzEKcXyQ==/109951170194328763.jpg","tracks":298,"play":290,"finish":0},{"id":"ne:1213301529","title":"白眉大侠","author":"奔跑de鸭嘴兽","pic":"https://p1.music.126.net/96Y-nl3FJQzYoE_lHCSztg==/109951169959423117.jpg","tracks":15,"play":41,"finish":0},{"id":"ne:5407003","title":"武侠丨白眉大侠","author":"真知不道呀","pic":"https://p1.music.126.net/3Gw4AVB7bkiD5heyeZ-RyQ==/18999560927995367.jpg","tracks":11,"play":84,"finish":0},{"id":"ne:959510824","title":"白眉大侠","author":"钱慎芬","pic":"https://p1.music.126.net/NFZQCwrSmJ4d9oWCaqfp7A==/109951168084106350.jpg","tracks":402,"play":7,"finish":0},{"id":"ne:1483437015","title":"白眉大侠","author":"音网天下","pic":"https://p2.music.126.net/WEzswBIh2cH91oLAmL8bqQ==/109951172425812042.jpg","tracks":1000,"play":0,"finish":0},{"id":"ne:968365597","title":"白眉大侠续","author":"武昭四海","pic":"https://p2.music.126.net/Iy-L1nODmbLTf5u052IPCA==/109951166546823448.jpg","tracks":1,"play":8,"finish":0},{"id":"ne:992931275","title":"电视剧《白眉大侠》主题曲|配乐","author":"星星之火0925","pic":"https://p2.music.126.net/LamdfE7yB7LQ-r8rkJe7Cw==/109951168747321250.jpg","tracks":5,"play":2,"finish":0},{"id":"ne:963198549","title":"白眉大侠001","author":"徐祥涌","pic":"https://p2.music.126.net/obrM4msuZOqG5W9auO059A==/109951163733683239.jpg","tracks":669,"play":1,"finish":0},{"id":"ne:992845477","title":"1994电视剧《白眉大侠》片头曲 立体声版","author":"星星之火0925","pic":"https://p2.music.126.net/1FGRJ8z-EfROQNOVHFaBjA==/109951168752920723.jpg","tracks":1,"play":0,"finish":0},{"id":"ne:962092813","title":"白眉大侠020","author":"aye55","pic":"https://p2.music.126.net/AKDLBGulgCchlVyOQnwZgg==/109951163549472055.jpg","tracks":8,"play":0,"finish":0},{"id":"ne:966015235","title":"白眉大侠004","author":"萌新po8","pic":"https://p2.music.126.net/p_t1Wav0ICg1rJ8yAPzZ4w==/109951173454178281.jpg","tracks":7,"play":0,"finish":0}],"童林传":[{"id":"ne:976821503","title":"怪老头儿｜全3部+外传｜林佳叔叔读童话","author":"林佳叔叔","pic":"https://p2.music.126.net/tFAze_a94_4lJlEghKE8Kg==/109951167484990822.jpg","tracks":103,"play":5507,"finish":2},{"id":"ne:977165311","title":"童林后传","author":"时代评书","pic":"https://p2.music.126.net/Si09O7rO756JdVXErG6vdQ==/109951167531235129.jpg","tracks":170,"play":234,"finish":0},{"id":"ne:795233375","title":"《童林传》多人精品小说剧","author":"合声萦绕-朱兮兮","pic":"https://p2.music.126.net/ekZujAiZ7Wm7EZtYvefGYw==/109951165406031567.jpg","tracks":8,"play":5,"finish":0},{"id":"ne:1210317583","title":"柚仔盘童年（武林外传）武侠/文化梗","author":"蓝头鱼吖","pic":"https://p2.music.126.net/mnGJ979AHWWeJAcC4UBmGw==/109951169815729915.jpg","tracks":27,"play":2,"finish":0}]};
/* 喜马拉雅官方免费专辑并入单田芳组：点开走 xm: 源、零网易云请求，
   专属部数由 4 → 21；source 不被覆盖，前端书单才能显示来源标识。 */
PS_STATIC['单田芳'] = XM_STATIC.concat(PS_STATIC['单田芳'] || []);

function psSearchKw(kw) {
  return (PS_STATIC[kw] || []).map(x => Object.assign({}, x, {
    source: x.source || 'netease', finishExact: false, rank: 0,
    _ts: Number(String(x.id || '').replace(/^(ne|xm):/, '')) || 0
  }));
}
/* 真评书过滤：当年按艺人名抓电台时混进大量同音字/无关内容
   （连璧、连花清瘟胶囊、董宇辉、越剧唱段、同人搬运…）。
   只用于「最新评书 / 其它评书」的兜底池；专属分类靠标题精确匹配，不依赖它。 */
const PS_JUNK = /同人|搬运|精选集|Remix|remix|OST|ost|live|Live|播客|胶囊|相片|连璧|花田|张元英|连诗雅|董宇辉|阿佐|越剧|唱段|集锦|口袋书|AI导读|导读|手游|电视剧|主题曲|配乐|交响|钢琴|翻唱|留声机|专辑/;
function psRealBook(x) {
  if (!x || !x.id) return false;
  if (x.source === 'ximalaya') return true;          // 官方免费专辑已验证
  const t = String(x.title || ''), a = String(x.author || '');
  if (AB_ARTISTS.some(k => t.indexOf(k) >= 0 || a.indexOf(k) >= 0)) return true;
  if (PS_JUNK.test(t)) return false;
  return /评书|演义|传|侠|三国|水浒|岳|隋唐|封神|白眉|童林|三侠|五义|英雄|风云|传奇|剑|将|志|案|杨家|呼家|大明|乱世|七杰|连环|薛|说岳|全传|大传|列国|英烈|小五义|聊斋|永庆升平|君臣斗/.test(t);
}
async function abPingshuList(key, offset) {
  const off = Math.max(0, Math.min(3000, parseInt(offset, 10) || 0));
  const auto = await psAutoCats();
  /* 优先用 id 自带还原的 kw，避免多实例名单不一致时查不到 cat */
  const fromId = psKwFromId(key);
  const cat = auto.cats.find(c => c.id === key) ||
              (fromId ? { id: key, name: fromId, kw: fromId, group: 'pingshu' } : null);
  const isOther = key === 'ps_other';
  const PK = auto.poolKeys;
  /* 全池去重。旧逻辑用 kws=[本类, PK 前 3 组] 把「单田芳组」整包灌进每个分类，
     再加「补足到 90 部」，实测 480 条里 379 条（79%）与分类名无关 —— 全部废弃。 */
  const seen = {}, pool = [];
  for (const k of PK) for (const x of psSearchKw(k)) {
    if (x && x.id && !seen[x.id]) { seen[x.id] = 1; pool.push(x); }
  }
  let list = [], own = 0;
  if (cat && cat.kw) {
    const n = cat.kw;
    /* 严格专属：只返回标题/作者确实含分类名的书，不跨类补足、不凑数 */
    const mine = pool.filter(x => (x.title || '').includes(n) || (x.author || '').includes(n));
    own = mine.length;
    /* 书名类分类：把「艺人明确 / 官方免费专辑」的版本排最前，
       避免用户随手点到儿童版、多人有声剧、AI 解读版还以为是单田芳播的。 */
    mine.sort((a, b) => {
      const w = x => (AB_ARTISTS.some(k => (x.title || '').includes(k) || (x.author || '').includes(k)) ? 1 : 0) +
                     (x.source === 'ximalaya' ? 1 : 0);
      return w(b) - w(a);
    });
    list = mine;
  } else if (key === 'ps_latest') {
    list = pool.filter(psRealBook).sort((a, b) => (b._ts || 0) - (a._ts || 0));
  } else {
    const excl = auto.excludes;
    list = pool.filter(x => psRealBook(x) &&
      !excl.some(n => (x.title || '').includes(n) || (x.author || '').includes(n)));
  }
  if (isOther) list = list.filter(x => !auto.excludes.some(n =>
    (x.title || '').includes(n) || (x.author || '').includes(n)));
  const all = list.slice(0, 90).map((x, i) => {
    const o = Object.assign({}, x, { rank: i + 1 });
    delete o._ts;
    return o;
  });
  return { list: all.slice(off, off + 30), hasMore: off + 30 < all.length,
           nextOffset: off + 30, total: all.length, own: own };
}

async function abRadioList(cateId, offset) {
  const cats = await abGetNeCats();
  const cat = cats.find(c => c.id === String(cateId)) || cats[0];
  const base = Math.max(0, Math.min(3000, parseInt(offset, 10) || 0));
  const out = [];
  let hasMore = false;
  for (let k = 0; k < 3 && out.length < 30; k++) {
    let j;
    try {
      const r = await fetchT('https://music.163.com/api/djradio/hot?cateId=' + encodeURIComponent(cat.id) +
        '&limit=30&offset=' + (base + k * 30), { headers: UA }, 9000);
      j = await r.json();
    } catch (e) { break; }
    const arr = Array.isArray(j.djRadios) ? j.djRadios : [];
    out.push(...arr);
    hasMore = !!j.hasMore;
    if (!arr.length || !hasMore) break;
  }
  const list = abSortFinish(out.slice(0, 30).map(abMapNe));
  return { list, catId: cat.id, catName: cat.name,
           nextOffset: base + 30, hasMore: hasMore || out.length >= 30,
           batch: Math.floor(base / 30) + 1 };
}
const abFinishOrder = { 2: 0, 0: 1, 1: 2 };
function abSortFinish(list) {
  return list.map((x, i) => ({ x, i })).sort((a, b) =>
    (abFinishOrder[a.x.finish] - abFinishOrder[b.x.finish]) || (a.i - b.i)
  ).map(o => o.x);
}
/* ---------- 有声小说在线收听（网易云电台；喜马拉雅曲目接口已风控，改用此源） ----------
   /api/audiobook/play?id=&title=&start=  解析电台 + 返回「正序」集列表（含 songId）
   /api/audiobook/url?songId=             取单集可播直链（转成 https，浏览器直连 CDN）
   说明：分类榜里的 xm: 专辑用书名搜同名网易云电台；搜索结果里的 ne: 直接是电台 id。
        dj/program/byradio 返回按 serial 倒序（最新集在前），这里换算成从第 1 集开始的正序页。 */
const AB_NE_UA = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36',
  'Referer': 'https://music.163.com/',
  'Cookie': 'appver=2.0.2'
};
function abCleanTitle(t) {
  const raw = String(t || '').trim();
  let s = raw.replace(/[《》【】\[\]]/g, ' ');
  s = s.split(/[丨|｜·•/\\,，。!！?？:：—\-~～]/)[0].trim();
  return (s || raw).slice(0, 16);
}
/* 书名核心词：优先取《》/【】里的书名，否则用清洗后的前 16 字。 */
function abBookCore(t) {
  const raw = String(t || '').trim();
  const mm = /[《【]([^》】]{2,20})[》】]/.exec(raw);
  if (mm) return mm[1].trim();
  return abCleanTitle(raw);
}
/* 书名/作者里的评书艺人。实测「单田芳评书《封神演义》」原电台 0 集后，
   旧换台逻辑只按书名核心词「封神演义」找，切到了龙门风物讲解版（366 集），
   用户听到「根本不是单田芳播的」。换台必须换到同一艺人播的版本，否则宁可不换。 */
const AB_ARTISTS = ['单田芳', '田连元', '刘兰芳', '连丽如', '袁阔成', '连阔如',
                    '田战义', '马长辉', '张少佐', '王玥波', '郭德纲', '李庆丰'];
function abArtistOf(t) {
  const s = String(t || '');
  for (const a of AB_ARTISTS) if (s.indexOf(a) >= 0) return a;
  return '';
}
function abArtistMatch(name, artist) {
  if (!artist) return true;                 // 没写艺人：不限制
  const n = String(name || '');
  return n.indexOf(artist) >= 0;
}
/* 电台内容与书名是否冲突。实测「白眉大侠|音网天下」1000 集里每集都标
   【济公大传】——按集数盲选换台会把别的书塞进来。规则：
   1) 前 10 集任一含书名核心词或其前 2 字 → 明确匹配，放行；
   2) 若反复出现另一个《》/【】书名且与核心词无关 → 判定冲突，拒绝；
   3) 节目只有「第X集 章节名」这类章节标题、无书名标记 → 单书电台，放行。 */
function abRadioConflict(programs, title) {
  const kw = abBookCore(title);
  if (!kw || kw.length < 2) return false;
  const short = kw.length >= 3 ? kw.slice(0, 2) : kw;
  const ns = (programs || []).slice(0, 10).map(p => String((p && (p.name || p.title)) || ''));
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
const AB_MATCH_VER = 'm5';   // 改校验规则时换值，让旧的（错误）换台缓存失效（m5：加艺人一致性）
const abRadioCache = {};
async function abNeGet(url, tries, headers) {
  let H = headers || AB_NE_UA;
  const n = tries || 2;
  const backoff = [700, 1800, 3600];
  let last = null;
  for (let i = 0; i < n; i++) {
    try {
      const r = await fetchT(url, { headers: H }, 9000);
      const j = await r.json();
      if (j && (j.count || (j.programs && j.programs.length) ||
                (j.result && j.result.djRadios) || (j.data && j.data.length))) return j;
      last = j;
      // 406「操作频繁」/ -462「请登录」属短时风控：换一套请求头再退避重试
      if (j && (j.code === 406 || j.code === -462)) H = (H === AB_NE_UA) ? UA_DESKTOP : AB_NE_UA;
    } catch (e) { last = e; }
    if (i < n - 1) await new Promise(res => setTimeout(res, backoff[Math.min(i, 2)]));
  }
  throw new Error('netease empty/risk');
}
async function abResolveRadio(id, title) {
  const m = /^ne:(\d{1,20})$/.exec(String(id || ''));
  if (m) return m[1];
  const key = abCleanTitle(title);
  if (!key) throw new Error('no book title');
  const c = abRadioCache[key];
  if (c && Date.now() - c.at < 6 * 3600 * 1000) return c.id;
  /* 解析书名优先用与 /api/audiobook/search 相同的 UA（不带 Cookie，命中率更高），
     失败再换另一套头；关键词按「完整 → 去常见前缀 → 前4字 → 前2字」逐级回退，
     避免「新隋唐演义 / 三侠剑 / 童林传」这类书名因平台短时风控或命名差异解析不到。 */
  const cands = [key];
  if (/^(新|续|后|全|精)/.test(key) && key.length > 3) cands.push(key.slice(1));
  if (key.length > 4) cands.push(key.slice(0, 4));
  if (key.length > 2) cands.push(key.slice(0, 2));
  let rid = '';
  for (const kw of cands) {
    for (const H of [UA_DESKTOP, AB_NE_UA]) {
      try {
        const j = await abNeGet('https://music.163.com/api/search/get/web?s=' + encodeURIComponent(kw) +
          '&type=1009&limit=20&offset=0', 1, H);
        const arr = (j.result && Array.isArray(j.result.djRadios)) ? j.result.djRadios : [];
        if (!arr.length) continue;
        const scored = arr.map((d, i) => {
          const n = abCleanTitle(d.name || '');
          let sc = 0;
          if (n && (n.indexOf(kw) >= 0 || kw.indexOf(n) >= 0)) sc += 100;
          if ((d.name || '').indexOf(kw) >= 0) sc += 40;
          if (/试听|解读|预告|花絮|片段|限时/.test(d.name || '')) sc -= 60;
          sc += Math.min(30, (d.programCount || 0) / 20);
          return { d, i, sc };
        }).sort((a, b) => b.sc - a.sc || a.i - b.i);
        rid = String(scored[0].d.id);
      } catch (e) { /* 换下一个组合继续试 */ }
      if (rid) break;
    }
    if (rid) break;
  }
  if (!rid) throw new Error('no radio for ' + key);
  abRadioCache[key] = { id: rid, at: Date.now() };
  return rid;
}
/* 老电台 0 集 / 电台内容与书名不符时的自愈：用书名核心词重搜电台，
   **逐个取集校验节目内容确实属于这本书**，只换到内容匹配的电台。
   绝不按集数盲选（实测「白眉大侠|音网天下」1000 集里装的全是《济公大传》）。
   结果缓存 6 小时，同一本书不会每次都重搜。 */
const abSwitchCache = {};
async function abFallbackRadio(title, excludeId, st, LIMIT) {
  const kw = abBookCore(title);
  if (!kw) return null;
  const artist = abArtistOf(title);        // 书名写了艺人：只换同艺人的版本
  const short = kw.length >= 3 ? kw.slice(0, 2) : kw;
  const ck = AB_MATCH_VER + '|' + kw + '|' + String(artist || '') + '|' + String(excludeId || '') + '|' + st;
  const hit = abSwitchCache[ck];
  if (hit && Date.now() - hit.at < 6 * 3600 * 1000) return hit.r;
  let arr = [];
  for (const H of [UA_DESKTOP, AB_NE_UA]) {
    try {
      const j = await abNeGet('https://music.163.com/api/search/get/web?s=' + encodeURIComponent(kw) +
        '&type=1009&limit=30&offset=0', 1, H);
      arr = (j.result && Array.isArray(j.result.djRadios)) ? j.result.djRadios : [];
      if (arr.length) break;
    } catch (e) { /* 换一套请求头再试 */ }
  }
  /* 关键：书名含艺人名时，候选电台名必须也含该艺人；
     否则「单田芳评书《封神演义》」会被换成别人的《封神演义》讲解版。 */
  const cand = arr.filter(d => {
    const id = String((d && d.id) || '');
    if (!id || id === String(excludeId || '') || /^350/.test(id) || !(d.programCount || 0)) return false;
    if (!abArtistMatch(d.name, artist)) return false;
    return true;
  }).sort((a, b) => {
    const an = String(a.name || ''), bn = String(b.name || '');
    const av = (an.indexOf(kw) >= 0 || (short && an.indexOf(short) >= 0)) ? 1 : 0;
    const bv = (bn.indexOf(kw) >= 0 || (short && bn.indexOf(short) >= 0)) ? 1 : 0;
    return (bv - av) || ((b.programCount || 0) - (a.programCount || 0));
  }).slice(0, 8);
  async function tryOne(d, tries) {
    const rid = String(d.id);
    try {
      const j2 = await abFetchByRadio(rid, st, LIMIT, tries);
      const progs = j2.programs || [];
      const n2 = j2.count || progs.length;
      if (!n2 || !progs.length) return null;
      if (abRadioConflict(progs, title)) return null;   // 内容是别的书：跳过
      return { rid, name: d.name || '',
               pic: String(d.picUrl || '').replace(/^http:/, 'https:'),
               j: j2, total: n2 };
    } catch (e) { return null; }
  }
  const save = r => { abSwitchCache[ck] = { r, at: Date.now() }; return r; };
  /* 第一轮：候选各试 2 次，短时风控可自愈 */
  for (const d of cand) {
    const r = await tryOne(d, 2);
    if (r) return save(r);
    await new Promise(res => setTimeout(res, 300));
  }
  /* 第二轮：整片被风控时，退避 1.2s 后对名字最匹配的前 4 个再试一轮 */
  await new Promise(res => setTimeout(res, 1200));
  for (const d of cand.slice(0, 4)) {
    const r = await tryOne(d, 2);
    if (r) return save(r);
    await new Promise(res => setTimeout(res, 500));
  }
  return null;
}
function abMapProgram(p) {
  return {
    serial: p.serialNum || 0,
    songId: String((p.mainSong && p.mainSong.id) || p.id || ''),
    title: p.name || ('第 ' + (p.serialNum || 0) + ' 集'),
    duration: p.duration || (p.mainSong && p.mainSong.duration) || 0,
    id: String(p.id || '')
  };
}
const abPlayCache = {};
/* 按电台取集：code 200 就是有效响应（含 count:0 的「节目已下架」老电台），
   交给 audiobookPlay 做换台兜底；406/-462 属短时风控，轮换请求头 + 递增退避重试。 */
async function abFetchByRadio(radioId, st, limit, tries) {
  const byUrl = 'https://music.163.com/api/dj/program/byradio?radioId=' + radioId +
    '&limit=' + limit + '&offset=' + st + '&asc=true';
  const HS = [AB_NE_UA, UA_DESKTOP, AB_NE_UA];
  const n = Math.max(1, Math.min(3, tries || 3));
  for (let i = 0; i < n; i++) {
    try {
      const r = await fetchT(byUrl, { headers: HS[i] }, 9000);
      const j = await r.json();
      if (j && j.code === 200) return j;
    } catch (e) { /* 退避后换头重试 */ }
    if (i < n - 1) await new Promise(res => setTimeout(res, [900, 2200][i]));
  }
  throw new Error('netease byradio risk');
}

/* ---------- 喜马拉雅官方免费专辑（xm: 源） ----------
   数据源：官方「单田芳评书」账号 uid=1000265 / 喜马评书馆 uid=1000277。
   17 部全部实测：整本 isPaid=false、首末集直链 206、正序取集、封面无防盗链。
   取集 mobile/v1/album/track/ts-{ts}?albumId=&pageId=&pageSize=50（pageId 才是翻页参数）；
   单集 mobile/v1/track/{trackId}/playUrl 的 playUrl64，返回 http:// 必须换 https。
   一次把整本拉齐返回，前端无需 abLoadMore 翻页，自动下一集全在本地走。 */
const XM_UA = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36',
  'Referer': 'https://www.ximalaya.com/'
};
const XM_BY_ID = {};
XM_STATIC.forEach(function (x) { XM_BY_ID[String(x.id).replace(/^xm:/, '')] = x; });
async function xmGet(url, tries) {
  const n = Math.max(1, Math.min(3, tries || 2));
  let last = null;
  for (let i = 0; i < n; i++) {
    try {
      const r = await fetchT(url, { headers: XM_UA }, 9000);
      const j = await r.json();
      if (j && j.ret !== 924 && j.ret !== 500) return j;
      last = new Error('xm ret ' + j.ret);
    } catch (e) { last = e; }
    if (i < n - 1) await new Promise(res => setTimeout(res, 600 + i * 900));
  }
  throw last || new Error('xm empty');
}
/* 网页版取集：部分专辑在 mobile 接口恒返回 ret 924「亲，该内容因故已下架」
   （书在分类榜里仍正常、有几百集），但 www 站点 revision/album/getTracksList
   仍可匿名取到，含 isPaid / trackTotalCount，每页 30 集、pageNum 翻页。
   实测「重生70弃妇带娃撩军夫」等 4 本 924 书此接口均 ret 200 且首集直链可播。 */
async function xmGetWeb(url, tries) {
  const n = Math.max(1, Math.min(3, tries || 2));
  let last = null;
  for (let i = 0; i < n; i++) {
    try {
      const r = await fetchT(url, { headers: XM_UA }, 9000);
      const j = await r.json();
      if (j && j.ret === 200 && j.data && Array.isArray(j.data.tracks)) return j;
      last = new Error('xm web ret ' + (j && j.ret));
    } catch (e) { last = e; }
    if (i < n - 1) await new Promise(res => setTimeout(res, 500 + i * 700));
  }
  throw last || new Error('xm web empty');
}
async function xmPlay(albumId, st) {
  const ck = AB_MATCH_VER + '|xm:' + albumId + '|' + st;
  const hit = abPlayCache[ck];
  if (hit && Date.now() - hit.at < 30 * 60 * 1000) return hit.data;
  const ts = Math.floor(Date.now() / 1000);
  const meta = XM_BY_ID[albumId] || {};
  let total = Number(meta.tracks || 50);
  const firstPage = Math.floor(st / 50) + 1;
  const maxPages = Math.min(9, firstPage + Math.max(1, Math.ceil(total / 50)));
  let all = [];
  /* 主路径 mobile 接口每页 50 集。ret 924 是「该接口对这张专辑的拦截」，
     重试没有意义，只试 1 次立刻切网页版，避免用户多等几秒。 */
  for (let pg = firstPage; pg <= maxPages; pg++) {
    let j = null;
    try {
      j = await xmGet('https://mobile.ximalaya.com/mobile/v1/album/track/ts-' + ts +
        '?albumId=' + albumId + '&pageId=' + pg + '&pageSize=50', 1);
    } catch (e) { break; }
    const d = (j && j.data) || {};
    if (d.totalCount) total = Number(d.totalCount);
    const list = Array.isArray(d.list) ? d.list : [];
    if (!list.length) break;
    all = all.concat(list);
    if (st === 0 && all.length >= total) break;
    if (all.length >= 150) break;
  }
  /* 回退网页版：每页 30 集，按 st 换算 pageNum，最多拉 150 集。 */
  if (!all.length) {
    const wp = Math.floor(st / 30) + 1;
    for (let pg = wp; pg <= wp + 4; pg++) {
      let j = null;
      try {
        j = await xmGetWeb('https://www.ximalaya.com/revision/album/getTracksList?albumId=' +
          albumId + '&pageNum=' + pg + '&pageSize=50', 2);
      } catch (e) { break; }
      const d = j.data;
      if (d.trackTotalCount) total = Number(d.trackTotalCount);
      const list = Array.isArray(d.tracks) ? d.tracks : [];
      if (!list.length) break;
      all = all.concat(list);
      if (all.length >= 150) break;
    }
  }
  const seen = {}, clean = [];
  all.forEach(function (x) {
    const tid = String((x && (x.trackId || x.id)) || '');
    if (!tid || seen[tid]) return;
    seen[tid] = 1; clean.push(x);
  });
  if (!clean.length) throw new Error('xm empty tracks');
  const programs = clean.map(function (x, i) {
    return { serial: st + i + 1, songId: 'xm:' + String(x.trackId || x.id),
             title: String(x.title || ('第 ' + (st + i + 1) + ' 集')),
             duration: Math.round(Number(x.duration || 0)), id: String(x.trackId || x.id) };
  });
  const data = { radioId: 'xm:' + albumId, total: programs.length, start: st,
                 hasMore: false, programs: programs, switched: false,
                 radioName: '', radioPic: '', source: 'ximalaya' };
  abPlayCache[ck] = { at: Date.now(), data: data };
  return data;
}
async function xmTrackUrl(trackId) {
  for (let i = 0; i < 2; i++) {
    try {
      const r = await fetchT('https://mobile.ximalaya.com/v1/track/' + trackId + '/playUrl',
        { headers: XM_UA }, 9000);
      const j = await r.json();
      const u = j && (j.playUrl64 || j.playPathAacv164 || j.playUrl32 || j.playPathAacv224);
      if (u) return String(u).replace(/^http:/, 'https:');
    } catch (e) { /* 重试 */ }
    await new Promise(res => setTimeout(res, 400));
  }
  return '';
}
/* EdgeOne 出口自检：确认云函数能直连喜马拉雅（专辑 / 取集 / 取链三步） */
async function xmProbe() {
  const ts = Math.floor(Date.now() / 1000);
  const out = {};
  const targets = [
    ['album', 'https://mobile.ximalaya.com/mobile/v1/album?albumId=51491808'],
    ['tracks', 'https://mobile.ximalaya.com/mobile/v1/album/track/ts-' + ts + '?albumId=51491808&pageId=1&pageSize=5']
  ];
  await Promise.all(targets.map(async function (pair) {
    const n = pair[0], u = pair[1];
    try {
      const r = await fetchT(u, { headers: XM_UA }, 9000);
      const t = await r.text();
      let j = null; try { j = JSON.parse(t); } catch (e) {}
      out[n] = 'HTTP ' + r.status + ' len=' + t.length + ' ret=' + (j ? j.ret : '-') +
        (n === 'tracks' && j && j.data && j.data.list ? ' tracks=' + j.data.list.length : '');
      if (n === 'tracks' && j && j.data && j.data.list && j.data.list[0]) {
        try {
          const p = await fetchT('https://mobile.ximalaya.com/v1/track/' +
            j.data.list[0].trackId + '/playUrl', { headers: XM_UA }, 9000);
          const pj = await p.json();
          const pu = pj && (pj.playUrl64 || pj.playPathAacv164);
          out.playurl = pu ? 'OK ' + String(pu).replace(/^http:/, 'https:').slice(0, 70) : 'NO_URL';
        } catch (e) { out.playurl = 'ERR ' + String(e.message || e); }
      }
    } catch (e) { out[n] = 'ERR ' + String(e.message || e); }
  }));
  return out;
}
async function audiobookPlay(id, title, start) {
  const st = Math.max(0, parseInt(start, 10) || 0);
  /* 喜马拉雅官方专辑 id = xm:<albumId>：完全绕过网易云电台解析与换台逻辑 */
  const xmId = /^xm:(\d{1,20})$/.exec(String(id || ''));
  if (xmId) return xmPlay(xmId[1], st);
  const LIMIT = 300;
  let radioId = await abResolveRadio(id, title);
  let switched = false, radioName = '', radioPic = '';
  const ck = AB_MATCH_VER + '|' + radioId + ':' + st;
  const hit = abPlayCache[ck];
  if (hit && Date.now() - hit.at < 30 * 60 * 1000) return hit.data;
  let j = await abFetchByRadio(radioId, st, LIMIT);
  let total = j.count || (j.programs || []).length;
  /* 0 集（老电台下架）或「电台内容与书名不符」都自动换到内容匹配的电台。
     实测《白眉大侠》原台 0 集，旧逻辑按集数盲选换到装满《济公大传》的电台。 */
  const artist = abArtistOf(title);
  const bad = !total || ((j.programs || []).length && abRadioConflict(j.programs, title));
  if (bad) {
    const alt = await abFallbackRadio(title, radioId, st, LIMIT);
    /* 二次校验：换到的电台必须是同一艺人，杜绝「单田芳」的书换成别人播的版本 */
    if (alt && alt.rid && alt.rid !== radioId && abArtistMatch(alt.name, artist)) {
      radioId = alt.rid; j = alt.j; total = alt.total; switched = true;
      radioName = alt.name; radioPic = alt.pic;
    }
  }
  /* 网易云换不到「同书 + 同艺人」的版本时，回退到已验证可播的喜马拉雅官方免费专辑。
     例：单田芳评书《封神演义》→「封神演义 | 单田芳经典」，书与人都不串。 */
  if (bad && !switched && artist) {
    const core = abBookCore(title);
    const altXm = XM_STATIC.find(x => {
      const t = String(x.title || '');
      const first = t.split(/[|｜]/)[0].trim();
      return (t.indexOf(core) >= 0 || core.indexOf(first) >= 0 || first.indexOf(core) >= 0) &&
             (t.indexOf(artist) >= 0 || String(x.author || '').indexOf(artist) >= 0);
    });
    if (altXm) {
      try {
        const xd = await xmPlay(String(altXm.id).replace(/^xm:/, ''), st);
        return Object.assign({}, xd, { switched: true, radioName: altXm.title, radioPic: altXm.pic || '' });
      } catch (e) { /* 继续走下面的空结果 */ }
    }
  }
  if (!total) throw new Error('empty radio');
  const progs = j.programs || [];
  /* 仍对不上就明确报错，绝不把别的书 / 别的艺人当本书播出去 */
  if (progs.length && abRadioConflict(progs, title)) throw new Error('content mismatch');
  if (switched && artist && !abArtistMatch(radioName, artist)) throw new Error('artist mismatch');
  const programs = progs.map(abMapProgram).filter(p => p.songId && p.serial > st);
  const data = { radioId, total, start: st, hasMore: st + programs.length < total,
                 programs, switched, radioName, radioPic };
  abPlayCache[ck] = { at: Date.now(), data };
  return data;
}
async function audiobookUrl(songId) {
  const xmTid = /^xm:(\d{1,20})$/.exec(String(songId || ''));
  if (xmTid) return xmTrackUrl(xmTid[1]);
  if (!/^\d{1,20}$/.test(String(songId))) return '';
  for (let i = 0; i < 2; i++) {
    try {
      const r = await fetchT('https://music.163.com/api/song/enhance/player/url?ids=%5B' + songId +
        '%5D&br=128000', { headers: AB_NE_UA }, 9000);
      const j = await r.json();
      const d = j && j.data && j.data[0];
      if (d && d.url) return String(d.url).replace(/^http:/, 'https:');
    } catch (e) { /* 重试 */ }
    await new Promise(res => setTimeout(res, 400));
  }
  return '';
}

const abCache = {};
async function audiobookList(cat) {
  const key = AB_CATS[cat] ? cat : 'finish';
  const c = abCache[key];
  if (c && Date.now() - c.at < 30 * 60 * 1000) return c.list;
  let list = [];
  try { list = await abListFromXm(key); }
  catch (e) { try { list = await abListFromNe(key); } catch (e2) { list = []; } }
  if (!list.length) return [];
  list = abSortFinish(list);
  // 剔除付费/VIP 专辑：这类书能列出集却拿不到可播直链，是「找不到资源」的主要来源之一。
  // 网易云电台兜底结果没有 paid 字段，不受影响。
  list = list.filter(x => !x.paid);
  // 「完结精选」主推方向：只保留确认完结的（约 20+ 部）
  if (key === 'finish') list = list.filter(x => x.finish === 2).slice(0, 30);
  abCache[key] = { at: Date.now(), list };
  return list;
}
async function audiobookSearch(q, offset) {
  const query = String(q || '').trim();
  if (!query) return [];
  const off = Math.max(0, Math.min(3000, parseInt(offset, 10) || 0));
  const doSearch = async (s, o) => {
    try {
      const r = await fetchT('https://music.163.com/api/search/get/web?s=' + encodeURIComponent(s) +
        '&type=1009&limit=30&offset=' + o, { headers: UA_DESKTOP }, 9000);
      const j = await r.json();
      const arr = (j && j.result && Array.isArray(j.result.djRadios)) ? j.result.djRadios : [];
      return abSortFinish(arr.map(abMapNe));
    } catch (e) { return []; }
  };
  const list = await doSearch(query, off);
  if (list.length) return list;
  if (off > 0) {
    /* 网易云电台关键词搜索 offset 翻页恒空。旧逻辑直接回退「有声书」电台 10001，
       实测玄幻/都市/言情/悬疑第 2 批返回完全相同、且与分类无关的书单。
       改为用「分类词 + 题材后缀」重搜，保证换一批仍与分类相关。 */
    for (const v of [query + ' 有声书', query + ' 小说', query + ' 评书', query + ' 全集']) {
      const l = await doSearch(v, 0);
      if (l.length) return l.map(x => Object.assign({}, x, { fallback: true }));
    }
    try {
      const fb = await abRadioList('10001', off);
      return (fb.list || []).map(x => Object.assign({}, x, { fallback: true }));
    } catch (e) { /* 全失败就返回空，前端会回到第 1 批 */ }
  }
  return list;
}
async function audiobookSuggest(q) {
  const query = String(q || '').trim();
  const out = [];
  try {
    const r = await fetchT('https://www.ximalaya.com/revision/search/hotWord', { headers: AB_UA_M }, 6000);
    const j = await r.json();
    ((j && j.data && j.data.hots) || []).forEach(w => out.push(String(w)));
  } catch (e) { /* 热词失败不影响其它联想 */ }
  Object.keys(AB_CATS).forEach(k => out.push(AB_CATS[k].label));
  ['玄幻', '都市', '言情', '悬疑', '武侠', '历史', '完结', '盗墓笔记', '三体', '斗破苍穹', '明朝那些事儿', '郭德纲']
    .forEach(w => out.push(w));
  if (query) {
    try {
      const r = await fetchT('https://music.163.com/api/search/get/web?s=' + encodeURIComponent(query) +
        '&type=1009&limit=8&offset=0', { headers: UA_DESKTOP }, 6000);
      const j = await r.json();
      ((j && j.result && j.result.djRadios) || []).forEach(d => { if (d.name) out.push(d.name.slice(0, 22)); });
    } catch (e) { /* ignore */ }
  }
  const seen = {}, res = [];
  for (const w of out) {
    const k = (w || '').trim();
    if (!k || seen[k]) continue;
    seen[k] = 1;
    if (!query || k.toLowerCase().includes(query.toLowerCase())) res.push(k);
    if (res.length >= 12) break;
  }
  return res;
}

/* ---------- 多音源搜索：酷狗 / QQ音乐 / 酷我 ---------- */
function cleanHtml(s) {
  return (s || '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\u0026/g, '&').replace(/\s+/g, ' ').trim();
}

async function searchKugou(q, limit) {
  try {
    const u = 'https://songsearch.kugou.com/song_search_v2?keyword=' + encodeURIComponent(q) +
      '&page=1&pagesize=' + limit;
    const r = await fetchT(u, { headers: { 'User-Agent': 'Mozilla/5.0' } });
    const j = await r.json();
    const lists = (j && j.data && j.data.lists) || [];
    return lists.map(function (x) {
      const hash = x.HQFileHash || x.FileHash || '';
      return {
        id: hash,
        title: cleanHtml(x.SongName || x.OriSongName),
        artist: cleanHtml(x.SingerName || (x.Singers || []).map(function (s) { return s.name; }).join('/')),
        album: cleanHtml(x.AlbumName),
        pic: '',
        duration: Math.round(((x.HQDuration || x.Duration || 0)) * 1000),
        src: 'kugou'
      };
    }).filter(function (s) { return s.title && s.id; });
  } catch (e) { return []; }
}

async function searchQQ(q, limit) {
  try {
    const u = 'https://c.y.qq.com/soso/fcgi-bin/client_search_cp?w=' + encodeURIComponent(q) +
      '&format=json&n=' + limit + '&page=1';
    const r = await fetchT(u, { headers: { 'User-Agent': 'Mozilla/5.0' } });
    const j = await r.json();
    const lists = (j && j.data && j.data.song && j.data.song.list) || [];
    return lists.map(function (x) {
      const mid = x.songmid || '';
      return {
        id: mid,
        title: cleanHtml(x.songname || x.title),
        artist: (x.singer || []).map(function (s) { return cleanHtml(s.name); }).join('/'),
        album: cleanHtml(x.albumname),
        pic: x.albummid ? ('https://y.qq.com/music/photo_new/T002R300x300M000' + x.albummid + '.jpg') : '',
        duration: Math.round((x.interval || 0) * 1000),
        src: 'qq'
      };
    }).filter(function (s) { return s.title && s.id; });
  } catch (e) { return []; }
}

async function searchKuwo(q, limit) {
  try {
    const u = 'http://search.kuwo.cn/r.s?all=' + encodeURIComponent(q) +
      '&ft=music&rformat=json&encoding=utf8&pn=0&rn=' + limit;
    const r = await fetchT(u, { headers: { 'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X)' } });
    const t = (await r.text()).trim().replace(/'/g, '"');
    const j = JSON.parse(t);
    const lists = (j && j.abslist) || [];
    return lists.map(function (x) {
      const rid = (x.MUSICRID || '').replace('MUSIC_', '');
      return {
        id: rid,
        title: cleanHtml(x.NAME),
        artist: cleanHtml(x.ARTIST),
        album: cleanHtml(x.ALBUM),
        pic: '',
        duration: Math.round((parseInt(x.DURATION) || 0) * 1000),
        src: 'kuwo'
      };
    }).filter(function (s) { return s.title && s.id; });
  } catch (e) { return []; }
}

/* 按指定音源搜索；auto = 网易云优先，空结果依次降级到 酷狗→QQ→酷我 */
async function searchBySource(q, limit, source) {
  source = source || 'auto';
  if (source === 'netease') return searchSongs(q, limit);
  if (source === 'kugou') return searchKugou(q, limit);
  if (source === 'qq') return searchQQ(q, limit);
  if (source === 'kuwo') return searchKuwo(q, limit);
  // auto：网易云优先，逐个降级，取第一个非空结果
  const chain = [searchSongs, searchKugou, searchQQ, searchKuwo];
  for (const fn of chain) {
    try {
      const list = await fn(q, limit);
      if (list && list.length) return list;
    } catch (e) { /* 下一个音源 */ }
  }
  return [];
}

/* ---------- 酷我兜底（网易云无音源时） ---------- */
function cleanKw(s) {
  return (s || '').replace(/&nbsp;/g, ' ').replace(/\u0026/g, '&').replace(/\s+/g, ' ').trim();
}
const KW_BAD = /伴奏|DJ|串烧|片段|铃声|翻唱|cover|Live|现场/i;
const kwCache = {};

async function kuwoGetUrl(title, artist) {
  title = (title || '').replace(/[（(].*$/, '').trim();
  artist = (artist || '').trim();
  if (!title || !artist) return null;
  const key = title + '|' + artist;
  if (kwCache[key]) {
    const cached = await fetchKwUrl(kwCache[key]);
    if (cached) return cached;
    delete kwCache[key];
  }
  try {
    const u = 'http://search.kuwo.cn/r.s?all=' + encodeURIComponent(title + ' ' + artist) +
      '&ft=music&rformat=json&encoding=utf8&pn=0&rn=40';
    const r = await fetchT(u, { headers: { 'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X)' } });
    const t = (await r.text()).trim();
    const j = JSON.parse(t.replace(/'/g, '"'));
    const cands = (j.abslist || []).filter(function (x) {
      const n = cleanKw(x.SONGNAME), a = cleanKw(x.ARTIST);
      return n.replace(/[（(].*$/, '').trim() === title &&
        a.split(/[&,，、]/).some(function (p) { return p.trim() === artist; }) &&
        !KW_BAD.test(n);
    });
    const hit = cands.find(function (x) { return cleanKw(x.SONGNAME) === title; }) || cands[0];
    if (!hit) return null;
    const rid = (hit.MUSICRID || '').replace('MUSIC_', '');
    const url = rid ? await fetchKwUrl(rid) : null;
    if (url) kwCache[key] = rid;
    return url;
  } catch (e) { return null; }
}

async function fetchKwUrl(rid) {
  for (const fmt of ['mp3', 'aac']) {
    try {
      const p = await fetchT('http://antiserver.kuwo.cn/anti.s?type=convert_url&rid=' + rid +
        '&format=' + fmt + '&response=url', { headers: { 'User-Agent': 'Mozilla/5.0' } });
      const mp3 = (await p.text()).trim();
      if (/^https?:\/\//.test(mp3)) return mp3;
    } catch (e) { /* try next */ }
  }
  return null;
}

/* ---------- 音质档位：网易云 /song/url/v1（weapi 加密，Node 内置 crypto） ----------
   auto=优先最高可用、逐级降级（默认）/ standard=128k MP3 / exhigh=320k MP3 / lossless=FLAC / hires=Hi-Res
   指定档位无版权或返回非音频时，自动回退标准档。 */
const AUDIO_LEVELS = ['standard', 'exhigh', 'lossless', 'hires'];
const LEVEL_RANK = { standard: 1, exhigh: 2, lossless: 3, hires: 4 };
function normLevel(v) { return v === 'auto' ? 'auto' : (AUDIO_LEVELS.indexOf(v) >= 0 ? v : 'auto'); }
const bestLevelCache = new Map(); // id -> { ts, info }，缓存自动探测到的最高档，避免续传反复请求
async function bestNeteaseUrl(id) {
  const key = String(id);
  const c = bestLevelCache.get(key);
  if (c && Date.now() - c.ts < 10 * 60 * 1000) return c.info;
  let best = null;
  // 请求 hires 一次即拿到该账号/版权下实际可用的最高档（匿名时网易云返回 exhigh 320k）；
  // 若实际档位低于 exhigh 或取不到，再逐级降档尝试，保证「优先最高、没有就降级」。
  for (const lv of ['hires', 'exhigh', 'standard']) {
    try {
      const d = await neteaseUrlV1(id, lv);
      if (d && d.url && isAudioCT(d.format === 'flac' ? 'audio/flac' : 'audio/mpeg') &&
          (!best || (LEVEL_RANK[d.level] || 0) > (LEVEL_RANK[best.level] || 0))) best = d;
    } catch (e) { /* try next level */ }
    if (best && (LEVEL_RANK[best.level] || 0) >= LEVEL_RANK.exhigh) break;
  }
  if (best) bestLevelCache.set(key, { ts: Date.now(), info: best });
  return best;
}
function isAudioCT(ct) {
  return /audio|mpeg|mp3|flac|ogg|wav|aac|octet-stream/i.test(ct || '');
}
async function neteaseUrlV1(id, level) {
  const lv = normLevel(level);
  const data = { ids: [String(id)], level: lv, encodeType: (lv === 'lossless' || lv === 'hires') ? 'flac' : 'mp3' };
  const j = await neteasePost('/weapi/song/enhance/player/url/v1', data);
  const d = j && j.data && j.data[0];
  // 匿名请求下 lossless/hires 会被网易云降级成 exhigh（320k mp3），以接口返回的实际 level/br/type 为准
  return d && d.url ? { url: d.url, br: d.br || 0, level: d.level || lv, format: d.type || '' } : null;
}

/* ---------- 取播放直链：优先 weapi → enhance → Meting公共API → 酷我兜底 ---------- */
async function getSongUrl(id, title, artist, level) {
  const lv = (level && level !== 'auto') ? normLevel(level) : 'standard'; // 老接口保持 128k，不受默认 auto 影响
  try {
    const d = await neteaseUrlV1(id, lv);
    if (d) return d.url;
  } catch (e) { /* ignore */ }
  if (lv !== 'standard') {
    try {
      const d = await neteaseUrlV1(id, 'standard');
      if (d) return d.url;
    } catch (e) { /* ignore */ }
  }
  try {
    const r = await fetchT('https://music.163.com/api/song/enhance/player/url?id=' + id +
      '&ids=%5B' + id + '%5D', { headers: UA });
    const j = await r.json();
    if (j && j.data && j.data[0] && j.data[0].url) return j.data[0].url;
  } catch (e) { /* ignore */ }
  const meting = 'https://api.injahow.cn/meting/?server=netease&type=url&id=' + id;
  try {
    const r = await fetchT(meting, { redirect: 'follow', headers: Object.assign({}, UA, { Range: 'bytes=0-255' }) });
    const ct = r.headers.get('content-type') || '';
    if (r.ok && /audio|mpeg|octet|mp3/i.test(ct)) return meting;
  } catch (e) { /* ignore */ }
  const kw = await kuwoGetUrl(title, artist);
  if (kw) return kw;
  return null;
}

/* ---------- 音源解析公共护栏：单步超时 / 时长比对 / 轻量可播探测 ----------
   参考 AlgerMusicPlayer resolver.ts：候选必须「可播且时长与歌曲一致」才允许进入播放链路，
   校验不过当场降级下一音源，绝不无条件取搜索第一条。 */
const AUDIO_CHAIN_BUDGET_MS = 14000;
const audioFailCache = new Map(); // key -> { ts }，失败音源短时跳过，避免反复打上游
function withTimeout(p, ms) {
  return Promise.race([
    p,
    new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms || 5000))
  ]);
}
function durationOk(actualSec, expectedSec) {
  if (!(expectedSec > 0) || !(actualSec > 0)) return true;
  return Math.abs(actualSec - expectedSec) <= Math.max(10, expectedSec * 0.15);
}
/* Range 0-8191 轻量探测：拒绝 HTML/JSON 端点与失效链，并固定重定向后的最终音频地址 */
async function probeAudioUrl(url, ms) {
  if (!url || !/^https?:\/\//i.test(url)) return null;
  try {
    const r = await fetchT(url, {
      headers: Object.assign({}, UA, { Range: 'bytes=0-8191' })
    }, ms || 4000);
    if (!r.ok && r.status !== 206) return null;
    const ct = r.headers.get('content-type') || '';
    if (!isAudioCT(ct)) return null;
    const cr = /bytes\s+\d+-\d+\/(\d+)/.exec(r.headers.get('content-range') || '');
    const cl = parseInt(cr ? cr[1] : (r.headers.get('content-length') || '0'), 10) || 0;
    if (r.body && r.body.cancel) { try { await r.body.cancel(); } catch (e) {} }
    return { url: r.url || url, total: cl, ct: ct };
  } catch (e) { return null; }
}

/* ---------- 兜底：用酷我搜索取 rid，再走可靠的 rid 直链 ----------
   注意：老的 kuwoGetUrl 过滤太严（伴奏/Live 等被剔除）常在云函数环境取不到，
   这里改用 searchKuwo 匹配；歌名必须命中且时长一致，不再取 list[0]。 */
function normTitle(s) {
  return (s || '').replace(/[（(].*$/, '').replace(/[\s\-_]/g, '').trim().toLowerCase();
}
async function fallbackKuwo(title, artist, expectedSec) {
  if (!title) return null;
  const nt = normTitle(title);
  if (nt.length < 2) return null;
  const q = artist ? (title + ' ' + artist) : title;
  try {
    const list = await withTimeout(searchKuwo(q, 20), 5000);
    if (!list || !list.length) return null;
    const byName = list.filter(x => {
      const nx = normTitle(x.title);
      if (!nx || nx.length < 2) return false;
      const exact = nx === nt;
      const lo = Math.min(nx.length, nt.length), hi = Math.max(nx.length, nt.length);
      const contains = lo >= 4 && lo / hi >= 0.6 && (nx.indexOf(nt) >= 0 || nt.indexOf(nx) >= 0);
      return (exact || contains) && durationOk((x.duration || 0) / 1000, expectedSec);
    });
    if (!byName.length) return null;
    let hit = byName.find(x => !artist || (x.artist || '').indexOf(artist.split(/[\/&]/)[0]) >= 0);
    if (!hit) hit = byName[0];
    if (!hit || !hit.id) return null;
    return await withTimeout(fetchKwUrl(String(hit.id).replace('MUSIC_', '')), 5000);
  } catch (e) { /* ignore */ }
  return null;
}

/* ---------- GD音乐台解灰兜底：歌名+歌手严格匹配，避免翻唱/同名歌货不对版 ----------
   参考 AlgerMusicPlayer gdmusic.ts：types=search 依次试 netease / joox / tidal，
   歌名与歌手均匹配后才调 types=url 取直链；仅在网易云直连取不到时使用。 */
const GD_BASE = 'https://music-api.gdstudio.xyz/api.php';
const GD_SOURCES = ['netease', 'joox']; // tidal 实测返回「source is not supported」
const gdCache = new Map();
function gdNorm(s) {
  return String(s || '').replace(/[\s\-_·•&/,，、.()（）\[\]【】]/g, '').toLowerCase();
}
function gdNameMatch(a, b) {
  const x = gdNorm(a), y = gdNorm(b);
  if (!x || !y) return false;
  if (x === y) return true;
  // 包含匹配需足够长且比例接近，避免 "xyz" 之类短词命中无关歌曲
  const lo = Math.min(x.length, y.length), hi = Math.max(x.length, y.length);
  return lo >= 4 && lo / hi >= 0.6 && (x.indexOf(y) >= 0 || y.indexOf(x) >= 0);
}
function gdLevelFromBr(br, url) {
  const u = String(url || '');
  const fmt = /\.flac(\?|$)/i.test(u) ? 'FLAC' : (/\.m4a|\.aac(\?|$)/i.test(u) ? 'AAC' : 'MP3');
  if (/\.flac(\?|$)/i.test(u) || br >= 999) return { level: 'lossless', format: fmt };
  if (br >= 320) return { level: 'exhigh', format: fmt };
  return { level: 'standard', format: fmt };
}
async function gdMusicUrl(title, artist, level) {
  if (!title) return null;
  const lv = normLevel(level);
  const key = gdNorm(title) + '|' + gdNorm(artist) + '|' + lv;
  const c = gdCache.get(key);
  if (c && Date.now() - c.ts < 5 * 60 * 1000) return c.info;
  const q = artist ? (title + ' ' + artist) : title;
  const wantBr = (lv === 'standard') ? '128' : (lv === 'exhigh' ? '320' : '999');
  const artists = String(artist || '').split(/[\/&、,，]/).map(gdNorm).filter(Boolean);
  for (const src of GD_SOURCES) {
    try {
      const surl = GD_BASE + '?types=search&source=' + src + '&name=' + encodeURIComponent(q) + '&count=5&pages=1';
      const sr = await fetchT(surl, { headers: UA }, 4000);
      if (!sr.ok) continue; // 上游 503 / Cloudflare 挑战页直接跳过
      const list = await sr.json();
      if (!Array.isArray(list) || !list.length) continue;
      let hit = null, bestScore = 0;
      for (const item of list) {
        if (!item || !item.id) continue;
        if (!gdNameMatch(title, item.name)) continue;
        const ca = Array.isArray(item.artist) ? item.artist.join(' ') : String(item.artist || '');
        let score = 2;
        if (artists.length) {
          const nca = gdNorm(ca);
          if (!nca) score = 1;
          else if (artists.some(a => nca.indexOf(a) >= 0 || a.indexOf(nca) >= 0)) score = 3;
          else continue; // 歌手对不上 → 拒绝，避免货不对版
        }
        if (score > bestScore) { bestScore = score; hit = item; }
      }
      if (!hit) continue;
      const trackSrc = hit.source || src;
      for (const br of (wantBr === '999' ? ['999', '320'] : [wantBr])) {
        try {
          const uurl = GD_BASE + '?types=url&source=' + encodeURIComponent(trackSrc) +
            '&id=' + encodeURIComponent(hit.id) + '&br=' + br;
          const ur = await fetchT(uurl, { headers: UA }, 4000);
          if (!ur.ok) continue;
          const d = await ur.json();
          if (!d || !/^https?:\/\//.test(d.url || '')) continue;
          const kbps = parseInt(d.br, 10) || (br === '999' ? 320 : (parseInt(br, 10) || 320));
          const mapped = gdLevelFromBr(kbps, d.url);
          const info = { url: d.url, br: kbps * 1000, level: mapped.level, format: mapped.format, via: 'gd', gdSource: trackSrc };
          gdCache.set(key, { ts: Date.now(), info });
          return info;
        } catch (e) { /* try next br */ }
      }
    } catch (e) { /* try next source */ }
  }
  return null;
}

/* ---------- 多音源取链：按来源分派，失败统一兜底酷我 rid 直链 ---------- */
async function getSongUrlBySrc(src, id, title, artist) {
  if (src === 'netease' || !src) {
    const u = await getSongUrl(id, title, artist);
    return u || await fallbackKuwo(title, artist);
  }
  if (src === 'kuwo') {
    // 酷我 rid 直接取链
    try {
      const rid = String(id).replace('MUSIC_', '');
      const direct = await fetchKwUrl(rid);
      if (direct) return direct;
    } catch (e) { /* fallback */ }
  }
  if (src === 'kugou') {
    // 酷狗 hash 取链：官方 getdata 接口（带常用 mid/platid 参数）
    try {
      const u = 'https://wwwapi.kugou.com/yy/index.php?r=play/getdata&hash=' + encodeURIComponent(id) +
        '&mid=1&platid=4&album_id=0&_=' + Date.now();
      const r = await fetchT(u, {
        headers: { 'User-Agent': 'Mozilla/5.0', 'Referer': 'https://www.kugou.com/' }
      });
      const j = await r.json();
      const d = j && j.data;
      if (d && d.play_url) return d.play_url;
    } catch (e) { /* fallback */ }
  }
  if (src === 'qq') {
    // QQ 音乐 mid 取链：moring 公共 vkey 接口
    const tryUrls = [
      'https://api.injahow.cn/meting/?server=qq&type=url&id=' + encodeURIComponent(id),
      'https://vkeys.cn/api/qqmusic/?type=url&mid=' + encodeURIComponent(id)
    ];
    for (const u of tryUrls) {
      try {
        const r = await fetchT(u, { redirect: 'follow' });
        const txt = (await r.text()).trim();
        if (/^https?:\/\//.test(txt)) return txt;
        const ct = r.headers.get('content-type') || '';
        if (r.ok && /audio|mpeg|octet|mp3/i.test(ct)) return u;
      } catch (e) { /* next */ }
    }
  }
  // 统一兜底：歌名+歌手 → 酷我搜索取 rid 直链（宽松匹配，命中率高）
  const kw = await fallbackKuwo(title, artist);
  if (kw) return kw;
  return null;
}

/* ============================================================
   云端音乐库（EdgeOne Blob，免费 1GB / 单值 25MB）
   - 上传：createUploadUrl 预签名直传，文件不经过函数，绕开 6MB body 限制
   - 播放：store.get(stream) + Range 分段，绕开 6MB 响应限制、支持拖进度
   - 元数据：单个 JSON 对象（meta.json），记录曲目列表
   ============================================================ */
const LIB_STORE = 'music-lib';
const STATS_STORE = 'site-stats';          // 在线/累计人数（与音乐库隔离，避免污染 meta.json）
const VISITOR_PREFIX = 'visitors/';
const ONLINE_WINDOW = 3 * 60 * 1000;      // 3 分钟内有心跳算在线
const META_KEY = 'meta.json';
const BLOB_MAX = 25 * 1024 * 1024;   // 单文件 25MB 上限
const LIB_QUOTA = 1 * 1024 * 1024 * 1024; // 库总量 1GB
const CHUNK_MAX = 5 * 1024 * 1024;  // 单次响应上限 5MB（平台响应 body 上限 6MB，留余量）

/* ---------- 管理鉴权（只保护写操作；list/audio 公开可听） ----------
   管理密码不写入前端，存于 Blob 的 passwd.txt（sha256 摘要），
   首次由内置初始密码激活；用户登录后换取 7 天有效的 HMAC 令牌，
   上传/登记/删除必须携带令牌，避免任何人篡改云端曲库。          */
const AUTH_KEY = 'passwd.sha256';
const INIT_PASS = '';   // 初始密码只从 EdgeOne 环境变量 INIT_PASS 读取，不在源码中硬编码
const TOKEN_TTL = 7 * 24 * 3600 * 1000; // 令牌有效期 7 天

function sha256(s) { return crypto.createHash('sha256').update(String(s)).digest('hex'); }
function b64url(buf) { return Buffer.from(buf).toString('base64').replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_'); }
async function adminHash(context) {
  let p = null;
  try { p = await libStore().get(AUTH_KEY, { type: 'json', consistency: 'strong' }); } catch (e) { /* missing */ }
  if (typeof p === 'string' && p) return p;
  const envPass = String((context && context.env && context.env.INIT_PASS) || INIT_PASS || '').trim();
  if (!envPass) return null;
  const h = sha256(envPass);
  await libStore().setJSON(AUTH_KEY, h);   // 首次激活：把初始密码摘要落盘
  return h;
}
function signToken(hash, exp) {
  const sig = crypto.createHmac('sha256', hash).update('cloudadmin:' + exp).digest();
  return exp + '.' + b64url(sig);
}
function verifyToken(token, hash) {
  if (!token || typeof token !== 'string') return false;
  const dot = token.indexOf('.');
  if (dot < 0) return false;
  const exp = parseInt(token.slice(0, dot), 10);
  if (!exp || Date.now() > exp) return false;
  const sig = token.slice(dot + 1);
  const expect = b64url(crypto.createHmac('sha256', hash).update('cloudadmin:' + exp).digest());
  return sig.length === expect.length && crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expect));
}
async function isAdmin(req, context) {
  const t = req.headers.get('x-admin-token') || new URL(req.url).searchParams.get('at') || '';
  return verifyToken(t, await adminHash(context));
}
function unauthorized() { return json({ error: 'unauthorized', msg: '需要管理密码：请在云端页点「管理」解锁' }, 401, CORS); }

function libStore() { return getStore(LIB_STORE); }
function statsStore() { return getStore({ name: STATS_STORE, consistency: 'strong' }); }

/* ---------- 词曲全解：正文 + 评论（独立 store，按歌曲隔离） ----------
   song 用前端 trackKey() 的原始值（如 N:123 / C:audio/x.mp3 / L:xx），
   这里 hash 成 32 位十六进制做 Blob key，避免冒号/斜杠/中文引发路径问题。 */
const NOTES_STORE = 'song-notes';
function notesStore() { return getStore({ name: NOTES_STORE, consistency: 'strong' }); }
function songHash(song) { return crypto.createHash('sha256').update(String(song)).digest('hex').slice(0, 32); }
function noteKey(song) { return 'note_' + songHash(song) + '.json'; }
function commentKey(song) { return 'cmt_' + songHash(song) + '.json'; }
function publicComment(x) { return { id: x.id, nick: x.nick, text: x.text, at: x.at }; }

/* ---------- 词曲全解 · 网络诠释 ----------
   素材：网易云公开接口（歌曲详情 / 歌词 / 热评），由云函数出站抓取，免 Key。
   归纳：通用 OpenAI 兼容 chat/completions，密钥只从 context.env 读，绝不下发前端；
         未配置 LLM_API_KEY 时自动降级为「只展示整理后的真实素材」。
   缓存：每首歌只抓一次并存 Blob，之后所有人读缓存，几乎不增加流量。 */
const AUTO_VER = 2;   // 缓存结构版本：升级后旧缓存自动失效重抓
function autoKey(song) { return 'auto_' + songHash(song) + '.json'; }
function cleanLyric(lrc) {
  return String(lrc || '').split('\n')
    .map(s => s.replace(/^\[[^\]]*\]/, '').trim())
    .filter(s => s && !/^(作词|作曲|编曲|演唱|制作人|歌词|Lyric|Composer|Producer)/i.test(s))
    .join('\n').slice(0, 3000);
}
function pickComments(j, n) {
  const arr = (j && j.hotComments) || [];
  return arr.map(c => ({
    nick: String((c.user && c.user.nickname) || '匿名').slice(0, 20),
    text: String(c.content || '').trim().slice(0, 300),
    liked: c.likedCount || 0
  })).filter(c => c.text).sort((a, b) => b.liked - a.liked).slice(0, n || 6);
}
async function neJSON(u, ms) {
  const r = await fetchT(u, { headers: UA }, ms || 9000);
  return r.json();
}
async function noteAutoMaterial(song, forcedId) {
  // 统一身份格式 S:歌名|歌手
  const raw = song.indexOf('S:') === 0 ? song.slice(2) : song;
  const parts = raw.split('|');
  const title = parts[0] || '', artist = parts[1] || '';
  const norm = s => String(s || '').toLowerCase().replace(/\s+/g, '');
  const normArtist = s => String(s || '').toLowerCase().replace(/[\s·、,，/&()（）]/g, '');
  // 翻唱/伴奏/改编版一律不作为原曲素材来源，避免「晴天」匹配到同名翻唱
  const badTitle = t => /(原唱|翻唱|女声版|男生版|钢琴版|吉他版|dj|伴奏|cover|纯音乐|remix|串烧|live版|翻自)/i.test(t || '');
  let id = String(forcedId || '').replace(/[^0-9]/g, '').slice(0, 20);
  if (!id) {
    // 只认「歌名完全一致 + 歌手匹配」的候选；两种查询词都试，仍无则宁缺毋滥
    const pick = list => (list || []).find(s => norm(s.title) === norm(title) && !badTitle(s.title) &&
      artist && (normArtist(s.artist).indexOf(normArtist(artist)) >= 0 ||
                 normArtist(artist).indexOf(normArtist(s.artist)) >= 0));
    for (const q of [[title, artist].filter(Boolean).join(' '), title]) {
      let list = [];
      try { list = await searchBySource(q, 12, 'netease'); } catch (e) {}
      const hit = pick(list);
      if (hit) { id = String(hit.id || '').replace(/[^0-9]/g, '').slice(0, 20); break; }
    }
  }
  if (!id) return null;
  const base = 'https://music.163.com/api';
  const [d, l, c] = await Promise.all([
    neJSON(base + '/song/detail?ids=%5B' + id + '%5D').catch(() => null),
    neJSON(base + '/song/lyric?id=' + id + '&lv=1&kv=1&tv=-1').catch(() => null),
    neJSON(base + '/v1/resource/comments/R_SO_4_' + id + '?limit=30&offset=0').catch(() => null)
  ]);
  const s = d && d.songs && d.songs[0];
  const detail = s ? {
    name: String(s.name || ''),
    alias: (s.alias || []).join(' / '),
    artist: (s.artists || []).map(a => a.name).join(' / '),
    album: (s.album && s.album.name) || '',
    publishTime: s.publishTime || 0
  } : null;
  const lyric = cleanLyric(l && l.lrc && l.lrc.lyric);
  const comments = pickComments(c, 6);
  // 三项全空说明这次抓取失败：不缓存，下次打开会重试
  if (!detail && !lyric && !comments.length) return null;
  return { id, detail, lyric, comments };
}
async function noteLLMInterpret(env, m) {
  const key = String((env && env.LLM_API_KEY) || '').trim();
  if (!key) return { text: '', state: 'unconfigured' };
  const base = String((env && env.LLM_BASE_URL) || 'https://api.deepseek.com').replace(/\/+$/, '');
  const model = String((env && env.LLM_MODEL) || 'deepseek-chat').trim();
  const d = m.detail || {};
  const material = [
    '歌曲：' + (d.name || '') + (d.artist ? ' — ' + d.artist : ''),
    d.alias ? '别名/背景：' + d.alias : '',
    d.album ? '专辑：' + d.album : '',
    m.lyric ? '歌词：\n' + m.lyric.slice(0, 1200) : '',
    m.comments.length ? '听众热评：\n' + m.comments.map(c => '- ' + c.text).join('\n') : ''
  ].filter(Boolean).join('\n');
  try {
    const r = await fetchT(base + '/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + key },
      body: JSON.stringify({
        model, temperature: 0.7, max_tokens: 900,
        messages: [
          { role: 'system', content: '你是资深华语流行音乐赏析撰稿人。只依据给定素材，用简体中文写约400-600字的「词曲诠释」：创作/收录背景、歌词主题与意象、曲风与情绪、听众共鸣点，分4个小标题各2-3句。素材没有的信息不要编造，素材少就如实少写。不要出现"根据素材""网友评论""歌词显示"等字眼，直接写成赏析文字。' },
          { role: 'user', content: material }
        ]
      })
    }, 25000);
    const j = await r.json();
    const text = j && j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content;
    return text ? { text: String(text).slice(0, 4000), state: 'ok' } : { text: '', state: 'failed' };
  } catch (e) { return { text: '', state: 'failed' }; }
}
/* ---------- 访客统计（12-02 二次修复：读写防御） ----------
   老毛病：agg.json 单文件「读-改-写」，readAgg() 读失败时返回空账本，
   migrateLegacyVisitors() 又无条件把空账本用旧 visitors/ 重建后写回 ——
   一次 KV 读抖动就把历史 ids 与 maxTotal 整体抹掉（72 → 22，11-28 已掉过一次 100+ → 49）。
   三条硬规则：
     1) 读失败 / 结构损坏 → null，所有写路径遇 null 直接跳过，绝不写空账本；
     2) 历史峰值放独立 key peak.json，agg.json 被整体替换也兜得住；
     3) 写回前二次读取 + 合并，防并发读-改-写互相覆盖丢 ID。                  */
const AGG_KEY = 'agg.json';
const PEAK_KEY = 'peak.json';
let lastGoodTotal = 0;          // 本实例上次成功读到的累计，仅用于读失败兜底
/* 单实例写串行锁：read-改-write 之间仍有窗口，仅靠二次读取合并挡不住并发心跳
   （本地注入实测 5 并发只留下 1 个 ID）。把写路径排队，保证本实例内不互相覆盖。
   跨实例仍靠 peak.json 兜住累计显示值。 */
let aggLock = Promise.resolve();
function withAggLock(fn) {
  const run = aggLock.then(fn, fn);
  aggLock = run.catch(() => {});
  return run;
}

async function readPeak() {
  try {
    const v = await statsStore().get(PEAK_KEY, { type: 'json', consistency: 'strong' });
    const n = Number(v && v.total);
    return Number.isFinite(n) && n > 0 ? n : 0;
  } catch (e) { return 0; }
}
async function writePeak(n) {
  try {
    if (n > (await readPeak())) await statsStore().setJSON(PEAK_KEY, { total: n, at: Date.now() });
  } catch (e) {}
}
/* 读失败 / 结构损坏 → null（绝不可当成空账本写回）。
   key 确实不存在且没有任何历史统计时，才允许创建全新账本。 */
async function readAgg() {
  let v;
  try { v = await statsStore().get(AGG_KEY, { type: 'json', consistency: 'strong' }); }
  catch (e) { return null; }
  if (v == null) {
    if (lastGoodTotal > 0 || (await readPeak()) > 0) return null;   // 有历史却读不到 = 读抖动
    return { ids: {}, maxTotal: 0, migrated: false, fresh: true };
  }
  if (!v.ids || typeof v.ids !== 'object') return null;
  if (typeof v.maxTotal !== 'number') v.maxTotal = Object.keys(v.ids).length;
  return v;
}
/* 写回前二次读取 + 合并：捡回并发请求刚写进去的 ID、取双方 maxTotal 较大值。
   二次读失败 / 结构损坏 / 有历史却读空 → 放弃本次写，绝不盲写覆盖。 */
async function writeAggMerged(agg) {
  let cur;
  try { cur = await statsStore().get(AGG_KEY, { type: 'json', consistency: 'strong' }); }
  catch (e) { return false; }
  if (cur != null) {
    if (!cur.ids || typeof cur.ids !== 'object') return false;
    for (const k of Object.keys(cur.ids)) {
      if (!(k in agg.ids)) agg.ids[k] = cur.ids[k];
      else if (Number(cur.ids[k]) > Number(agg.ids[k])) agg.ids[k] = cur.ids[k];
    }
    if (typeof cur.maxTotal === 'number') agg.maxTotal = Math.max(Number(agg.maxTotal) || 0, cur.maxTotal);
    if (cur.migrated) agg.migrated = true;
  } else if (lastGoodTotal > 0 || (await readPeak()) > 0) {
    return false;                       // 有历史却读空 = 读抖动，不写
  }
  delete agg.fresh;
  agg.maxTotal = Math.max(Number(agg.maxTotal) || 0, Object.keys(agg.ids).length);
  try { await statsStore().setJSON(AGG_KEY, agg); } catch (e) { return false; }
  await writePeak(Object.keys(agg.ids).length);
  return true;
}
/* 11-28 改聚合时旧 visitors/<id>.json 未迁移；只在拿到有效 agg 时补一次。 */
async function migrateLegacyVisitors(agg) {
  if (!agg || agg.migrated) return agg;
  let blobs = [];
  try {
    const r = await statsStore().list({ prefix: VISITOR_PREFIX, consistency: 'strong' });
    blobs = (r && r.blobs) || [];
  } catch (e) { return agg; }                 // list 失败不误标记、也不写回
  let added = 0;
  for (const b of blobs) {
    const m = /^visitors\/([a-zA-Z0-9_-]{6,64})\.json$/.exec(String((b && b.key) || ''));
    if (!m) continue;
    if (!agg.ids[m[1]]) { agg.ids[m[1]] = 0; added++; }   // 0 = 很久以前，不计入在线
  }
  agg.migrated = true;
  await writeAggMerged(agg);
  if (added) console.log('[stats] legacy visitors merged:', added, '| ids:', Object.keys(agg.ids).length);
  return agg;
}
async function pingVisitor(id) {
  return withAggLock(async () => {
    let agg = await readAgg();
    if (!agg) return;                        // 读失败：不写，保住历史数据
    agg = await migrateLegacyVisitors(agg);
    if (!agg) return;
    agg.ids[id] = Date.now();
    await writeAggMerged(agg);
  });
}
async function removeVisitor(id) {
  return withAggLock(async () => {
    const agg = await readAgg();
    if (!agg || !agg.ids[id]) return;
    delete agg.ids[id];
    const n = Object.keys(agg.ids).length;
    agg.maxTotal = n;
    try {
      await statsStore().setJSON(AGG_KEY, agg);
      // clean 是「撤销这条 test 记录」，峰值同步回落到真实设备数
      await statsStore().setJSON(PEAK_KEY, { total: n, at: Date.now() });
      lastGoodTotal = n;
    } catch (e) {}
  });
}
async function readStats() {
  let agg = await readAgg();
  if (!agg) return { online: 0, total: Math.max(lastGoodTotal, await readPeak()) };
  if (!agg.migrated) agg = await withAggLock(() => migrateLegacyVisitors(agg));
  if (!agg) return { online: 0, total: Math.max(lastGoodTotal, await readPeak()) };
  const cutoff = Date.now() - ONLINE_WINDOW;
  const ids = Object.keys(agg.ids);
  let online = 0;
  for (const id of ids) if (agg.ids[id] >= cutoff) online++;
  // 累计只增不减：agg.maxTotal 与 agg.json 同文件、可能被整体替换，不再作为来源；
  // 改用独立 peak.json 兜底（新部署时 peak 为空，total 自然回落到当前真实设备数）。
  const total = Math.max(ids.length, await readPeak());
  lastGoodTotal = total;
  return { online, total };
}
async function readMeta() {
  const m = await libStore().get(META_KEY, { type: 'json', consistency: 'strong' });
  return Array.isArray(m) ? m : [];
}
async function writeMeta(list) {
  await libStore().setJSON(META_KEY, list);
}
function safeKey(name) {
  const ext = (name.match(/\.[a-z0-9]+$/i) || ['.mp3'])[0].toLowerCase();
  return 'audio/' + Date.now() + '-' + crypto.randomBytes(6).toString('hex') + ext;
}
function ctOf(name) {
  const e = (name.match(/\.([a-z0-9]+)$/i) || [,'mp3'])[1].toLowerCase();
  return ({ mp3: 'audio/mpeg', m4a: 'audio/mp4', aac: 'audio/aac', wav: 'audio/wav',
    flac: 'audio/flac', ogg: 'audio/ogg', opus: 'audio/ogg', wma: 'audio/x-ms-wma' })[e] || 'application/octet-stream';
}

/* ---------- 服务端音频时长解析（不依赖浏览器 Audio，手机端读不到时长时兜底） ----------
   只读取文件头最多 2MB，按容器格式解析；返回毫秒，失败返回 0。            */
async function readAudioHead(key, limit) {
  const max = limit || 2 * 1024 * 1024;
  const obj = await libStore().get(key, { type: 'stream' });
  if (obj == null) return null;
  if (obj instanceof ArrayBuffer) return Buffer.from(obj.slice(0, max));
  if (!(obj instanceof ReadableStream)) return Buffer.from(String(obj).slice(0, max));
  const reader = obj.getReader(); const parts = []; let total = 0;
  try {
    while (total < max) {
      const { done, value } = await reader.read();
      if (done) break;
      const b = value instanceof Uint8Array ? value : new Uint8Array(value);
      const take = Math.min(b.byteLength, max - total);
      if (take <= 0) break;
      parts.push(Buffer.from(take === b.byteLength ? b : b.subarray(0, take)));
      total += take;
    }
  } catch (e) { /* 读取失败则返回已读到部分 */ }
  try { await reader.cancel(); } catch (e) { /* ignore */ }
  return Buffer.concat(parts);
}

function parseAudioDuration(buf, ext, fullSize) {
  if (!buf || buf.length < 12) return 0;
  try {
    let ms = 0;
    if (ext === '.mp3') ms = parseMp3(buf, fullSize);
    else if (ext === '.m4a' || ext === '.mp4' || ext === '.aac') ms = parseMp4(buf);
    else if (ext === '.wav') ms = parseWav(buf);
    else if (ext === '.flac') ms = parseFlac(buf);
    return (Number.isFinite(ms) && ms > 0 && ms < 24 * 3600 * 1000) ? Math.round(ms) : 0;
  } catch (e) { return 0; }
}

function parseMp3(b, fullSize) {
  // 跳过 ID3v2（syncsafe 尺寸）
  let off = 0;
  if (b.length >= 10 && b.toString('ascii', 0, 3) === 'ID3') {
    const sz = ((b[6] & 0x7f) << 21) | ((b[7] & 0x7f) << 14) | ((b[8] & 0x7f) << 7) | (b[9] & 0x7f);
    off = 10 + sz + ((b[5] & 0x10) ? 10 : 0);
  }
  // 找第一个 MPEG 帧同步字
  let sync = -1;
  for (let i = off; i + 4 < b.length && i < off + 65536; i++) {
    if (b[i] === 0xff && (b[i + 1] & 0xe0) === 0xe0) { sync = i; break; }
  }
  if (sync < 0) return 0;
  const verBits = (b[sync + 1] >> 3) & 3;   // 3=MPEG1, 2=MPEG2, 0=MPEG2.5
  const layer = (b[sync + 1] >> 1) & 3;     // 1=Layer III
  const brIdx = (b[sync + 2] >> 4) & 0xf;
  const srIdx = (b[sync + 2] >> 2) & 3;
  if (layer !== 1 || brIdx === 0 || brIdx === 15 || srIdx === 3) return 0;
  const SR = [44100, 48000, 32000];
  const sr = SR[srIdx] / (verBits === 3 ? 1 : verBits === 2 ? 2 : 4);
  const BR1 = [0,32,40,48,56,64,80,96,112,128,160,192,224,256,320,0];
  const BR2 = [0,8,16,24,32,40,48,56,64,80,96,112,128,144,160,0];
  const br = (verBits === 3 ? BR1[brIdx] : BR2[brIdx]) * 1000;
  if (!sr || !br) return 0;
  const total = fullSize > 0 ? fullSize : b.length;
  // Xing / Info 头里的帧数（VBR 用）。严格校验，避免误匹配文件中偶然出现的 "Info" 字节。
  const side = verBits === 3 ? 32 : 17;
  const x = sync + 4 + side;
  if (x + 16 <= b.length && (b.toString('ascii', x, x + 4) === 'Xing' || b.toString('ascii', x, x + 4) === 'Info')) {
    const flags = b.readUInt32BE(x + 8);
    const frames = b.readUInt32BE(x + 12);
    const spf = verBits === 3 ? 1152 : 576;
    const frameBytes = br * spf / sr;             // 每帧字节数
    const implied = frames * frameBytes;          // 由帧数反推的文件大小
    // flags 只能是 0x1/0x2/0x4/0x8 的组合；反推大小须落在真实大小 ±20% 内
    if ((flags & ~0xf) === 0 && (flags & 1) && frames > 0 &&
        implied > total * 0.8 && implied < total * 1.2) {
      return frames * spf / sr * 1000;
    }
  }
  // CBR：按音频数据字节数 ÷ 码率估算
  const padding = b[sync + 2] & 1;
  const audioBytes = Math.max(0, total - off - padding);
  return audioBytes * 8 / br * 1000;
}

function parseMp4(b) {
  let p = 0;
  while (p + 8 <= b.length) {
    let size = b.readUInt32BE(p), type = b.toString('ascii', p + 4, p + 8);
    let hdr = 8;
    if (size === 1) { if (p + 16 > b.length) break; size = Number(b.readBigUInt64BE(p + 8)); hdr = 16; }
    if (size === 0) size = b.length - p;
    if (size < hdr || p + size > b.length) break;
    if (type === 'mvhd') {
      const ver = b[p + hdr];
      if (ver === 1) {
        const ts = b.readUInt32BE(p + hdr + 20), du = Number(b.readBigUInt64BE(p + hdr + 24));
        if (ts > 0) return du / ts * 1000;
      } else if (ver === 0) {
        const ts = b.readUInt32BE(p + hdr + 12), du = b.readUInt32BE(p + hdr + 16);
        if (ts > 0) return du / ts * 1000;
      }
    }
    if (type === 'moov' || type === 'trak' || type === 'mdia') {
      const r = parseMp4Box(b, p + hdr, p + size);
      if (r) return r;
    }
    p += size;
  }
  return 0;
}
function parseMp4Box(b, start, end) {
  let p = start;
  while (p + 8 <= end) {
    let size = b.readUInt32BE(p), type = b.toString('ascii', p + 4, p + 8);
    let hdr = 8;
    if (size === 1) { if (p + 16 > end) break; size = Number(b.readBigUInt64BE(p + 8)); hdr = 16; }
    if (size === 0) size = end - p;
    if (size < hdr || p + size > end) break;
    if (type === 'mvhd') {
      const ver = b[p + hdr];
      if (ver === 1) { const ts = b.readUInt32BE(p + hdr + 20), du = Number(b.readBigUInt64BE(p + hdr + 24)); if (ts > 0) return du / ts * 1000; }
      else { const ts = b.readUInt32BE(p + hdr + 12), du = b.readUInt32BE(p + hdr + 16); if (ts > 0) return du / ts * 1000; }
    }
    if (type === 'trak' || type === 'mdia') { const r = parseMp4Box(b, p + hdr, p + size); if (r) return r; }
    p += size;
  }
  return 0;
}

function parseWav(b) {
  if (b.toString('ascii', 0, 4) !== 'RIFF' || b.toString('ascii', 8, 12) !== 'WAVE') return 0;
  let p = 12, byteRate = 0, dataSize = 0;
  while (p + 8 <= b.length) {
    const type = b.toString('ascii', p, p + 4), size = b.readUInt32LE(p + 4);
    if (type === 'fmt ' && p + 16 <= b.length) byteRate = b.readUInt32LE(p + 8 + 8);
    if (type === 'data') { dataSize = size; break; }
    p += 8 + size + (size & 1);
  }
  return (byteRate > 0 && dataSize > 0) ? dataSize / byteRate * 1000 : 0;
}

function parseFlac(b) {
  if (b.toString('ascii', 0, 4) !== 'fLaC' || b.length < 42) return 0;
  if ((b[4] & 0x7f) !== 0) return 0; // STREAMINFO 必须是第一个块
  const sr = ((b[18] & 0x0f) << 14) | (b[19] << 6) | (b[20] >> 2);
  const samples = ((b[21] & 0x0f) * 0x100000000) + b.readUInt32BE(22);
  return (sr > 0 && samples > 0) ? samples / sr * 1000 : 0;
}

/* ---------- 音乐视频（网易云 MV 网络流，不落本地/云端） ----------
   /api/video/list?page=&sub=  推荐 MV：page=1 榜单，2..21 热门关键词轮换；sub 批内分页
   /api/video/search?q=&page=  搜索指定 MV（从歌曲搜索结果取 mvid，每页 100 首）
   /api/video/stream?id=  取 MV 播放直链（weapi /weapi/song/enhance/play/mv/url）后流式透传，
                          支持 Range，供页面 <video> 直接播。走网易云同系域名，云函数可达。
   免费、无需登录、不存任何文件。 */
const MV_UA = { 'User-Agent': 'Mozilla/5.0', 'Referer': 'https://music.163.com/' };
function mapMv(m) {
  return {
    id: m.id,
    title: m.name || '',
    author: m.artistName || (m.artists && m.artists[0] && m.artists[0].name) || '',
    pic: m.cover ? String(m.cover).replace(/^http:/, 'https:') : '',
    duration: m.duration || 0,
    play: m.playCount || 0
  };
}
/* /weapi/mv/first 忽略 offset，无论第几页都返回同一批，已弃用。
   改用真正可分页的 MV 榜单（约 50 条）作为首批，
   后续批次轮换热歌榜歌手的 MV（走歌曲搜索的 mvid），保证「换一批」内容真的不同。 */
let _mvTopCache = { at: 0, list: [] };
async function neteaseMvToplist() {
  if (_mvTopCache.list.length && Date.now() - _mvTopCache.at < 30 * 60 * 1000) return _mvTopCache.list;
  const all = [];
  for (const off of [0, 30]) {
    try {
      const j = await neteasePost('/weapi/mv/toplist', { area: '', limit: 30, total: true, offset: off });
      if (j.code === 200 && Array.isArray(j.data)) all.push.apply(all, j.data);
    } catch (e) { /* 单个分页失败不影响另一页 */ }
  }
  const seen = {}, list = [];
  all.forEach(m => { if (m && m.id && !seen[m.id]) { seen[m.id] = 1; list.push(mapMv(m)); } });
  if (!list.length) throw new Error('mv toplist empty');
  _mvTopCache = { at: Date.now(), list };
  return list;
}
// 换一批时轮换的热门关键词（都确认能搜到 MV）；page=1 是 MV 榜单
const MV_HOT_KEYWORDS = ['周杰伦', '林俊杰', '薛之谦', '抖音热歌', '经典老歌', '王力宏', '蔡依林',
  '五月天', 'Beyond', '刘德华', '张学友', '邓紫棋', '周深', '李荣浩', '古风歌曲', '流行歌曲',
  'Taylor Swift', '张韶涵', '毛不易', '经典歌曲'];
async function neteaseMvList(page, sub) {
  const pg = Math.max(1, Math.min(21, parseInt(page, 10) || 1));
  const sb = Math.max(1, Math.min(10, parseInt(sub, 10) || 1));
  if (pg === 1) {
    const top = await neteaseMvToplist();
    const start = (sb - 1) * 30;
    const slice = top.slice(start, start + 30);
    if (!slice.length) throw new Error('mv empty');
    return slice;
  }
  const q = MV_HOT_KEYWORDS[(pg - 2) % MV_HOT_KEYWORDS.length];
  const list = await neteaseMvSearch(q, sb);
  if (!list.length) throw new Error('mv empty');
  return list;
}
/* 搜索 MV：网易云 MV 专用搜索接口已下线（404），改从歌曲搜索结果里取 mvid，
   再用同一个 /api/video/url 拿 MV 直链。每页 100 首歌，去重后返回 MV 列表。 */
async function neteaseMvSearch(q, page) {
  const pg = Math.max(1, Math.min(20, parseInt(page, 10) || 1));
  const limit = 100;
  const u = 'https://music.163.com/api/search/get?type=1&s=' + encodeURIComponent(q) +
    '&limit=' + limit + '&offset=' + ((pg - 1) * limit);
  const j = await fetchT(u, { headers: UA }, 15000).then(r => r.json());
  const songs = j && j.result && j.result.songs;
  if (!Array.isArray(songs)) return [];
  const seen = {}, out = [];
  songs.forEach(s => {
    const id = s && (s.mvid || s.mv);
    if (!id || seen[id]) return;
    seen[id] = 1;
    out.push({
      id: id,
      title: s.name || '',
      author: (s.artists || []).map(a => a.name).join('/'),
      pic: (s.album && (s.album.picUrl || s.album.blurPicUrl)) || '',
      duration: s.duration || 0,
      play: 0
    });
  });
  return out.filter(m => m.title);
}
async function neteaseMvUrl(id) {
  if (!/^\d{1,15}$/.test(String(id))) throw new Error('bad mv id');
  const j = await neteasePost('/weapi/song/enhance/play/mv/url', { id: String(id), r: 720 });
  const d = j.data || {};
  if (j.code !== 200 || !d.url) throw new Error('mv url code ' + j.code);
  return String(d.url).replace(/^http:/, 'https:');
}

/* ---------- 免费短剧（苹果CMS V10 公开采集接口 · 非凡 / 光速双源） ----------
   两个源都走苹果CMS V10 provide/vod，字段一致，但结构不同：
   · 非凡 ffzy：短剧单一分类 t=36，每部剧「分集 m3u8」（vod_play_url 按 # 分集）。
   · 光速 gs ：短剧分布在 t=44..52 共 9 类，每部剧「整剧单 m3u8」（AES-128 加密，
               key/ts 均返回 Access-Control-Allow-Origin:*，hls.js 可直连）；
               光速 wd= 搜索被 Cloudflare 拦，改用「按分类拉取 + 本地过滤」。
   接口统一加 src=ffzy|gs（缺省 ffzy，向后兼容）；每条记录带 src 字段，
   前端 id 用 "src:id" 前缀，观看进度按源隔离，避免两源同 id 串台。 */
const DR_SOURCES = {
  ffzy: { name: '非凡资源', api: 'https://api.ffzyapi.com/api.php/provide/vod', listT: 36 },
  gs:   { name: '光速资源', api: 'https://api.guangsuapi.com/api.php/provide/vod', listT: 0 },
  /* 以下 3 个源仅供 /api/movie/* 电影/剧集使用，短剧模块仍只用 ffzy|gs。
     2026-12-12 EdgeOne 云函数出口实测均为 HTTP 200（见 drProbe 候选自检项）。 */
  lz:   { name: '量子资源', api: 'https://lzzyapi.com/api.php/provide/vod/', listT: 0 },
  bfzy: { name: '暴风资源', api: 'https://apibfzy.com/api.php/provide/vod/', listT: 0 },
  wj:   { name: '无尽资源', api: 'https://api.wujinapi.com/api.php/provide/vod/', listT: 0 }
};
/* 各源短剧总量「已核实快照」：2026-12-01 由本机直连上游 ac=list 取真实 total 得到。
   非凡 = 短剧大类 t=36 的 total；光速 = 9 个短剧分类 t=44..52 的 total 之和（不含全站电影/剧集）。
   用途：EdgeOne 边缘出口曾出现 api.guangsuapi.com 整体 fetch failed（gs_api ERR），
   实时统计拿不到时用它兜底，保证分类弹窗底部仍显示真实数量而非空白/0。
   实时请求一旦恢复会优先用实时值（快照不写缓存，每次都会重试实时）。 */
const DR_COUNT_SNAPSHOT = {
  ffzy: { total: 19875, cats: 12, verifiedAt: '2026-12-01' },
  gs:   { total: 40246, cats: 11, verifiedAt: '2026-12-01' }
};
const DR_UA = { 'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15' };
const DR_CATS = [
  { id: 'all',        name: '全部短剧',   kw: '' },
  { id: 'finish',     name: '✅ 完结精选', kw: '' },
  { id: 'dushi',      name: '现代都市',   kw: '都市' },
  { id: 'zongcai',    name: '言情总裁',   kw: '总裁' },
  { id: 'chongsheng', name: '重生逆袭',   kw: '重生' },
  { id: 'chuanyue',   name: '穿越年代',   kw: '穿越' },
  { id: 'shuangju',   name: '逆袭爽剧',   kw: '逆袭' },
  { id: 'jiating',    name: '家庭婚姻',   kw: '婚姻' },
  { id: 'fuchou',     name: '复仇虐渣',   kw: '复仇' },
  { id: 'xuanhuan',   name: '玄幻脑洞',   kw: '玄幻' },
  { id: 'zhanshen',   name: '战神龙王',   kw: '战神' },
  { id: 'aiman',      name: 'AI漫剧',     kw: 'AI' }
];
/* 光速源用真实短剧分类 ID 做题材浏览（不用 wd，避开 Cloudflare） */
const GS_TS = [44, 45, 46, 47, 48, 49, 50, 51, 52];
const GS_CATS = [
  { id: 'all',          name: '全部短剧',   ts: GS_TS },
  { id: 'finish',       name: '✅ 完结精选', ts: GS_TS },
  { id: 'gs_guzhuang',  name: '古装仙侠',   ts: [44] },
  { id: 'gs_dushi',     name: '现代都市',   ts: [45] },
  { id: 'gs_chuanyue',  name: '穿越年代',   ts: [46] },
  { id: 'gs_zongcai',   name: '言情总裁',   ts: [47] },
  { id: 'gs_lishi',     name: '重生民国',   ts: [48] },
  { id: 'gs_shuangju',  name: '反转爽剧',   ts: [49] },
  { id: 'gs_xuanhuan',  name: '脑洞悬疑',   ts: [50] },
  { id: 'gs_erbian',    name: '擦边短剧',   ts: [51] },
  { id: 'gs_ai',        name: 'AI漫剧',     ts: [52] }
];
function drSource(src) { return DR_SOURCES[String(src)] || DR_SOURCES.ffzy; }
function drCatsOf(src) { return String(src) === 'gs' ? GS_CATS : DR_CATS; }
const drCache = new Map();
function drCacheGet(k) { const v = drCache.get(k); return v && Date.now() - v.t < 1800000 ? v.d : null; }
function drCacheSet(k, d) { drCache.set(k, { t: Date.now(), d }); }

async function drGet(qs, src) {
  const s = drSource(src);
  // EdgeOne 边缘出口对上游域名偶发 fetch failed（同一实例内 m3u8 通、api 不通）。
  // 轻量重试 2 次，间隔递增，提升瞬时故障自愈率；短剧/电影共用此函数，一并受益。
  let lastErr;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const r = await fetchT(s.api + '?' + qs, { headers: DR_UA }, 14000);
      const t = await r.text();
      let j; try { j = JSON.parse(t); } catch (e) { throw new Error('dr non-json: ' + t.slice(0, 60)); }
      if (!j || !Array.isArray(j.list)) throw new Error('dr bad response');
      return j;
    } catch (e) {
      lastErr = e;
      if (attempt < 2) await new Promise(res => setTimeout(res, 250 * (attempt + 1)));
    }
  }
  throw lastErr;
}
function drFinish(remarks) {
  const s = String(remarks || '');
  if (/完结|全集|已完/.test(s)) return 2;
  if (/更新至|连载|更新中/.test(s)) return 1;
  return 0;
}
function drBrief(v, src) {
  const s = DR_SOURCES[String(src)] ? String(src) : 'ffzy';
  return {
    id: s + ':' + String(v.vod_id || ''), title: String(v.vod_name || ''),
    src: s, remarks: String(v.vod_remarks || ''), finish: drFinish(v.vod_remarks),
    type: String(v.type_name || ''), time: String(v.vod_time || '')
  };
}
/* ac=list 不含封面/简介，用批量 ac=detail 补齐。
   注意该接口每次最多只返回 20 条（请求 30 也只回 20），必须按 20 分批并发再合并。 */
async function drDecorate(items, src) {
  if (!items.length) return items;
  const s = DR_SOURCES[String(src)] ? String(src) : 'ffzy';
  const ids = items.map(x => String(x.id).replace(/^\w+:/, ''));  // 去掉 src: 前缀
  const key = 'detail:' + s + ':' + ids.join(',');
  let det = drCacheGet(key);
  if (!det) {
    const chunks = [];
    for (let i = 0; i < ids.length; i += 20) chunks.push(ids.slice(i, i + 20).join(','));
    const parts = await Promise.all(chunks.map(async c => {
      try { const j = await drGet('ac=detail&ids=' + c, s); return j.list || []; }
      catch (e) { return []; }
    }));
    const m = {};
    parts.forEach(list => list.forEach(v => { m[String(v.vod_id)] = v; }));
    det = m; drCacheSet(key, m);
  }
  return items.map(x => {
    const v = det[String(x.id).replace(/^\w+:/, '')] || {};
    return Object.assign(x, {
      pic: String(v.vod_pic || ''),
      content: String(v.vod_content || '').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').trim().slice(0, 120),
      actor: String(v.vod_actor || '').split(/[,，]/).slice(0, 3).join(' / '),
      total: Number(v.vod_total) || 0,
      isend: Number(v.vod_isend) || 0
    });
  });
}
/* 一批 30 部：非凡两页各 20 条拼一批；光速多分类各取若干页再合并。
   fetcher(pg) 返回原始 vod 数组；题材优先「短剧」类；完结优先排序。 */
async function drFetchBatch(fetcher, src, page, onlyFinish) {
  const pg = Math.max(1, Number(page) || 1);
  const pages = await Promise.all([
    fetcher(pg * 2 - 1).catch(() => []),
    fetcher(pg * 2).catch(() => [])
  ]);
  let raw = pages[0].concat(pages[1]);
  raw = raw.filter(v => /短剧/.test(String(v.type_name || '')))
    .concat(raw.filter(v => !/短剧/.test(String(v.type_name || ''))));
  let items = raw.map(v => drBrief(v, src));
  if (onlyFinish) items = items.filter(x => x.finish === 2);
  else items.sort((x, y) => (y.finish === 2 ? 1 : 0) - (x.finish === 2 ? 1 : 0));
  return { list: await drDecorate(items.slice(0, 30), src), hasMore: raw.length >= 20, rawCount: raw.length };
}
/* 非凡：wd 搜索可用；t=36 为短剧大类 */
function drFFZYFetcher(c) {
  return async n => {
    const qs = c.kw ? 'ac=list&wd=' + encodeURIComponent(c.kw) + '&pg=' + n
                    : 'ac=list&t=36&pg=' + n;
    const j = await drGet(qs, 'ffzy');
    return j.list || [];
  };
}
/* 光速：wd 被 Cloudflare 拦；按 ts 分类拉取，本地按词过滤（搜索时） */
function drGSFetcher(ts, kw) {
  return async n => {
    const jobs = ts.map(t => drGet('ac=list&t=' + t + '&pg=' + n, 'gs').catch(() => ({ list: [] })));
    const parts = await Promise.all(jobs);
    let raw = [].concat.apply([], parts.map(j => j.list || []));
    if (kw) raw = raw.filter(v => String(v.vod_name || '').indexOf(kw) >= 0);
    return raw;
  };
}
async function drList(cat, page, src) {
  const s = String(src) === 'gs' ? 'gs' : 'ffzy';
  const cats = drCatsOf(s);
  const c = cats.find(x => x.id === cat) || cats[0];
  const pg = Math.max(1, Number(page) || 1);
  const key = 'list:' + s + ':' + c.id + ':' + pg;
  const hit = drCacheGet(key); if (hit) return hit;
  const fetcher = s === 'gs' ? drGSFetcher(c.ts) : drFFZYFetcher(c);
  const d = await drFetchBatch(fetcher, s, pg, c.id === 'finish');
  const out = Object.assign({ page: pg, cat: c.id, catName: c.name, src: s }, d);
  drCacheSet(key, out);
  return out;
}
/* 资源源短剧总量：取上游 ac=list 的真实 total。
   非凡：短剧大类 t=36 的 total；光速：9 个短剧分类 t=44..52 的 total 求和（不含电影/剧集等全站视频）。
   结果缓存 30 分钟，避免每次打开分类弹窗都打 1~9 次上游。 */
async function drCount(src) {
  const s = String(src) === 'gs' ? 'gs' : 'ffzy';
  const key = 'count:' + s;
  const hit = drCacheGet(key); if (hit) return hit;
  let total = 0;
  if (s === 'ffzy') {
    try { const j = await drGet('ac=list&t=36&pg=1', 'ffzy'); total = Number(j.total) || 0; } catch (e) { /* 保持 0 */ }
  } else {
    const parts = await Promise.all(GS_TS.map(t =>
      drGet('ac=list&t=' + t + '&pg=1', 'gs').then(j => Number(j.total) || 0).catch(() => 0)
    ));
    total = parts.reduce((a, b) => a + b, 0);
  }
  const cats = drCatsOf(s).length;
  const out = total
    ? { src: s, total: total, cats: cats, live: true, ts: Date.now() }
    : Object.assign({ src: s, live: false, ts: Date.now() }, DR_COUNT_SNAPSHOT[s]);
  // 只有实时值才缓存：出口恢复后下一次请求就能自动切回实时数量
  if (total) drCacheSet(key, out);
  return out;
}
async function drSearch(q, page, src) {
  const query = String(q || '').trim();
  if (!query) return { list: [], page: 1, hasMore: false };
  const s = String(src) === 'gs' ? 'gs' : 'ffzy';
  const pg = Math.max(1, Number(page) || 1);
  const key = 'search:' + s + ':' + query + ':' + pg;
  const hit = drCacheGet(key); if (hit) return hit;
  const fetcher = s === 'gs' ? drGSFetcher(GS_TS, query)
    : drFFZYFetcher({ kw: query });
  const d = await drFetchBatch(fetcher, s, pg, false);
  const out = Object.assign({ page: pg, q: query, src: s }, d);
  drCacheSet(key, out);
  return out;
}
async function drSuggest(q, src) {
  const s = String(q || '').trim();
  if (!s) return [];
  const srcKey = String(src) === 'gs' ? 'gs' : 'ffzy';
  const key = 'suggest:' + srcKey + ':' + s;
  const hit = drCacheGet(key); if (hit) return hit;
  try {
    const cats = drCatsOf(srcKey);
    const names = [];
    if (srcKey === 'gs') {
      const parts = await Promise.all(
        [44, 45, 47, 49].map(t => drGet('ac=list&t=' + t + '&pg=1', 'gs').catch(() => ({ list: [] })))
      );
      parts.forEach(j => (j.list || []).forEach(v => {
        const n = String(v.vod_name || '').trim();
        if (n.indexOf(s) >= 0 && names.indexOf(n) < 0) names.push(n);
      }));
    } else {
      const j = await drGet('ac=list&wd=' + encodeURIComponent(s) + '&pg=1', 'ffzy');
      (j.list || []).forEach(v => { const n = String(v.vod_name || '').trim(); if (n && names.indexOf(n) < 0) names.push(n); });
    }
    const catNames = cats.filter(c => c.name.indexOf(s) >= 0).map(c => c.name);
    const uniq = [];
    names.concat(catNames).forEach(n => { if (uniq.indexOf(n) < 0) uniq.push(n); });
    const out = uniq.slice(0, 10);
    drCacheSet(key, out);
    return out;
  } catch (e) { return []; }
}
/* 剧集：取含 .m3u8 的线路组，按 # 分集；share/ 组无法直连，忽略 */
function drEps(v) {
  const groups = String(v.vod_play_url || '').split('$$$');
  const g = groups.find(x => /\.m3u8/.test(x)) || '';
  const out = [];
  g.split('#').forEach(seg => {
    const i = seg.indexOf('$');
    if (i < 0) return;
    const name = seg.slice(0, i).trim() || ('第 ' + (out.length + 1) + ' 集');
    const u = seg.slice(i + 1).trim().replace(/^http:/, 'https:');
    if (u) out.push({ name, url: u });
  });
  return out;
}
async function drPlay(id) {
  const raw = String(id || '');
  const m = raw.match(/^(ffzy|gs):(\d+)$/);
  const src = m ? m[1] : 'ffzy';
  const safe = m ? m[2] : raw.replace(/[^\d]/g, '');
  if (!safe) throw new Error('bad id');
  const key = 'play:' + src + ':' + safe;
  const hit = drCacheGet(key); if (hit) return hit;
  const j = await drGet('ac=detail&ids=' + safe, src);
  const v = (j.list || [])[0];
  if (!v) throw new Error('drama not found');
  const out = {
    id: src + ':' + String(v.vod_id), src, title: String(v.vod_name || ''), pic: String(v.vod_pic || ''),
    remarks: String(v.vod_remarks || ''), finish: drFinish(v.vod_remarks),
    content: String(v.vod_content || '').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').trim().slice(0, 300),
    actor: String(v.vod_actor || '').split(/[,，]/).slice(0, 4).join(' / '),
    total: Number(v.vod_total) || 0, eps: drEps(v)
  };
  drCacheSet(key, out);
  return out;
}
/* 云函数出口自检：B站曾出现「本机通、边缘节点不通」，上线前先跑一遍 */
async function drProbe() {
  const targets = [
    ['ffzy_api',  DR_SOURCES.ffzy.api + '?ac=list&t=36&pg=1'],
    ['ffzy_m3u8', 'https://vip.ffzy-play9.com/20261027/51635_b91f9a80/index.m3u8'],
    ['ffzy_pic',  'https://pic.feifeixiang.com/'],
    ['gs_api',    DR_SOURCES.gs.api + '?ac=list&t=45&pg=1'],
    ['gs_m3u8',   'https://v.gsuus.com/play/av2mMo8a/index.m3u8'],
    ['gs_key',    'https://v.gsuus.com/play/av2mMo8a/enc.key'],
    /* 候选采集站出口自检：gs_api 在 EdgeOne 出口长期 fetch failed，
       本机直连正常。换源前必须先确认边缘出口能通，避免「本机通、线上空」。 */
    ['bfzy_api',  'https://apibfzy.com/api.php/provide/vod/?ac=list&t=21&pg=1'],
    ['bfzy_m3u8', 'https://v.fengbao14.com/video/midie/3c433bf1e5f3/index.m3u8'],
    ['lzzy_api',  'https://lzzyapi.com/api.php/provide/vod/?ac=list&pg=1'],
    ['lzzy_m3u8', 'https://lzv34.com/20261211/17599_9a90924f/index.m3u8'],
    ['wujin_api', 'https://api.wujinapi.com/api.php/provide/vod/?ac=list&pg=1']
  ];
  const out = {};
  await Promise.all(targets.map(async ([n, u]) => {
    try {
      const r = await fetchT(u, { headers: DR_UA }, 10000);
      const t = await r.text();
      out[n] = 'HTTP ' + r.status + ' len=' + t.length;
    } catch (e) { out[n] = 'ERR ' + String(e.message || e); }
  }));
  return out;
}

/* ================= 电影 / 电视剧（苹果CMS 光速源，与短剧同构）=================
   ⚠️ 合规提示：本模块接入的苹果CMS采集站为第三方公开聚合接口，内容版权归原权利人所有，
      本项目仅作个人学习/内部测试用途，不存储、不转存、不分发片源，仅转发公开 m3u8 直链。
      若用于公开运营请先取得版权方授权。数据走 /api/movie/*，不落盘、不占 Blob 额度。
   2026-12-12 多源化：EdgeOne 出口实测 lzzy/bfzy/wujin/guangsu 的 API 均可 200，
      但 guangsu 极不稳定（同一时段 list 仅 1/6 成功），故以量子为主源，按序自动兜底。
   分类用「虚拟 id」，每源映射到自己的 type_id：切换源时分类一一对齐。
   2026-12-12 追加：src=auto|lz|bfzy|wj|gs 可由前端指定首选源（失败仍按序兜底），
   返回值带 pref/src/srcName 供界面显示「当前源」；/api/movie/sources 给下拉菜单供数。
   复用短剧的 drGet / drDecorate / drBrief；播放 m3u8 用 hls.js（同短剧）。 */
const MV_SOURCES = {
  lz: {   /* 量子资源，分类表 2026-12-12 实测 */
    movie: { action:[6], comedy:[7], love:[8], scifi:[9], horror:[10], drama:[11], war:[12], doc:[20], anime:[49] },
    tv:    { cn:[13], hk:[14], kr:[15], us:[16], tw:[21], jp:[22], th:[24] },
    exclude: [35, 45, 46, 52]
  },
  bfzy: { /* 暴风资源 */
    movie: { action:[21], comedy:[22], love:[25], scifi:[24], horror:[23], drama:[26], war:[27], doc:[28], anime:[50] },
    tv:    { cn:[31], hk:[33], kr:[34], us:[32], tw:[35], jp:[36], th:[38] },
    exclude: [51, 52, 53, 54, 55, 56, 57, 58, 59, 60, 61, 62, 63, 64, 65, 66, 68]
  },
  wj: {   /* 无尽资源 */
    movie: { action:[6], comedy:[7], love:[8], scifi:[9], horror:[10], drama:[11], war:[12], doc:[21], anime:[33] },
    tv:    { cn:[13], hk:[14], kr:[22], us:[16], tw:[15], jp:[23], th:[37] },
    exclude: [40, 41, 44, 46, 47, 48, 49, 50, 51, 52, 54, 55, 56, 57, 58, 59, 62, 63]
  },
  gs: {   /* 光速资源（原单源，保留为最后兜底） */
    movie: { action:[6], comedy:[7], love:[8], scifi:[9], drama:[10], horror:[11], war:[12], anime:[20], doc:[24] },
    tv:    { cn:[13], us:[14], hk:[15], kr:[16], jp:[21], tw:[22], th:[23] },
    exclude: [31, 44, 45, 46, 47, 48, 49, 50, 51, 52]
  }
};
const MV_SRC_ORDER = ['lz', 'bfzy', 'wj', 'gs'];
/* 前端「资源源」下拉的清单（单一数据源，前端从 /api/movie/sources 取）。
   auto = 服务端按可用性自动选；其余为固定首选源，失败仍按序兜底。 */
const MV_SRC_INFO = {
  auto: { name: '自动（推荐）', meta: '按出口可用性自动选源，挂了自动换' },
  lz:   { name: '量子资源', meta: '约 16.8 万条 · m3u8 直链' },
  bfzy: { name: '暴风资源', meta: '约 17.5 万条 · m3u8 直链' },
  wj:   { name: '无尽资源', meta: '约 12.7 万条 · m3u8 直链' },
  gs:   { name: '光速资源', meta: '电影约 4.1 万部 · 出口不稳，仅兜底' }
};
function mvSrcPref(x) {
  const s = String(x || 'auto');
  return (s === 'auto' || MV_SOURCES[s]) ? s : 'auto';
}
function mvSrcList() {
  return ['auto'].concat(MV_SRC_ORDER).map(id => ({ id, name: MV_SRC_INFO[id].name, meta: MV_SRC_INFO[id].meta }));
}
const MV_CATS = {
  movie: [
    { id:'all', name:'🎬 全部电影' }, { id:'action', name:'动作片' },
    { id:'comedy', name:'喜剧片' }, { id:'love', name:'爱情片' }, { id:'scifi', name:'科幻片' },
    { id:'drama', name:'剧情片' }, { id:'horror', name:'恐怖片' }, { id:'war', name:'战争片' },
    { id:'doc', name:'纪录片' }, { id:'anime', name:'动漫电影' }
  ],
  tv: [
    { id:'all', name:'📺 全部剧集' }, { id:'cn', name:'大陆剧' }, { id:'us', name:'欧美剧' },
    { id:'hk', name:'港澳剧' }, { id:'kr', name:'韩剧' }, { id:'jp', name:'日剧' },
    { id:'tw', name:'台湾剧' }, { id:'th', name:'泰剧' }
  ]
};
let mvLastGood = 'lz';
/* pref='auto' 时从最近成功的源开始按序兜底；指定源时该源优先，其余仍作兜底。
   返回值里带实际生效的 src，前端可显示「当前源」，与用户首选不一致时即为自动切换。 */
function mvOrder(pref) {
  const p = mvSrcPref(pref);
  if (p !== 'auto') return [p].concat(MV_SRC_ORDER.filter(s => s !== p));
  const o = MV_SRC_ORDER.slice(), i = o.indexOf(mvLastGood);
  if (i > 0) o.unshift(o.splice(i, 1)[0]);
  return o;
}
function mvType(x) { return String(x) === 'tv' ? 'tv' : 'movie'; }
function mvCats(type) { return MV_CATS[mvType(type)]; }
/* 虚拟分类 id → 该源真实的 type_id 列表；all = 该大类全部子类 */
function mvTs(src, t, catId) {
  const m = MV_SOURCES[src]; if (!m) return [];
  const table = m[t] || {};
  if (catId === 'all') return [].concat.apply([], Object.keys(table).map(k => table[k]));
  return table[catId] || [];
}
function mvFetcher(ts, kw, src) {
  return async n => {
    const parts = await Promise.all(ts.map(t => drGet('ac=list&t=' + t + '&pg=' + n, src).catch(() => ({ list: [] }))));
    let raw = [].concat.apply([], parts.map(j => j.list || []));
    if (kw) raw = raw.filter(v => String(v.vod_name || '').indexOf(kw) >= 0);
    return raw;
  };
}
/* 电影/电视剧列表：每类拉两页拼一批30部，按分类去重，复用 drDecorate 补封面/简介。
   多源按 mvOrder() 顺序尝试，某个源返回空/报错立即换下一个；只缓存非空结果，
   避免上游瞬时故障把空列表锁进 30 分钟缓存（这是之前电影页空白的根因）。 */
async function mvList(type, cat, page, kw, pref) {
  const t = mvType(type);
  const p = mvSrcPref(pref);
  const cats = MV_CATS[t];
  const c = cats.find(x => x.id === cat) || cats[0];
  const pg = Math.max(1, Number(page) || 1);
  // key 带 pref：不同首选源的缓存互相隔离（mv2: 前缀供 mvTitleHint 查片名）
  const key = 'mv2:' + p + ':' + t + ':' + c.id + ':' + pg + ':' + (kw || '');
  const hit = drCacheGet(key); if (hit) return hit;
  for (const src of mvOrder(p)) {
    const conf = MV_SOURCES[src];
    const ts = mvTs(src, t, c.id);
    if (!ts.length) continue;
    const fetcher = mvFetcher(ts, kw, src);
    let raw;
    try {
      const pages = await Promise.all([fetcher(pg * 2 - 1).catch(() => []), fetcher(pg * 2).catch(() => [])]);
      raw = pages[0].concat(pages[1]);
    } catch (e) { raw = []; }
    // 剔除该源的短剧/解说/体育等专属分类，保证电影 tab 不混进短剧
    raw = raw.filter(v => conf.exclude.indexOf(Number(v.type_id)) < 0);
    if (kw) raw = raw.filter(v => String(v.vod_name || '').indexOf(kw) >= 0);
    // 去重（同一 id 可能被多个分类页重复返回）
    const seen = {}; raw = raw.filter(v => { const k = String(v.vod_id); if (seen[k]) return false; seen[k] = 1; return true; });
    let list = [];
    try { list = await drDecorate(raw.map(v => drBrief(v, src)).slice(0, 30), src); } catch (e) { list = []; }
    if (!list.length) continue;
    const out = { page: pg, type: t, cat: c.id, catName: c.name, pref: p, src, srcName: MV_SRC_INFO[src].name, list, hasMore: raw.length >= 20 };
    mvLastGood = src;
    drCacheSet(key, out);
    return out;
  }
  return { page: pg, type: t, cat: c.id, catName: c.name, pref: p, src: null, srcName: '', list: [], hasMore: false };
}
async function mvCount(type, pref) {
  const t = mvType(type), p = mvSrcPref(pref);
  for (const src of mvOrder(p)) {
    const ts = mvTs(src, t, 'all');
    const parts = await Promise.all(ts.map(tid =>
      drGet('ac=list&t=' + tid + '&pg=1', src).then(j => Number(j.total) || 0).catch(() => 0)
    ));
    const total = parts.reduce((a, b) => a + b, 0);
    if (total) return { type: t, pref: p, src, srcName: MV_SRC_INFO[src].name, total, cats: parts.length, live: true, ts: Date.now() };
  }
  return { type: t, pref: p, src: null, srcName: '', total: 0, cats: 0, live: false, ts: Date.now() };
}
async function mvSuggest(q, type, pref) {
  const s = String(q || '').trim();
  if (!s) return [];
  const t = mvType(type), p = mvSrcPref(pref);
  const key = 'mvsug2:' + p + ':' + t + ':' + s;
  const hit = drCacheGet(key); if (hit) return hit;
  for (const src of mvOrder(p)) {
    const names = [];
    const j = await drGet('ac=list&wd=' + encodeURIComponent(s) + '&pg=1', src).catch(() => ({ list: [] }));
    (j.list || []).forEach(v => { const n = String(v.vod_name || '').trim(); if (n.indexOf(s) >= 0 && names.indexOf(n) < 0) names.push(n); });
    // wd 被拦时降级：按当前大类前 5 个分类拉取后本地过滤
    if (!names.length) {
      const parts = await Promise.all(mvTs(src, t, 'all').slice(0, 5).map(tid =>
        drGet('ac=list&t=' + tid + '&pg=1', src).catch(() => ({ list: [] }))));
      parts.forEach(pj => (pj.list || []).forEach(v => { const n = String(v.vod_name || '').trim(); if (n.indexOf(s) >= 0 && names.indexOf(n) < 0) names.push(n); }));
    }
    if (names.length) { const out = names.slice(0, 10); drCacheSet(key, out); return out; }
  }
  return [];
}
/* 电影剧集解析（各源通用）：播放字段可能有多组 $$$，优先取含 .m3u8 的线路组。
   单集三类：① .m3u8 直链；② 光速播放页 v.gsuus.com/play/xxx（拼 /index.m3u8）；
   ③ share 播放页（无直链，跳过，避免拼错地址）。按 # 分集。 */
function mvEps(v) {
  const groups = String(v.vod_play_url || '').split('$$$');
  const g = groups.find(x => /\.m3u8/.test(x)) || groups[0] || '';
  const out = [];
  g.split('#').forEach(seg => {
    const i = seg.indexOf('$');
    if (i < 0) return;
    const name = seg.slice(0, i).trim() || ('第 ' + (out.length + 1) + ' 集');
    const u = seg.slice(i + 1).trim().replace(/^http:/, 'https:');
    if (!u) return;
    if (/\.m3u8(\?|$)/i.test(u)) { out.push({ name, url: u }); return; }
    if (/^https:\/\/v\.gsuus\.com\/play\//i.test(u)) out.push({ name, url: u.replace(/\/$/, '') + '/index.m3u8' });
  });
  return out;
}
function mvBuildPlay(v, src) {
  return {
    id: src + ':' + String(v.vod_id), src, title: String(v.vod_name || ''),
    pic: String(v.vod_pic || '').replace(/^http:/, 'https:'),
    remarks: String(v.vod_remarks || ''),
    content: String(v.vod_content || '').replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim().slice(0, 300),
    actor: String(v.vod_actor || '').split(/[,，]/).slice(0, 4).join(' / '),
    typeName: String(v.type_name || ''),
    eps: mvEps(v)
  };
}
/* 从最近一次列表缓存里找该 id 的片名：跨源兜底时用它校验，避免不同源同 id 播错片 */
function mvTitleHint(raw) {
  for (const [k, e] of drCache) {
    if (k.indexOf('mv2:') !== 0 || !e || Date.now() - e.t >= 1800000 || !e.d || !Array.isArray(e.d.list)) continue;
    const hit = e.d.list.find(x => x.id === raw);
    if (hit) return String(hit.title || '').trim();
  }
  return '';
}
/* 播放详情同样按源优先级兜底：实测 EdgeOne 出口对部分源 ac=detail 持续 fetch failed
   而 ac=list 正常（lz/bfzy 挂、wj 通），单源 play 会 502。
   顺序：指定源 → 其它源（同 id 需片名一致）→ 按片名跨源搜索同名。 */
async function mvPlay(id, titleParam) {
  const raw = String(id || '');
  const m = raw.match(/^(lz|bfzy|wj|gs):(\d+)$/);
  const src = m ? m[1] : mvLastGood;
  const safe = m ? m[2] : raw.replace(/[^\d]/g, '');
  if (!safe) throw new Error('bad id');
  // 片名优先取前端参数（边缘多实例缓存不共享，实例内 hint 只作补充）
  const hint = String(titleParam || '').trim() || mvTitleHint(raw);
  const key = 'mvplay2:' + src + ':' + safe + ':' + hint;
  const hit = drCacheGet(key); if (hit) return hit;
  const order = [src].concat(mvOrder().filter(s => s !== src));
  let out = null;
  for (const s of order) {
    try {
      const j = await drGet('ac=detail&ids=' + safe, s);
      const v = (j.list || [])[0];
      if (!v) continue;
      if (hint && String(v.vod_name || '').trim() !== hint) continue;
      out = mvBuildPlay(v, s); break;
    } catch (e) { /* 换下一个源 */ }
  }
  /* 按片名跨源找回：wd 在部分采集站被忽略/被拦，再按大类前几个分类页本地过滤。
     只在片名完全一致时采用，绝不因为「同 id」就返回别的片。 */
  if (!out && hint) {
    for (const s of mvOrder()) {
      try {
        const j = await drGet('ac=list&wd=' + encodeURIComponent(hint) + '&pg=1', s);
        let v = (j.list || []).find(x => String(x.vod_name || '').trim() === hint);
        if (!v) {
          for (const t of ['movie', 'tv']) {
            const parts = await Promise.all(mvTs(s, t, 'all').slice(0, 4).map(tid =>
              drGet('ac=list&t=' + tid + '&pg=1', s).catch(() => ({ list: [] }))));
            for (const pj of parts) {
              v = (pj.list || []).find(x => String(x.vod_name || '').trim() === hint);
              if (v) break;
            }
            if (v) break;
          }
        }
        if (!v) continue;
        const jd = await drGet('ac=detail&ids=' + v.vod_id, s);
        const d = (jd.list || [])[0];
        if (d && String(d.vod_name || '').trim() === hint) { out = mvBuildPlay(d, s); break; }
      } catch (e) { /* 换下一个源 */ }
    }
  }
  /* 宁可不播也不播错片：找不到同名片时返回可解释的空结果（200），
     前端据此提示切换资源源，而不是 502 或错误影片。 */
  if (!out) return { id: raw, src: null, title: hint, eps: [], msg: '该片在当前源暂时取不到播放地址，切换资源源试试' };
  drCacheSet(key, out);
  return out;
}

/* ================= 完整分类表 / 年份·语言·地区 / 前500片单 =================
   2026-12-12 需求：界面映射「完整分类表」，不排除任何分类；按年份/语言/地区分维度；
   每个分类的片单取前 500 部；全部条目点击直接播放；数据实时取上游，不能是静态死链。
   实测结论（本机 + EdgeOne 出口）：
     · 四源 ac=list 的 class 字段共 195 个分类，全覆盖；
     · 仅量子(lz)/暴风(bfzy) 的 ac=list 支持 year/lang/area 参数且返回对应字段；
       无尽(wj)/光速(gs) 忽略这三个参数、也不返回字段 → 维度按源自动开放；
     · 片单与播放地址每次向上游实时请求（短缓存仅用于抗抖），不落盘、不占 Blob 额度。
   ⚠️ 合规：仍为第三方未授权采集站元数据，个人学习/内部测试用途，见上方电影模块注释。 */
const MV_DIM_SUPPORT = {
  lz:   { year: true, lang: true, area: true },
  bfzy: { year: true, lang: true, area: true },
  wj:   {}, gs: {}
};
/* 维度候选值：2026-12-12 逐值用 ac=list&dim=值 实测 total>0 才列入。
   只是「可点击的筛选值」，具体片单仍实时请求上游，不是预置死链。 */
const MV_FACETS = {
  year: ['2026','2025','2024','2023','2022','2021','2020','2019','2018','2017','2016',
         '2015','2014','2013','2012','2011','2010','2005','2000','1995','1990','1985','1980'],
  lang: ['国语','汉语普通话','粤语','英语','日语','韩语','法语','泰语','印地语'],
  area: ['中国大陆','中国香港','中国台湾','美国','日本','韩国','英国','印度','泰国','法国','德国','加拿大']
};
const MV_ADULT_RE = /三级|伦理|两性|写真|擦边|热舞/;   // 成人向分类：列出但折叠标记
/* 已核实分类快照：2026-12-12 本机直连四源 ac=list 的 class 表实测，共 195 项。
   只在某源 EdgeOne 出口瞬时不可达时补齐「分类名」元数据，保证完整分类表不因出口波动缺项；
   片单与播放地址仍每次实时向上游请求，不落静态死链（status 标 fallback:true 可追溯）。 */
const MV_CATS_FALLBACK = 'lz|1|电影片,lz|2|连续剧,lz|3|综艺片,lz|4|动漫片,lz|6|动作片,lz|7|喜剧片,lz|8|爱情片,lz|9|科幻片,lz|10|恐怖片,lz|11|剧情片,lz|12|战争片,lz|13|国产剧,lz|14|香港剧,lz|15|韩国剧,lz|16|欧美剧,lz|20|记录片,lz|21|台湾剧,lz|22|日本剧,lz|23|海外剧,lz|24|泰国剧,lz|25|大陆综艺,lz|26|港台综艺,lz|27|日韩综艺,lz|28|欧美综艺,lz|29|国产动漫,lz|30|日韩动漫,lz|31|欧美动漫,lz|32|港台动漫,lz|33|海外动漫,lz|34|伦理片,lz|35|电影解说,lz|36|体育,lz|37|足球,lz|38|篮球,lz|39|网球,lz|40|斯诺克,lz|45|预告片,lz|46|短剧,lz|49|动画片,lz|52|AI漫剧,bfzy|20|电影片,bfzy|21|动作片,bfzy|22|喜剧片,bfzy|23|恐怖片,bfzy|24|科幻片,bfzy|25|爱情片,bfzy|26|剧情片,bfzy|27|战争片,bfzy|28|纪录片,bfzy|29|理论片,bfzy|30|连续剧,bfzy|31|国产剧,bfzy|32|欧美剧,bfzy|33|香港剧,bfzy|34|韩国剧,bfzy|35|台湾剧,bfzy|36|日本剧,bfzy|37|海外剧,bfzy|38|泰国剧,bfzy|39|动漫片,bfzy|40|国产动漫,bfzy|41|日韩动漫,bfzy|42|欧美动漫,bfzy|43|港台动漫,bfzy|44|海外动漫,bfzy|45|综艺片,bfzy|46|大陆综艺,bfzy|47|港台综艺,bfzy|48|日韩综艺,bfzy|49|欧美综艺,bfzy|50|动画片,bfzy|51|电影解说,bfzy|52|预告片,bfzy|53|体育赛事,bfzy|54|足球,bfzy|55|篮球,bfzy|56|网球,bfzy|57|斯诺克,bfzy|58|短剧大全,bfzy|59|重生民国,bfzy|60|穿越年代,bfzy|61|现代言情,bfzy|62|反转爽文,bfzy|63|女恋总裁,bfzy|64|闪婚离婚,bfzy|65|都市脑洞,bfzy|66|古装仙侠,bfzy|68|AI漫剧,wj|1|电影,wj|2|连续剧,wj|3|综艺,wj|4|动漫,wj|5|资讯,wj|6|动作片,wj|7|喜剧片,wj|8|爱情片,wj|9|科幻片,wj|10|恐怖片,wj|11|剧情片,wj|12|战争片,wj|13|国产剧,wj|14|香港剧,wj|15|台湾剧,wj|16|美国剧,wj|17|公告,wj|18|头条,wj|20|伦理片,wj|21|纪录片,wj|22|韩国剧,wj|23|日本剧,wj|24|海外剧,wj|25|大陆综艺,wj|26|日韩综艺,wj|27|港台综艺,wj|28|欧美综艺,wj|29|国产动漫,wj|30|日韩动漫,wj|31|欧美动漫,wj|32|悬疑片,wj|33|动画片,wj|34|犯罪片,wj|35|奇幻片,wj|36|邵氏电影,wj|37|泰剧,wj|38|体育赛事,wj|39|篮球,wj|40|影视解说,wj|41|短剧,wj|42|港台动漫,wj|43|海外动漫,wj|44|演唱会,wj|45|足球,wj|46|预告片,wj|47|港台三级,wj|48|韩国伦理,wj|49|西方伦理,wj|50|日本伦理,wj|51|两性课堂,wj|52|写真热舞,wj|53|有声动漫,wj|54|女频恋爱,wj|55|反转爽剧,wj|56|脑洞悬疑,wj|57|年代穿越,wj|58|古装仙侠,wj|59|现代都市,wj|60|Netflix电影,wj|61|Netflix自制剧,wj|62|擦边短剧,wj|63|漫剧,wj|64|儿童儿歌,gs|1|电影,gs|2|电视剧,gs|3|综艺,gs|4|动漫,gs|6|动作片,gs|7|喜剧片,gs|8|爱情片,gs|9|科幻片,gs|10|剧情片,gs|11|恐怖片,gs|12|战争片,gs|13|大陆剧,gs|14|欧美剧,gs|15|港澳剧,gs|16|韩剧,gs|20|动漫电影,gs|21|日剧,gs|22|台湾剧,gs|23|泰剧,gs|24|记录片,gs|25|伦理片,gs|30|体育赛事,gs|31|短剧,gs|32|预告片,gs|33|足球,gs|34|篮球,gs|35|台球,gs|36|其他赛事,gs|37|大陆综艺,gs|38|日韩综艺,gs|39|港台综艺,gs|40|欧美综艺,gs|41|中国动漫,gs|42|日本动漫,gs|43|欧美动漫,gs|44|古装仙侠,gs|45|现代都市,gs|46|穿越年代,gs|47|言情总裁,gs|48|重生民国,gs|49|反转爽剧,gs|50|脑洞悬疑,gs|51|擦边短剧,gs|52|AI漫剧';
function mvFallbackCats(src) {
  return MV_CATS_FALLBACK.split(',').filter(x => x.indexOf(src + '|') === 0).map(x => {
    const p = x.split('|');
    return { src: p[0], srcName: MV_SRC_INFO[p[0]].name, tid: Number(p[1]), name: p[2],
             big: mvBigOf(p[2]), adult: MV_ADULT_RE.test(p[2]) };
  });
}
function mvBigOf(name) {
  const n = String(name || '');
  if (/短剧|漫剧/.test(n)) return '短剧';
  if (/综艺/.test(n)) return '综艺';
  if (/动漫|动画/.test(n)) return '动漫';
  if (/连续剧|剧$/.test(n)) return '剧集';
  if (/体育|足球|篮球|网球|斯诺克|台球|赛事/.test(n)) return '体育';
  if (/解说/.test(n)) return '解说';
  if (/预告/.test(n)) return '预告';
  if (/电影|片$/.test(n)) return '电影';
  return '其它';
}
/* 全部分类：并发取四源 ac=list 的 class 表，一个不排除。缓存 30 分钟（分类表变动慢），
   返回 ts 由前端展示「实时取自上游」时间；失败源不影响其它源。 */
async function mvFullCats() {
  const key = 'mvfullcats:v4';
  const hit = drCacheGet(key); if (hit) return hit;
  const out = [], status = {};
  await Promise.all(MV_SRC_ORDER.map(async src => {
    try {
      const j = await drGet('ac=list&pg=1', src);
      status[src] = { ok: true, count: (j.class || []).length };
      (j.class || []).forEach(c => {
        const tid = Number(c.type_id), name = String(c.type_name || '').trim();
        if (!tid || !name) return;
        out.push({ src, srcName: MV_SRC_INFO[src].name, tid, name,
                   big: mvBigOf(name), adult: MV_ADULT_RE.test(name) });
      });
    } catch (e) {
      /* 该源出口瞬时不可达：用已核实快照补齐分类名，保证完整分类表仍是 195 项 */
      const fb = mvFallbackCats(src);
      fb.forEach(c => out.push(c));
      status[src] = { ok: false, fallback: true, count: fb.length };
    }
  }));
  out.sort((a, b) => MV_SRC_ORDER.indexOf(a.src) - MV_SRC_ORDER.indexOf(b.src) || a.tid - b.tid);
  const res = {
    cats: out, total: out.length, adult: out.filter(x => x.adult).length,
    support: MV_DIM_SUPPORT,
    sources: MV_SRC_ORDER.map(id => ({ id, name: MV_SRC_INFO[id].name, dims: MV_DIM_SUPPORT[id] || {} })),
    /* 各源本次出口可达性：EdgeOne 出口对个别域名会间歇 fetch failed（本机直连正常），
       前端据此自动避开不可达源作为默认源，避免完整分类页一进来就是空清单。 */
    sourceStatus: status,
    ts: Date.now()
  };
  if (out.length) drCacheSet(key, res);
  return res;
}
function mvFacets(src) {
  const s = MV_SOURCES[src] ? src : 'lz';
  const dims = MV_DIM_SUPPORT[s] || {};
  return {
    src: s, srcName: MV_SRC_INFO[s].name,
    supported: ['year','lang','area'].filter(d => !!dims[d]),
    year: dims.year ? MV_FACETS.year : [],
    lang: dims.lang ? MV_FACETS.lang : [],
    area: dims.area ? MV_FACETS.area : []
  };
}
/* 前 500 片单：每批 50 部（上游每页 20，取 3 页截 50），累计 10 批封顶 500。
   所有参数都进缓存 key；空结果不缓存，避免上游瞬时故障被锁成空白清单。
   2026-12-13 出口兜底：首选源挂了（fetch failed / 3 页全空）时按 mvOrder 自动切到
   可达源出片，返回 reqSrc/switched/tried 供前端标注实际源，避免片单空白。
   ⚠️ 各源 type_id 不通用（「动作片」lz=6 / bfzy=21），跨源必须按分类名对齐，
      否则会把原源分类号打到别的源 → 拿错分类甚至空；维度同理按目标源支持度降级。 */
const mvFullCache = new Map();
function mvFullCacheGet(k) { const v = mvFullCache.get(k); return v && Date.now() - v.t < 300000 ? v.d : null; }
function mvFullCacheSet(k, d) { mvFullCache.set(k, { t: Date.now(), d }); }
/* 分类名对齐表：懒加载，只在真的发生跨源切换时才读 mvFullCats（正常走 30 分钟缓存，零额外请求） */
async function mvCatAlignMap() {
  let cats = [];
  try { cats = (await mvFullCats()).cats || []; } catch (e) { /* 分类表也挂时不做对齐 */ }
  const map = {};
  cats.forEach(c => {
    const m = map[c.src] = map[c.src] || { byTid: {}, byName: {} };
    m.byTid[c.tid] = c.name;
    if (!m.byName[c.name]) m.byName[c.name] = c.tid;
  });
  return map;
}
/* 维度按目标源支持度裁剪（只有 lz/bfzy 支持 year/lang/area） */
function mvDimOf(s, dim, v) {
  return (dim && v && MV_DIM_SUPPORT[s] && MV_DIM_SUPPORT[s][dim]) ? { dim, v } : { dim: '', v: '' };
}
async function mvFull(o) {
  const reqSrc = MV_SOURCES[o.src] ? o.src : 'lz';
  const dim = ['year','lang','area'].indexOf(o.dim) >= 0 ? o.dim : '';
  const v0 = dim ? String(o.v || '').trim() : '';
  const reqT = Number(o.t) > 0 ? Number(o.t) : 0;
  const kw = String(o.kw || '').trim();
  const pg = Math.max(1, Math.min(10, Number(o.page) || 1));
  // key 带 reqSrc：不同首选源的兜底结果互不串台
  const key = [reqSrc, reqT, dim, v0, pg, kw].join(':');
  const hit = mvFullCacheGet(key); if (hit) return hit;
  const pages = [(pg - 1) * 3 + 1, (pg - 1) * 3 + 2, (pg - 1) * 3 + 3];
  const order = mvOrder(reqSrc);
  const tried = [];
  let alignMap = null;
  for (const src of order) {
    let t = reqT;
    const dimOk = mvDimOf(src, dim, v0);
    const dimDropped = !!(dim && v0 && !dimOk.dim);
    if (src !== reqSrc) {
      // 跨源：分类号按分类名换算，换算不到就跳过该源，绝不把原源 tid 打到别的源
      if (!alignMap) alignMap = await mvCatAlignMap();
      if (reqT) {
        const from = alignMap[reqSrc] || {}, to = alignMap[src] || {};
        const name = from.byTid && from.byTid[reqT];
        t = name && to.byName && to.byName[name] ? to.byName[name] : 0;
        if (!t) { tried.push({ src, ok: false, count: 0, reason: 'no-same-cat' }); continue; }
      }
    }
    const base = 'ac=list' + (t ? '&t=' + t : '') +
      (dimOk.dim && dimOk.v ? '&' + dimOk.dim + '=' + encodeURIComponent(dimOk.v) : '') +
      (kw ? '&wd=' + encodeURIComponent(kw) : '');
    const parts = await Promise.all(pages.map(n =>
      drGet(base + '&pg=' + n, src).catch(() => ({ list: [], total: 0 }))));
    let raw = [].concat.apply([], parts.map(j => j.list || []));
    const total = Number(parts[0].total) || 0;
    const seen = {};
    raw = raw.filter(x => { const k = String(x.vod_id); if (seen[k]) return false; seen[k] = 1; return true; });
    if (kw) raw = raw.filter(x => String(x.vod_name || '').indexOf(kw) >= 0);
    let list = raw.slice(0, 50).map(x => drBrief(x, src));
    if (!list.length) { tried.push({ src, ok: false, count: 0 }); continue; }
    // 封面/简介是可选增强：detail 失败时保留基础条目，点击仍可直接播放
    try { list = await drDecorate(list, src); } catch (e) { /* 保持基础条目 */ }
    tried.push({ src, ok: true, count: list.length });
    const out = {
      page: pg, src, srcName: MV_SRC_INFO[src].name,
      reqSrc, reqSrcName: MV_SRC_INFO[reqSrc].name, switched: src !== reqSrc,
      reqT, t, catAligned: src !== reqSrc && !!reqT,
      dim: dimOk.dim, v: dimOk.v, dimDropped, kw, total, tried,
      list, count: list.length,
      hasMore: pg < 10 && raw.length >= 60, capped: pg >= 10, ts: Date.now()
    };
    mvLastGood = src;             // auto 模式下次从实际可达源起，不再优先挂掉的源
    mvFullCacheSet(key, out);     // 只缓存非空结果
    return out;
  }
  return {
    page: pg, src: null, srcName: '', reqSrc, reqSrcName: MV_SRC_INFO[reqSrc].name,
    switched: false, reqT, t: reqT, catAligned: false,
    dim: '', v: '', dimDropped: !!(dim && v0), kw, total: 0, tried,
    list: [], count: 0, hasMore: false, capped: pg >= 10, ts: Date.now()
  };
}

/* ================= 云端抠图：腾讯云 TokenHub WAND-Vega AI 抠图 =================
   异步两步（网关 10s 内必须返回，轮询必须在前端做）：
     POST /api/matting            提交任务 → 返回 task_id（base64 直传，无 OSS）
     GET  /api/matting/result?task=  查询任务 → completed 时取回透明 PNG base64
   密钥只从 context.env.TOKENHUB_API_KEY 读取（EdgeOne 项目→设置→环境变量）。
   图片以 data:image base64 直传 TokenHub，不经第三方对象存储、云端不留存。   */
const TH_CUTOUT_SUBMIT = 'https://tokenhub.tencentmaas.com/v1/wand/tool/image-cutout';
const TH_CUTOUT_TASK = 'https://tokenhub.tencentmaas.com/v1/wand/tool/image-cutout/tasks/';

function thHeaders(key) {
  return { 'Authorization': 'Bearer ' + key, 'Content-Type': 'application/json' };
}
async function thRead(r, label) {
  const txt = await r.text();
  let j; try { j = JSON.parse(txt); } catch (e) { throw new Error(label + '返回非 JSON：' + txt.slice(0, 160)); }
  if (!r.ok) {
    const m = (j && j.error && j.error.message) || (j && j.message) || txt.slice(0, 120);
    throw new Error(label + '失败 ' + r.status + '：' + m);
  }
  return j;
}

async function handleMatting(request, env) {
  try {
    const key = String((env && env.TOKENHUB_API_KEY) || '').trim();
    if (!key) return json({ error: 'no_key', msg: '云端抠图密钥未配置（TOKENHUB_API_KEY）' }, 503, CORS);
    let body;
    try { body = await request.json(); } catch (e) { return json({ error: 'bad_json' }, 400, CORS); }
    const image = String(body.image || '');
    const b64 = image.replace(/^data:image\/\w+;base64,/, '');
    if (b64.length < 100) return json({ error: 'empty_image' }, 400, CORS);
    if (image.length > 5.5 * 1024 * 1024) return json({ error: 'too_big', msg: '图片太大，请把框选范围缩小' }, 413, CORS);

    // 提交异步抠图任务（1.0-flash = 标准版，边缘质量优先）
    const r = await fetch(TH_CUTOUT_SUBMIT, {
      method: 'POST', headers: thHeaders(key),
      body: JSON.stringify({ image_url: image, version: '1.0-flash' })
    });
    const j = await thRead(r, 'TokenHub 提交');
    if (!j.task_id) throw new Error('TokenHub 未返回 task_id：' + JSON.stringify(j).slice(0, 160));
    return json({ task_id: j.task_id, status: j.status || 'queued' }, 200, CORS);
  } catch (e) {
    const cause = e && e.cause && (e.cause.code || e.cause.message || String(e.cause)) || '';
    return json({ error: 'matting_failed', msg: String(e && e.message || e).slice(0, 200), cause: String(cause).slice(0, 200) }, 502, CORS);
  }
}

async function handleMattingResult(request, env, params) {
  try {
    // 纯代理取图分支：前端直连 TokenHub 拿到 file_url 后，若浏览器跨域取图失败，
    // 走这里下载（只下载图片，不解析 tokenhub 域名，不受该域名 DNS 限制）。
    const proxyUrl = String(params.get('url') || '').trim();
    if (proxyUrl) {
      if (!/^https:\/\//.test(proxyUrl)) return json({ error: 'bad_url' }, 400, CORS);
      const pr = await fetch(proxyUrl, { signal: AbortSignal.timeout(15000) });
      if (!pr.ok) throw new Error('取图失败 ' + pr.status);
      const png = Buffer.from(await pr.arrayBuffer());
      const out = 'data:image/png;base64,' + png.toString('base64');
      if (out.length > 5.5 * 1024 * 1024) return json({ error: 'result_too_big' }, 413, CORS);
      return json({ image: out, status: 'completed', source: 'proxy' }, 200, CORS);
    }
    const key = String((env && env.TOKENHUB_API_KEY) || '').trim();
    if (!key) return json({ error: 'no_key', msg: '云端抠图密钥未配置（TOKENHUB_API_KEY）' }, 503, CORS);
    const taskId = String(params.get('task') || '').trim();
    if (!taskId) return json({ error: 'no_task' }, 400, CORS);

    const r = await fetch(TH_CUTOUT_TASK + encodeURIComponent(taskId), { method: 'GET', headers: thHeaders(key) });
    const q = await thRead(r, 'TokenHub 查询');
    if (q.status === 'failed') {
      return json({ error: 'task_failed', msg: (q.error && q.error.message) || '抠图任务失败' }, 502, CORS);
    }
    if (q.status !== 'completed') {
      return json({ status: q.status || 'in_progress', progress: q.progress || 0 }, 200, CORS);
    }
    const url = q.output && q.output.file_url;
    if (!url) return json({ error: 'no_result', msg: '抠图完成但未返回结果地址' }, 502, CORS);
    const pr = await fetch(url);
    if (!pr.ok) throw new Error('取回抠图结果失败 ' + pr.status);
    const png = Buffer.from(await pr.arrayBuffer());
    const out = 'data:image/png;base64,' + png.toString('base64');
    if (out.length > 5.5 * 1024 * 1024) return json({ error: 'result_too_big', msg: '抠图结果过大，请把框选范围缩小一点' }, 413, CORS);
    return json({ status: 'completed', image: out, source: 'tencent-TokenHub-WAND', bytes: png.length }, 200, CORS);
  } catch (e) {
    return json({ error: 'matting_failed', msg: String(e && e.message || e).slice(0, 300) }, 502, CORS);
  }
}

/* ---------- 统一 JSON 响应 ---------- */
function json(data, status, extra) {
  const h = Object.assign({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }, extra || {});
  return new Response(JSON.stringify(data), { status: status || 200, headers: h });
}

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
  'Access-Control-Allow-Headers': '*',
  'Access-Control-Expose-Headers': 'X-Audio-Level, X-Audio-Bitrate, X-Audio-Format, X-Audio-Fallback, X-Audio-Source, X-Audio-Attempts'
};

/* ---------------- 番茄免费小说 · 在线书源（/api/novel/*） ----------------
   数据源：番茄免费小说 App 读接口（openfanqie SDK，匿名设备、无需登录）。
   云函数实例内用内存单例复用设备档案，不落盘。SDK 免责声明：仅供学习/个人使用。 */
let _fqClient = null;
function fqGet() {
  if (!_fqClient) _fqClient = new FQ.FanqieClient({});
  return _fqClient;
}
function fqHotNum(b) {
  /* 「18万人在读」「9280万热度」这类文案 → 可比数字；无文案则 0。
     仅用于本地榜单排序，不写回给前端展示口径。 */
  const s = String((b && (b.readCountText || b.rankScore)) || '');
  const m = s.match(/([\d.]+)\s*([万亿千])?/);
  if (!m) return 0;
  const n = parseFloat(m[1]) || 0;
  const k = m[2] === '亿' ? 1e8 : m[2] === '万' ? 1e4 : m[2] === '千' ? 1e3 : 1;
  return Math.round(n * k);
}
function fqBrief(b) {
  if (!b) return null;
  return {
    id: String(b.bookId || ''),
    name: b.title || '',
    author: b.author || '',
    intro: (b.abstract || b.shortAbstract || '').slice(0, 90),
    category: b.category || '',
    words: b.wordCount || 0,
    score: b.score || 0,
    finished: !!b.isFinished,
    cover: b.coverUrlHd || b.coverUrl || '',
    lastChapter: b.lastChapterTitle || '',
    hot: fqHotNum(b),                       // 热度数值（口碑榜排序用）
    hotText: b.readCountText || b.rankScore || '',
    updated: b.lastPublishTime || 0         // Unix 秒（新书榜备用）
  };
}
async function fqMall(tab, offset) {
  const d = await fqGet().bookmall({ tabType: Number(tab) || 0, offset: Number(offset) || 0 });
  return {
    list: (d.books || []).map(fqBrief).filter(x => x && x.id && x.name),
    tabs: d.tabs || [],
    nextOffset: d.nextOffset || 0
  };
}
async function fqSearch(q, offset) {
  const off = Math.max(0, Number(offset) || 0);
  const COUNT = 30;
  const d = await fqGet().search(q, { tab: 'book', offset: off, count: COUNT });
  let list = (d.books || []).map(fqBrief).filter(x => x && x.id && x.name);
  const seen = new Set(list.map(x => x.id));
  // 上游每批常不足 30 且 offset 有重叠：补打一页去重凑满 30（最多多打 1 次，控制延迟）
  if (list.length < COUNT) {
    try {
      const d2 = await fqGet().search(q, { tab: 'book', offset: off + COUNT, count: COUNT });
      for (const b of (d2.books || []).map(fqBrief).filter(x => x && x.id && x.name)) {
        if (!seen.has(b.id)) { seen.add(b.id); list.push(b); if (list.length >= COUNT) break; }
      }
    } catch (e) { /* 补拉失败不影响首批结果 */ }
  }
  const hasMore = list.length >= COUNT;   // 拿满 30 才认为还有下一批，否则末尾显示「无」
  return { q: q, list: list, offset: off, nextOffset: hasMore ? off + COUNT : 0, hasMore: hasMore };
}
/* 打字联想：只打一次上游 search(count=10)，取真实书名；实例内缓存 5 分钟，避免逐字敲键狂打上游。 */
let _fqSugCache = new Map();
async function fqSuggest(q) {
  const s = String(q || '').trim();
  if (!s) return [];
  const now = Date.now();
  if (_fqSugCache.size > 200) _fqSugCache.clear();
  const hit = _fqSugCache.get(s);
  if (hit && now - hit.ts < 5 * 60 * 1000) return hit.list;
  try {
    const d = await fqGet().search(s, { tab: 'book', offset: 0, count: 10 });
    const out = [];
    (d.books || []).forEach(b => {
      const n = String((b && b.title) || '').trim();
      if (n && n.indexOf(s) >= 0 && out.indexOf(n) < 0) out.push(n);
    });
    const list = out.slice(0, 10);
    _fqSugCache.set(s, { ts: now, list: list });
    return list;
  } catch (e) { return []; }
}
async function fqCatalog(bookId) {
  const d = await fqGet().catalog(bookId);
  return {
    book: fqBrief(d.book),
    chapters: (d.chapters || []).map((c, i) => ({
      i: i, itemId: String(c.itemId || ''), title: c.title || ('第' + (i + 1) + '章'), words: c.wordNumber || 0
    }))
  };
}
async function fqChapter(bookId, itemId) {
  const d = await fqGet().chapter(bookId, itemId);
  return { itemId: String(itemId), title: d.title || '', text: d.text || '' };
}
const FQ_RANK_KINDS = ['recommend', 'finish', 'word', 'score'];
/* 四档榜单全部由番茄现有频道数据本地筛选/排序得到，不新增上游、不碰官网榜单接口。
   recommend=推荐频道原序；finish=仅完结；word=按在读热度（口碑）；score=按评分（高分）。
   候选池取推荐/经典/知识/听书 4 频道各一批，实例内缓存 10 分钟，避免每次翻页打上游。 */
let _fqRankCache = null;
async function fqRankPool() {
  const now = Date.now();
  if (_fqRankCache && now - _fqRankCache.ts < 10 * 60 * 1000) return _fqRankCache.list;
  const tabs = [2, 11, 12, 5];   // 推荐 / 经典 / 知识 / 听书
  const seen = new Set();
  const all = [];
  for (const t of tabs) {
    try {
      const d = await fqGet().bookmall({ tabType: t, offset: 0 });
      for (const b of (d.books || [])) {
        const brief = fqBrief(b);
        if (!brief || !brief.id || seen.has(brief.id)) continue;
        seen.add(brief.id); all.push(brief);
      }
    } catch (e) { /* 单频道失败不影响其它频道 */ }
  }
  if (!all.length) throw new Error('rank pool empty');
  _fqRankCache = { ts: now, list: all };
  return all;
}
async function fqRank(kind, offset) {
  const k = FQ_RANK_KINDS.indexOf(kind) >= 0 ? kind : 'recommend';
  const off = Math.max(0, Number(offset) || 0);
  const pool = await fqRankPool();
  let list;
  if (k === 'recommend') list = pool.slice();
  else if (k === 'finish') list = pool.filter(b => b.finished);
  else if (k === 'word') list = pool.slice().sort((a, b) => (b.hot - a.hot) || (b.score - a.score));
  else list = pool.slice().sort((a, b) => (b.score - a.score) || (b.hot - a.hot));
  const PAGE = 30;
  const total = list.length;
  const page = list.slice(off, off + PAGE);
  return {
    kind: k, list: page, total: total,
    nextOffset: off + page.length < total ? off + page.length : 0,
    note: k === 'word' ? '按在读热度排序' : k === 'score' ? '按评分排序' : k === 'finish' ? '仅显示已完结' : '推荐频道'
  };
}
async function fqProbe() {
  try {
    const d = await fqMall(0, 0);
    return { ok: d.list.length > 0, source: 'fanqie', count: d.list.length, sample: d.list[0] ? d.list[0].name : '' };
  } catch (e) {
    return { ok: false, source: 'fanqie', error: String((e && e.message) || e) };
  }
}

export async function onRequest(context) {
  const url = new URL(context.request.url);
  const p = url.pathname;
  const params = url.searchParams;

  if (context.request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS });
  }

  try {
    // 云端抠图（腾讯云 TokenHub）：提交 + 查询结果两步；密钥从 context.env 读，绝不下发前端
    if (p === '/api/matting' && context.request.method === 'POST') {
      return await handleMatting(context.request, context.env);
    }
    if (p === '/api/matting/result') {
      return await handleMattingResult(context.request, context.env, params);
    }
    if (p === '/api/matting/probe') {
      const ok = !!(context.env && context.env.TOKENHUB_API_KEY);
      return json({ configured: ok }, 200, CORS);
    }
    // 下发 TokenHub Key 给前端直连（云函数环境 DNS 解析不了 tokenhub 域名，只能浏览器直连）。
    // 本模板不含云打卡，禁用 TokenHub Key 下发接口
    if (p === '/api/matting/key') return json({ error: 'disabled' }, 404, CORS);

    if (p === '/api/search') {
      const q = params.get('q') || '';
      const limit = params.get('limit') || 20;
      const source = params.get('source') || 'auto';
      if (!q) return json({ error: 'empty q' }, 400, CORS);
      const list = await searchBySource(q, limit, source);
      return json(list, 200, CORS);
    }

    if (p === '/api/hot') {
      const list = await hotSongs(params.get('limit') || 10, params.get('offset') || 0, params.get('chart') || 'hot');
      // 成功结果让边缘缓存 30 分钟：切榜更快，也减少回源触发网易云风控；
      // 空结果绝不缓存，下次点会重新取。
      return json(list, 200, Object.assign({}, CORS, {
        'Cache-Control': list.length ? 'public, max-age=1800' : 'no-store'
      }));
    }

    if (p === '/api/audiobook/xmprobe') return json(await xmProbe(), 200, CORS);
    if (p === '/api/audiobook/cats') {
      return json(await abAllCats(), 200, CORS);
    }
    if (p === '/api/audiobook/radio') {
      return json(await abRadioList(params.get('cateId') || '10001', params.get('offset') || 0), 200, CORS);
    }
    if (p === '/api/audiobook/pingshu') {
      try {
        return json(await abPingshuList(params.get('key') || 'ps_latest', params.get('offset') || 0), 200, CORS);
      } catch (e) {
        return json({ list: [], hasMore: false, nextOffset: 0, total: 0, own: 0, error: String(e.message || e) }, 200, CORS);
      }
    }
    if (p === '/api/audiobook/list') {
      return json(await audiobookList(params.get('cat') || 'finish'), 200, CORS);
    }
    if (p === '/api/audiobook/search') {
      const q = (params.get('q') || '').trim();
      return json(q ? await audiobookSearch(q, params.get('offset') || 0) : [], 200, CORS);
    }
    if (p === '/api/audiobook/suggest') {
      return json(await audiobookSuggest(params.get('q') || ''), 200, CORS);
    }
    if (p === '/api/audiobook/play') {
      try {
        const d = await audiobookPlay(params.get('id') || '', params.get('title') || '', params.get('start') || 0);
        return json(d, 200, Object.assign({}, CORS, { 'Cache-Control': 'public, max-age=1800' }));
      } catch (e) {
        /* 明确回「0 集」而不是抛 500：前端重试逻辑能识别，也不会被边缘缓存成错误页 */
        return json({ radioId: '', total: 0, start: 0, hasMore: false, programs: [],
                      switched: false, error: String(e.message || e) }, 200,
          Object.assign({}, CORS, { 'Cache-Control': 'no-store' }));
      }
    }
    if (p === '/api/audiobook/url') {
      const u = await audiobookUrl(params.get('songId') || '');
      return json({ url: u }, 200, CORS);
    }

    /* 免费短剧：双源 / 分类 / 每批30部 / 搜索 / 联想 / 剧集直链 / 出口自检 */
    const drSrc = params.get('src') || 'ffzy';
    if (p === '/api/drama/sources') {
      return json(Object.keys(DR_SOURCES).map(k => ({ id: k, name: DR_SOURCES[k].name })), 200, CORS);
    }
    if (p === '/api/drama/cats') return json(drCatsOf(drSrc), 200, CORS);
    if (p === '/api/drama/count') return json(await drCount(drSrc), 200, CORS);
    if (p === '/api/drama/list') {
      try { return json(await drList(params.get('cat') || 'finish', params.get('page') || 1, drSrc), 200, CORS); }
      catch (e) { return json({ list: [], page: 1, hasMore: false, src: drSrc, error: String(e.message || e) }, 200, CORS); }
    }
    if (p === '/api/drama/search') {
      try { return json(await drSearch(params.get('q') || '', params.get('page') || 1, drSrc), 200, CORS); }
      catch (e) { return json({ list: [], page: 1, hasMore: false, src: drSrc, error: String(e.message || e) }, 200, CORS); }
    }
    if (p === '/api/drama/suggest') {
      return json(await drSuggest(params.get('q') || '', drSrc), 200, CORS);
    }
    if (p === '/api/drama/play') {
      try { return json(await drPlay(params.get('id') || ''), 200, CORS); }
      catch (e) { return json({ error: 'drama_play_failed', msg: String(e.message || e), eps: [] }, 502, CORS); }
    }
    if (p === '/api/drama/probe') return json(await drProbe(), 200, CORS);

    /* 电影 / 电视剧：苹果CMS 多源，与短剧同构（个人学习用途，见上方合规注释） */
    const mvTypeQ = mvType(params.get('type'));
    const mvPrefQ = mvSrcPref(params.get('src'));
    if (p === '/api/movie/sources') return json(mvSrcList(), 200, CORS);
    if (p === '/api/movie/cats') return json(mvCats(mvTypeQ), 200, CORS);
    if (p === '/api/movie/count') return json(await mvCount(mvTypeQ, mvPrefQ), 200, CORS);
    if (p === '/api/movie/list') {
      try { return json(await mvList(mvTypeQ, params.get('cat') || 'all', params.get('page') || 1, '', mvPrefQ), 200, CORS); }
      catch (e) { return json({ list: [], page: 1, hasMore: false, error: String(e.message || e) }, 200, CORS); }
    }
    if (p === '/api/movie/search') {
      try { return json(await mvList(mvTypeQ, 'all', params.get('page') || 1, String(params.get('q') || '').trim(), mvPrefQ), 200, CORS); }
      catch (e) { return json({ list: [], page: 1, hasMore: false, error: String(e.message || e) }, 200, CORS); }
    }
    if (p === '/api/movie/suggest') {
      return json(await mvSuggest(params.get('q') || '', mvTypeQ, mvPrefQ), 200, CORS);
    }
    if (p === '/api/movie/play') {
      try { return json(await mvPlay(params.get('id') || '', params.get('title') || ''), 200, CORS); }
      catch (e) { return json({ error: 'movie_play_failed', msg: String(e.message || e), eps: [] }, 502, CORS); }
    }
    /* 完整分类表 / 维度候选 / 前500实时片单（独立页使用，不影响原 /api/movie/*） */
    if (p === '/api/movie/fullcats') {
      try { return json(await mvFullCats(), 200, CORS); }
      catch (e) { return json({ cats: [], total: 0, error: String(e.message || e) }, 200, CORS); }
    }
    if (p === '/api/movie/facets') return json(mvFacets(params.get('src') || ''), 200, CORS);
    if (p === '/api/movie/full') {
      try {
        return json(await mvFull({
          src: params.get('src') || '', t: params.get('t') || '', dim: params.get('dim') || '',
          v: params.get('v') || '', page: params.get('page') || 1, kw: params.get('kw') || ''
        }), 200, CORS);
      } catch (e) {
        return json({ list: [], page: 1, hasMore: false, error: String(e.message || e) }, 200, CORS);
      }
    }

    /* ---- 番茄免费小说在线书源 ---- */
    if (p === '/api/novel/probe') return json(await fqProbe(), 200, CORS);
    if (p === '/api/novel/mall') return json(await fqMall(params.get('tab') || 0, params.get('offset') || 0), 200, CORS);
    if (p === '/api/novel/rank') {
      try { return json(await fqRank(params.get('kind') || 'recommend', params.get('offset') || 0), 200, CORS); }
      catch (e) { return json({ error: 'rank_failed', msg: String(e.message || e), list: [] }, 502, CORS); }
    }
    if (p === '/api/novel/search') {
      const q = params.get('q') || '';
      if (!q) return json({ error: 'empty q' }, 400, CORS);
      return json(await fqSearch(q, params.get('offset') || 0), 200, CORS);
    }
    if (p === '/api/novel/suggest') {
      const q = params.get('q') || '';
      if (!q.trim()) return json([], 200, CORS);
      return json(await fqSuggest(q), 200, CORS);
    }
    if (p === '/api/novel/catalog') {
      const id = params.get('bookId') || '';
      if (!id) return json({ error: 'empty bookId' }, 400, CORS);
      return json(await fqCatalog(id), 200, CORS);
    }
    if (p === '/api/novel/chapter') {
      const id = params.get('bookId') || '', item = params.get('itemId') || '';
      if (!id || !item) return json({ error: 'missing ids' }, 400, CORS);
      return json(await fqChapter(id, item), 200, CORS);
    }


    // 直链模式：<video> 直接加载网易云 CDN，Range 由浏览器与 CDN 协商，
    // 绕过云函数代理的体积上限，支持拖动进度、带声播放。
    if (p === '/api/video/url') {
      try {
        const url2 = await neteaseMvUrl(params.get('id') || '');
        return json({ url: url2 }, 200, CORS);
      } catch (e) {
        return json({ error: 'video_url_failed', msg: String(e.message || e) }, 502, CORS);
      }
    }

    if (p === '/api/video/list') {
      try {
        const list = await neteaseMvList(params.get('page') || 1, params.get('sub') || 1);
        return json(list, 200, CORS);
      } catch (e) {
        return json({ error: 'video_list_failed', msg: String(e.message || e) }, 502, CORS);
      }
    }

    // 搜索指定视频：/api/video/search?q=关键词&page=1
    if (p === '/api/video/search') {
      const q = (params.get('q') || '').trim();
      if (!q) return json({ error: 'empty q' }, 400, CORS);
      try {
        const list = await neteaseMvSearch(q, params.get('page') || 1);
        return json(list, 200, CORS);
      } catch (e) {
        return json({ error: 'video_search_failed', msg: String(e.message || e) }, 502, CORS);
      }
    }

    if (p === '/api/video/stream') {
      const id = params.get('id') || '';
      try {
        const videoUrl = await neteaseMvUrl(id);
        const headers = Object.assign({}, MV_UA);
        let range = context.request.headers.get('range') || '';
        // EdgeOne 云函数响应体有大小上限：把无上限/超大 Range 收窄为分段(2MB)，
        // 否则 <video> 首次请求 bytes=0- 会拉整段 48MB 触发 413。
        const m = /^bytes=(\d+)-(\d*)$/.exec(range.trim());
        if (!m || !m[2]) {
          // 无上限（如 bytes=0-）：强制收窄为 2MB 分段
          const from = m ? (parseInt(m[1], 10) || 0) : 0;
          range = 'bytes=' + from + '-' + (from + 2097151);
        } else {
          const from = parseInt(m[1], 10) || 0;
          const to = parseInt(m[2], 10);
          if (to - from > 2097151) range = 'bytes=' + from + '-' + (from + 2097151);
        }
        headers['Range'] = range;
        const up = await fetchT(videoUrl, { headers }, 20000);
        const pass = ['content-type', 'content-encoding'];
        const h = Object.assign({}, CORS);
        pass.forEach(function (k) { const v = up.headers.get(k); if (v) h[k] = v; });
        // 只回传收窄后的这一段，并截断 body，避免把上游整段(可能48MB)透传触发 413
        const seg = /^bytes=(\d+)-(\d+)$/.exec(range);
        const totalMatch = /\/(\d+)$/.exec(up.headers.get('content-range') || '');
        let body = up.body;
        let status = up.status;
        if (seg) {
          const from = parseInt(seg[1], 10), to = parseInt(seg[2], 10);
          const total = totalMatch ? totalMatch[1] : (up.headers.get('content-length') || (to + 1));
          const want = to - from + 1;
          // 读取并截断到 want 字节
          const full = new Uint8Array(await up.arrayBuffer());
          body = full.slice(0, want);
          status = 206;
          h['Content-Range'] = 'bytes ' + from + '-' + (from + body.length - 1) + '/' + total;
          h['Content-Length'] = String(body.length);
        } else {
          const v = up.headers.get('content-range'); if (v) h['Content-Range'] = v;
          const l = up.headers.get('content-length'); if (l) h['Content-Length'] = l;
        }
        if (!h['accept-ranges']) h['accept-ranges'] = 'bytes';
        if (!h['content-type'] || h['content-type'].indexOf('text/html') >= 0) h['content-type'] = 'video/mp4';
        h['Cache-Control'] = 'public, max-age=3600';
        h['X-VF-Version'] = 'range2';
        return new Response(body, { status: status, headers: h });
      } catch (e) {
        return json({ error: 'video_stream_failed', msg: String(e.message || e) }, 502, CORS);
      }
    }

    if (p === '/api/stats') {
      // 访客统计：GET 读取数字；POST 心跳上报（body {id}）后返回最新数字
      const method = context.request.method;
      if (method === 'POST') {
        let id = '', clean = false;
        try { const body = await context.request.json(); id = String(body && body.id || '').trim(); clean = body && body.clean === true; } catch (e) {}
        // 仅允许清理 test 前缀的测试记录，防止误删真实访客
        if (clean && /^test[a-zA-Z0-9_-]{3,60}$/.test(id)) {
          try { await removeVisitor(id); } catch (e) {}
        } else if (/^[a-zA-Z0-9_-]{6,64}$/.test(id)) {
          try { await pingVisitor(id); } catch (e) { /* 上报失败不影响读数字 */ }
        }
      }
      try { return json(await readStats(), 200, CORS); }
      catch (e) { return json({ online: 0, total: 0 }, 200, CORS); }
    }

    if (p === '/api/url') {
      const id = params.get('id');
      const url2 = id ? await getSongUrl(id) : null;
      return json({ url: url2 }, 200, CORS);
    }

    // 分享落地页反查歌名/歌手：只按 id 查网易云歌曲详情，公开只读
    if (p === '/api/song-info') {
      const sid = String(params.get('id') || '').replace(/[^0-9]/g, '').slice(0, 20);
      if (!sid) return json({ error: 'no id' }, 400, CORS);
      try {
        const d = await neJSON('https://music.163.com/api/song/detail?ids=%5B' + sid + '%5D');
        const s = d && d.songs && d.songs[0];
        if (!s) return json({ error: 'not_found' }, 404, CORS);
        return json({
          id: sid,
          title: String(s.name || ''),
          artist: (s.artists || []).map(a => a.name).join(' / '),
          album: (s.album && s.album.name) || '',
          pic: s.album && s.album.picUrl ? String(s.album.picUrl).replace(/^http:/, 'https:') : ''
        }, 200, CORS);
      } catch (e) { return json({ error: 'upstream_failed', msg: String(e.message || e) }, 502, CORS); }
    }

    if (p === '/api/audio') {
      const id = params.get('id');
      if (!id) return json({ error: 'no id' }, 400, CORS);
      const title = params.get('title') || '';
      const artist = params.get('artist') || '';
      const src = params.get('src') || 'netease';
      const reqLevel = normLevel(params.get('level'));
      const isNet = (src === 'netease' || !src);
      const expectedSec = (parseInt(params.get('dur') || '0', 10) || 0) / 1000; // 客户端曲目时长（秒），用于拒绝串歌/片段
      const retry = params.get('retry') === '1'; // 前端解码时长不符时请求跳过 GD，直接走备用音源
      const attempts = [];
      const chainStart = Date.now();
      let info = null, fellBack = false;

      // 仅网易云来源支持音质档位：auto 默认优先最高可用并逐级降级；指定档位则按档取（失败仍走原兜底链）
      if (isNet) {
        if (reqLevel === 'auto') {
          let d = null;
          try { d = await bestNeteaseUrl(id); } catch (e) { /* fallback */ }
          if (d) info = Object.assign({}, d, { via: 'netease' });
          else fellBack = true;
        } else {
          let d = null;
          try { d = await neteaseUrlV1(id, reqLevel); } catch (e) { /* fallback */ }
          if (d) info = Object.assign({}, d, { via: 'netease' });
          if (!info && reqLevel !== 'standard') fellBack = true;
        }
        attempts.push(info ? 'netease:ok' : 'netease:fail');
      }
      // 网易云直连取不到（版权灰歌/下架）→ GD音乐台按歌名+歌手严格匹配解灰 → 酷我兜底
      // 兜底候选必须经 probeAudioUrl 确认是真实音频并固定重定向后地址，避免 HTML/JSON 端点与串文件
      if (!info && isNet && title && !retry && Date.now() - chainStart < AUDIO_CHAIN_BUDGET_MS) {
        const fk = gdNorm(title) + '|' + gdNorm(artist) + '|' + reqLevel;
        const fc = audioFailCache.get(fk);
        if (fc && Date.now() - fc.ts < 60 * 1000) {
          attempts.push('gd:skip');
        } else {
          try {
            const g = await withTimeout(gdMusicUrl(title, artist, reqLevel), 8500);
            const pr = g && g.url ? await probeAudioUrl(g.url, 4000) : null;
            if (pr) {
              g.url = pr.url;
              info = g;
              attempts.push('gd:ok');
              if (reqLevel !== 'auto' && (LEVEL_RANK[info.level] || 0) < (LEVEL_RANK[reqLevel] || 0)) fellBack = true;
            } else {
              attempts.push('gd:bad');
              audioFailCache.set(fk, { ts: Date.now() });
            }
          } catch (e) {
            attempts.push('gd:fail');
            audioFailCache.set(fk, { ts: Date.now() });
          }
        }
      }
      if (!info && Date.now() - chainStart < AUDIO_CHAIN_BUDGET_MS) {
        let u = null;
        try {
          u = isNet
            ? (title ? await fallbackKuwo(title, artist, expectedSec) : await getSongUrl(id, title, artist, 'standard'))
            : await getSongUrlBySrc(src, id, title, artist);
        } catch (e) { /* fallback */ }
        const pr = u ? await probeAudioUrl(u, 4000) : null;
        if (pr) {
          info = { url: pr.url, br: 0, level: 'standard', format: '', via: 'kuwo' };
          fellBack = true;
          attempts.push('kuwo:ok');
        } else {
          attempts.push('kuwo:bad');
        }
      } else if (!info) {
        attempts.push('chain:timeout');
      }
      if (!info) {
        const h = Object.assign({}, CORS);
        h['X-Audio-Attempts'] = attempts.join(',') || 'none';
        return json({ error: 'no_source', msg: '该歌曲暂无免费音源（版权原因，如周杰伦部分歌曲在网易云已下架）' }, 404, h);
      }
      // 平台单次响应体上限 6MB：Range 收敛到 CHUNK_MAX（5MB）分块，
      // 否则 320k/无损整首 >6MB 时浏览器首请求 Range: bytes=0- 会 413。
      const rangeHeader = context.request.headers.get('range');
      const rm = rangeHeader ? /bytes=(\d+)-(\d*)/.exec(rangeHeader) : null;
      const rStart = rm ? (parseInt(rm[1], 10) || 0) : 0;
      let rEnd = (rm && rm[2]) ? parseInt(rm[2], 10) : (rStart + CHUNK_MAX - 1);
      if (!(rEnd >= rStart)) rEnd = rStart + CHUNK_MAX - 1;
      if (rEnd - rStart + 1 > CHUNK_MAX) rEnd = rStart + CHUNK_MAX - 1;
      const headers = Object.assign({}, UA);
      headers['Range'] = 'bytes=' + rStart + '-' + rEnd;
      let up = await fetchT(info.url, { headers });
      // 高档位返回非音频（版权/试听拦截）→ 自动回退标准档一次（仅网易云直连命中时）
      if (isNet && info.via === 'netease' && reqLevel !== 'standard' && !fellBack && !isAudioCT(up.headers.get('content-type'))) {
        fellBack = true;
        try {
          const d = await neteaseUrlV1(id, 'standard');
          if (d) { info = Object.assign({}, d, { via: 'netease' }); up = await fetchT(info.url, { headers }); }
        } catch (e) { /* keep original */ }
      }
      // 上游忽略 Range 返回 200 且整首超 5MB：截取前 5MB 按 206 返给手机，后续由前端续传
      if (up.status === 200) {
        const cl = parseInt(up.headers.get('content-length') || '0', 10);
        if (cl > CHUNK_MAX && up.body) {
          const reader = up.body.getReader();
          const chks = []; let got = 0;
          while (got < CHUNK_MAX) {
            const rd = await reader.read();
            if (rd.done) break;
            const b = rd.value instanceof Uint8Array ? rd.value : new Uint8Array(rd.value);
            const need = CHUNK_MAX - got;
            if (b.byteLength <= need) { chks.push(b); got += b.byteLength; }
            else { chks.push(b.slice(0, need)); got += need; }
          }
          try { await reader.cancel(); } catch (e) {}
          const out = new Uint8Array(got); let off = 0;
          for (const c of chks) { out.set(c, off); off += c.byteLength; }
          const h2 = Object.assign({}, CORS);
          h2['Content-Type'] = up.headers.get('content-type') || 'audio/mpeg';
          h2['Accept-Ranges'] = 'bytes';
          h2['Content-Range'] = 'bytes 0-' + (got - 1) + '/' + cl;
          h2['Content-Length'] = String(got);
          h2['Cache-Control'] = 'no-store';
          h2['X-Audio-Level'] = info.level || 'standard';
          h2['X-Audio-Bitrate'] = String(info.br || 0);
          h2['X-Audio-Format'] = info.format || '';
          h2['X-Audio-Fallback'] = fellBack ? '1' : '0';
          h2['X-Audio-Source'] = info.via || 'netease';
          h2['X-Audio-Attempts'] = attempts.join(',') || 'netease:ok';
          return new Response(out, { status: 206, headers: h2 });
        }
      }
      const pass = ['content-type', 'content-length', 'content-range', 'accept-ranges', 'content-encoding'];
      const h = Object.assign({}, CORS);
      pass.forEach(function (k) { const v = up.headers.get(k); if (v) h[k] = v; });
      if (!h['accept-ranges']) h['accept-ranges'] = 'bytes';
      h['Cache-Control'] = 'no-store';
      h['X-Audio-Level'] = info.level || 'standard';
      h['X-Audio-Bitrate'] = String(info.br || 0);
      h['X-Audio-Format'] = info.format || '';
      h['X-Audio-Fallback'] = fellBack ? '1' : '0';
      h['X-Audio-Source'] = info.via || 'netease';
      h['X-Audio-Attempts'] = attempts.join(',') || 'netease:ok';
      // 直接把上游音频流（含 Range 206）透传回手机，支持拖动进度
      return new Response(up.body, { status: up.status, headers: h });
    }

    if (p === '/api/lyric') {
      const id = params.get('id');
      if (!id) return json({ lyric: '' }, 400, CORS);
      try {
        const r = await fetchT('https://music.163.com/api/song/lyric?id=' + encodeURIComponent(id) +
          '&lv=1&kv=1&tv=-1', { headers: UA });
        const j = await r.json();
        const lyric = (j && j.lrc && j.lrc.lyric) || '';
        return json({ lyric: lyric }, 200, CORS);
      } catch (e) {
        return json({ lyric: '' }, 200, CORS);
      }
    }

    /* ---- 自动匹配歌词：按歌名+时长严格核对，匹配不到返回 matched:false ----
       GET /api/lyric-match?title=&artist=&duration=   duration 单位毫秒
       仅当：歌名高度相似 且 时长差≤3秒 且 该曲目确实有 LRC 才自动采用，避免串版本。 */
    if (p === '/api/lyric-match') {
      const title = (params.get('title') || '').trim();
      const artist = (params.get('artist') || '').trim();
      const dur = parseInt(params.get('duration')) || 0;
      if (!title) return json({ matched: false, lyric: '' }, 200, CORS);
      const norm = s => String(s || '').toLowerCase()
        .replace(/[（(【\[].*?[)）】\]]/g, '')  // 去括号版本后缀
        .replace(/[\s\u3000·•\-_'"`,.!?！？，。、]/g, '');
      const nt = norm(title);
      try {
        const cands = await searchSongs(title, 8);
        let best = null, bestScore = -1;
        for (const c of (cands || [])) {
          const nc = norm(c.title);
          if (!nt || !nc) continue;
          // 歌名：完全相等=3，包含=2，否则 0（不相似直接淘汰）
          let ts = nt === nc ? 3 : (nt.includes(nc) || nc.includes(nt)) ? 2 : 0;
          if (!ts) continue;
          // 时长：差≤1秒=3，≤3秒=2，≤8秒=1，无时长=0，>8秒直接淘汰
          let ds = 0;
          if (dur > 0 && c.duration > 0) {
            const diff = Math.abs(c.duration - dur);
            if (diff > 8000) continue;
            ds = diff <= 1000 ? 3 : diff <= 3000 ? 2 : 1;
          }
          // 歌手：有 artist 且包含匹配=1
          let as = 0;
          if (artist && c.artist) { const na = norm(artist), nca = norm(c.artist); if (na && nca && (na.includes(nca) || nca.includes(na))) as = 1; }
          const score = ts * 3 + ds * 2 + as;
          if (score > bestScore) { bestScore = score; best = c; }
        }
        if (!best) return json({ matched: false, lyric: '' }, 200, CORS);
        const r = await fetchT('https://music.163.com/api/song/lyric?id=' + encodeURIComponent(best.id) +
          '&lv=1&kv=1&tv=-1', { headers: UA });
        const j = await r.json();
        const lyric = (j && j.lrc && j.lrc.lyric) || '';
        if (!lyric.trim()) return json({ matched: false, lyric: '', reason: 'no_lrc', candidate: { id: best.id, title: best.title, artist: best.artist } }, 200, CORS);
        return json({ matched: true, lyric: lyric, song: { id: best.id, title: best.title, artist: best.artist, duration: best.duration } }, 200, CORS);
      } catch (e) {
        return json({ matched: false, lyric: '' }, 200, CORS);
      }
    }

    /* ---- 云端管理：密码换取令牌（只读 list/audio 不需要） ---- */
    if (p === '/api/cloud/auth' && context.request.method === 'POST') {
      let body;
      try { body = await context.request.json(); } catch (e) { return json({ error: 'bad json' }, 400, CORS); }
      const pass = String(body.password || '');
      if (!pass) return json({ error: 'empty password' }, 400, CORS);
      const hash = await adminHash(context);
      if (!hash) return json({ error: 'no_init_pass', msg: '请先在 EdgeOne 环境变量设置 INIT_PASS（至少 6 位）' }, 503, CORS);
      if (sha256(pass) !== hash) return json({ error: 'wrong_password', msg: '管理密码不正确' }, 401, CORS);
      const exp = Date.now() + TOKEN_TTL;
      return json({ ok: true, token: signToken(hash, exp), expiresAt: exp }, 200, CORS);
    }

    /* ---- 云端管理：修改密码（需当前令牌 + 旧密码或已登录） ---- */
    if (p === '/api/cloud/change-password' && context.request.method === 'POST') {
      if (!(await isAdmin(context.request, context))) return unauthorized();
      let body;
      try { body = await context.request.json(); } catch (e) { return json({ error: 'bad json' }, 400, CORS); }
      const np = String(body.newPassword || '');
      if (np.length < 6) return json({ error: 'too_short', msg: '新密码至少 6 位' }, 400, CORS);
      const nh = sha256(np);
      await libStore().setJSON(AUTH_KEY, nh);
      const exp = Date.now() + TOKEN_TTL;
      return json({ ok: true, token: signToken(nh, exp), expiresAt: exp }, 200, CORS);
    }

    /* ---- 云端音乐库：列出曲目（公开） ---- */
    if (p === '/api/cloud/list') {
      const list = await readMeta();
      // 分类字段：老曲目没有该字段时统一补空串（= 未分类），前端据此统计/筛选
      const songs = list.map(t => Object.assign({}, t, { category: String(t.category || '') }));
      const used = songs.reduce((s, t) => s + (t.size || 0), 0);
      return json({ songs, used, quota: LIB_QUOTA, fileMax: BLOB_MAX }, 200, CORS);
    }

    /* ---- 云端音乐库：设置单曲分类【需管理令牌】 ----
       分类直接写进曲目元数据（与 size/duration 同处），不另建存储文件。
       '全部'是筛选器不是归属值，因此白名单只含 8 个可归属分类。 */
    if (p === '/api/cloud/set-category' && context.request.method === 'POST') {
      if (!(await isAdmin(context.request, context))) return unauthorized();
      let body;
      try { body = await context.request.json(); } catch (e) { return json({ error: 'bad json' }, 400, CORS); }
      const key = String(body.key || '');
      const cat = String(body.category || '');
      const CLOUD_CATS = ['抖音', '经典', 'DJ', '伤感', '粤语', '英文', '韩文', '日语'];
      if (!key.startsWith('audio/')) return json({ error: 'bad key' }, 400, CORS);
      if (CLOUD_CATS.indexOf(cat) < 0) return json({ error: 'bad category' }, 400, CORS);
      const meta = await readMeta();
      const idx = meta.findIndex(t => t.key === key);
      if (idx < 0) return json({ error: 'not found' }, 404, CORS);
      meta[idx].category = cat;
      await writeMeta(meta);
      return json({ ok: true, key, category: cat }, 200, CORS);
    }

    /* ---- 云端音乐库：签发直传地址（浏览器 PUT 直传，不经函数）【需管理令牌】 ---- */
    if (p === '/api/cloud/upload-url' && context.request.method === 'POST') {
      if (!(await isAdmin(context.request, context))) return unauthorized();
      let body;
      try { body = await context.request.json(); } catch (e) { return json({ error: 'bad json' }, 400, CORS); }
      const name = String(body.name || 'song.mp3').slice(0, 200);
      const size = parseInt(body.size) || 0;
      if (size <= 0) return json({ error: 'empty file' }, 400, CORS);
      if (size > BLOB_MAX) return json({ error: 'too_big', msg: '单首不能超过 25MB' }, 413, CORS);
      const meta = await readMeta();
      const used = meta.reduce((s, t) => s + (t.size || 0), 0);
      if (used + size > LIB_QUOTA) return json({ error: 'quota', msg: '云端空间已满（1GB）' }, 413, CORS);
      const key = safeKey(name);
      const contentType = ctOf(name);
      const up = await libStore().createUploadUrl(key, { expireSeconds: 3600, contentType: contentType });
      return json({ key, url: up.url, expiresAt: up.expiresAt, contentType }, 200, CORS);
    }

    /* ---- 云端音乐库：上传完成后登记曲目【需管理令牌】 ---- */
    if (p === '/api/cloud/save' && context.request.method === 'POST') {
      if (!(await isAdmin(context.request, context))) return unauthorized();
      let body;
      try { body = await context.request.json(); } catch (e) { return json({ error: 'bad json' }, 400, CORS); }
      const key = String(body.key || '');
      if (!key.startsWith('audio/')) return json({ error: 'bad key' }, 400, CORS);
      const meta = await readMeta();
      let ms = parseInt(body.duration) || 0;
      // 浏览器读不到时长（部分手机 Audio 不触发 loadedmetadata）时，服务端解析文件头兜底
      if (!ms) {
        try {
          const ext = (key.match(/\.[a-z0-9]+$/i) || ['.mp3'])[0].toLowerCase();
          const head = await readAudioHead(key, 2 * 1024 * 1024);
          ms = head ? parseAudioDuration(head, ext, parseInt(body.size) || 0) : 0;
        } catch (e) { ms = 0; }
      }
      const idx = meta.findIndex(t => t.key === key);
      const rec = {
        id: key,
        key: key,
        type: 'cloud',
        title: String(body.title || '未命名').slice(0, 200),
        artist: String(body.artist || '').slice(0, 200),
        name: String(body.name || '').slice(0, 200),
        size: parseInt(body.size) || 0,
        duration: ms,
        contentType: ctOf(body.name || key),
        category: (idx >= 0 && meta[idx].category) || '' // 新歌默认未分类；重传保留原分类
      };
      if (idx >= 0) meta[idx] = rec; else meta.unshift(rec);
      await writeMeta(meta);
      return json({ ok: true, song: rec }, 200, CORS);
    }

    /* ---- 修正时长：服务端解析所有时长为 0 的曲目【需管理令牌或修复密钥】 ---- */
    if (p === '/api/cloud/fix-durations' && context.request.method === 'POST') {
      let body;
      try { body = await context.request.json(); } catch (e) { body = {}; }
      const allowed = await isAdmin(context.request, context);
      if (!allowed) return unauthorized();
      const meta = await readMeta();
      const bad = meta.filter(t => !(t.duration > 0) && String(t.key || '').startsWith('audio/'));
      let n = 0;
      for (const rec of bad) {
        try {
          const ext = (rec.key.match(/\.[a-z0-9]+$/i) || ['.mp3'])[0].toLowerCase();
          const head = await readAudioHead(rec.key, 2 * 1024 * 1024);
          const ms = head ? parseAudioDuration(head, ext, rec.size || 0) : 0;
          if (ms > 0) { rec.duration = ms; n++; }
        } catch (e) { /* 单首失败不影响其它 */ }
      }
      if (n) await writeMeta(meta);
      return json({ ok: true, fixed: n, total: meta.length,
        remainingZero: meta.filter(t => !(t.duration > 0)).map(t => t.title) }, 200, CORS);
    }

    /* ---- 云端音乐库：删除曲目【需管理令牌】 ---- */
    if (p === '/api/cloud/delete' && context.request.method === 'POST') {
      if (!(await isAdmin(context.request, context))) return unauthorized();
      let body;
      try { body = await context.request.json(); } catch (e) { return json({ error: 'bad json' }, 400, CORS); }
      const key = String(body.key || '');
      if (!key.startsWith('audio/')) return json({ error: 'bad key' }, 400, CORS);
      try { await libStore().delete(key); } catch (e) { /* ignore if missing */ }
      const meta = (await readMeta()).filter(t => t.key !== key);
      await writeMeta(meta);
      return json({ ok: true }, 200, CORS);
    }

    /* ---- 云端音乐库：流式播放（Range 分段，支持拖进度） ---- */
    if (p === '/api/cloud/audio') {
      const key = params.get('key');
      if (!key || !key.startsWith('audio/')) return json({ error: 'no key' }, 400, CORS);
      const range = context.request.headers.get('range');
      const obj = await libStore().get(key, { type: 'stream' });
      if (obj == null) return json({ error: 'not_found', msg: '歌曲不存在' }, 404, CORS);
      // 读取整个流为 buffer（受单文件 25MB 限制，内存可接受），再按 Range 切片
      let buf;
      if (obj instanceof ReadableStream) {
        const reader = obj.getReader(); const chunks = []; let total = 0;
        while (true) { const { done, value } = await reader.read(); if (done) break; const b = value instanceof Uint8Array ? value : new Uint8Array(value); chunks.push(b); total += b.byteLength; }
        buf = new Uint8Array(total); let off = 0;
        for (const c of chunks) { buf.set(c, off); off += c.byteLength; }
      } else if (obj instanceof ArrayBuffer) {
        buf = new Uint8Array(obj);
      } else {
        buf = new TextEncoder().encode(String(obj));
      }
      const size = buf.byteLength;
      const ct = ctOf(key);
      const h = Object.assign({}, CORS);
      h['Content-Type'] = ct;
      h['Accept-Ranges'] = 'bytes';
      h['Cache-Control'] = 'public, max-age=3600';
      if (range) {
        const m = /bytes=(\d+)-(\d*)/.exec(range);
        if (m) {
          const s = Math.min(parseInt(m[1]) || 0, Math.max(0, size - 1));
          let e = m[2] ? Math.min(parseInt(m[2]), size - 1) : size - 1;
          if (s > e) { h['Content-Range'] = 'bytes */' + size; return new Response(null, { status: 416, headers: h }); }
          if (e - s + 1 > CHUNK_MAX) e = s + CHUNK_MAX - 1; // 强制分段，避免超过响应上限
          const slice = buf.slice(s, e + 1);
          h['Content-Range'] = 'bytes ' + s + '-' + e + '/' + size;
          h['Content-Length'] = String(slice.byteLength);
          return new Response(slice, { status: 206, headers: h });
        }
      }
      if (size > CHUNK_MAX) {
        h['Content-Range'] = 'bytes 0-' + (CHUNK_MAX - 1) + '/' + size;
        h['Content-Length'] = String(CHUNK_MAX);
        return new Response(buf.slice(0, CHUNK_MAX), { status: 206, headers: h });
      }
      h['Content-Length'] = String(size);
      return new Response(buf, { status: 200, headers: h });
    }

    /* ---- 词曲全解：正文 GET 公开 / POST 需管理令牌 ---- */
    if (p === '/api/notes') {
      const song = String(params.get('song') || '').slice(0, 200);
      if (!song) return json({ error: 'no song' }, 400, CORS);
      const st = notesStore(), key = noteKey(song);
      if (context.request.method === 'POST') {
        if (!(await isAdmin(context.request, context))) return unauthorized();
        let body;
        try { body = await context.request.json(); } catch (e) { return json({ error: 'bad json' }, 400, CORS); }
        const rec = { text: String(body.text || '').slice(0, 20000), updatedAt: Date.now() };
        await st.setJSON(key, rec);
        return json({ ok: true, updatedAt: rec.updatedAt }, 200, CORS);
      }
      let rec = null;
      try { rec = await st.get(key, { type: 'json', consistency: 'strong' }); } catch (e) {}
      return json({ ok: true,
        text: (rec && typeof rec.text === 'string') ? rec.text : '',
        updatedAt: (rec && rec.updatedAt) || 0 }, 200, CORS);
    }

    /* ---- 词曲全解：评论 GET/POST 均公开（昵称选填、直接显示） ---- */
    if (p === '/api/notes/comments') {
      const song = String(params.get('song') || '').slice(0, 200);
      if (!song) return json({ error: 'no song' }, 400, CORS);
      const st = notesStore(), key = commentKey(song);
      let items = [];
      try {
        const d = await st.get(key, { type: 'json', consistency: 'strong' });
        if (d && Array.isArray(d.items)) items = d.items;
      } catch (e) {}
      if (context.request.method === 'POST') {
        let body;
        try { body = await context.request.json(); } catch (e) { return json({ error: 'bad json' }, 400, CORS); }
        const text = String(body.text || '').trim().slice(0, 500);
        if (!text) return json({ error: 'empty', msg: '评论内容不能为空' }, 400, CORS);
        const nick = String(body.nick || '').trim().slice(0, 20) || '匿名';
        const ip = String(context.request.headers.get('x-forwarded-for') || '').split(',')[0].trim();
        const now = Date.now();
        const last = items.filter(x => x.ip === ip).slice(-1)[0];
        if (last && now - last.at < 10000) return json({ error: 'too_fast', msg: '发得太快，稍等 10 秒' }, 429, CORS);
        if (items.slice(-3).some(x => x.text === text)) return json({ error: 'duplicate', msg: '刚发过相同内容' }, 429, CORS);
        const item = { id: 'c' + now.toString(36) + Math.random().toString(36).slice(2, 7), nick, text, at: now, ip };
        items.push(item);
        if (items.length > 200) items = items.slice(-200);
        try { await st.setJSON(key, { items }); } catch (e) { return json({ error: 'store_failed' }, 500, CORS); }
        return json({ ok: true, item: publicComment(item) }, 200, CORS);
      }
      return json({ ok: true, items: items.map(publicComment) }, 200, CORS);
    }

    /* ---- 词曲全解：网络诠释 GET 公开；素材抓取 + 可选大模型归纳，每首歌只做一次 ----
       ?song=统一身份  &id=网易云歌曲id(可选，命中则跳过搜索)  &refresh=1(需管理令牌，强制重抓) */
    if (p === '/api/notes/auto') {
      const song = String(params.get('song') || '').slice(0, 200);
      if (!song) return json({ error: 'no song' }, 400, CORS);
      const forcedId = String(params.get('id') || '').replace(/[^0-9]/g, '').slice(0, 20);
      const refresh = params.get('refresh') === '1' && (await isAdmin(context.request, context));
      const st = notesStore(), key = autoKey(song);
      let rec = null;
      if (!refresh) { try { rec = await st.get(key, { type: 'json', consistency: 'strong' }); } catch (e) {} }
      if (rec && rec.material && rec.v === AUTO_VER) {
        return json({ ok: true, cached: true, material: rec.material,
          interpretation: rec.interpretation || '', llm: rec.llm || 'unconfigured',
          updatedAt: rec.updatedAt || 0 }, 200, CORS);
      }
      const m = await noteAutoMaterial(song, forcedId);
      if (!m) return json({ ok: false, error: 'no_material', msg: '暂时没找到这首歌的网络资料' }, 200, CORS);
      const li = await noteLLMInterpret(context.env, m);
      const out = { ok: true, cached: false, material: m, interpretation: li.text,
        llm: li.state, updatedAt: Date.now() };
      try { await st.setJSON(key, { v: AUTO_VER, material: m, interpretation: li.text, llm: li.state, updatedAt: out.updatedAt }); } catch (e) {}
      return json(out, 200, CORS);
    }

    return json({ error: 'not found', path: p }, 404, CORS);
  } catch (e) {
    return json({ error: String((e && e.message) || e) }, 500, CORS);
  }
}
