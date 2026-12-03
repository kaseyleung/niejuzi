# 捏橘子 · NIE JUZI

> 一个 60 秒的像素风抓橘子网页游戏。支持屏幕 / 摄像头握拳抓取、四档难度、随机水果波次、半透明摄像头背景和本机排行榜。

**在线试玩：** https://kaseyleung.github.io/niejuzi/  
**备用地址：** https://kaseyleung.github.io/cv/niejuzi/  
**GitHub：** https://github.com/kaseyleung/niejuzi

![游戏首页](docs/screenshots/home.webp)

<p align="center">
  <img src="docs/screenshots/difficulty.webp" width="760" alt="四档难度">
  <img src="docs/screenshots/gameplay.webp" width="260" alt="随机水果波次">
</p>

## 先说明“联机”边界

这个仓库目前是**可公网部署的单机版**：

- 部署后，所有人打开同一个网址就能玩；
- 但每个玩家各自开局、各自计时，**没有房间、实时同步或多人同屏**；
- 排行榜使用浏览器 `localStorage`，是**本机排行榜**，不会跨设备共享；
- 没有账号、服务端 API、数据库。

如果目标是“真正联机”（共享排行榜、好友房间、实时对战），需要额外后端，见 [docs/ONLINE_MULTIPLAYER.md](docs/ONLINE_MULTIPLAYER.md)。该文档给出推荐架构和改造清单，但当前仓库**未包含联机服务端代码**。

## 游戏功能

- **60 秒一局**，每颗橘子 +1；榴莲会结束本局并按难度扣分。
- **四档难度**：初级 / 中级 / 高级 / 地狱级，速度、波次间隔、榴莲概率、连击压力和惩罚不同。
- **前 10 秒慢速热身**：只出随机 3–5 颗橘子，判定范围更大。
- 热身后**随机波次**：每波 3–5 颗水果，每颗独立随机成橘子或榴莲，可能全橘子、混合或全榴莲，同时出现。
- **摄像头模式**：掌心瞄准，张开手 → 握拳抓取；可开关半透明实时背景。
- **屏幕模式**：鼠标 / 触控点击抓取。
- **音频**：项目提供的 60 秒背景乐、失败音效和爆汁采样，加上合成的按压与胜利欢呼反馈。
- **本机排行榜**：前 20 名，记录昵称、难度、分数、模式和时间。
- 减少动态效果、音乐 / 音效 / 摄像头预览 / 摄像头背景开关。

## 快速开始

根目录的 `index.html` 是**已经构建好的单文件成品**，不安装依赖就能运行：

```bash
git clone https://github.com/kaseyleung/niejuzi.git
cd niejuzi
python3 -m http.server 8080 --bind 127.0.0.1
# 打开 http://127.0.0.1:8080
```

也可以直接用任意静态服务器托管根目录。摄像头需要 **HTTPS**（`localhost` 除外）。

## 从源码开发

```bash
cd src
python3 -m http.server 8787 --bind 127.0.0.1
# 打开 http://127.0.0.1:8787
```

源码是可编辑的 `index.html` + `styles.css` + `game.js` + `assets/`。

## 重新构建单文件

只需要 Python 3（标准库即可）：

```bash
python3 src/build_single.py
# 生成/覆盖根目录 index.html
```

构建会把 HTML、CSS、JS、图片、字体、音频全部内嵌。仓库已提交构建产物，所以部署时不需要构建。

## 部署

| 平台 | 做法 |
| --- | --- |
| **GitHub Pages** | Fork 仓库 → Settings → Pages → Deploy from a branch → `main` / `(root)`。仓库已包含 `.nojekyll`。 |
| **Netlify** | 导入仓库，使用根目录的 `netlify.toml`；构建会复制 `index.html` 到 `dist/`。 |
| **Vercel** | 导入仓库，Framework 选 Other，Output Directory 用 `.`，`vercel.json` 提供安全头。 |
| **Cloudflare Pages** | 连接仓库，Build command 留空，Output directory 填 `/`。 |
| **Docker** | `docker build -t nie-juzi . && docker run --rm -p 8080:80 nie-juzi`，生产环境请置于 HTTPS 反向代理后。 |
| **任意静态托管** | 只发布根目录的 `index.html` 也能运行。 |

详细步骤、缓存和摄像头要求见 [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)。

## 目录结构

```text
.
├── index.html                 已构建单文件成品（部署入口）
├── .nojekyll                  GitHub Pages 用
├── src/
│   ├── index.html             可编辑页面结构
│   ├── styles.css             视觉 / 响应式 / 摄像头背景
│   ├── game.js                状态机、随机波次、握拳手势、Canvas、音频、排行榜
│   ├── build_single.py        内嵌资源并生成根 index.html
│   ├── assets/                图片、字体、音频
│   └── README.md              源码级玩法与音频说明
├── docs/
│   ├── DEPLOYMENT.md          部署说明
│   ├── ARCHITECTURE.md        代码结构与改造点
│   ├── ONLINE_MULTIPLAYER.md  真·联机的扩展方案
│   └── screenshots/
├── Dockerfile / nginx.conf   静态自托管
├── netlify.toml / vercel.json
└── THIRD_PARTY_NOTICES.md
```

## 技术栈

- 纯 HTML / CSS / JavaScript，无前端框架、无构建依赖。
- Canvas 2D，固定 1080×1920 设计坐标，按 9:16 舞台缩放。
- 摄像头手势按需从 CDN 加载 **MediaPipe Tasks Vision** Hand Landmarker；断网或拒绝权限时可回退屏幕模式。
- 背景乐 / 失败 / 欢呼采样 + Web Audio 实时合成反馈。
- 排行榜只写 `localStorage`；没有网络请求（摄像头模型 CDN 除外）。

### 摄像头部署要求

- 页面必须在 **HTTPS** 或 `localhost` 下打开；
- 需要访问：
  - `cdn.jsdelivr.net`（MediaPipe 模块和 WASM）
  - `storage.googleapis.com`（手部模型）
- 摄像头画面只在本地处理，不上传、不录制；关闭页面即释放。
- 如果网络阻断上述 CDN，摄像头模式不可用，但屏幕模式仍可玩。

## 已知限制

- 本机排行榜不跨设备；清站点数据会清空。
- 首次进入时音频需要一次点击才能播放（浏览器自动播放限制）。
- 单文件约 5.6 MB，首屏包含全部资源；适合静态托管。
- 真·多人联机 / 共享排行榜未实现。

## 第三方与授权

- 字体：Fusion Pixel 12px，SIL Open Font License 1.1，授权文件在 `src/assets/fonts/`。
- 胜利欢呼采样：Mixkit “Male crowd cheering short”，Mixkit License。
- 手部识别：MediaPipe Tasks Vision，Apache License 2.0。
- 背景乐、失败音效与爆汁采样：项目提供的原始音频，已转码/裁剪后随仓库分发。
- 除第三方内容外，项目代码与自制美术由作者保留权利；本仓库未附开源许可证，部署前请与作者确认授权范围。

完整清单见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。

## 交付给部署方时

1. 直接发送仓库链接，或打 tag / 下载 ZIP 后发送。
2. 告诉对方先看本 README 的「联机边界」与 [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)。
3. 如果需要共享排行榜或实时对战，把 [docs/ONLINE_MULTIPLAYER.md](docs/ONLINE_MULTIPLAYER.md) 一起发过去。
4. 部署后检查：首页、开始游戏、摄像头权限、音频、手机竖屏、排行榜写入。

## 相关链接

- [部署说明](docs/DEPLOYMENT.md)
- [代码结构](docs/ARCHITECTURE.md)
- [联机扩展方案](docs/ONLINE_MULTIPLAYER.md)
- [源码说明](src/README.md)
