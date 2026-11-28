import { config } from './config.mjs'

// 场地代号进入存档键：常设场与活动场在同一浏览器各存各的；
// 活动场改挂新入口前缀时，只要场地代号不变，存档就仍然接得上。
const key = `tide-relay:v1:${config.venue}`

export function loadVoyage() {
  try { return JSON.parse(localStorage.getItem(key)) } catch { return null }
}

export function saveVoyage(trace) {
  try { localStorage.setItem(key, JSON.stringify(trace)) } catch { return false }
  return true
}
