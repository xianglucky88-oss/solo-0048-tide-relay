import { createApp } from '../server/app.mjs'

function listen(app) {
  return new Promise(resolve => {
    const server = app.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port }))
  })
}

async function call(port, method, path, body) {
  const res = await fetch(`http://127.0.0.1:${port}${path}`, {
    method,
    headers: body ? { 'content-type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined
  })
  const text = await res.text()
  let json
  try { json = JSON.parse(text) } catch {}
  return { status: res.status, type: res.headers.get('content-type'), text, json }
}

let failures = 0
const check = (name, cond, detail = '') => {
  console.log(`${cond ? 'PASS' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`)
  if (!cond) failures++
}

for (const [label, env, paths] of [
  ['根入口', {}, { page: '/', css: '/style.css', mjs: '/js/main.mjs', api: '/api/tide-relay/briefing', foreign: '/practice/' }],
  ['常设场 /practice/', { BASE_PATH: '/practice/' }, { page: '/practice/', pageNoSlash: '/practice', css: '/practice/style.css', mjs: '/practice/js/request.mjs', api: '/practice/api/tide-relay/briefing', foreign: '/api/tide-relay/briefing' }],
  ['活动场 /event/', { BASE_PATH: '/event', VENUE: 'event' }, { page: '/event/', css: '/event/style.css', mjs: '/event/js/config.mjs', api: '/event/api/tide-relay/briefing', foreign: '/practice/' }],
  ['改挂 /weekend/event/', { BASE_PATH: '/weekend/event/', VENUE: 'event' }, { page: '/weekend/event/', css: '/weekend/event/style.css', mjs: '/weekend/event/js/harbor-store.mjs', api: '/weekend/event/api/tide-relay/briefing', foreign: '/event/' }]
]) {
  const { server, port } = await listen(createApp((await import('../server/config.mjs')).loadConfig({ ...process.env, ...env })))
  try {
    const page = await call(port, 'GET', paths.page)
    check(`${label} 入口页 200`, page.status === 200 && page.type.startsWith('text/html'))
    const expectedBase = env.BASE_PATH ? env.BASE_PATH.replace(/\/+$/, '') : ''
    const expectedVenue = env.VENUE ?? 'default'
    const injected = page.text.match(/window\.TIDE_RELAY=(\{[^}]*\})/)
    check(`${label} 注入 basePath`, Boolean(injected) && JSON.parse(injected[1]).basePath === expectedBase, injected?.[1])
    check(`${label} 注入 venue`, Boolean(injected) && JSON.parse(injected[1]).venue === expectedVenue)
    check(`${label} 资源路径带前缀`, page.text.includes(`href="${expectedBase}/style.css"`) && page.text.includes(`src="${expectedBase}/js/main.mjs"`))
    check(`${label} 入口页未残留占位符`, !page.text.includes('%BASE_PATH%') && !page.text.includes('%INJECT_CONFIG%'))

    const css = await call(port, 'GET', paths.css)
    check(`${label} CSS 可加载`, css.status === 200 && css.type.startsWith('text/css'))
    const mjs = await call(port, 'GET', paths.mjs)
    check(`${label} 模块脚本可加载`, mjs.status === 200 && mjs.type.includes('javascript'))

    const brief = await call(port, 'GET', paths.api)
    check(`${label} briefing 接口`, brief.status === 200 && brief.json?.course?.id === 'outer-reach')

    const replay = await call(port, 'POST', paths.api.replace('briefing', 'replay'),
      { version: 1, course: 'outer-reach', actions: [{ kind: 'sail', lane: 'west' }] })
    check(`${label} replay 接口`, replay.status === 200 && replay.json?.state?.tick === 2 && replay.json?.state?.at === 'reed')

    const foreign = await call(port, 'GET', paths.foreign)
    check(`${label} 前缀外路径 404`, foreign.status === 404)

    if (paths.pageNoSlash) {
      const noSlash = await call(port, 'GET', paths.pageNoSlash)
      check(`${label} 无斜杠入口 404（前缀严格匹配）`, noSlash.status === 404)
    }
  } finally {
    await new Promise(r => server.close(r))
  }
}

// 配置校验
const { loadConfig } = await import('../server/config.mjs')
const rejects = [
  ['BASE_PATH 缺前导斜杠', { BASE_PATH: 'event' }],
  ['BASE_PATH 非法字符', { BASE_PATH: '/event!' }],
  ['VENUE 非法', { VENUE: 'Bad Venue' }]
]
for (const [name, env] of rejects) {
  let threw = false
  try { loadConfig({ ...process.env, ...env }) } catch { threw = true }
  check(`配置拒绝：${name}`, threw)
}
const c = loadConfig({ ...process.env, BASE_PATH: '/practice//', VENUE: 'event-1' })
check('尾斜杠归一化', c.basePath === '/practice' && c.prefix === '/practice/')
check('根路径归一化', loadConfig({ ...process.env, BASE_PATH: '/' }).prefix === '/')

process.exit(failures ? 1 : 0)
