import { InputError } from '../../http/error.mjs'

const kinds = new Set(['sail', 'tune', 'charge', 'wait', 'handover', 'finish'])

export function relayTrace(input, courseId) {
  if (input?.version !== 2 || input.course !== courseId || !Array.isArray(input.crews) || input.crews.length > 18) {
    throw new InputError('双船复盘需要匹配的航次与第 2 版指令记录。')
  }
  return input.crews.map(group => {
    if (!Array.isArray(group) || group.length < 0 || group.length > 2) {
      throw new InputError('每刻指令组至多包含两艘船各一条指令。')
    }
    return group.map(order => {
      if (!order || !kinds.has(order.kind) || !['A', 'B'].includes(order.ship)) {
        throw new InputError('记录含有无法识别的指令。')
      }
      if (order.kind === 'sail' && typeof order.lane !== 'string') {
        throw new InputError('航行指令缺少航道。')
      }
      return order.kind === 'sail'
        ? { ship: order.ship, kind: order.kind, lane: order.lane }
        : { ship: order.ship, kind: order.kind }
    })
  })
}
