export function drawFleetMap(canvas, { course, state, options }) {
  const ctx = canvas.getContext('2d')
  const { width, height } = canvas
  const point = station => [station.x * width / 100, station.y * height / 100]
  const places = new Map(course.stations.map(station => [station.id, station]))
  const open = new Set(options.ships.flatMap(ship =>
    ship.moves.filter(move => move.available && move.order.kind === 'sail').map(move => move.order.lane)))
  ctx.clearRect(0, 0, width, height)
  ctx.lineWidth = 1
  ctx.strokeStyle = '#315353'
  for (let y = 24; y < height; y += 30) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(width, y); ctx.stroke()
  }
  for (const lane of course.lanes) {
    ctx.strokeStyle = open.has(lane.id) ? '#f4bb73' : '#507775'
    ctx.lineWidth = open.has(lane.id) ? 3 : 2
    ctx.setLineDash(open.has(lane.id) ? [] : [5, 6])
    ctx.beginPath(); ctx.moveTo(...point(places.get(lane.from))); ctx.lineTo(...point(places.get(lane.to))); ctx.stroke()
  }
  ctx.setLineDash([])
  ctx.font = '16px sans-serif'
  ctx.textAlign = 'center'
  const occupied = new Map()
  for (const ship of Object.values(state.ships)) {
    occupied.set(ship.at, [...(occupied.get(ship.at) ?? []), ship])
  }
  for (const station of places.values()) {
    const [x, y] = point(station)
    const ships = occupied.get(station.id) ?? []
    ctx.fillStyle = state.lit.includes(station.id) ? '#8de1c2' : '#e8f1dc'
    ctx.beginPath(); ctx.arc(x, y, 6, 0, 2 * Math.PI); ctx.fill()
    ctx.fillText(station.name, x, y - 17)
    ships.forEach((ship, index) => {
      const dx = index === 0 ? -11 : 11
      ctx.fillStyle = state.leader === ship.id ? '#f4bb73' : '#9fc4e8'
      ctx.beginPath(); ctx.arc(x + dx, y + 12, 8, 0, 2 * Math.PI); ctx.fill()
      ctx.fillStyle = '#122322'
      ctx.font = 'bold 12px sans-serif'
      ctx.fillText(ship.id, x + dx, y + 16)
      ctx.font = '16px sans-serif'
    })
  }
}
