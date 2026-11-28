import { outerReach } from '../../server/course/outer-reach.mjs'
import { briefing } from '../../server/voyage/briefing.mjs'
import { trace } from '../../server/voyage/trace.mjs'

// 断网版直接调用与联网服务端同一份航次规则模块，
// 输入输出契约与 routes.mjs 的 briefing / replay 入口保持一致。
export function request(operation, body) {
  if (operation === 'briefing') return briefing(outerReach, [])
  if (operation === 'replay') return briefing(outerReach, trace(body, outerReach.id))
  throw new Error('找不到航次入口。')
}
