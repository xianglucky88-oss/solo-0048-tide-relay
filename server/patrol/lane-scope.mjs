import { segmentInside } from './geometry.mjs'

// 站点坐标查找
function stationPoint(course, id) {
  const station = course.stations.find(item => item.id === id)
  return { x: station.x, y: station.y }
}

// 把每条直线航道按圈域分类：
// - inside：两端之间的直线航道全段留在圈内（贴边算在内），可用
// - crossing：两端都在圈内却穿出边界（如横向航道穿过凹口），不可用
// 无向几何只看两端站点，方向由规划器在出发时按潮刻另行计算。
export function classifyLanes(course, polygon) {
  return course.lanes.map(lane => {
    const from = stationPoint(course, lane.from)
    const to = stationPoint(course, lane.to)
    const inside = segmentInside(polygon, from, to)
    return { id: lane.id, from: lane.from, to: lane.to, inside,
      reason: inside ? 'inside' : 'crossing' }
  })
}
