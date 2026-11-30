import { departures } from '../../course/departures.mjs'
import { requireRule } from '../deny.mjs'

const SHIP_IDS = ['A', 'B']

function departuresFor(course, tick, ship) {
  return departures(course, { at: ship.at, tick })
}

export function shipView(course, state, shipId) {
  const ship = state.ships[shipId]
  return {
    id: shipId,
    name: ship.name,
    at: ship.at,
    power: ship.power,
    leader: state.leader === shipId,
    task: ship.task,
    idle: ship.task === null,
    departures: ship.task === null ? departuresFor(course, state.tick, ship) : []
  }
}

function completeDue(state, tick) {
  const handoverEnds = []
  for (const id of SHIP_IDS) {
    const ship = state.ships[id]
    const task = ship.task
    if (task && task.end === tick) {
      ship.task = null
      if (task.kind === 'handover') handoverEnds.push(id)
      if (task.kind === 'tune' && !state.lit.includes(task.station)) state.lit.push(task.station)
      state.log.push({
        tick,
        ship: id,
        kind: task.kind,
        lane: task.lane,
        at: ship.at,
        power: ship.power,
        auto: false
      })
    }
  }
  if (handoverEnds.length === SHIP_IDS.length) {
    state.leader = state.leader === 'A' ? 'B' : 'A'
  }
}

export function relayStep(course, state, crews) {
  requireRule(state.status === 'sailing', 'closed', '这一班已经结束。')
  const tick = state.tick
  const next = cloneState(state)

  // 先完成该刻到时的动作（含上一组指令开始、本刻结束的航行与校准）。
  completeDue(next, tick)

  const groups = new Map()
  for (const order of crews) {
    requireRule(SHIP_IDS.includes(order.ship), 'ship', '记录指向了不存在的巡标船。')
    requireRule(!groups.has(order.ship), 'ship', '一艘船在同一刻至多接受一条指令。')
    groups.set(order.ship, order)
  }

  const orders = [...groups.values()]
  if (orders.some(order => order.kind === 'handover')) {
    requireRule(orders.length === SHIP_IDS.length && orders.every(order => order.kind === 'handover'),
      'handover', '交接需要两船同站空闲，并同时下达交接令。')
  }
  if (orders.some(order => order.kind === 'finish')) {
    requireRule(orders.length === 1, 'finish', '交班是该刻唯一指令，另一船本刻只能等候。')
  }

  for (const order of orders) {
    const ship = next.ships[order.ship]
    requireRule(ship.task === null, 'busy', '该船仍在忙碌，不能接令。')
    if (order.kind === 'finish') {
      requireRule(order.ship === next.leader, 'leader', '只有负责船能交班。')
      requireRule(ship.at === course.home, 'home', '必须返港后才能交班。')
    }
    if (order.kind === 'handover') {
      const mate = next.ships[SHIP_IDS.find(id => id !== order.ship)]
      requireRule(mate.task === null && mate.at === ship.at, 'handover', '两船同站且空闲才可交接。')
    }
    if (order.kind === 'sail') {
      const lane = departuresFor(course, tick, ship).find(option => option.id === order.lane)
      requireRule(lane, 'lane', '当前站点无法进入这条航道。')
      requireRule(lane.open, 'tide', '整段航行必须落在开放潮窗内。')
      requireRule(lane.power <= ship.power, 'power', '余电不足以完成这段航行。')
      requireRule(tick + lane.duration <= course.deadline, 'deadline', '这一指令会跨过交班时限。')
    }
    if (order.kind === 'tune') {
      const station = course.stations.find(item => item.id === ship.at)
      requireRule(order.ship === next.leader, 'leader', '只有负责船能开始校准。')
      requireRule(station?.signal && !next.lit.includes(ship.at), 'beacon', '这里没有尚待校准的信标。')
      requireRule(ship.power >= 1, 'power', '校准至少需要一格电。')
      requireRule(tick + station.tune <= course.deadline, 'deadline', '这一指令会跨过交班时限。')
    }
    if (order.kind === 'charge') {
      const station = course.stations.find(item => item.id === ship.at)
      requireRule(station?.charge && ship.power < course.capacity, 'charge', '这里无法充电，或电池已满。')
    }
  }

  // 交班指令耗时为零：不推进潮刻，直接结算。
  if (orders.length === 1 && orders[0].kind === 'finish') {
    const order = orders[0]
    next.status = 'returned'
    next.log.push({ tick, ship: order.ship, kind: 'finish', at: next.ships[order.ship].at,
      power: next.ships[order.ship].power, auto: false })
    return next
  }

  // 校验全部通过后再生效：开始本刻的新动作，耗电按出发刻扣减。
  for (const order of orders) {
    const ship = next.ships[order.ship]
    if (order.kind === 'sail') {
      const lane = departuresFor(course, tick, ship).find(option => option.id === order.lane)
      ship.power -= lane.power
      ship.at = lane.target
      ship.task = { kind: 'sail', lane: lane.id, start: tick, end: tick + lane.duration }
    }
    if (order.kind === 'tune') {
      const station = course.stations.find(item => item.id === ship.at)
      ship.power -= 1
      ship.task = { kind: 'tune', station: ship.at, start: tick, end: tick + station.tune }
    }
    if (order.kind === 'charge') {
      const station = course.stations.find(item => item.id === ship.at)
      ship.power = Math.min(course.capacity, ship.power + station.charge)
      ship.task = { kind: 'charge', start: tick, end: tick + 1 }
    }
    if (order.kind === 'wait') {
      ship.task = { kind: 'wait', start: tick, end: tick + 1 }
    }
    if (order.kind === 'handover') {
      ship.task = { kind: 'handover', start: tick, end: tick + 1 }
    }
  }

  const advanced = tick + 1

  // 本刻开始时就空闲且未接令的船，无指令就等一刻。
  const idleWithoutOrder = SHIP_IDS.filter(id => next.ships[id].task === null && !groups.has(id))

  // 本刻开始、本刻结束的动作（等待、充电、一刻校准、交接）即刻完成。
  completeDue(next, advanced)
  if (advanced < course.deadline) {
    for (const id of idleWithoutOrder) {
      const ship = next.ships[id]
      next.log.push({ tick: advanced, ship: id, kind: 'wait', at: ship.at, power: ship.power, auto: true })
    }
  }

  if (advanced >= course.deadline) {
    next.status = next.ships[next.leader].at === course.home ? 'returned' : 'expired'
    if (next.status === 'returned') {
      next.log.push({ tick: advanced, ship: next.leader, kind: 'finish',
        at: next.ships[next.leader].at, power: next.ships[next.leader].power, auto: true })
    }
  }
  next.tick = advanced
  return next
}

function cloneState(state) {
  return {
    tick: state.tick,
    leader: state.leader,
    lit: [...state.lit],
    status: state.status,
    ships: Object.fromEntries(Object.entries(state.ships).map(([id, ship]) => [id, {
      id, name: ship.name, at: ship.at, power: ship.power,
      task: ship.task ? { ...ship.task } : null
    }])),
    log: state.log.map(item => ({ ...item }))
  }
}
