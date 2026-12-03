# 代码结构

## 运行形态

游戏是**单个静态页面**：

- 根目录 `index.html`：构建产物，内嵌 CSS、JS、图片、字体、音频，直接部署。
- `src/`：可直接开发的源码目录；浏览器加载 `src/index.html` 时通过相对路径读取 `styles.css`、`game.js` 和 `assets/`。
- `src/build_single.py`：把源码与资源内嵌成根目录 `index.html`。

没有前端框架，没有打包器。浏览器只需要支持 Canvas 2D、Web Audio、ES2020 左右语法。

## 文件职责

| 文件 | 职责 |
| --- | --- |
| `src/index.html` | 首页、教程、难度、HUD、暂停、设置、摄像头、结算、排行榜等 DOM |
| `src/styles.css` | 9:16 舞台、像素视觉、响应式、难度卡片、摄像头背景、结算效果 |
| `src/game.js` | 状态机、生成波次、物理、命中判定、手势、音频、排行榜、音效 |
| `src/assets/` | 图片、Fusion Pixel 字体与授权文件、音频 |
| `src/build_single.py` | 资源 data URI 内嵌、生成根 `index.html` |
| `Dockerfile` / `nginx.conf` | 自托管静态服务 |
| `netlify.toml` / `vercel.json` | 平台部署配置 |

## 视觉坐标

- 设计分辨率固定 `1080 × 1920`（9:16），Canvas 逻辑坐标就是这一套。
- 页面用 CSS 把舞台缩放至可用高度；HUD 和弹层用 `cqw` 跟随舞台宽度。
- 桌面端左右是信息栏，移动端隐藏侧栏并显示底部 dock。

## 主流程

`game.js` 的 `app` / `run` 保存状态：

```text
home → tutorial/难度/设置 → countdown → playing → roundOver → result
                                      ↘ paused → countdown/playing
```

- `beginRound()` 初始化本局、音频、波次计时器。
- `loop()` 用 `requestAnimationFrame` 驱动倒计时和 `updateGame(dt)`。
- `updateGame()` 推进计时、波次、水果飞行、粒子、相机自动暂停。
- `endRound()` 停止游戏和背景乐，触发失败/胜利声音。
- `finishRound()` 写入本机成绩并显示结算。

## 水果生成（随机波次）

当前没有固定水果顺序数组，也没有交替模式。

常量：

```js
INTRO_SECONDS = 10;
INTRO_FIRST_WAVE_MIN/MAX = 0.35/0.85;
INTRO_WAVE_MIN/MAX = 1.9/2.8;
WAVE_COUNT_MIN/MAX = 3/5;
```

`DIFFICULTIES` 中每个难度定义：

- `waveMin` / `waveMax`：两波之间的随机间隔
- `durianRatio`：每颗水果成为榴莲的概率
- `speedStart` / `speedEnd`：水果飞行速度倍率
- `comboWindow` / `comboBoost` / `comboMax`：连击压力
- `penalty`：抓到榴莲时的分数惩罚
- `cameraAssist`：摄像头抓取判定放大倍率

生成过程：

1. `run.waveTimer` 到 0 时，生成一波。
2. 波内数量用 `randInt(3, 5)`，再被限制在 3–5。
3. 每颗水果各自独立 `Math.random() < durianRatio / 100` 决定橘子或榴莲。
4. 每颗水果随机起始 X、漂移方向、抛物线高度、飞行时间和摆动。
5. 所有水果在同一帧加入 `run.fruits`，因此会同时从底部弹出。
6. 下一波间隔从难度配置中重新随机。

前 10 秒保留“只出橘子”的安全热身：波次时间随机、每波 3–5 颗、位置随机，但类型固定为橘子。10 秒后按难度概率随机混合。

## 手势

- `ensureHandLandmarker()` 按需加载 MediaPipe Tasks Vision 与模型。
- `handOpenness()` 用四根手指的指尖/掌指距离和弯曲角计算手掌张开度。
- 光标使用 `palmPoint()` 的掌心位置，而不是指尖，所以不必捏准某个点。
- 张开状态 → 握拳（连续帧确认）后触发 `triggerCameraGrab()`。
- `resolveGrab()` 按来源使用不同判定半径；摄像头有更大的辅助范围。
- 相机丢失、手丢失会暂停；摄像头画面只在本地使用。

## 音频

- `SoundEngine` 是原生 Web Audio 实现。
- 背景乐、失败音效、胜利欢呼、爆汁主采样来自 `src/assets/audio/*.mp3`，构建后以 data URI 内嵌。
- `decodeAudioData` 解码到 `AudioBuffer`，背景乐有暂停/继续/淡出/重播复位；失败和欢呼采样是 one-shot。
- 按压、号角等是实时合成；橘子爆汁主采样是项目提供，每次成功抓取播放一次。
- 三个开关：全局静音、音乐、音效。

## 排行榜与本地数据

存储键：

| key | 内容 |
| --- | --- |
| `niejuzi.leaderboard.v1` | 本机前 20 条成绩 |
| `niejuzi.best.v1` | 本机最佳 |
| `niejuzi.settings.v1` | 设置 |
| `niejuzi.player.v1` | 本地随机玩家 ID + 昵称 |
| `niejuzi.tutorial.v1` | 是否看过教程 |

没有后端，也没有跨设备同步。

## 构建

```bash
python3 src/build_single.py
```

脚本只使用 Python 标准库：

- 读取源码 HTML/CSS/JS；
- 把图片、字体、音频替换成 data URI；
- 把 CSS/JS 内联进 HTML；
- 写出根目录 `index.html`。

## 测试接口

页面 URL 带 `?qa=1` 时会暴露 `window.NJ.qa`，用于自动化测试：

```text
state()
addScore(n)
setElapsed(seconds)
spawnAt(type, x, y)
spawnWave(count, durianChance, intro)
grab(x, y)
feedHands(hands)
finish('time' | 'durian')
hideCountdown()
audioState()
```

正常玩家访问不会暴露这些方法。

## 常见改造点

| 目标 | 位置 |
| --- | --- |
| 改单局时长 | `ROUND_SECONDS` |
| 改热身 | `INTRO_SECONDS` / `updateSpawns()` |
| 改每波数量 | `WAVE_COUNT_MIN/MAX` / `spawnWave()` |
| 改难度曲线 | `DIFFICULTIES` |
| 改判定范围 | `resolveGrab()` |
| 改背景乐/音效 | `SoundEngine` / `src/assets/audio` |
| 改画面 | `src/styles.css` / Canvas 绘制函数 |
| 加共享排行榜 | 见 [ONLINE_MULTIPLAYER.md](ONLINE_MULTIPLAYER.md) |
