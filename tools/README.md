# 验证工具

- `smoke.mjs`：纯 Node 的 HTTP 冒烟测试，覆盖根入口、`/practice/`、`/event/`、`/weekend/event/` 四种前缀下的页面渲染、资源加载、接口与 404 边界，以及配置校验。
- `browser-e2e.mjs`：用 Playwright 复刻完整迁移场景——旧根入口出航、迁到常设/活动两个前缀、活动场改挂新前缀、重新出航后双页刷新。脚本在同一端口起反向代理，把不同前缀转发到各自的后端进程，以保证两个场地同源、共享 localStorage。
- `chromium-exec.sh`：无 root 环境下通过本地 `tmp/sysroot-arm64` 库目录启动 Playwright headless_shell 的包装器（arm64 机器）。

浏览器与依赖库装在 `tmp/`（已被 git 忽略），不属于项目交付物。
