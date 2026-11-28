import { createServer } from 'node:http'
import { route } from './routes.mjs'
import { staticAsset, renderIndex } from './http/static.mjs'
import { respond } from './http/respond.mjs'
import { InputError } from './http/error.mjs'
import { loadConfig } from './config.mjs'

export function createApp(config = loadConfig()) {
  return createServer(async (request, response) => {
    try {
      const pathname = new URL(request.url, 'http://localhost').pathname
      if (!pathname.startsWith(config.prefix)) throw new InputError('找不到入口。', 404)
      const rest = pathname.slice(config.prefix.length)
      const apiPrefix = 'api/tide-relay/'
      if (rest.startsWith(apiPrefix)) {
        respond(response, await route(request, rest.slice(apiPrefix.length)))
      } else if (request.method !== 'GET') {
        throw new InputError('此入口不接受该请求方法。', 405)
      } else if (rest === '' || rest === 'index.html') {
        respond(response, { type: 'text/html; charset=utf-8', body: await renderIndex(config) })
      } else {
        respond(response, await staticAsset(rest))
      }
    } catch (error) {
      if (!(error instanceof InputError)) console.error(error)
      respond(response, { status: error instanceof InputError ? error.status : 500,
        body: { error: error instanceof InputError ? error.message : '处理失败，请重试。' } })
    }
  })
}
