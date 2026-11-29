import { InputError } from '../http/error.mjs'
import { rectanglePolygon } from './geometry.mjs'
import { classifyLanes } from './lane-scope.mjs'
import { planPatrol } from './planner.mjs'

const isNumber = value => typeof value === 'number' && Number.isFinite(value)

function readPolygon(input) {
  // 矩形圈：{ rectangle: { left, top, right, bottom } }
  if (input?.rectangle) {
    const r = input.rectangle
    if (![r.left, r.top, r.right, r.bottom].every(isNumber)) {
      throw new InputError('矩形圈的角点坐标必须是数字。')
    }
    if (!(r.left < r.right && r.top < r.bottom)) {
      throw new InputError('矩形圈需要严格的左上与右下角。')
    }
    return rectanglePolygon(r.left, r.top, r.right, r.bottom)
  }
  // 多边形圈：{ polygon: [[x, y], ...] }，依次给出顶点
  if (!Array.isArray(input?.polygon) || input.polygon.length < 3) {
    throw new InputError('请依次圈出至少三个顶点，或改用矩形圈。')
  }
  const polygon = input.polygon.map(point => {
    if (!Array.isArray(point) || point.length !== 2 || !point.every(isNumber)) {
      throw new InputError('圈域顶点必须是两个数字组成的坐标。')
    }
    return [point[0], point[1]]
  })
  if (polygon.some(([x, y]) => x < 0 || x > 100 || y < 0 || y > 100)) {
    throw new InputError('航图坐标必须落在 (0,0) 到 (100,100) 之间。')
  }
  return polygon
}

// 巡标规划查询：纯读操作，不触碰航次状态与已验证实录。
export function patrolQuery(course, input) {
  if (!input || typeof input !== 'object') throw new InputError('缺少巡标规划请求。')
  const polygon = readPolygon(input)

  const stationIds = new Set(course.stations.map(station => station.id))
  const target = input.target
  if (!stationIds.has(target)) throw new InputError('目的站不在当前航图上。')
  const at = input.at ?? course.home
  if (!stationIds.has(at)) throw new InputError('当前站位不在当前航图上。')
  if (at === target) throw new InputError('当前站位与目的站相同，无需规划。')

  for (const field of ['tick', 'power', 'latestTick', 'minPower']) {
    if (!Number.isInteger(input[field])) throw new InputError(`参数 ${field} 必须是整数潮刻或电量。`)
  }
  const { tick, power, latestTick, minPower } = input
  if (tick < 0 || power < 0 || minPower < 0) throw new InputError('潮刻与电量不能为负。')
  if (latestTick < tick) throw new InputError('最迟到站刻不能早于当前潮刻。')

  const scope = classifyLanes(course, polygon)
  const result = planPatrol(course, scope, { at, tick, power, target, latestTick, minPower })

  return {
    query: { polygon, at, tick, power, target, latestTick, minPower },
    lanes: scope,
    stations: course.stations,
    result
  }
}
