// 部署期配置：入口前缀决定资源与接口的挂载位置，场地代号决定浏览器存档命名空间。
// 两者刻意解耦：入口前缀可以随部署调整（例如活动场改挂 /weekend/event/），
// 只要场地代号不变，同一浏览器中的航次存档就会延续。

function normalizeBasePath(raw) {
  const value = raw ?? '/'
  if (typeof value !== 'string' || value.length === 0) throw new Error('BASE_PATH 必须是非空路径。')
  const trimmed = value === '/' ? '/' : value.replace(/\/+$/, '')
  if (!trimmed.startsWith('/')) throw new Error('BASE_PATH 必须以 / 开头。')
  if (trimmed !== '/' && !/^\/[a-z0-9][a-z0-9/_-]*$/.test(trimmed)) {
    throw new Error('BASE_PATH 只能包含小写字母、数字、连字符、下划线和单层斜杠。')
  }
  if (trimmed.includes('//')) throw new Error('BASE_PATH 不能包含连续斜杠。')
  // 前端拼接资源/接口地址时统一写成 `${basePath}/...`，根路径因此用空串。
  return { basePath: trimmed === '/' ? '' : trimmed, prefix: trimmed === '/' ? '/' : `${trimmed}/` }
}

function normalizeVenue(raw) {
  const venue = raw ?? 'default'
  if (!/^[a-z0-9][a-z0-9_-]{0,31}$/.test(venue)) {
    throw new Error('VENUE 只能包含小写字母、数字、连字符与下划线，且不超过 32 个字符。')
  }
  return venue
}

export function loadConfig(env = process.env) {
  const { basePath, prefix } = normalizeBasePath(env.BASE_PATH)
  const venue = normalizeVenue(env.VENUE)
  return { basePath, prefix, venue }
}
