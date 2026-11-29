import { test } from 'node:test'
import assert from 'node:assert/strict'
import { outerReach as course } from '../server/course/outer-reach.mjs'
import { classifyLanes } from '../server/patrol/lane-scope.mjs'
import { planPatrol } from '../server/patrol/planner.mjs'
import { rectanglePolygon } from '../server/patrol/geometry.mjs'
import { notchPolygon } from './geometry.test.mjs'

// 题目初始条件：第 3 刻在芦脊、余 6 格，要求到石脊且至少留 4 格
const base = { at: 'reed', tick: 3, power: 6, target: 'skerry', minPower: 4 }

test('凹口圈：横向航道穿出边界，建议经西塘在第 8 刻余 4 格抵达', () => {
  const scope = classifyLanes(course, notchPolygon)
  const crossing = scope.find(lane => lane.id === 'crossing')
  const west = scope.find(lane => lane.id === 'west')
  const creek = scope.find(lane => lane.id === 'creek')
  assert.equal(crossing.inside, false)
  assert.equal(west.inside, true)
  assert.equal(creek.inside, true)

  const result = planPatrol(course, scope, { ...base, latestTick: 8 })
  assert.equal(result.feasible, true)
  assert.equal(result.arriveTick, 8)
  assert.equal(result.arrivePower, 4)
  // 行动板可逐条执行，且不含穿出凹口的横向航道
  const lanes = result.actions.filter(a => a.kind === 'sail').map(a => a.lane)
  assert.deepEqual(lanes, ['west', 'creek'])
  assert.ok(result.actions.some(a => a.kind === 'wait'))
  // 末条指令执行后恰为第 8 刻、余 4 格、位于石脊
  const last = result.board.at(-1).after
  assert.deepEqual(last, { tick: 8, at: 'skerry', power: 4 })
})

test('凹口圈时限改为第 7 刻：无解并给出提示', () => {
  const scope = classifyLanes(course, notchPolygon)
  const result = planPatrol(course, scope, { ...base, latestTick: 7 })
  assert.equal(result.feasible, false)
  assert.match(result.message, /圈内无法按要求/)
  assert.deepEqual(result.actions, [])
})

test('矩形圈恢复第 8 刻时限：等一刻再走横向航道，第 5 刻余 4 格到站', () => {
  const rect = rectanglePolygon(10, 24, 45, 70)
  const scope = classifyLanes(course, rect)
  assert.equal(scope.find(lane => lane.id === 'crossing').inside, true)

  const result = planPatrol(course, scope, { ...base, latestTick: 8 })
  assert.equal(result.feasible, true)
  assert.equal(result.arriveTick, 5)
  assert.equal(result.arrivePower, 4)
  // 先等一刻，再走横向航道
  assert.deepEqual(result.actions, [{ kind: 'wait' }, { kind: 'sail', lane: 'crossing' }])
  const last = result.board.at(-1).after
  assert.deepEqual(last, { tick: 5, at: 'skerry', power: 4 })
})

test('同刻到达时取余电最多者（更早潮刻优先于余电）', () => {
  const rect = rectanglePolygon(10, 24, 45, 70)
  const scope = classifyLanes(course, rect)
  const result = planPatrol(course, scope, { ...base, latestTick: 8 })
  // 最早到站是第 5 刻；即便等到第 6 刻顺流更省电，也仍应取第 5 刻方案
  assert.equal(result.arriveTick, 5)
})

test('规划只产生航行与等待两类指令', () => {
  const scope = classifyLanes(course, notchPolygon)
  const result = planPatrol(course, scope, { ...base, latestTick: 8 })
  for (const action of result.actions) {
    assert.ok(['sail', 'wait'].includes(action.kind))
  }
})
