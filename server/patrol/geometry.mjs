// 航图几何：逻辑坐标以左上角 (0,0)、右下角 (100,100) 表示。
// 判定前先按航图边界把坐标归一化，使渲染缩放（zoom）完全不参与运算，
// 因此同一圈域在任何缩放下的圈内/穿出结论保持一致；容差也采用相对值。

export const EPS = 1e-9

function normalizePoint(point, bounds) {
  if (!bounds) return { x: point.x, y: point.y }
  return {
    x: (point.x - bounds.minX) / (bounds.maxX - bounds.minX) * 100,
    y: (point.y - bounds.minY) / (bounds.maxY - bounds.minY) * 100
  }
}

function normalizePolygon(polygon, bounds) {
  return polygon.map(([x, y]) => {
    const p = normalizePoint({ x, y }, bounds)
    return [p.x, p.y]
  })
}

// 向量叉积 (b-a) x (c-a)
function cross(a, b, c) {
  return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)
}

// 点 p 是否落在线段 ab 上（含端点，贴边算在内）
export function onSegment(a, b, p) {
  if (Math.abs(cross(a, b, p)) > EPS * 1000) return false
  return p.x >= Math.min(a.x, b.x) - EPS * 1000 && p.x <= Math.max(a.x, b.x) + EPS * 1000 &&
    p.y >= Math.min(a.y, b.y) - EPS * 1000 && p.y <= Math.max(a.y, b.y) + EPS * 1000
}

// 点是否在多边形内或边界上（射线法，边界点算在内）
export function pointInPolygon(rawPolygon, rawPoint, bounds = null) {
  const polygon = normalizePolygon(rawPolygon, bounds)
  const p = normalizePoint(rawPoint, bounds)
  const vertices = polygon.map(([x, y]) => ({ x, y }))
  for (let i = 0; i < vertices.length; i++) {
    if (onSegment(vertices[i], vertices[(i + 1) % vertices.length], p)) return true
  }
  let inside = false
  for (let i = 0, j = vertices.length - 1; i < vertices.length; j = i++) {
    const a = vertices[j]
    const b = vertices[i]
    const crosses = (a.y > p.y) !== (b.y > p.y) &&
      p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x
    if (crosses) inside = !inside
  }
  return inside
}

// 两条线段的交点参数（相对 ab 的 t∈[0,1]），无交点返回 null
function intersectionParameter(a, b, c, d) {
  const r = { x: b.x - a.x, y: b.y - a.y }
  const s = { x: d.x - c.x, y: d.y - c.y }
  const denom = r.x * s.y - r.y * s.x
  if (Math.abs(denom) <= EPS * 1000) return null // 平行或共线
  const t = ((c.x - a.x) * s.y - (c.y - a.y) * s.x) / denom
  const u = ((c.x - a.x) * r.y - (c.y - a.y) * r.x) / denom
  const tol = EPS * 1000
  if (t < -tol || t > 1 + tol || u < -tol || u > 1 + tol) return null
  return Math.min(1, Math.max(0, t))
}

// 直线段 ab 是否整段留在区域内（贴边/端点都算在内）。
// 做法：用与边界的全部交点把线段切成若干小段，任一小段中点在区域外即视为穿出。
export function segmentInside(rawPolygon, rawA, rawB, bounds = null) {
  const polygon = normalizePolygon(rawPolygon, bounds)
  const A = normalizePoint(rawA, bounds)
  const B = normalizePoint(rawB, bounds)
  if (!pointInPolygon(polygon, A) || !pointInPolygon(polygon, B)) return false

  const cuts = [0, 1]
  const vertices = polygon.map(([x, y]) => ({ x, y }))
  for (let i = 0; i < vertices.length; i++) {
    const c = vertices[i]
    const d = vertices[(i + 1) % vertices.length]
    const t = intersectionParameter(A, B, c, d)
    if (t !== null) cuts.push(t)
    // 共线重叠：共线点必在边界上，pointInPolygon 视为在内
    if (onSegment(c, d, A) || onSegment(c, d, B)) cuts.push(0, 1)
  }
  cuts.sort((u, v) => u - v)
  const unique = []
  for (const t of cuts) {
    if (!unique.length || Math.abs(t - unique[unique.length - 1]) > EPS * 1000) unique.push(t)
  }
  for (let i = 0; i < unique.length - 1; i++) {
    const mid = (unique[i] + unique[i + 1]) / 2
    const sample = { x: A.x + (B.x - A.x) * mid, y: A.y + (B.y - A.y) * mid }
    if (!pointInPolygon(polygon, sample)) return false
  }
  return true
}

// 由左上、右下角构造矩形圈（顶点按顺序，闭合由判定函数处理）
export function rectanglePolygon(left, top, right, bottom) {
  return [
    [left, top],
    [right, top],
    [right, bottom],
    [left, bottom]
  ]
}
