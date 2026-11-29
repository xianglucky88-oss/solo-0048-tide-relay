import { request } from './request.mjs'
import { drawMap } from './map.mjs'

// 题目给定的两套圈域预设
const PRESETS = {
  notch: {
    label: '凹口圈（八顶点）',
    polygon: [[10, 70], [10, 60], [28, 24], [36, 24], [36, 32], [22, 59], [44, 59], [44, 70]]
  },
  rectangle: {
    label: '矩形圈 左上(10,24) 右下(45,70)',
    rectangle: { left: 10, top: 24, right: 45, bottom: 70 }
  }
}

const q = selector => document.querySelector(selector)
let zoom = 1
let lastView = null

function payload(form) {
  const shape = form.shape.value === 'rectangle'
    ? { rectangle: PRESETS.rectangle.rectangle }
    : { polygon: PRESETS.notch.polygon }
  return {
    ...shape,
    at: form.at.value,
    tick: Number(form.tick.value),
    power: Number(form.power.value),
    target: form.target.value,
    latestTick: Number(form.latestTick.value),
    minPower: Number(form.minPower.value)
  }
}

function renderResult(container, view) {
  const { result } = view
  if (!result.feasible) {
    container.replaceChildren()
    const p = document.createElement('p')
    p.className = 'no-route'
    p.textContent = result.message
    container.append(p)
    return
  }
  const head = document.createElement('p')
  head.className = 'route-head'
  head.textContent = `建议：第 ${result.arriveTick} 刻抵达${result.targetName}，余电 ${result.arrivePower} 格`
  const list = document.createElement('ol')
  list.className = 'action-board'
  for (const [index, step] of result.board.entries()) {
    const li = document.createElement('li')
    const no = document.createElement('span')
    no.className = 'step-no'
    no.textContent = `${index + 1}.`
    const title = document.createElement('strong')
    title.textContent = step.title
    const detail = document.createElement('small')
    detail.textContent = step.detail
    li.append(no, title, detail)
    list.append(li)
  }
  container.replaceChildren(head, list)
}

function fillStationOptions(select, stations, selected) {
  select.replaceChildren(...stations.map(station => {
    const option = document.createElement('option')
    option.value = station.id
    option.textContent = station.name
    if (station.id === selected) option.selected = true
    return option
  }))
}

export function initPatrol(view) {
  lastView = view
  const form = q('#patrol-form')
  const stations = view.course.stations
  fillStationOptions(form.at, stations, 'reed')
  fillStationOptions(form.target, stations, 'skerry')

  form.querySelector('button[type=submit]').onclick = async event => {
    event.preventDefault()
    const note = q('#patrol-message')
    note.textContent = '规划中…'
    try {
      const answer = await request('patrol', payload(form))
      lastView = { ...lastView, patrol: { ...answer, zoom } }
      drawMap(q('#chart'), lastView)
      renderResult(q('#patrol-result'), answer)
      note.textContent = '查询完成，未改动当前航次与实录。'
    } catch (error) {
      note.textContent = error.message
    }
  }

  q('#zoom').oninput = event => {
    zoom = Number(event.target.value)
    q('#zoom-value').textContent = `${zoom.toFixed(1)}×`
    if (lastView?.patrol) {
      lastView = { ...lastView, patrol: { ...lastView.patrol, zoom } }
      drawMap(q('#chart'), lastView)
    }
  }
}
