export function relayStart(course) {
  const berth = { at: course.home, power: course.capacity, task: null }
  return {
    tick: 0,
    leader: 'A',
    lit: [],
    status: 'sailing',
    ships: {
      A: { id: 'A', name: '甲船', ...berth },
      B: { id: 'B', name: '乙船', ...berth }
    },
    log: []
  }
}
