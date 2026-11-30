import { calendar } from '../../course/calendar.mjs'
import { phase } from '../../course/phase.mjs'
import { relayReplay } from './relay-replay.mjs'
import { relayOptions } from './relay-options.mjs'
import { relayScore } from './relay-score.mjs'
import { shipView } from './relay-step.mjs'

export function relayBriefing(course, crews) {
  const result = relayReplay(course, crews)
  const { state } = result
  return {
    mode: 'relay',
    course,
    ...result,
    phase: phase(course, state.tick),
    calendar: calendar(course, state.tick),
    options: relayOptions(course, state),
    score: relayScore(course, state),
    ships: ['A', 'B'].map(id => shipView(course, state, id))
  }
}
