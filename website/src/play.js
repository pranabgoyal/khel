import { guideFor } from './discovery.js'

export const playerLimit = 24
export function playable(game) {
  return [1005, 1009, 1012].includes(game.id) && Boolean(guideFor(game))
}

export function places(game) {
  return (game.regions ?? (game.region || '').split('·')).map(s =>
    s.replace(/\s*\(source-era region\)$/i, '').trim()).filter(Boolean)
}

export const jumps = { 3:22, 8:30, 20:41, 28:76, 36:57, 50:67, 71:92, 80:99,
  17:7, 44:24, 55:34, 62:19, 88:52, 95:75, 98:78 }

export function roll(state, die) {
  const { positions, turn } = state
  if (positions.includes(100)) return state
  const next = positions[turn] + die
  const end = next > 100 ? positions[turn] : jumps[next] || next
  const note = next > 100 ? 'Too far. Stay put.' : jumps[next]
    ? (end > next ? 'Ladder' : 'Snake') + ' from ' + next + ' to ' + end + '.' : 'Reached ' + end + '.'
  return { positions: positions.map((pos,i) => i === turn ? end : pos), turn: 1-turn,
    message: 'Player ' + (turn+1) + ' rolled ' + die + '. ' + note }
}

export function newPits() {
  return { pits: Array(14).fill(6), scores:[0,0], turn:0, moves:0 }
}

// Short practice variant. Indices wrap around both rows in sowing order.
export function sow(state, index) {
  const { turn, moves } = state
  const pits = [...state.pits]
  const scores = [...state.scores]
  if (state.done || !pits[index] || Math.floor(index / 7) !== turn) return state
  const seeds = pits[index]
  pits[index] = 0
  for (let n = 1; n <= seeds; n++) pits[(index+n)%14]++
  const gap = (index+seeds+1)%14
  const target = (gap+1)%14
  const captured = pits[gap] ? 0 : pits[target]
  scores[turn] += captured
  pits[target] -= captured
  const done = moves+1 >= 14 || !pits.slice(0,7).some(Boolean) || !pits.slice(7).some(Boolean)
  if (done) {
    pits.forEach((n,i) => { scores[Math.floor(i/7)] += n })
    pits.fill(0)
  }
  return { pits, scores, turn:1-turn, moves:moves+1, done,
    message:'Player ' + (turn+1) + ' sowed ' + seeds + ' and captured ' + captured + '.' }
}
