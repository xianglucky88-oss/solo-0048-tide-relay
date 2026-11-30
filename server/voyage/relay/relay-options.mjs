import { relayStep, shipView } from './relay-step.mjs'
import { RuleViolation } from '../deny.mjs'

const stationKinds = ['tune', 'charge', 'wait', 'finish']

function dryRun(course, state, orders) {
  try {
    const result = relayStep(course, state, orders)
    return { available: true, after: { tick: result.tick, ships: result.ships,
      leader: result.leader, status: result.status } }
  } catch (error) {
    if (!(error instanceof RuleViolation)) throw error
    return { available: false, message: error.message }
  }
}

export function relayOptions(course, state) {
  if (state.status !== 'sailing') return { ships: [], handover: null, advance: null }
  const ships = ['A', 'B'].map(id => {
    const view = shipView(course, state, id)
    if (!view.idle) return { ...view, moves: [] }
    const moves = []
    for (const lane of view.departures) {
      const order = { ship: id, kind: 'sail', lane: lane.id }
      moves.push({ order, target: lane.target, duration: lane.duration, power: lane.power,
        open: lane.open, next: lane.next, ...dryRun(course, state, [order]) })
    }
    for (const kind of stationKinds) {
      const order = { ship: id, kind }
      moves.push({ order, ...dryRun(course, state, [order]) })
    }
    return { ...view, moves }
  })

  const handoverOrder = { ship: 'A', kind: 'handover' }
  const handover = {
    orders: [{ ship: 'A', kind: 'handover' }, { ship: 'B', kind: 'handover' }],
    ...dryRun(course, state, [handoverOrder, { ship: 'B', kind: 'handover' }])
  }
  const advance = { orders: [], ...dryRun(course, state, []) }
  return { ships, handover, advance }
}
