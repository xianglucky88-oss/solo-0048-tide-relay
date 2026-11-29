import { test } from 'node:test'
import assert from 'node:assert/strict'
import { outerReach as course } from '../server/course/outer-reach.mjs'
import { patrolQuery } from '../server/patrol/patrol-query.mjs'
import { notchPolygon } from './geometry.test.mjs'

const base = {
  polygon: notchPolygon,
  at: 'reed', tick: 3, power: 6,
  target: 'skerry', latestTick: 8, minPower: 4
}

test('查询返回圈域、航道分类与可行行动板', () => {
  const view = patrolQuery(course, base)
  assert.equal(view.result.feasible, true)
  assert.equal(view.result.arriveTick, 8)
  assert.equal(view.lanes.find(l => l.id === 'crossing').inside, false)
  assert.deepEqual(view.query.polygon, notchPolygon)
})

test('矩形圈入参得到与多边形一致的可行解', () => {
  const view = patrolQuery(course, {
    ...base, polygon: undefined,
    rectangle: { left: 10, top: 24, right: 45, bottom: 70 }
  })
  assert.equal(view.result.arriveTick, 5)
  assert.equal(view.result.arrivePower, 4)
})

test('查询是只读的：不修改航次数据对象', () => {
  const snapshot = JSON.stringify(course)
  patrolQuery(course, base)
  patrolQuery(course, { ...base, latestTick: 7 })
  assert.equal(JSON.stringify(course), snapshot)
})

test('非法入参被拒绝', () => {
  assert.throws(() => patrolQuery(course, { ...base, polygon: [[0, 0], [1, 1]] }), /至少三个顶点/)
  assert.throws(() => patrolQuery(course, { ...base, target: 'nowhere' }), /目的站/)
  assert.throws(() => patrolQuery(course, { ...base, latestTick: 2 }), /最迟到站刻/)
  assert.throws(() => patrolQuery(course, { ...base, rectangle: { left: 45, top: 70, right: 10, bottom: 24 } }), /左上与右下/)
})
