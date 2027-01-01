import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import World from '../../src/world/World.jsx'
import { sceneSpots } from '../../src/game/spots.js'

// Observe only public World events. No camera or player positions are injected.
const query = new URLSearchParams(location.search)
const sceneId = query.get('room') || 'hall'
const caseId = sceneId === 'tower' ? 'letter' : query.get('case') || 'silver'
const companions = ['noel', 'ember', 'ash']
  .slice(0, Number(query.get('party') || '0'))
  .map((appearance, i) => ({ id: String(i), name: appearance, appearance, stamina: 6 }))
const fixture = (window.fixture = {
  ready: [],
  errors: [],
  moves: [],
  visits: [],
  near: [],
  steps: [],
  party: companions,
})
const events = {
  onReady: () => fixture.ready.push(performance.now()),
  onError: (error) => fixture.errors.push(error.message),
  onMoveStart: (id) => fixture.moves.push(id),
  onInspect: (id) => fixture.visits.push(id),
  onNear: (id) => fixture.near.push(id),
  onStep: (step) => fixture.steps.push(step),
}

function Field() {
  const [state, update] = useState({
    sceneId,
    caseId,
    lang: query.get('lang') || 'zh',
    appearance: 'iris',
    found: [],
    observing: false,
    paused: query.has('paused'),
    firstPerson: query.has('eye'),
    examining: false,
    companions,
  })
  fixture.set = (changes) => update((prev) => ({ ...prev, ...changes }))
  if (state.removed) return null
  const spots = sceneSpots(state.caseId, state.sceneId, state.lang)
  return <World {...state} {...events} spots={spots} />
}

createRoot(document.getElementById('root')).render(<Field />)
