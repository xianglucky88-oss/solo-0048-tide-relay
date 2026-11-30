const key = 'tide-relay:relay-v2'

export function loadFleet() {
  try { return JSON.parse(localStorage.getItem(key)) } catch { return null }
}

export function saveFleet(trace) {
  try { localStorage.setItem(key, JSON.stringify(trace)); return true } catch { return false }
}
