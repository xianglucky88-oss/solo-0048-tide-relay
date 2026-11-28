import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join, relative, resolve } from 'node:path'

// 零依赖的小型 ECMAScript 模块打包器：
// 仅处理本项目使用的命名导入与 export function/class/const 声明，
// 每个模块包成独立工厂函数，保持模块作用域，再内联进单个 HTML。
const root = resolve(import.meta.dirname, '..')
const entry = join(root, 'offline/js/offline-main.mjs')
const htmlSource = join(root, 'public/index.html')
const cssSource = join(root, 'public/style.css')
const outDir = join(root, 'dist')
const outFile = join(outDir, 'tide-relay-offline.html')

const importLine = /^import\s*\{([^}]*)\}\s*from\s*['"]([^'"]+)['"]\s*$/
const graph = new Map()

function moduleId(file) {
  return relative(root, file).split(join('/')).join('/')
}

async function collect(file) {
  const id = moduleId(file)
  if (graph.has(id)) return
  const source = await readFile(file, 'utf8')
  const dependencies = []
  for (const line of source.split('\n')) {
    if (!line.startsWith('import ')) continue
    const match = line.match(importLine)
    if (!match) throw new Error(`离线打包不支持的导入写法：${id} -> ${line}`)
    const specifier = match[2]
    if (!specifier.startsWith('.')) throw new Error(`离线包只能内联相对路径模块：${id} -> ${specifier}`)
    dependencies.push(join(dirname(file), specifier))
  }
  graph.set(id, { file, dependencies })
  for (const dependency of dependencies) await collect(dependency)
}

function transformModule(id, source) {
  const exported = []
  const lines = source.split('\n').map(line => {
    if (line.startsWith('import ')) {
      const match = line.match(importLine)
      const names = match[1].split(',').map(part => part.trim()).filter(Boolean).map(part => {
        const [imported, local] = part.split(/\s+as\s+/).map(token => token.trim())
        return local ? `${imported}: ${local}` : imported
      })
      const target = moduleId(resolve(join(root, dirname(id)), match[2]))
      return `const { ${names.join(', ')} } = await __req(${JSON.stringify(target)})`
    }
    if (line.startsWith('export ')) {
      const declaration = line.slice('export '.length)
      const name = declaration.match(/^(?:async\s+)?(?:function|class|const)\s+([A-Za-z_$][\w$]*)/)
      if (!name) throw new Error(`离线打包不支持的导出写法：${id} -> ${line}`)
      exported.push(name[1])
      return declaration
    }
    return line
  })
  return { code: lines.join('\n'), exported }
}

await collect(entry)

const ordered = []
const seen = new Set()
function visit(id) {
  if (seen.has(id)) return
  seen.add(id)
  for (const dependency of graph.get(id).dependencies) visit(moduleId(dependency))
  ordered.push(id)
}
visit(moduleId(entry))

const factories = []
for (const id of ordered) {
  const source = await readFile(graph.get(id).file, 'utf8')
  const { code, exported } = transformModule(id, source)
  factories.push(
    `__modules.set(${JSON.stringify(id)}, async () => {\n${code}\nreturn { ${exported.join(', ')} }\n})`)
}
const bundle = [
  'const __modules = new Map()',
  'const __cache = new Map()',
  // 工厂只执行一次并缓存导出，保证跨模块的 instanceof 与对象身份一致。
  'const __req = async id => {',
  '  if (!__cache.has(id)) __cache.set(id, await __modules.get(id)())',
  '  return __cache.get(id)',
  '}',
  factories.join('\n'),
  `await __req(${JSON.stringify(moduleId(entry))})`
].join('\n')

const [html, css] = await Promise.all([readFile(htmlSource, 'utf8'), readFile(cssSource, 'utf8')])
const standalone = html
  .replace('<link rel="stylesheet" href="/style.css">', `<style>\n${css}\n</style>`)
  .replace('<script type="module" src="/js/main.mjs"></script>',
    `<script type="module">\n${bundle}\n</script>`)

if (/ (?:href|src)="\/[^"]*"/.test(standalone)) throw new Error('单文件 HTML 仍引用了外部资源。')
if (standalone.includes('fetch(') || standalone.includes('api/tide-relay')) throw new Error('单文件 HTML 仍包含网络请求。')

await mkdir(outDir, { recursive: true })
await writeFile(outFile, standalone, 'utf8')
console.log(`已生成离线单文件：${relative(root, outFile)}（${ordered.length} 个模块，${standalone.length} 字节）`)
