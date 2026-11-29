// 航图绘制：在原有站点/航道之上叠加巡标规划的圈域与航道分类。
// zoom 只改变显示比例；几何判定在服务端按归一化坐标完成，结论不随缩放变化。
export function drawMap(canvas, { course, state, options, patrol }) {
  const ctx = canvas.getContext('2d')
  const { width, height } = canvas
  const zoom = patrol?.zoom ?? 1
  const viewW = width / zoom
  const viewH = height / zoom
  const point = station => [station.x * viewW / 100, station.y * viewH / 100]
  const places = new Map(course.stations.map(station => [station.id, station]))
  const open = new Set(options.filter(move => move.available).map(move => move.action.lane))
  const scope = new Map((patrol?.lanes ?? []).map(lane => [lane.id, lane.inside]))

  ctx.clearRect(0, 0, width, height)
  ctx.save()
  ctx.scale(zoom, zoom)
  ctx.lineWidth = 1
  ctx.strokeStyle = '#315353'
  for (let y = 24; y < viewH; y += 30) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(viewW, y); ctx.stroke()
  }

  // 圈域填充
  if (patrol?.query?.polygon) {
    const polygon = patrol.query.polygon
    ctx.beginPath()
    polygon.forEach(([x, y], index) => {
      const [px, py] = point({ x, y })
      index === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)
    })
    ctx.closePath()
    ctx.fillStyle = 'rgba(141, 225, 194, 0.14)'
    ctx.strokeStyle = '#8de1c2'
    ctx.lineWidth = 2
    ctx.fill()
    ctx.stroke()
  }

  // 航道：规划态下区分 圈内（建议航道）/ 穿出边界；否则沿用原潮窗高亮
  for (const lane of course.lanes) {
    const scoped = scope.has(lane.id)
    const inside = scope.get(lane.id)
    if (scoped) {
      ctx.strokeStyle = inside ? '#f4bb73' : '#c26a6a'
      ctx.lineWidth = inside ? 3 : 2
      ctx.setLineDash(inside ? [] : [4, 7])
    } else {
      ctx.strokeStyle = open.has(lane.id) ? '#f4bb73' : '#507775'
      ctx.lineWidth = open.has(lane.id) ? 3 : 2
      ctx.setLineDash(open.has(lane.id) ? [] : [5, 6])
    }
    ctx.beginPath()
    ctx.moveTo(...point(places.get(lane.from)))
    ctx.lineTo(...point(places.get(lane.to)))
    ctx.stroke()
  }
  ctx.setLineDash([])

  // 建议航道（可行解实际采用的航道）再叠加一条更亮的线
  if (patrol?.result?.feasible) {
    const used = new Set(patrol.result.actions.filter(a => a.kind === 'sail').map(a => a.lane))
    ctx.strokeStyle = '#ffe4b0'
    ctx.lineWidth = 4
    ctx.setLineDash([])
    for (const lane of course.lanes) {
      if (!used.has(lane.id)) continue
      ctx.beginPath()
      ctx.moveTo(...point(places.get(lane.from)))
      ctx.lineTo(...point(places.get(lane.to)))
      ctx.stroke()
    }
  }

  ctx.font = '16px sans-serif'
  ctx.textAlign = 'center'
  for (const station of places.values()) {
    const [x, y] = point(station)
    ctx.fillStyle = station.id === state.at ? '#f4bb73' : state.lit.includes(station.id) ? '#8de1c2' : '#e8f1dc'
    ctx.beginPath(); ctx.arc(x, y, station.id === state.at ? 10 : 6, 0, 2 * Math.PI); ctx.fill()
    ctx.fillText(station.name, x, y - 17)
  }
  ctx.restore()
}
