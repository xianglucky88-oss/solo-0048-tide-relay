import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  pointInPolygon, segmentInside, rectanglePolygon, onSegment
} from '../server/patrol/geometry.mjs'

// 题目给出的凹口圈（顺序顶点）
export const notchPolygon = [
  [10, 70], [10, 60], [28, 24], [36, 24], [36, 32], [22, 59], [44, 59], [44, 70]
]

test('点在圈内：内部、外部与边界点（贴边算在内）', () => {
  const polygon = notchPolygon
  assert.equal(pointInPolygon(polygon, { x: 20, y: 65 }), true) // 上部内部
  assert.equal(pointInPolygon(polygon, { x: 40, y: 65 }), true) // 右上部内部
  assert.equal(pointInPolygon(polygon, { x: 32, y: 28 }), true) // 腰部内（芦脊）
  assert.equal(pointInPolygon(polygon, { x: 39, y: 63 }), true) // 石脊
  assert.equal(pointInPolygon(polygon, { x: 15, y: 65 }), true) // 西塘
  assert.equal(pointInPolygon(polygon, { x: 42, y: 40 }), false) // 凹口外侧
  assert.equal(pointInPolygon(polygon, { x: 60, y: 60 }), false) // 圈外右侧
  // 边界点算在内
  assert.equal(pointInPolygon(polygon, { x: 10, y: 65 }), true) // 左边
  assert.equal(pointInPolygon(polygon, { x: 28, y: 24 }), true) // 顶点
  assert.equal(pointInPolygon(polygon, { x: 22, y: 59 }), true) // 凹口顶点
})

test('直线航道：全段在内可用，两端在内却穿出凹口则不可用', () => {
  const polygon = notchPolygon
  // 芦脊 (32,28) -> 西塘 (15,65)：全段在内
  assert.equal(segmentInside(polygon, { x: 32, y: 28 }, { x: 15, y: 65 }), true)
  // 西塘 (15,65) -> 石脊 (39,63)：全段在内
  assert.equal(segmentInside(polygon, { x: 15, y: 65 }, { x: 39, y: 63 }), true)
  // 芦脊 (32,28) -> 石脊 (39,63)：横向航道两端都在圈内，却穿出凹口
  assert.equal(segmentInside(polygon, { x: 32, y: 28 }, { x: 39, y: 63 }), false)
})

test('贴边航道算在圈内', () => {
  // 沿凹口圈顶部 y=70 的线段贴边，应视为全段在内
  assert.equal(segmentInside(notchPolygon, { x: 10, y: 70 }, { x: 44, y: 70 }), true)
  // onSegment 判定
  assert.equal(onSegment({ x: 0, y: 0 }, { x: 10, y: 10 }, { x: 5, y: 5 }), true)
  assert.equal(onSegment({ x: 0, y: 0 }, { x: 10, y: 10 }, { x: 5, y: 6 }), false)
})

test('矩形圈：横向航道全段在内', () => {
  const rect = rectanglePolygon(10, 24, 45, 70)
  assert.equal(pointInPolygon(rect, { x: 32, y: 28 }), true)
  assert.equal(pointInPolygon(rect, { x: 39, y: 63 }), true)
  // 矩形内芦脊 -> 石脊整段都在
  assert.equal(segmentInside(rect, { x: 32, y: 28 }, { x: 39, y: 63 }), true)
  // 矩形外的点
  assert.equal(pointInPolygon(rect, { x: 60, y: 40 }), false)
})

test('缩放不改变同一圈域的圈内/穿出结论', () => {
  // 模拟把整张航图放大到一个更大的画布：坐标与圈域一起按同一显示边界缩放，
  // 通过 bounds 归一化后，圈内/穿出结论必须与原始 0..100 坐标完全一致。
  const scale = 7.3
  const bounds = { minX: 0, minY: 0, maxX: 100 * scale, maxY: 100 * scale }
  const scaledPolygon = notchPolygon.map(([x, y]) => [x * scale, y * scale])
  const samples = [
    { a: [32, 28], b: [39, 63], inside: false }, // 横向航道穿出凹口
    { a: [32, 28], b: [15, 65], inside: true },
    { a: [15, 65], b: [39, 63], inside: true }
  ]
  for (const sample of samples) {
    const original = segmentInside(notchPolygon,
      { x: sample.a[0], y: sample.a[1] }, { x: sample.b[0], y: sample.b[1] })
    const zoomed = segmentInside(scaledPolygon,
      { x: sample.a[0] * scale, y: sample.a[1] * scale },
      { x: sample.b[0] * scale, y: sample.b[1] * scale }, bounds)
    assert.equal(original, sample.inside)
    assert.equal(zoomed, sample.inside)
  }
})
