import { relayStart } from './relay-start.mjs'
import { relayStep } from './relay-step.mjs'
import { RuleViolation } from '../deny.mjs'

export function relayReplay(course, crews) {
  let state = relayStart(course)
  for (const [index, group] of crews.entries()) {
    try {
      state = relayStep(course, state, group)
    } catch (error) {
      if (!(error instanceof RuleViolation)) throw error
      return { state, rejected: { index, code: error.code, message: error.message } }
    }
  }
  return { state, rejected: null }
}
