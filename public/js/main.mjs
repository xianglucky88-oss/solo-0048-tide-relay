import { bootSolo } from './solo-main.mjs'
import { bootFleet } from './fleet-main.mjs'
import { loadFleet } from './fleet-store.mjs'
import { loadVoyage } from './harbor-store.mjs'

const q = selector => document.querySelector(selector)
const soloView = q('#solo-view')
const fleetView = q('#fleet-view')
const modes = new Map([
  ['solo', { panel: soloView, boot: bootSolo }],
  ['relay', { panel: fleetView, boot: bootFleet }]
])
const booted = new Set()

async function switchMode(mode) {
  const entry = modes.get(mode)
  for (const [id, item] of modes) {
    item.panel.hidden = id !== mode
  }
  q('#mode-solo').disabled = mode === 'solo'
  q('#mode-relay').disabled = mode === 'relay'
  if (!booted.has(mode)) {
    booted.add(mode)
    try { await entry.boot() } catch (error) {
      const box = mode === 'relay' ? q('#fleet-message') : q('#message')
      box.textContent = error.message
    }
  }
}

q('#mode-solo').onclick = () => switchMode('solo')
q('#mode-relay').onclick = () => switchMode('relay')

const initial = loadFleet() ? 'relay' : loadVoyage() ? 'solo' : 'relay'
await switchMode(initial)
