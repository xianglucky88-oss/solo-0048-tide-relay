export const orderNames = { tune:'校准信标', charge:'靠岸充电', wait:'等候一刻', finish:'返港交班', sail:'航行' }

// 焦点保留依据：航行指令按航道 + 出发站 + 去向识别，其余按指令种类识别
export function orderKey(view, move) {
  return move.action.kind === 'sail'
    ? `sail:${move.action.lane}:${view.state.at}:${move.target}`
    : move.action.kind
}

export function drawOrders(container, view, choose, onPreview = () => {}) {
  const labels = new Map(view.course.stations.map(station => [station.id, station.name]))
  container.replaceChildren(...view.options.map(move => {
    const button = document.createElement('button')
    const title = move.target ? `航向${labels.get(move.target)}` : orderNames[move.action.kind]
    const note = document.createElement('small')
    note.textContent = move.available ? `到第 ${move.after.tick} 刻 · 余电 ${move.after.power}` :
      move.next > view.state.tick ? `${move.message} 下次第 ${move.next} 刻` : move.message
    button.textContent = title
    button.append(note)
    button.dataset.key = orderKey(view, move)
    // 用 aria-disabled 而非 disabled，让键盘焦点仍能停在暂不可用的指令上读到原因
    button.setAttribute('aria-disabled', String(!move.available))
    button.onclick = () => { if (move.available) choose(move.action) }
    button.onfocus = () => onPreview(move.action.kind === 'sail'
      ? { lane: move.action.lane, from: view.state.at, target: move.target } : null)
    button.onblur = () => onPreview(null)
    return button
  }))
}
