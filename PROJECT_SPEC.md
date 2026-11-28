# 潮标接力 · 项目规格

单人回合制航线策略游戏。玩家指挥一艘巡标船，在潮窗和电量约束下赴不同站点点亮信标，再在限时内返航结算。

## 领域规则

玩家每次执行一条指令。航次以整数潮刻计时，潮相每六刻循环。可沿双向航道移动，整段每一刻都必须处于开放期。顺流少耗一格、逆流多耗一格，最低消耗一格。当前站点和出发刻决定流向。等待消耗一刻；充电消耗一刻且以电池容量为上限。校准消耗一格电和该站对应刻数，同一信标只计一次。

交班只有在起航台可执行；第 18 刻自动结束。集齐至少 3 信标点并按时返港才算完成；分数为 20 倍信标点、2 倍剩余刻数与剩余电量之和。非法指令在原状态拒绝。

指令文件使用 `{"version":1,"course":"outer-reach","actions":[...]}`。后端按顺序重放已有规则，首次拒绝时返回指令下标、规则原因和拒绝前状态。浏览器只保留最后一份已验证记录。

## 接口

`GET /api/tide-relay/briefing` 给出当前航图、预报和开局指令。`POST /api/tide-relay/replay` 接收指令记录，返回状态、选项、逐步日志和结算。

## 模块

- `server/http` 负责请求行与响应格式。
- `server/course` 负责站点、周期、流向和可驶航道。
- `server/voyage` 负责状态转换、校准和能源。
- `public/js` 负责航图、行动预览和本地恢复。

## 验证

`npm run build` 检查 ECMAScript 模块语法及服务装载。`.project-runtime.json` 记录可复跑的有界生产工作流检查。自动化测试套件留待后续。

## 断网单文件版

`npm run build:offline` 由 `scripts/build-offline.mjs`（零依赖的模块打包器）把 `server/course`、`server/voyage` 规则模块与 `public` 界面、样式内联成 `dist/tide-relay-offline.html`。该文件不发起网络请求，双击即可在浏览器中完成下令、载入、保存与本地存档，入口见 `offline/js/offline-main.mjs`，本机规则引擎见 `offline/js/offline-engine.mjs`。

离线引擎与联网服务端复用同一份规则源码，输入输出契约与 `routes.mjs` 的 `briefing` / `replay` 一致；第 1 版指令记录两版互通。`npm run verify:offline` 在无浏览器环境下用 DOM 桩执行单文件产物，验证第 9 刻 98 分通关、潮窗拒绝显示该条指令原因并保留载入前航次、v1 记录载入与本地保存。
