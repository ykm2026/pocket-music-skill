---
name: pocket-music-skill
slug: pocket-music-skill
displayName: 口袋音乐一键搭建
display_name: 口袋音乐一键搭建
display_name_en: Pocket Music Builder
version: 1.1.0
summary: 一键搭建并部署「口袋音乐」手机端音乐 PWA，含多源解灰与自动最高音质、私有云曲库、词曲全解、歌单内收藏/播放历史、定时关闭、带标签下载、微信短链分享与离线缓存。
license: MIT
description: |
  Build and deploy a personal mobile music PWA ("口袋音乐") on EdgeOne Pages. This skill should be used when a user asks to create, deploy, or customize a mobile-first music player with online search, multi-source grey-song fallback (Netease auto -> GD -> Kuwo) with candidate probing and attempt attribution, automatic highest-quality playback and chunked download with ID3 tags, cloud/private song library, favorites and play history inside playlists, sleep timer, lyrics and song commentary, short-link sharing to WeChat, offline service worker, and optional local-file playback. Includes a cleaned, ready-to-deploy site template and initialization/validation scripts.
  Trigger phrases: 搭建口袋音乐, 部署手机音乐播放器, 做一个音乐PWA, 音乐播放器模板, pocket music, mobile music player PWA.
description_zh: 一键搭建并部署「口袋音乐」手机端音乐 PWA，含网易云/GD/酷我解灰兜底与自动最高音质、私有云曲库、词曲全解、微信短链分享、歌单内收藏与播放历史、定时关闭、带 ID3 标签封面歌词下载及离线缓存。
description_en: One-click builder for a personal mobile music PWA on EdgeOne Pages, with multi-source grey-song fallback, automatic highest-quality playback, private cloud library, in-playlist favorites and play history, sleep timer, tagged MP3 downloads, song notes, WeChat short-link sharing, and offline caching.
examples_zh:
  - "帮我搭建口袋音乐"
  - "部署一个手机音乐播放器到 EdgeOne"
  - "做一个带词曲全解和微信分享的音乐 PWA"
examples_en:
  - "Build my Pocket Music player"
  - "Deploy a mobile music PWA to EdgeOne Pages"
  - "Create a music player with lyrics notes and WeChat short-link sharing"
author: "ykm2026"
agent_created: true
---

# 口袋音乐 · 一键搭建 Skill

## 用途

从零生成并部署一套「口袋音乐」手机端 PWA：纯静态前端 + EdgeOne Pages 云函数 + Blob 云存储，无需自建服务器。安装后用户一句话即可获得可部署到自己域名的完整站点。

能力范围（v1.1.0）：在线搜索（网易云优先，酷狗/QQ/酷我自动切换）；播放取链「网易云 auto → GD音乐台 → 酷我」解灰兜底，含候选可播/时长校验、尝试归因 `X-Audio-Attempts`、分级超时预算与失败缓存；自动最高音质并逐级降级、手动锁档、5MB 分块；下载 MP3 写入 ID3v2.3 + ID3v1.1 GBK 标签（封面/歌词/歌名歌手，大封面自动压缩）；定时关闭、预载后 3 首歌词与封面、拖动进度保留；歌单内置「我的收藏」「播放历史」及导出导入；私有云端曲库（管理员口令）、本地歌曲引用播放、滚动歌词与逐句对齐、词曲全解与共享评论、微信短链分享、后台续播、流量与容量统计；IndexedDB 单例超时降级与本地存储写入失败提示。

不在本模板内：云打卡独立站点（本地抠图模型与私人地标照片未包含；TokenHub Key 下发接口已禁用）。

## 工作流程

1. 确认目标目录、部署域名（EdgeOne 分配的 `*.edgeone.cool` 或自定义域名）、项目名称。
2. 运行初始化脚本生成可部署站点：
   ```bash
   python scripts/init.py <目标目录> --domain https://your-site.edgeone.cool --project-name my-music
   ```
3. 运行安全与语法校验：
   ```bash
   python scripts/check.py <目标目录>
   ```
   校验失败时不得继续部署，按报错逐项修复。
4. 按 `references/deploy-edgeone.md` 完成 EdgeOne Makers 项目创建、Blob 绑定、环境变量 `INIT_PASS` 设置与部署。
5. 部署后按 `references/pitfalls.md` 做真机验证（音质、分享短链、云端曲库、SW 缓存）。

## 资源说明

- `assets/site-template/`：已清洗敏感信息的完整可部署源码（约 1.3MB，含前端、`cloud-functions/api/[[default]].js`、`hls.min.js`、图标）。
- `scripts/init.py`：复制模板、注入域名与缓存前缀、生成 `.env.example`。
- `scripts/check.py`：密钥泄露扫描、必需文件检查、Node 语法检查。
- `references/deploy-edgeone.md`：EdgeOne 部署与环境变量配置手册。
- `references/pitfalls.md`：平台限制、已知坑位与排查顺序。

## 关键约束

- 严禁把真实密钥、初始管理密码、修复密钥、个人域名写回模板；初始管理密码只从 EdgeOne 环境变量 `INIT_PASS` 读取，所有个性化值必须通过 `init.py` 注入。
- 修改前端静态资源后升级 `sw.js` 的 `CACHE` 版本号，否则手机端可能长期读旧缓存；模板保留 `mp-template-v1` 占位，由 `init.py` 注入项目前缀。
- 云端音频与在线音频经 `/api/audio` 走 5MB 分块，绕过云函数单次响应 6MB 上限；不要移除分块逻辑。
- 第三方音源接口（含 GD音乐台、酷我兜底）非官方，仅供学习交流，不得商用；告知使用者自行承担可用性与合规风险。
