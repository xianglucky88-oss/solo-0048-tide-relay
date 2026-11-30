import { request } from './request.mjs'
import { download } from './download.mjs'
import { loadFleet, saveFleet } from './fleet-store.mjs'
import { drawFleetMap } from './fleet-map.mjs'
import { drawFleetBoard } from './fleet-board.mjs'
import { showCalendar } from './calendar.mjs'
import { showFleetLog } from './fleet-log.mjs'
import { showFleetStatus } from './fleet-status.mjs'

const q = selector => document.querySelector(selector)
let voyage, view, pending = [], busy = false
const message = text => { q('#fleet-message').textContent = text }

function render(record, persist = true) {
  voyage = record
  pending = []
  showFleetStatus(view)
  drawFleetMap(q('#fleet-chart'), view)
  drawFleetBoard(q('#fleet-orders'), view, pending, choose, clearOrder, commit, clearAll)
  showCalendar(q('#fleet-calendar'), view.calendar)
  showFleetLog(q('#fleet-log'), view)
  message(!persist || saveFleet(record) ? '' : '浏览器无法保留航次，仍可下载指令记录。')
  q('#fleet-reset').disabled = false
  q('#fleet-export').disabled = false
  q('#fleet-import').disabled = false
}

async function send(record) {
  const next = await request('replay', record)
  if (next.rejected) throw new Error(`第 ${next.rejected.index + 1} 刻指令组：${next.rejected.message}（整组未生效，可在原刻重下）`)
  view = next
  render(record)
}

function choose(entry, silent) {
  pending = pending.filter(item => item.order.ship !== entry.order.ship)
  pending.push(entry)
  drawFleetBoard(q('#fleet-orders'), view, pending, choose, clearOrder, commit, clearAll)
  if (!silent) message('已加入本刻待发指令，可继续为另一艘空闲船补令。')
}

function clearOrder(ship) {
  pending = pending.filter(item => item.order.ship !== ship)
  drawFleetBoard(q('#fleet-orders'), view, pending, choose, clearOrder, commit, clearAll)
}

function clearAll() {
  pending = []
  drawFleetBoard(q('#fleet-orders'), view, pending, choose, clearOrder, commit, clearAll)
}

async function commit() {
  if (busy) return
  busy = true
  try {
    const crews = [...voyage.crews, pending.map(entry => entry.order)]
    await send({ ...voyage, crews })
  } catch (error) { message(error.message) } finally { busy = false }
}

q('#fleet-reset').onclick = async () => {
  if (busy) return
  busy = true
  try { await send({ ...voyage, crews: [] }) } catch (error) { message(error.message) } finally { busy = false }
}
q('#fleet-export').onclick = () =>
  download(new Blob([JSON.stringify(voyage, null, 2)], { type: 'application/json' }), 'tide-relay-relay-v2.json')
q('#fleet-import').onchange = async event => {
  const file = event.target.files[0]
  event.target.value = ''
  if (!file) return
  if (file.size > 16000) return message('记录文件超出大小限制。')
  try {
    const record = JSON.parse(await file.text())
    if (record.version !== 2) throw new Error('这是单船记录，请在单船执勤模式载入。')
    if (busy) return
    busy = true
    try { await send(record) } finally { busy = false }
  } catch (error) { message(error.message || '无法读取指令文件。') }
}

export async function bootFleet() {
  view = await request('briefing?mode=relay')
  const record = loadFleet() ?? { version: 2, course: view.course.id, crews: [] }
  try {
    view = await request('replay', record)
    if (view.rejected) throw new Error(`第 ${view.rejected.index + 1} 刻指令组：${view.rejected.message}`)
    render(record, false)
  } catch (error) {
    view = await request('briefing?mode=relay')
    render({ version: 2, course: view.course.id, crews: [] }, false)
    message(error.message)
  }
}
