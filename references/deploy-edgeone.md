# EdgeOne Pages 部署手册

## 前置条件

- 腾讯云账号并开通 EdgeOne Pages（免费额度含流量与 Blob 存储，超额按量计费）。
- 本机安装 Node.js 22+（用于本地语法检查与部分部署命令）。
- 一个可绑定的自定义域名（可选；也可先用 `*.edgeone.cool` 预览域名）。

## 步骤

1. 初始化站点：
   ```bash
   python scripts/init.py <目标目录> --domain https://your-site.edgeone.cool --project-name my-music
   python scripts/check.py <目标目录>
   ```
2. 登录 EdgeOne Makers 并创建项目（或直接部署目录）：
   ```bash
   cd <目标目录>
   PAGES_SOURCE=skills edgeone makers deploy -n <项目名> -e production --json
   ```
3. 在项目控制台 → 设置 → 环境变量，添加：
   - `INIT_PASS`：云端曲库初始管理密码（至少 6 位）。源码不硬编码，首次登录 `/api/cloud/auth` 时写入 Blob。
   - 如需云打卡的抠图能力才另配 `TOKENHUB_API_KEY`；本模板不含云打卡，无需配置。
4. 绑定 Blob 存储：确保 `@edgeone/pages-blob` 可用（见 `package.json`）。云函数会自动创建 `song-notes`、`lib-store` 等 store。
5. 绑定自定义域名（可选），把 `init.py --domain` 改为最终域名重新生成，或直接在部署后替换 `index.html` / `guide.html` 中的 `https://YOUR_DOMAIN.example`。
6. 真机验证清单：
   - 首页 `/` 200、`/api/search?q=晴天&limit=1` 有结果
   - `/api/audio?id=1827600686` 返回 206 + `X-Audio-Bitrate`（自动最高档）
   - `/api/cloud/list` 公开可访问；`/api/cloud/auth` 用 `INIT_PASS` 换令牌
   - 分享短链 `/?n=1827600686` 可打开并播放
   - 添加到手机桌面后全屏 PWA、后台续播正常

## 已知部署坑

- 重复部署时若出现 `SAFE_DELETE_BULK_CONFIRM_REQUIRED`，先把部署目录内的 `.edgeone/` 整体移到备份目录再重新部署。
- 部署命令返回成功不等于自定义域名已生效：用 `curl -sI https://<domain>/app.js?v=$(date +%s%N) | grep -i etag` 对比 `.edgeone/assets/app.js` 的 md5，不一致则等待或重部署。
- 云函数改动传播有 10~60 秒延迟，验证时带随机查询参数绕开 CDN 缓存。
