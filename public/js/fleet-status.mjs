import { taskNames } from './fleet-labels.mjs'

export function showFleetStatus(view) {
  const { state, score, course, phase } = view
  document.querySelector('#fleet-clock').textContent = `${state.tick} / ${course.deadline} 刻 · ${phase.label}`
  document.querySelector('#fleet-power').textContent =
    Object.values(state.ships).map(ship => `${ship.name} ${ship.power}`).join(' · ')
  document.querySelector('#fleet-signal').textContent = `${score.signal} / ${course.quota}`
  const leader = state.ships[state.leader]
  const leaderTask = leader.task ? ` · ${taskNames[leader.task.kind]}` : ''
  document.querySelector('#fleet-berth').textContent =
    `${leader.name}负责 · ${course.stations.find(s => s.id === leader.at).name}${leaderTask}`
  document.querySelector('#fleet-verdict').textContent = state.status === 'sailing' ? '双船巡标进行中'
    : score.won ? `接力完成 · ${score.points} 分（取${leader.name}余电 ${leader.power}）`
      : state.status === 'expired' ? '第 18 刻负责船未在港，超时未归' : '已交班 · 信标点数未达标'
}
