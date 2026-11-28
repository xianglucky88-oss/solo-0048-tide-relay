// 断网单文件版入口：除 request 改为本机规则引擎外，
// 界面渲染、存档、保存与载入流程与联网版 public/js/main.mjs 完全一致。
import { request } from './offline-engine.mjs'
import { download } from '../../public/js/download.mjs'
import { loadVoyage, saveVoyage } from '../../public/js/harbor-store.mjs'
import { drawMap } from '../../public/js/map.mjs'
import { drawOrders } from '../../public/js/order-board.mjs'
import { showCalendar } from '../../public/js/calendar.mjs'
import { showLog } from '../../public/js/log.mjs'
import { showStatus } from '../../public/js/status.mjs'

const q = selector => document.querySelector(selector)
let voyage, busy = false
const message = text => { q('#message').textContent = text }

// 拒绝时优先展示该条指令自身的规则原因；潮窗拒绝再补上下一次开放刻。
// 注意使用本次提交的 record：被拒记录不会写回模块级 voyage。
function rejectionReason(view, record) {
  const rejected = view.rejected
  const action = record.actions[rejected.index]
  let text = `第 ${rejected.index + 1} 条指令：${rejected.message}`
  if (rejected.code === 'tide' && action?.kind === 'sail') {
    const lane = view.options.find(move => move.action.kind === 'sail' && move.action.lane === action.lane)
    if (lane?.next > view.state.tick) text += `（下次第 ${lane.next} 刻开放）`
  }
  return text
}

function display(view, record, persist = true) {
  voyage = record
  showStatus(view)
  drawMap(q('#chart'), view)
  drawOrders(q('#orders'), view, action => transition({ ...voyage, actions: [...voyage.actions, action] }))
  showCalendar(q('#calendar'), view.calendar)
  showLog(q('#log'), view)
  message(!persist || saveVoyage(record) ? '' : '浏览器无法保留航次，仍可下载指令记录。')
  q('#reset').disabled = false
  q('#export').disabled = false
  q('#import').disabled = false
}

async function transition(record) {
  if (busy) return
  busy = true
  try {
    const view = request('replay', record)
    if (view.rejected) throw new Error(rejectionReason(view, record))
    display(view, record)
  } catch (error) { message(error.message) }
  finally { busy = false }
}

q('#reset').onclick = () => transition({ ...voyage, actions: [] })
q('#export').onclick = () => download(new Blob([JSON.stringify(voyage, null, 2)], { type: 'application/json' }), 'tide-relay-voyage.json')
q('#import').onchange = async event => {
  const file = event.target.files[0]
  event.target.value = ''
  if (!file) return
  if (file.size > 16000) return message('记录文件超出大小限制。')
  try { await transition(JSON.parse(await file.text())) } catch { message('无法读取指令文件。') }
}

try {
  const first = request('briefing')
  const record = loadVoyage()
  display(first, { version: 1, course: first.course.id, actions: [] }, false)
  if (record) await transition(record)
} catch (error) { message(error.message) }
