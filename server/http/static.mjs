import { readFile } from 'node:fs/promises'
import { extname } from 'node:path'
import { InputError } from './error.mjs'

const types = new Map([
  ['.html', 'text/html; charset=utf-8'],
  ['.css', 'text/css; charset=utf-8'],
  ['.mjs', 'text/javascript; charset=utf-8']
])

// 入口页模板：资源地址与前端配置在服务端按部署前缀渲染，
// 页面无论从哪个前缀打开，都只从同一前缀加载资源和接口。
export function renderIndex(config) {
  const injected = `<script>window.TIDE_RELAY=${JSON.stringify({
    basePath: config.basePath, venue: config.venue
  })};</script>`
  return readFile(new URL('../../public/index.html', import.meta.url), 'utf8')
    .then(html => html
      .replace('%INJECT_CONFIG%', injected)
      .replaceAll('%BASE_PATH%', config.basePath))
}

export async function staticAsset(relativeName) {
  const name = relativeName === '' ? 'index.html' : relativeName
  const type = types.get(extname(name))
  if (!type || !/^[a-z0-9/_-]+\.[a-z]+$/.test(name)) throw new InputError('找不到页面。', 404)
  try {
    return { type, body: await readFile(new URL(`../../public/${name}`, import.meta.url)) }
  } catch (error) {
    if (error.code === 'ENOENT' || error.code === 'ENOTDIR') throw new InputError('找不到页面。', 404)
    throw error
  }
}
