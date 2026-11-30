# 从公网单机到“真联机”

## 当前状态

本仓库当前是**静态网页**：

- 可部署到任何静态托管，所有玩家通过链接打开；
- 每位玩家独立玩自己的 60 秒；
- 成绩写入自己的 `localStorage`，不同设备互相看不到；
- 没有服务端、房间、实时同步、账号或反作弊。

因此它适合“公网在线可玩”，但**不是多人联机游戏**。  
如果交付目标包含共享排行榜或实时对战，需要按下面的方案加后端。

---

## 方案 A：共享排行榜（最小可用联机）

适合先做“全服排行榜”，不要求实时同房间。

### 建议架构

```text
玩家浏览器（静态游戏）
        │  HTTPS
        ▼
Serverless API（Cloudflare Worker / Vercel Function / Netlify Function）
        │
        ▼
数据库（Cloudflare D1 / Supabase / Firebase / Postgres）
```

### 最小接口

```http
POST /api/scores
Content-Type: application/json

{ "runId": "...", "nickname": "小橘灯", "score": 42,
  "difficulty": "intermediate", "mode": "camera", "reason": "time" }
```

服务端需要：

- 校验 `score` 范围、`difficulty` / `mode` 枚举、昵称长度；
- 以 `runId` 做幂等，防止重复提交；
- 按服务端时间记录 `endedAt`；
- 限流 / 简单反作弊（最短局时长、得分上限、异常频率）。

```http
GET /api/leaderboard?difficulty=all&limit=50
```

返回字段至少包含 `rank`、`nickname`、`score`、`difficulty`、`mode`、`endedAt`。

### 客户端改造点

| 文件 | 改造 |
| --- | --- |
| `src/game.js` 的 `saveRecord()` | POST 到服务端，失败时回退本地缓存 |
| `renderLeaderboard()` / `renderSideBoard()` | 从 API 拉取，而非只读 `store.records` |
| 结果页 | 显示全服排名 / 网络错误 / 重试 |
| 缓存 | 本地缓存 + 服务端最新榜；离线时展示本地榜 |

建议保留本地榜作为离线兜底，并在 UI 明确区分“本机”和“全服”。

---

## 方案 B：房间 + 实时对战

这是真正的多人联机，需要重写一部分游戏权威逻辑。

### 推荐架构

```text
浏览器（渲染 + 本地输入/手势）
   │  WebSocket (TLS)
   ▼
房间服务器（Node.js / Colyseus / PartyKit / Cloudflare Durable Objects）
   │
   ├── Redis（房间、在线状态、匹配）
   └── Postgres（账号、战绩、排行榜）
```

### 关键改造

1. **服务端权威随机**
   - 当前 `spawnWave()` 使用浏览器 `Math.random()`，每台设备不同。
   - 需要服务端生成 seed，或服务端生成完整波次时间线；客户端只回放。
   - 若采用 lockstep，所有玩家共享同一 PRNG seed 和同一随机调用顺序。

2. **房间与匹配**
   - 房间码 / 快速匹配 / 邀请链接。
   - 开始条件、玩家数、准备状态、断线重连。
   - 建议先做 2 人竞速，不做实时碰撞同步。

3. **输入同步**
   - 摄像头/鼠标只在本机识别；
   - 客户端把 `grab` 事件（时间戳 + 坐标）发给服务端；
   - 服务端校验水果位置与时间，计分并广播；
   - 或将整局模拟放服务端，客户端只发输入。

4. **网络模型**
   - 竞速模式最简单：双方各自在本地跑同一波的确定性时间线，服务端同步开始时间和分数；
   - 对战同屏更复杂，需要 tick、插值、延迟补偿。
   - 目标 10–20Hz 服务端 tick，客户端做插值。

5. **反作弊**
   - 不要信任客户端提交的分数；
   - 服务端校验时间线、最大可能得分、操作频率；
   - 重要比赛需要账号与对局回放。

### 推荐路线

| 阶段 | 内容 | 工作量 |
| --- | --- | --- |
| 1 | 共享排行榜 + 本地回退 | 小 |
| 2 | 每日挑战 / 同种子竞速 / 好友邀请 | 中 |
| 3 | 实时房间竞速 | 中大 |
| 4 | 同屏实时对战 / 观战 / 回放 | 大 |

### 部署拓扑

- 前端：Netlify / Cloudflare Pages / GitHub Pages / Nginx
- API：Cloudflare Workers、Vercel Functions、Netlify Functions
- WebSocket：Colyseus（Node + Redis）、PartyKit、Cloudflare Durable Objects
- 数据库：Supabase / Neon Postgres / D1
- 监控：Sentry + 平台日志

---

## 当前仓库能交给部署方什么？

- 可直接上线的前端单机版；
- 可重复构建的源码；
- 静态/Docker/Netlify/Vercel 部署配置；
- 摄像头、音频、随机波次、排行榜的完整前端实现。

如果对方要的是**实时联机**，需要在这个前端之上另加服务端；本仓库没有伪装成已经完成的服务端。
