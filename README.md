# 捏橘子 · NIE JUZI · V1.4.1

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
- **16 套技能服装 + 共享积分钱包**：两位大王共用余额，当前服装技能只在当局生效。
- **27 项成就**：五类目标、结算新成就卡、成就页、一键领取积分和 5 项隐藏成就。
- **本机双榜**：经典榜（初始披风）/ 吉祥物榜（技能服装），各前 20 名，昵称旁显示当局服装。
- 减少动态效果、音乐 / 音效 / 摄像头预览 / 摄像头背景开关。

## 积分、服装与技能

每局结束，**最终得分按 1:1 存入积分钱包**（时间到或误抓榴莲都算）。最终得分 = 抓橘子所得 + 服装奖励 − 榴莲扣分，最低为 0；果园小农夫在最后再增加 5% 并四舍五入。两位大王共用同一份积分。

- **经典榜**：红披风 / 紫披风（免费初始装）成绩。
- **吉祥物榜**：16 套技能服装成绩单独排名；昵称旁显示当局服装。
- 衣橱可直接购买并永久拥有，余额足够即可，不需要按编号解锁；每局只生效当前服装技能。

| 橘子大王 | 技能 | 价格 | 榴莲大王 | 技能 | 价格 |
| --- | --- | --- | --- | --- | --- |
| 果园小农夫 | 丰收奖：结算 +5% | 40 | 港口指挥员 | 前方有刺：前 3 波榴莲预警 0.8s | 40 |
| 海滩救生员 | 打捞落橘：下落救回 4 颗 +1，每局最多 +4 | 75 | 黄牌裁判 | 从轻判罚：榴莲少扣 2 分，最低 0 | 75 |
| 王牌棒球手 | 二垒安打：一次多抓 ≥2 颗 +1，每局最多 +5 | 120 | 寻宝海盗 | 险中夺宝：混合波全躲榴莲 +1，每局最多 5 | 120 |
| 鲜榨橘汁店长 | 满瓶出单：每 6 颗 +1，每局最多 6 瓶 | 180 | 夜巡警长 | 手电探雷：抓取圈内榴莲黄黑警戒 | 180 |
| 皇家船长 | 领航首捞：每波首抓 +1，每局最多 +8 | 260 | 爆米花摊主 | 嘭！变爆米花：每 8 颗把下一波 1 颗榴莲变爆米花，抓中 +3 | 260 |
| 发条技师 | 连击上弦：连击窗口 +0.8s，每 6 连 +2，每局最多 +10 | 360 | 铁壁守门员 | 关键扑救：10 颗后获得 1 次带扣分扑救 | 360 |
| 月光邮差 | 月夜派件：第 8/16/24 颗 +2/3/4，之后每 8 颗 +3 | 480 | 闪电法师 | 点刺成橘：首次榴莲变橘子，每颗 +1 | 480 |
| 闪耀迪斯科舞王 | 全场聚光：每 5 颗开灯，接下来 4 颗各 +2 | 600 | 摇滚鼓王 | 重鼓护场：开局 1 面盾，20 颗再得 1 面，免罚救场 | 600 |

## 全端自适应

- 桌面、平板、手机共用同一套响应式布局；主画面从 320px 手机到 4K 桌面都保持 9:16 比例。
- 短屏手机自动收起装饰性 mobile dock；横屏平板保留左侧规则栏并让游戏占满高度；手机横屏显示「竖屏更顺手」提示，也可选择继续横屏。
- 舞台、字号、按钮和 HUD 基于舞台宽度（cqw）缩放；设置、衣橱、成就、结算等页面可滚动，不产生横向滚动。
- 支持刘海屏 / 底部指示条安全区；PWA 安装后仍使用同一套布局。

## 首页布局

主页面以居中的橘子大王为主体：标题居中在上半部分四分之一处；设置 / 难度 / 排行榜在左侧，衣橱 / 成就 / 玩法在右侧；摄像头模式作为大卡片放在下方，屏幕模式与开始按钮缩小排列。

## 离线安装与跨设备存档

- 部署在 HTTPS 后支持 **PWA**：Chrome / Edge / Android 可从「设置 → 安装到桌面」安装；iOS Safari 用「分享 → 添加到主屏幕」。
- 安装后以独立窗口运行；首次打开会缓存单文件页面，**屏幕模式离线可玩**。摄像头模式的手部识别模型仍需网络加载。
- 设置里有 **跨设备存档**：生成 `NJ1.…` 存档码、下载 JSON，或复制一键恢复链接；在另一台设备粘贴/导入即可恢复积分、服装、成就、双榜、昵称和设置。
- 存档码只在本机处理，不上传服务器；恢复会覆盖当前进度，请先备份。
- 自动云同步/账号跨设备需要后端服务；当前没有账号、数据库或云端同步。

## 27 项成就

- 五类：**通关表现 A（6）**、**收集解锁 B（6）**、**装扮搭配 C（5）**、**重复挑战 D（5）**、**隐藏彩蛋 E（5）**。
- 成就只读取结算数据与本机档案；解锁后在「成就」页手动领取，奖励直接进入积分钱包。
- 结算页显示最多 3 张本局新成就卡；其余在成就页/首页红点查看。未领取永久保留。
- 隐藏成就在解锁前显示 ???；其中一个与「双王加冕 + 衣橱点击」有关。
- 累计统计、解锁与领取状态保存在 `niejuzi.mascots.v1`。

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
├── manifest.webmanifest       PWA 安装清单
├── sw.js                      离线缓存 Service Worker
├── assets/icons/              PWA 图标
├── .nojekyll                  GitHub Pages 用
├── src/
│   ├── index.html             可编辑页面结构
│   ├── styles.css             视觉 / 响应式 / 衣橱 / 成就
│   ├── game.js                状态机、随机波次、服装技能、积分、成就、双榜
│   ├── build_single.py        内嵌资源并生成根 index.html
│   ├── manifest.webmanifest   PWA 安装清单
│   ├── sw.js                  离线缓存 Service Worker
│   ├── assets/                图片、字体、音频
│   └── README.md              源码级玩法、服装、成就与音频说明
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

- 本机排行榜、积分、服装和成就不跨设备；清站点数据会清空。
- 本机档案键：`niejuzi.mascots.v1`（积分/服装/统计/成就）、`niejuzi.leaderboard.v1`（双榜）等。
- 首次进入时音频需要一次点击才能播放（浏览器自动播放限制）。
- 单文件约 6.2 MB，首屏包含全部资源；适合静态托管。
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
