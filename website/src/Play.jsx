import { useState } from 'react'
import { RotateCcw, Gamepad2 } from 'lucide-react'
import { Dialog, Artwork } from './Discovery.jsx'
import { jumps, newPits, roll, sow } from './play.js'

function Moksha() {
  const [state, setState] = useState({ positions:[0,0], turn:0 })
  const winner = state.positions.indexOf(100)
  return <>
    <p>Two players share one die. Climb green ladders, slide down red snakes and land exactly on 100. The small number shows your destination.</p>
    <div className="race">
      {Array.from({length:100}, (_,i) => {
        const n = i%20 < 10 ? 100-i : 100-i+2*(i%10)-9
        return <div key={n} className={jumps[n] ? jumps[n] > n ? 'ladder' : 'snake' : ''}>
          {n}{jumps[n] && <small>{jumps[n] > n ? '↑' : '↓'}{jumps[n]}</small>}
          {state.positions.map((p,k) => p === n && <b key={k}>{k+1}</b>)}
        </div>
      })}
    </div>
    <div className="score">P1 · {state.positions[0]} <span>P2 · {state.positions[1]}</span></div>
    <p role="status">{state.message || 'Both players start off the board.'} {winner >= 0 && 'Player ' + (winner+1) + ' wins!'}</p>
    {winner < 0 && <button className="primary-button" onClick={() => setState(roll(state, 1+Math.floor(Math.random()*6)))}>Player {state.turn+1} · Roll die</button>}
  </>
}

function Pits() {
  const [state, setState] = useState(newPits)
  const { scores, pits, moves, turn, done } = state
  return <>
    <p>Two players · 14-turn practice round. Choose a pit on your row. Seeds move right along the bottom and left along the top. If the next pit after sowing is empty, capture the seeds in the pit beyond it.</p>
    <p>When either row empties or the round ends, keep the seeds on your side. Most seeds wins.</p>
    <div className="score">P2 · {scores[1]} seeds <span>←</span></div>
    <div className="pits">{[13,12,11,10,9,8,7,0,1,2,3,4,5,6].map(i =>
      <button key={i} aria-label={'Pit ' + (i+1) + ', ' + pits[i] + ' seeds'}
        disabled={done || !pits[i] || Math.floor(i/7) !== turn}
        onClick={() => setState(sow(state,i))}>{pits[i]}</button>)}</div>
    <div className="score">P1 · {scores[0]} seeds <span>→</span></div>
    <p role="status">{state.message} {done ? scores[0] === scores[1] ? 'Draw!' : 'Player ' + (scores[0] > scores[1] ? 1 : 2) + ' wins!' : 'Turn ' + (moves+1) + ' · Player ' + (turn+1)}</p>
  </>
}

function Lagori() {
  const [stones] = useState(() => {
    const bag = [1,2,3,4,5,6,7]
    return Array.from({length:7}, () => bag.splice(Math.floor(Math.random()*bag.length),1)[0])
  })
  const [count,setCount] = useState(0)
  const [misses,setMisses] = useState(0)
  const ended = count === 7 || misses === 3
  return <>
    <p>Solo rebuilding challenge. Stack seven stones from heaviest to lightest. The numbers show their weights. Three mistakes end the round.</p>
    <div className="tower">{Array.from({length:count},(_,i) => <b key={i} style={{width: 70+(7-i)*22}}>{7-i}</b>)}</div>
    <div className="stones">{stones.map(n => <button key={n} disabled={ended || n > 7-count} onClick={() =>
      n === 7-count ? setCount(count+1) : setMisses(misses+1)}>{n}</button>)}</div>
    <p role="status">{count === 7 ? 'Tower rebuilt! You win.' : misses === 3 ? 'Round over. Try again!' : count + ' / 7 stacked · ' + misses + ' / 3 mistakes'}</p>
  </>
}

const boards = {1005:Lagori, 1009:Pits, 1012:Moksha}

export function PlayShelf({ games, onPlay }) {
  if (!games.length) return null
  return <section className="play-shelf" id="play">
    <div className="eyebrow"><Gamepad2 size={20}/> Mini-games</div>
    <h2>Try a round</h2>
    <div>{games.map(game => <button key={game.id} onClick={() => onPlay(game)}>
      <Artwork game={game}/><span><strong>{game.name}</strong>{game.id === 1005 ? 'Solo · Rebuild the tower' : game.id === 1009 ? 'Two players · Sow & capture' : 'Two players · Race to 100'}</span>
    </button>)}</div>
  </section>
}

export function Play({ game, onClose, onLearn }) {
  const [round,setRound] = useState(0)
  const Board = boards[game.id]
  return <Dialog label="mini-game" className="play-dialog" onClose={onClose}>
    <div className="eyebrow">Simplified practice game</div>
    <h2>{game.name}</h2>
    <Board key={round}/>
    <div className="play-controls">
      <button onClick={() => setRound(round+1)}><RotateCcw size={15}/>Restart</button>
      <button onClick={onLearn}>View game details</button>
    </div>
  </Dialog>
}
