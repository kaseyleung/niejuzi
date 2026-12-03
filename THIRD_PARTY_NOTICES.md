# 第三方内容与授权

本项目包含自有代码、自制/项目提供素材和第三方素材。部署前请确认其授权范围。

## 字体

- **Fusion Pixel 12px**（`src/assets/fonts/fusion-pixel-12px-proportional-zh_hans.woff2`）
- 来源：https://github.com/TakWolf/fusion-pixel-font
- 许可：SIL Open Font License 1.1
- 同目录保留了 `OFL.txt`、`OFL-ark-pixel.txt`、`OFL-cubic-11.txt`、`LICENSE-galmuri.txt` 等授权文件。

## 胜利欢呼采样

- **Male crowd cheering short**（Mixkit，音效编号 459）
- 来源：https://mixkit.co/free-sound-effects/cheering/
- 许可：[Mixkit License](https://mixkit.co/license/)
- 使用位置：`src/assets/audio/victory-cheer.mp3`，经裁剪和淡入淡出处理。
- Mixkit License 允许在商业/非商业项目中使用，但不得将音效本身单独转售或再授权。

## 手部识别

- **MediaPipe Tasks Vision / Hand Landmarker**
- 来源：https://developers.google.com/mediapipe
- 许可：Apache License 2.0
- 运行时按需从 `cdn.jsdelivr.net` 与 `storage.googleapis.com` 加载，不随本仓库分发。

## 背景乐、失败音效与爆汁采样

- 来源：项目方提供的 `背景.m4a`、`失败.m4a`、`IMG_4292(1).mp3`；
- 已转码为：
  - `src/assets/audio/bgm.mp3`
  - `src/assets/audio/failure.mp3`
  - `src/assets/audio/orange-burst.mp3`（爆汁采样，裁剪并淡出）
- 使用方式：游戏内背景乐 / 抓到榴莲的失败反馈 / 抓住橘子时的汁水爆开反馈。
- 原始音频文件未提交到仓库。

## 图片与字体素材

- 水果参考图来自项目交付素材，已做去背、像素化与游戏内适配；
- 其余界面、粒子和特效由 Canvas / CSS 程序化绘制；
- 手绘橘子等自制图使用项目色板。

## 代码与项目美术

除上述第三方内容外，项目代码、界面与自制美术由项目作者保留权利。  
本仓库未附单独的开源许可证；向部署方提供本仓库不等于自动授予再分发、商用或二次开发许可。需要明确授权时请与作者确认。

## 使用建议

- 部署时保留本文件；
- 不要单独提取、转售或再分发 Mixkit 音效；
- 字体和 MediaPipe 的授权按其原始许可证执行。
