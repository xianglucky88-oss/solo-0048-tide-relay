import { phase } from '../course/phase.mjs'
import { laneWindow } from '../course/lane-window.mjs'

// 最小堆：按 (潮刻升序, 余电降序) 弹出，确保先取得最早到站、同刻余电最多的状态。
class Heap {
  constructor() { this.items = [] }
  get size() { return this.items.length }
  push(node) {
    const items = this.items
    items.push(node)
    let i = items.length - 1
    while (i > 0) {
      const parent = (i - 1) >> 1
      if (!this.before(items[i], items[parent])) break
      [items[parent], items[i]] = [items[i], items[parent]]
      i = parent
    }
  }
  pop() {
    const items = this.items
    const top = items[0]
    const last = items.pop()
    if (items.length) {
      items[0] = last
      let i = 0
      for (;;) {
        const left = i * 2 + 1
        const right = left + 1
        let next = i
        if (left < items.length && this.before(items[left], items[next])) next = left
        if (right < items.length && this.before(items[right], items[next])) next = right
        if (next === i) break
        [items[next], items[i]] = [items[i], items[next]]
        i = next
      }
    }
    return top
  }
  before(a, b) {
    return a.tick < b.tick || (a.tick === b.tick && a.power > b.power)
  }
}

// 出发时按当前站点与潮刻计算方向耗电（顺流 -1、逆流 +1，最低 1 格）
function departurePower(course, lane, at, tick) {
  const outbound = lane.from === at
  const favorsOutbound = lane.assist.includes(phase(course, tick).index)
  return Math.max(1, lane.power + (outbound === favorsOutbound ? -1 : 1))
}

function stationName(course, id) {
  return course.stations.find(station => station.id === id)?.name ?? id
}

// 把每条指令配上执行后的潮刻、位置、余电，形成可逐条执行的行动板
function renderBoard(course, start, actions) {
  let at = start.at
  let tick = start.tick
  let power = start.power
  const names = new Map(course.stations.map(station => [station.id, station.name]))
  return actions.map(action => {
    if (action.kind === 'wait') {
      tick += 1
      return { action, title: '等候一刻',
        detail: `第 ${tick} 刻仍在${names.get(at)}，余电 ${power} 格`,
        after: { tick, at, power } }
    }
    const lane = course.lanes.find(item => item.id === action.lane)
    const target = lane.from === at ? lane.to : lane.from
    const cost = departurePower(course, lane, at, tick) // 此刻即真正出发刻
    tick += lane.duration
    power -= cost
    at = target
    return { action, title: `沿${lane.id}航道航向${names.get(target)}`,
      detail: `第 ${tick} 刻抵达${names.get(target)}，耗电 ${cost} 格，余电 ${power} 格`,
      after: { tick, at, power } }
  })
}

// 圈内规划：只安排“航行”和“等待”，沿用出发时的方向耗电与整段航窗。
// 起点 { at, tick, power } 由调用方给出；查询不改变任何航次与实录。
export function planPatrol(course, scope, { at, tick, power, target, latestTick, minPower }) {
  const allowed = new Map(scope.map(lane => [lane.id, lane.inside]))
  const start = { at, tick, power }
  const stateKey = node => `${node.at}#${node.tick}`
  const best = new Map()
  const heap = new Heap()

  const root = { ...start, board: [] }
  best.set(stateKey(root), root)
  heap.push(root)

  let solution = null
  while (heap.size) {
    const current = heap.pop()
    if (best.get(stateKey(current)) !== current) continue // 已被更优状态取代
    if (current.at === target) {
      if (current.tick <= latestTick && current.power >= minPower) { solution = current; break }
      continue
    }

    const relax = next => {
      if (next.tick > latestTick) return
      const id = stateKey(next)
      const old = best.get(id)
      // 同站点同潮刻只保留余电更多的状态（余电更高在后续严格占优）
      if (old && old.power >= next.power) return
      best.set(id, next)
      heap.push(next)
    }

    // 行动一：等待一刻（不耗余电）
    relax({ at: current.at, tick: current.tick + 1, power: current.power,
      board: [...current.board, { kind: 'wait' }] })

    // 行动二：沿圈内直线航道航行（穿出边界的航道不可用）
    for (const lane of course.lanes) {
      if (!allowed.get(lane.id)) continue
      const endpoint = lane.from === current.at ? lane.to : lane.to === current.at ? lane.from : null
      if (!endpoint) continue
      const window = laneWindow(course, lane, current.tick)
      if (window.next === null) continue
      const cost = departurePower(course, lane, current.at, window.next)
      const arrivePower = current.power - cost
      if (arrivePower < 0) continue
      const board = [...current.board]
      for (let i = 0; i < window.next - current.tick; i++) board.push({ kind: 'wait' })
      board.push({ kind: 'sail', lane: lane.id })
      relax({ at: endpoint, tick: window.next + lane.duration, power: arrivePower, board })
    }
  }

  if (!solution) {
    return { feasible: false,
      message: `圈内无法按要求在第 ${latestTick} 刻前抵达${stationName(course, target)}并保留至少 ${minPower} 格电。`,
      actions: [], board: [] }
  }

  return {
    feasible: true,
    target,
    targetName: stationName(course, target),
    arriveTick: solution.tick,
    arrivePower: solution.power,
    actions: solution.board,
    board: renderBoard(course, start, solution.board)
  }
}
