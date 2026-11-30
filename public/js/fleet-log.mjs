import { fleetOrderNames } from './fleet-labels.mjs'

export function showFleetLog(list, view) {
  const places = new Map(view.course.stations.map(station => [station.id, station.name]))
  list.replaceChildren(...view.state.log.toReversed().map(item => {
    const entry = document.createElement('li')
    const ship = view.state.ships[item.ship]
    const tag = item.auto ? '（自动等待）' : ''
    entry.textContent = `第 ${item.tick} 刻 · ${ship.name} · ${fleetOrderNames[item.kind]}${tag} · ${places.get(item.at)} · 余电 ${item.power}`
    return entry
  }))
}
