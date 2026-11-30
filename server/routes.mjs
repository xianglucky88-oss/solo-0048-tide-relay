import { InputError } from './http/error.mjs'
import { readJson } from './http/read-json.mjs'
import { outerReach } from './course/outer-reach.mjs'
import { briefing } from './voyage/briefing.mjs'
import { trace } from './voyage/trace.mjs'
import { relayBriefing } from './voyage/relay/relay-briefing.mjs'
import { relayTrace } from './voyage/relay/relay-trace.mjs'

export async function route(request, operation) {
  if (operation === 'briefing' && request.method === 'GET') {
    const mode = new URL(request.url, 'http://localhost').searchParams.get('mode')
    if (mode === 'relay') return { body: relayBriefing(outerReach, []) }
    if (mode && mode !== 'solo') throw new InputError('找不到该执勤模式。', 404)
    return { body: briefing(outerReach, []) }
  }
  if (operation === 'replay' && request.method === 'POST') {
    const input = await readJson(request, 16000)
    if (input?.version === 2) return { body: relayBriefing(outerReach, relayTrace(input, outerReach.id)) }
    return { body: briefing(outerReach, trace(input, outerReach.id)) }
  }
  throw new InputError('找不到航次入口。', 404)
}
