import { readFile, writeFile, mkdtemp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import assert from 'node:assert/strict'

// 无浏览器环境下的最小 DOM 桩：执行单文件 HTML 内联的真实入口模块，
// 验证双击打开后的完整交互（开局、下令、载入、保存、拒绝保留状态）。
// 动作下发借助注入到测试副本的闭包钩子，UI 渲染、存档、保存与载入全部走真实产品代码。
const elements = new Map()
function makeElement(id) {
  const listeners = new Map()
  const node = {
    id, children: [], disabled: false, value: '', files: [], textContent: '',
    replaceChildren(...nodes) { this.children = nodes },
    setAttribute() {}, getAttribute() { return null },
    append(child) { this.children.push(child) },
    remove() {},
    addEventListener(type, handler) { listeners.set(type, handler) },
    dispatch(type, payload) { return listeners.get(type)?.(payload) },
    getContext() { return new Proxy({}, { get: () => () => {} }) }
  }
  let clickHandler = null
  Object.defineProperty(node, 'onclick', {
    get() { return clickHandler },
    set(value) { clickHandler = value },
    configurable: true
  })
  Object.defineProperty(node, 'onchange', {
    get() { return listeners.get('change') ?? null },
    set(value) { listeners.set('change', value) },
    configurable: true
  })
  node.click = function () { clickHandler?.call(this) }
  return node
}
const element = id => {
  if (!elements.has(id)) elements.set(id, makeElement(id))
  return elements.get(id)
}
globalThis.document = {
  querySelector: selector => element(selector),
  createElement: tag => makeElement(`created:${tag}`),
  body: makeElement('body')
}
const storage = new Map()
globalThis.localStorage = {
  getItem: key => (storage.has(key) ? storage.get(key) : null),
  setItem: (key, value) => storage.set(key, String(value)),
  removeItem: key => storage.delete(key)
}
globalThis.URL = { createObjectURL: () => 'blob:stub', revokeObjectURL: () => {} }

const html = await readFile(join(import.meta.dirname, '../dist/tide-relay-offline.html'), 'utf8')
const match = html.match(/<script type="module">([\s\S]*?)<\/script>/)
assert.ok(match, '单文件 HTML 缺少内联模块脚本')
assert.doesNotMatch(html, / (?:href|src)="\/[^"]*"/, '仍引用外部资源')
assert.doesNotMatch(html, /fetch\(|api\/tide-relay/, '仍包含网络请求')

// 仅注入到测试副本的钩子：暴露入口闭包内的 transition 与下载文件名，不改动产品产物。
// display 在开局渲染时必然执行，借此把 transition 闭包挂到全局供测试驱动。
const bundle = match[1]
  .replace(
    'function display(view, record, persist = true) {',
    'function display(view, record, persist = true) { globalThis.__test = { transition };'
  )
  .replace(
    'link.click()',
    'link.click(); globalThis.__download = link.download'
  )
assert.ok(bundle.includes('globalThis.__test'), '测试钩子注入失败')

const dir = await mkdtemp(join(tmpdir(), 'tide-relay-offline-'))
const bundlePath = join(dir, 'entry.mjs')
await writeFile(bundlePath, bundle)
await import(bundlePath)

const go = lane => ({ kind: 'sail', lane })
const k = kind => ({ kind })
// 西塘出发 -> 芦脊校准 -> 等一刻 -> 横向航道到石脊 -> 校准 -> 返西塘交班
const winning = [go('west'), k('tune'), k('wait'), go('crossing'), k('tune'), go('creek'), k('finish')]
const q = selector => element(selector)
let currentRecord = { version: 1, course: 'outer-reach', actions: [] }
const submit = async record => {
  await globalThis.__test.transition(record)
  currentRecord = record
}
const order = async action => submit({ ...currentRecord, actions: [...currentRecord.actions, action] })

// 1) 完整通关流程：第 9 刻 98 分。
for (const action of winning) await order(action)
assert.equal(q('#clock').textContent.startsWith('9 / 18'), true, `潮刻应为 9，实际：${q('#clock').textContent}`)
assert.equal(q('#verdict').textContent, '接力完成 · 98 分', `应在第 9 刻拿到 98 分，实际：${q('#verdict').textContent}`)
assert.equal(q('#log').children.length, 7, '航次记录应有 7 条')

// 2) 重新出航后，少等那一刻：横向航道潮窗未开。
q('#reset').click()
currentRecord = { version: 1, course: 'outer-reach', actions: [] }
await order(go('west'))
await order(k('tune'))
assert.equal(q('#clock').textContent.startsWith('3 / 18'), true, `应停在第 3 刻，实际：${q('#clock').textContent}`)
assert.equal(q('#berth').textContent, '芦脊标', '应在芦脊标')
assert.equal(q('#log').children.length, 2, '只有两条已接受指令')

// 横向航道按钮应被禁用，并在面板上标注潮窗原因与下次开放刻。
const crossingButton = q('#orders').children.find(button => button.textContent?.includes('航向石脊标'))
assert.ok(crossingButton, '面板应列出航向石脊标的横向航道按钮')
assert.equal(crossingButton.disabled, true, '潮窗未开时横向航道按钮应禁用')
assert.match(crossingButton.children[0].textContent, /整段航行必须落在开放潮窗内。 下次第 4 刻/,
  `禁用按钮应显示潮窗原因：${crossingButton.children[0].textContent}`)

// 3) 载入一份 v1 记录（与联网版同格式）：被拒记录显示该条潮窗原因，并保留载入前航次。
const importInput = q('#import')
const rejectedFile = {
  size: 200,
  text: async () => JSON.stringify({ version: 1, course: 'outer-reach', actions: [go('west'), k('tune'), go('crossing')] })
}
await importInput.dispatch('change', { target: { files: [rejectedFile], value: '' } })
assert.equal(q('#message').textContent, '第 3 条指令：整段航行必须落在开放潮窗内。（下次第 4 刻开放）',
  '载入被拒时应显示该条指令的潮窗原因')
assert.equal(q('#clock').textContent.startsWith('3 / 18'), true, '载入被拒后必须保留载入前正在玩的航次')
assert.equal(q('#berth').textContent, '芦脊标', '载入被拒后位置不变')
assert.equal(q('#log').children.length, 2, '载入被拒后航次记录不变')

// 4) 再载入完整记录，应能恢复并接着玩（第 1 版指令记录两版互通）。
const fullFile = {
  size: 200,
  text: async () => JSON.stringify({ version: 1, course: 'outer-reach', actions: winning })
}
await importInput.dispatch('change', { target: { files: [fullFile], value: '' } })
assert.equal(q('#verdict').textContent, '接力完成 · 98 分', '载入完整 v1 记录后应恢复同一航次')
assert.equal(q('#message').textContent, '', '成功载入后不应残留错误信息')
assert.equal(q('#log').children.length, 7, '应恢复全部 7 条航次记录')

// 5) 保存指令：导出固定文件名，且航次自动存入浏览器本地。
q('#export').click()
assert.equal(globalThis.__download, 'tide-relay-voyage.json', '应导出固定文件名的指令记录')
assert.equal(JSON.parse(storage.get('tide-relay:v1')).actions.length, 7, '航次应自动保存在浏览器本地')

// 6) 本地恢复：重新执行入口模拟刷新，应从 localStorage 恢复航次。
const restoredPath = join(dir, 'restored.mjs')
await writeFile(restoredPath, bundle)
await import(restoredPath)
assert.equal(q('#verdict').textContent, '接力完成 · 98 分', '重新打开后应恢复上次航次')

console.log('离线单文件验证通过：第 9 刻 98 分、潮窗拒绝原因、状态保留、v1 载入与本地保存均正常。')
