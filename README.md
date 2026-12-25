# pocket-music-skill

把「口袋音乐」手机端 PWA 做成可复用的 WorkBuddy Skill：安装后一句话即可生成并部署一套属于自己的手机音乐播放器。

## 快速开始

### 方式一：作为 WorkBuddy Skill 安装

1. 下载本仓库 Release 中的 `pocket-music-skill.zip`。
2. 解压到 `~/.workbuddy/skills/pocket-music-skill/`（或项目的 `.workbuddy/skills/`）。
3. 在 WorkBuddy 里说「帮我搭建口袋音乐」，并按提示提供域名与项目名称。

### 方式二：直接使用模板

```bash
python scripts/init.py ./my-music --domain https://your-site.edgeone.cool --project-name my-music
python scripts/check.py ./my-music
```

然后按 `references/deploy-edgeone.md` 部署到 EdgeOne Pages。

## 包含内容

| 路径 | 说明 |
|---|---|
| `SKILL.md` | Skill 元数据与工作流 |
| `assets/site-template/` | 已清洗敏感信息的完整站点源码（v1.1.0，约 1.3MB，不含云打卡） |
| `scripts/init.py` | 一键初始化（注入域名、SW 缓存前缀、生成 `.env.example`） |
| `scripts/check.py` | 密钥泄露扫描 + 必需文件检查 + Node 语法检查 |
| `references/deploy-edgeone.md` | EdgeOne 部署与环境变量手册 |
| `references/pitfalls.md` | 平台限制、已知坑位与排查顺序 |

## 功能

在线搜索与多源自动切换 · 网易云→GD音乐台→酷我解灰兜底（候选可播/时长校验、尝试归因、超时预算）· 自动最高音质并逐级降级 · 5MB 分块与带 ID3v2.3/ID3v1.1 GBK 标签封面歌词下载 · 定时关闭 · 预载后 3 首 · 歌单内收藏与播放历史 · 私有云端曲库 · 词曲全解与共享评论 · 微信短链分享 · 滚动歌词与逐句对齐 · 后台续播 · 流量与容量统计 · PWA 添加到桌面。

## 安全说明

模板已移除所有个人密钥、初始管理密码、修复密钥、个人域名与云打卡私人照片；云打卡 TokenHub Key 下发接口已禁用。初始管理密码只从 EdgeOne 环境变量 `INIT_PASS` 读取，部署后请在 EdgeOne 控制台设置自己的 `INIT_PASS`。源码不含任何真实 API Key。

## 免责声明

在线音源依赖第三方非官方接口，仅供个人学习交流，禁止商用；使用者需自行承担接口稳定性与版权合规风险。音乐版权归各权利人所有。
