import { createApp } from './app.mjs'
import { loadConfig } from './config.mjs'

const port = Number(process.env.PORT ?? 4811)
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT 超出有效范围。')
const config = loadConfig()
createApp(config).listen(port, '127.0.0.1', () => {
  console.log(`工作台已启动 http://127.0.0.1:${port}${config.prefix}（场地 ${config.venue}）`)
})
