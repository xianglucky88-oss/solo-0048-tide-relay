const FONT = 14 // 站名字号下限（CSS 像素）
const ACCENT = '#f4bb73'
const INK = '#e8f1dc'
const LANE_OPEN = '#f4bb73'
const LANE_SHUT = '#507775'

export function drawMap(canvas, { course, state, options }, preview = null) {
  const dpr = Math.max(1, canvas.ownerDocument.defaultView?.devicePixelRatio || 1)
  const width = Math.max(220, Math.round(canvas.clientWidth) || 300)
  const height = Math.round(width * (width < 520 ? 0.8 : 0.54))
  if (canvas.width !== Math.round(width * dpr)) canvas.width = Math.round(width * dpr)
  if (canvas.height !== Math.round(height * dpr)) canvas.height = Math.round(height * dpr)
  const ctx = canvas.getContext('2d')
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, width, height)
  ctx.lineCap = 'round'

  const margin = { top: FONT + 14, right: 12, bottom: 14, left: 12 }
  const places = new Map(course.stations.map(station => [station.id, station]))
  const at = station => [
    margin.left + station.x / 100 * (width - margin.left - margin.right),
    margin.top + station.y / 100 * (height - margin.top - margin.bottom)
  ]

  ctx.lineWidth = 1
  ctx.strokeStyle = '#315353'
  for (let y = margin.top + 6; y < height - margin.bottom; y += 26) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(width, y); ctx.stroke()
  }

  const open = new Set(options.filter(move => move.action.kind === 'sail' && move.available)
    .map(move => move.action.lane))
  for (const lane of course.lanes) {
    ctx.strokeStyle = open.has(lane.id) ? LANE_OPEN : LANE_SHUT
    ctx.lineWidth = open.has(lane.id) ? 3 : 2
    ctx.setLineDash(open.has(lane.id) ? [] : [5, 6])
    ctx.beginPath()
    ctx.moveTo(...at(places.get(lane.from)))
    ctx.lineTo(...at(places.get(lane.to)))
    ctx.stroke()
  }
  ctx.setLineDash([])

  // 键盘聚焦航行指令时，用加粗线、方向箭头和目的地圆圈（而非仅靠颜色）标出航路与去向
  if (preview) {
    const lane = course.lanes.find(item => item.id === preview.lane)
    if (lane) {
      const from = at(places.get(preview.from))
      const to = at(places.get(preview.target))
      ctx.strokeStyle = open.has(lane.id) ? LANE_OPEN : LANE_SHUT
      ctx.lineWidth = 5
      ctx.setLineDash(open.has(lane.id) ? [] : [5, 6])
      ctx.beginPath(); ctx.moveTo(...from); ctx.lineTo(...to); ctx.stroke()
      ctx.setLineDash([])
      ctx.fillStyle = ACCENT
      const angle = Math.atan2(to[1] - from[1], to[0] - from[0])
      const tip = [from[0] + (to[0] - from[0]) * 0.62, from[1] + (to[1] - from[1]) * 0.62]
      ctx.save()
      ctx.translate(...tip)
      ctx.rotate(angle)
      ctx.beginPath()
      ctx.moveTo(9, 0); ctx.lineTo(-6, 5.5); ctx.lineTo(-6, -5.5)
      ctx.closePath(); ctx.fill()
      ctx.restore()
    }
  }

  ctx.font = `600 ${FONT}px system-ui, sans-serif`
  ctx.textAlign = 'center'
  for (const station of places.values()) {
    const [x, y] = at(station)
    const here = station.id === state.at
    ctx.fillStyle = here ? ACCENT : state.lit.includes(station.id) ? '#8de1c2' : INK
    ctx.beginPath(); ctx.arc(x, y, here ? 8 : 6, 0, 2 * Math.PI); ctx.fill()
    if (here) { // 当前站加内点，不靠颜色也能认出所在站
      ctx.fillStyle = '#122322'
      ctx.beginPath(); ctx.arc(x, y, 3, 0, 2 * Math.PI); ctx.fill()
    }
  }
  if (preview) {
    const [x, y] = at(places.get(preview.target))
    ctx.strokeStyle = ACCENT
    ctx.lineWidth = 2.5
    ctx.setLineDash([4, 3])
    ctx.beginPath(); ctx.arc(x, y, 13, 0, 2 * Math.PI); ctx.stroke()
    ctx.setLineDash([])
  }

  for (const label of placeLabels([...places.values()], at, name => ctx.measureText(name).width, width)) {
    if (label.leader) {
      ctx.strokeStyle = '#7d9a91'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(label.cx, label.base + 4)
      ctx.lineTo(label.x, label.y + (label.base < label.y ? -10 : 10))
      ctx.stroke()
    }
    ctx.strokeStyle = 'rgba(34, 63, 62, 0.9)'
    ctx.lineWidth = 3
    ctx.strokeText(label.name, label.cx, label.base)
    ctx.fillStyle = INK
    ctx.fillText(label.name, label.cx, label.base)
  }

  const names = new Map(course.stations.map(station => [station.id, station.name]))
  const bound = options.filter(move => move.action.kind === 'sail' && move.available)
    .map(move => names.get(move.target))
  canvas.setAttribute('aria-label',
    `外湾夜班航图。当前在${names.get(state.at)}。` +
    (bound.length ? `可乘潮驶往：${bound.join('、')}。` : '当前没有开放的航道。') +
    (preview ? `正在查看去${names.get(preview.target)}的航路。` : ''))
}

// 站名避让：先试站点上方，再试下方，都与其他标签和站点圆点冲突时退回上方并画引线
function placeLabels(stations, at, measure, width) {
  const placed = []
  const dots = new Map(stations.map(station => {
    const [x, y] = at(station)
    return [station.id, { left: x - 9, right: x + 9, top: y - 9, bottom: y + 9 }]
  }))
  const labels = []
  for (const station of [...stations].sort((a, b) => a.y - b.y || a.x - b.x)) {
    const [x, y] = at(station)
    const half = measure(station.name) / 2
    const cx = Math.min(Math.max(x, half + 3), width - half - 3)
    const obstacles = [...placed, ...[...dots.entries()].filter(([id]) => id !== station.id).map(([, box]) => box)]
    let chosen = null
    for (const base of [y - 14, y + 23]) {
      const box = { left: cx - half, right: cx + half, top: base - 11, bottom: base + 3 }
      if (!obstacles.some(other => overlaps(box, other))) {
        chosen = { base, box }
        break
      }
    }
    if (!chosen) chosen = { base: y - 14, box: { left: cx - half, right: cx + half, top: y - 25, bottom: y - 11 } }
    placed.push(chosen.box)
    labels.push({ name: station.name, cx, base: chosen.base, x, y, leader: Math.abs(cx - x) > 2 })
  }
  return labels
}

function overlaps(a, b, pad = 2) {
  return a.left - pad < b.right && a.right + pad > b.left && a.top - pad < b.bottom && a.bottom + pad > b.top
}
