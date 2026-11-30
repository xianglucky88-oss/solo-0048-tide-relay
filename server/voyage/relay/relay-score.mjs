export function relayScore(course, state) {
  const signal = course.stations.filter(station => state.lit.includes(station.id))
    .reduce((total, station) => total + station.signal, 0)
  const returned = state.status === 'returned'
  const goal = signal >= course.quota
  const leader = state.ships[state.leader]
  return {
    signal,
    goal,
    won: goal && returned,
    leader: state.leader,
    points: goal && returned
      ? signal * 20 + (course.deadline - state.tick) * 2 + leader.power
      : 0
  }
}
