# 部署说明

这个项目是**纯静态单文件网页**。生产部署只需要托管根目录的 `index.html`，不需要 Node、数据库或后端服务。

> 如果你要的是共享排行榜 / 实时联机，而不是“公网可玩的单机版”，请看 [ONLINE_MULTIPLAYER.md](ONLINE_MULTIPLAYER.md)。

## 0. 先检查

```bash
git clone https://github.com/kaseyleung/niejuzi.git
cd niejuzi
ls -lh index.html
```

根目录 `index.html` 约 5.6 MB，图片、字体和音频都内嵌在里面。

本地预览：

```bash
python3 -m http.server 8080 --bind 127.0.0.1
# http://127.0.0.1:8080
```

## 1. GitHub Pages

仓库已经用这套方式部署过，可参考：

1. Fork 或导入本仓库到自己的 GitHub 账号。
2. 打开仓库 **Settings → Pages**。
3. **Build and deployment** 选择 **Deploy from a branch**。
4. 分支选 `main`，目录选 `/(root)`，保存。
5. 等待 GitHub Pages 构建完成，访问 `https://<用户名>.github.io/<仓库名>/`。

仓库内的 `.nojekyll` 会阻止 Jekyll 处理文件；部署入口是根目录 `index.html`。

自定义域名：在 Pages 设置里填域名，并在 DNS 添加对应 CNAME / A 记录。启用 HTTPS。

**更新站点**：直接修改并推送根目录的 `index.html` 即可；GitHub Pages 可能需要几分钟缓存，必要时强刷。

## 2. Netlify

仓库根目录已有 `netlify.toml`：

- Build command：`mkdir -p dist && cp index.html dist/index.html`
- Publish directory：`dist`
- 已配置缓存、安全头与摄像头 Permissions-Policy。

操作方式：

1. Netlify → **Add new site → Import an existing project**。
2. 选择 GitHub 仓库。
3. 自动读取 `netlify.toml`，确认后 Deploy。
4. 在 **Domain management** 里启用 HTTPS。

也可以直接把根目录 `index.html` 拖进 Netlify Drop，但这样不会带上 `netlify.toml` 的响应头。

## 3. Vercel

1. Vercel → **Add New → Project**，导入仓库。
2. Framework Preset 选 **Other**。
3. Build Command 留空，Output Directory 填 `.`。
4. Deploy；`vercel.json` 会附加安全头。

Vercel 会自动为部署域名配置 HTTPS。

## 4. Cloudflare Pages

1. Cloudflare Pages → **Create a project → Connect to Git**。
2. 选择仓库。
3. Framework preset 选 **None**。
4. Build command 留空，Build output directory 填 `/`。
5. 保存并部署。

Cloudflare 会为 `*.pages.dev` 域名启用 HTTPS。

## 5. Docker / 自托管

仓库提供单文件镜像：

```bash
python3 src/build_single.py     # 可选：更新根目录 index.html
docker build -t nie-juzi .
docker run --rm -p 8080:80 nie-juzi
# http://127.0.0.1:8080
```

生产环境建议前面放一层 HTTPS 反向代理（Caddy、Nginx、Traefik 等）。**摄像头需要安全上下文**，直接通过公网 HTTP 打开时浏览器会拒绝摄像头权限。

镜像内的 `nginx.conf` 已包含：

- `X-Content-Type-Options: nosniff`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy: camera=(self), microphone=(), geolocation=()`
- `Cache-Control: no-cache`（确保 index 更新后尽快生效）

## 6. 其它静态平台

以下平台都可以直接托管根目录：

- Render Static Site（Build Command 空，Publish Directory `.`）
- Firebase Hosting（`firebase init hosting`，public 目录用 `.`，并把 `index.html` 作为入口）
- 阿里云 OSS / 腾讯云 COS / 七牛等对象存储的静态网站功能
- 任意 Nginx / Apache / Caddy

如果平台有“SPA rewrite”选项，不需要为这个游戏开启；它没有前端路由。

## 摄像头与 CDN

页面只有摄像头模式需要外网：

| 域名 | 用途 |
| --- | --- |
| `cdn.jsdelivr.net` | MediaPipe Tasks Vision 模块 / WASM |
| `storage.googleapis.com` | Hand Landmarker 模型 |

如果部署环境使用内容安全策略（CSP）、防火墙或校园网，请放行这两个域名，否则摄像头模式会加载失败，但屏幕模式仍可用。

页面本身没有其它运行时网络请求。

## 音频

- 背景乐、失败音效和欢呼采样都内嵌在 `index.html` 中，不需要额外音频文件。
- 由于浏览器自动播放策略，第一次必须点击“开始游戏”后才会启动音频。
- 音效和音乐可以在游戏「设置」中分别关闭。

## 部署后验收

1. 打开首页，确认字体、图片、按钮正常。
2. 点击开始游戏，进入倒计时；确认背景乐和音效（第一次点击后）。
3. 玩一局 60 秒，确认随机波次、橘子计分、榴莲扣分和结算。
4. 点「难度」确认四档卡片可以打开。
5. 手机竖屏打开，确认 9:16 舞台和底部信息。
6. 摄像头模式：HTTPS 下授权，确认画面、掌心光标和握拳抓取。
7. 「设置 → 背景半透明」开启后确认实时画面背景。
8. 完成一局，确认本机排行榜写入。

## 常见问题

**摄像头按钮没反应？**  
确认使用 HTTPS / localhost；检查浏览器权限；看控制台是否有 CDN 被拦截。

**有画面但识别不到手？**  
提高环境光，把整只手放入画面；摄像头模式需要下载模型，首次加载需要网络。模型加载失败会显示错误，可改用屏幕模式。

**音乐没有声音？**  
先点击页面；检查「设置 → 音乐」；检查系统静音或浏览器标签页静音。

**排行榜别人的成绩看不到？**  
这是设计行为：当前使用本机 `localStorage`，不是共享榜。  
需要共享榜 / 实时联机时见 [ONLINE_MULTIPLAYER.md](ONLINE_MULTIPLAYER.md)。

**修改后页面没变？**  
重新执行 `python3 src/build_single.py`，提交根目录 `index.html`；静态托管和浏览器可能有缓存，强刷或等待 CDN 缓存过期。
