import { fleetOrderNames, taskNames } from './fleet-labels.mjs'

function moveTitle(move, labels) {
  if (move.order.kind === 'sail') return `航向${labels.get(move.target)}`
  return fleetOrderNames[move.order.kind]
}

function noteText(move, tick) {
  if (move.available) {
    const after = move.after
    const timing = after.tick > tick ? `第 ${after.tick} 刻见效` : '本刻结算'
    const cost = move.order.kind === 'sail' ? `耗电 ${move.power}`
      : move.order.kind === 'tune' ? '耗电 1'
      : move.order.kind === 'charge' ? '补电不耗电'
      : '不耗电'
    return `${timing} · ${cost}`
  }
  return move.next > tick ? `${move.message} 下次第 ${move.next} 刻` : move.message
}

export function drawFleetBoard(container, view, pending, choose, clearOrder, commit, clearAll) {
  const labels = new Map(view.course.stations.map(station => [station.id, station.name]))
  const closed = view.state.status !== 'sailing'
  const sections = view.options.ships.map(ship => {
    const box = document.createElement('article')
    box.className = 'ship-box'
    const head = document.createElement('h3')
    const task = ship.task ? `${taskNames[ship.task.kind]}（至第 ${ship.task.end} 刻）` : '空闲'
    head.textContent = `${ship.name} · ${ship.leader ? '负责船' : '协航船'} · ${labels.get(ship.at)} · 余电 ${ship.power} · ${task}`
    box.append(head)

    const chosen = pending.find(entry => entry.order.ship === ship.id)
    if (chosen) {
      const chip = document.createElement('div')
      chip.className = 'pending-chip'
      chip.textContent = `本刻待发：${chosen.title}`
      const undo = document.createElement('button')
      undo.textContent = '撤回'
      undo.onclick = () => clearOrder(ship.id)
      chip.append(undo)
      box.append(chip)
    }

    const list = document.createElement('div')
    list.className = 'move-list'
    for (const move of ship.moves) {
      const button = document.createElement('button')
      button.disabled = !move.available || closed || Boolean(chosen)
      button.textContent = moveTitle(move, labels)
      const note = document.createElement('small')
      note.textContent = noteText(move, view.state.tick)
      button.append(note)
      button.onclick = () => choose({ order: move.order, title: moveTitle(move, labels) })
      list.append(button)
    }
    if (ship.moves.length === 0) {
      const idle = document.createElement('p')
      idle.className = 'muted'
      idle.textContent = '忙碌中，本刻不能接令。'
      list.append(idle)
    }
    box.append(list)
    return box
  })

  const handover = document.createElement('article')
  handover.className = 'ship-box handover-box'
  handover.append(Object.assign(document.createElement('h3'), { textContent: '两船联动' }))
  const handoverBtn = document.createElement('button')
  handoverBtn.textContent = fleetOrderNames.handover
  handoverBtn.disabled = !view.options.handover.available || closed
  handoverBtn.append(Object.assign(document.createElement('small'),
    { textContent: view.options.handover.available ? '双方各占一刻，结束换负责船' : view.options.handover.message }))
  handoverBtn.onclick = () => {
    clearAll()
    for (const order of view.options.handover.orders) {
      choose({ order, title: fleetOrderNames.handover }, true)
    }
  }
  handover.append(handoverBtn)

  const controls = document.createElement('div')
  controls.className = 'commit-row'
  const advance = document.createElement('button')
  advance.className = 'primary'
  advance.textContent = pending.length ? '按本组推进一刻' : '空闲船等待，推进一刻'
  advance.disabled = !view.options.advance.available || closed
  advance.append(Object.assign(document.createElement('small'),
    { textContent: view.options.advance.available
      ? `第 ${view.state.tick} 刻 → 第 ${view.state.tick + 1} 刻（非法整组不生效，可原刻重下）`
      : view.options.advance.message }))
  advance.onclick = commit
  const clear = document.createElement('button')
  clear.textContent = '清空待发指令'
  clear.disabled = pending.length === 0
  clear.onclick = clearAll
  controls.append(advance, clear)
  handover.append(controls)

  container.replaceChildren(...sections, handover)
}
