import { request } from './request.mjs'
import { download } from './download.mjs'
import { loadVoyage, saveVoyage } from './harbor-store.mjs'
import { drawMap } from './map.mjs'
import { drawOrders } from './order-board.mjs'
import { showCalendar } from './calendar.mjs'
import { showLog } from './log.mjs'
import { showStatus } from './status.mjs'

const q = selector => document.querySelector(selector)
let voyage, busy = false, view = null, preview = null
const message = text => { q('#message').textContent = text }
const chart = q('#chart')

function renderMap() { if (view) drawMap(chart, view, preview) }

function display(next, record, persist = true) {
  const restore = focusedOrderKey()
  voyage = record
  view = next
  preview = null
  showStatus(view)
  renderMap()
  drawOrders(q('#orders'), view, action => transition({ ...voyage, actions: [...voyage.actions, action] }),
    move => { preview = move; renderMap() })
  showCalendar(q('#calendar'), view.calendar)
  showLog(q('#log'), view)
  message(!persist || saveVoyage(record) ? '' : '浏览器无法保留航次，仍可下载指令记录。')
  q('#reset').disabled = false
  q('#export').disabled = false
  q('#import').disabled = false
  restoreFocus(restore)
}

// 下令前焦点落在哪条指令上（在指令板之外则为 null）
function focusedOrderKey() {
  const active = document.activeElement
  return active?.dataset?.key && q('#orders').contains(active) ? active.dataset.key : null
}

// 原指令在新局面仍可执行且出发站与去向相同就保留焦点；
// 否则交给第一个可执行指令；本班结束则交给结算栏让玩家先读到结果
function restoreFocus(key) {
  if (key === null) return
  const buttons = [...q('#orders').querySelectorAll('button')]
  const usable = button => button.getAttribute('aria-disabled') !== 'true'
  const same = buttons.find(button => button.dataset.key === key && usable(button))
  if (same) return same.focus()
  const next = buttons.find(usable)
  if (next) return next.focus()
  q('#verdict').focus()
}

async function transition(record) {
  if (busy) return
  busy = true
  try {
    const next = await request('replay', record)
    if (next.rejected) throw new Error(`第 ${next.rejected.index + 1} 条指令：${next.rejected.message}`)
    display(next, record)
  } catch (error) { message(error.message) }
  finally { busy = false }
}

new ResizeObserver(() => renderMap()).observe(chart)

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
  const first = await request('briefing')
  const record = loadVoyage()
  display(first, { version: 1, course: first.course.id, actions: [] }, false)
  if (record) await transition(record)
} catch (error) { message(error.message) }
