import { spawn } from 'node:child_process'
import { createServer as createNetServer } from 'node:net'
import { createServer } from 'node:http'
import { once } from 'node:events'

const ROOT = new URL('../', import.meta.url).pathname
const PLAYWRIGHT = await import(new URL('../tmp/pw/node_modules/playwright/index.mjs', import.meta.url).href)
const CHROMIUM = new URL('./chromium-exec.sh', import.meta.url).pathname

let failures = 0
const check = (name, cond, detail = '') => {
  console.log(`${cond ? 'PASS' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`)
  if (!cond) failures++
}

// ---- 反向代理：同一源（端口）下把不同入口前缀转发到各自后端进程 ----
const routes = new Map()
const proxy = createServer((req, res) => {
  const hit = [...routes.entries()].find(([prefix]) => req.url === prefix || req.url.startsWith(prefix))
  if (!hit) { res.writeHead(404); res.end(); return }
  const backend = hit[1]
  httpRequest(backend, req, res)
})
function httpRequest(backend, req, res) {
  const headers = { ...req.headers, host: `127.0.0.1:${backend}` }
  fetch(`http://127.0.0.1:${backend}${req.url}`, {
    method: req.method, headers,
    body: req.method === 'GET' || req.method === 'HEAD' ? undefined : req,
    duplex: 'half'
  }).then(async upstream => {
    res.writeHead(upstream.status, Object.fromEntries(upstream.headers))
    res.end(Buffer.from(await upstream.arrayBuffer()))
  }).catch(error => { res.writeHead(502); res.end(String(error)) })
}
await new Promise(resolve => proxy.listen(0, '127.0.0.1', resolve))
const PORT = proxy.address().port

function startBackend(port, env) {
  const child = spawn(process.execPath, ['server/index.mjs'], {
    cwd: ROOT, env: { ...process.env, PORT: String(port), ...env }, stdio: ['ignore', 'pipe', 'pipe']
  })
  child.stderr.on('data', d => process.stderr.write(`[backend ${port}] ${d}`))
  return child
}
async function stop(child) {
  child.kill('SIGTERM')
  await once(child, 'exit')
}
const sleep = ms => new Promise(r => setTimeout(r, ms))
const freePort = () => new Promise(resolve => {
  const srv = createNetServer()
  srv.listen(0, '127.0.0.1', () => { const p = srv.address().port; srv.close(() => resolve(p)) })
})

// ---- 阶段 0：旧根入口，西塘驶到芦脊（第 0 刻 → 第 2 刻） ----
const rootPort = await freePort()
const root = startBackend(rootPort, {})
await sleep(400)
routes.set('/', rootPort)

const browser = await PLAYWRIGHT.chromium.launch({ executablePath: CHROMIUM, args: ['--no-sandbox'] })
const context = await browser.newContext()
const page = await context.newPage()
const failedRequests = []
page.on('response', r => { if (r.status() >= 400) failedRequests.push(`${r.status()} ${r.url()}`) })
page.on('pageerror', e => failedRequests.push(`pageerror: ${e.message}`))

await page.goto(`http://127.0.0.1:${PORT}/`)
await page.getByRole('button', { name: /航向芦脊标/ }).click()
await page.waitForFunction(() => document.querySelector('#clock').textContent.startsWith('2 '))
check('旧根入口：驶到芦脊后停在第 2 刻', (await page.textContent('#clock')).startsWith('2 '))
check('旧根入口：当前位置为芦脊标', (await page.textContent('#berth')) === '芦脊标')
const storedAfterRoot = await page.evaluate(() => localStorage.getItem('tide-relay:v1:default'))
check('旧根入口：第 1 版实录已存档', JSON.parse(storedAfterRoot).actions.length === 1 && JSON.parse(storedAfterRoot).version === 1)
check('旧根入口：全程无失败请求', failedRequests.length === 0, failedRequests.join('; '))

// ---- 迁移：常设场 /practice/（沿用默认场地存档），活动场 /event/（独立场地） ----
await stop(root)
routes.clear()
const practicePort = await freePort()
const eventPort = await freePort()
const practice = startBackend(practicePort, { BASE_PATH: '/practice/' })
const event = startBackend(eventPort, { BASE_PATH: '/event', VENUE: 'event' })
await sleep(400)
routes.set('/practice/', practicePort)
routes.set('/event/', eventPort)

// 同一浏览器先开活动场：应从西塘开局（第 0 刻）
const eventPage = await context.newPage()
await eventPage.goto(`http://127.0.0.1:${PORT}/event/`)
await eventPage.waitForFunction(() => document.querySelector('#clock').textContent.includes('/ 18'))
check('活动场首开：从西塘第 0 刻开局', (await eventPage.textContent('#clock')).startsWith('0 ')
  && (await eventPage.textContent('#berth')) === '西塘起航台')
await eventPage.getByRole('button', { name: /等候一刻/ }).click()
await eventPage.waitForFunction(() => document.querySelector('#clock').textContent.startsWith('1 '))
check('活动场：等候一刻后停在第 1 刻', (await eventPage.textContent('#clock')).startsWith('1 '))

// 再开常设场：应接上旧根入口留下的第 2 刻芦脊进度
const practicePage = await context.newPage()
await practicePage.goto(`http://127.0.0.1:${PORT}/practice/`)
await practicePage.waitForFunction(() => document.querySelector('#clock').textContent.startsWith('2 '))
check('常设场：接上第 2 刻芦脊进度', (await practicePage.textContent('#clock')).startsWith('2 ')
  && (await practicePage.textContent('#berth')) === '芦脊标')

const keys = await practicePage.evaluate(() => Object.keys(localStorage).sort())
check('两场存档键相互独立', JSON.stringify(keys) === JSON.stringify(['tide-relay:v1:default', 'tide-relay:v1:event']))
check('活动场不受常设场影响：仍在第 1 刻', (await eventPage.textContent('#clock')).startsWith('1 '))
check('迁移阶段无失败请求', failedRequests.length === 0, failedRequests.join('; '))

// ---- 活动场改挂 /weekend/event/，场地代号不变 ----
await stop(event)
routes.delete('/event/')
const weekend = startBackend(eventPort, { BASE_PATH: '/weekend/event/', VENUE: 'event' })
await sleep(400)
routes.set('/weekend/event/', eventPort)

const weekendPage = await context.newPage()
await weekendPage.goto(`http://127.0.0.1:${PORT}/weekend/event/`)
await weekendPage.waitForFunction(() => document.querySelector('#clock').textContent.startsWith('1 '))
check('改挂新入口：接上第 1 刻西塘进度', (await weekendPage.textContent('#clock')).startsWith('1 ')
  && (await weekendPage.textContent('#berth')) === '西塘起航台')
const weekendRecord = await weekendPage.evaluate(() => JSON.parse(localStorage.getItem('tide-relay:v1:event')))
check('新入口读到的仍是第 1 版实录', weekendRecord.version === 1 && weekendRecord.actions[0].kind === 'wait')

// ---- 常设场重新出航，随后刷新两边 ----
await practicePage.getByRole('button', { name: '重新出航' }).click()
await practicePage.waitForFunction(() => document.querySelector('#clock').textContent.startsWith('0 '))
await practicePage.reload()
await practicePage.waitForFunction(() => document.querySelector('#clock').textContent.startsWith('0 '))
check('常设场刷新后停在第 0 刻', (await practicePage.textContent('#clock')).startsWith('0 '))

await weekendPage.reload()
await weekendPage.waitForFunction(() => document.querySelector('#clock').textContent.startsWith('1 '))
check('活动场刷新后仍停在第 1 刻', (await weekendPage.textContent('#clock')).startsWith('1 ')
  && (await weekendPage.textContent('#berth')) === '西塘起航台')

const finalDefault = await practicePage.evaluate(() => JSON.parse(localStorage.getItem('tide-relay:v1:default')))
const finalEvent = await practicePage.evaluate(() => JSON.parse(localStorage.getItem('tide-relay:v1:event')))
check('常设场实录已清空动作', finalDefault.actions.length === 0)
check('活动场实录保留等候动作', finalEvent.actions.length === 1 && finalEvent.actions[0].kind === 'wait')
check('全程无失败请求', failedRequests.length === 0, failedRequests.join('; '))

await browser.close()
await stop(practice)
await stop(weekend)
proxy.close()
console.log(failures ? `\n${failures} 项失败` : '\n浏览器场景全部通过')
process.exit(failures ? 1 : 0)
