import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, ArrowUpRight, Check, Play, X } from 'lucide-react'
import { artKey, guideFor, makeQuiz } from './discovery.js'

export function Artwork({ game, large = false }) {
  const [failed, setFailed] = useState('')
  const key = artKey(game)
  return <div className="art illustration" style={{ '--accent': game.accent || '#2f6a54' }}>
    {key && failed !== key
      ? <img src={'/games/' + key + '.webp'} alt={game.name + ' illustration'}
          loading={large ? 'eager' : 'lazy'} onError={() => setFailed(key)}/>
      : <strong>{game.native || game.name}</strong>}
  </div>
}

export function Featured({ games, onOpen }) {
  const [position, setPosition] = useState(0)
  if (!games.length) return null
  const start = Math.max(0, games.findIndex(g => g.name === 'Lagori'))
  const index = position % games.length
  const game = games[(start + index) % games.length]
  const move = step => setPosition((index + step + games.length) % games.length)
  return <section className="featured" aria-label="Featured games">
    <button className="feature-image" onClick={() => onOpen(game)} aria-label={'Discover ' + game.name}>
      <Artwork key={game.id} game={game} large/>
      <span><ArrowUpRight size={22}/></span>
    </button>
    <div className="feature-caption">
      <div aria-live="polite"><small>Featured game · {String(index + 1).padStart(2, '0')} / {games.length}</small>
        <strong>{game.name} <span lang="und">{game.native}</span></strong></div>
      {games.length > 1 && <div className="feature-controls">
        <button aria-label="Previous game" onClick={() => move(-1)}><ArrowLeft size={19}/></button>
        <button aria-label="Next game" onClick={() => move(1)}><ArrowRight size={19}/></button>
      </div>}
    </div>
  </section>
}

export function Dialog({ label, className, onClose, children }) {
  const ref = useRef(null)
  useEffect(() => {
    const dialog = ref.current
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return <dialog ref={ref} className={'khel-dialog ' + className} aria-label={label}
    onCancel={onClose} onClick={e => {
      const r = ref.current.getBoundingClientRect()
      if (e.target === ref.current && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) onClose()
    }}>
    <button className="modal-close" aria-label={'Close ' + label} onClick={onClose}><X size={20}/></button>
    {children}
  </dialog>
}

export function VideoLink({ game }) {
  const guide = guideFor(game)
  const href = guide?.url || 'https://www.youtube.com/results?search_query=' + encodeURIComponent('how to play ' + game.name + ' traditional game')
  return <a className="watch" href={href} target="_blank" rel="noopener noreferrer">
    <Play size={15} fill="currentColor"/>{guide ? 'Watch on YouTube' : 'Find videos on YouTube'}<ArrowUpRight size={17}/>
  </a>
}

export function Checklist({ game }) {
  const [packed, setPacked] = useState([])
  const items = game.equipment || []
  if (!items.length) return null
  return <fieldset className="kit">
    <legend>Equipment <span aria-live="polite">{packed.length} / {items.length} ready</span></legend>
    {items.map(item => <label key={item}>
      <input type="checkbox" checked={packed.includes(item)}
        onChange={e => setPacked(e.target.checked ? [...packed, item] : packed.filter(i => i !== item))}/>
      <span>{item}</span>
    </label>)}
  </fieldset>
}

export function Quiz({ games, onOpen, onClose, onScore }) {
  const [rounds, setRounds] = useState(() => makeQuiz(games))
  const [answers, setAnswers] = useState([])
  const [index, setIndex] = useState(0)
  const round = rounds[index]
  const selected = answers[index]
  const score = answers.filter((id, i) => id === rounds[i].game.id).length
  const next = useRef(null)
  const prompt = useRef(null)
  useEffect(() => {
    if (selected) next.current?.focus()
    else prompt.current?.focus()
  }, [selected, index])
  return <Dialog label="quiz" className="quiz" onClose={onClose}>
    <div className="eyebrow">Guess the game · {round ? (index + 1) + ' / ' + rounds.length : 'Results'}</div>
    {round ? <>
      <progress value={index + (selected ? 1 : 0)} max={rounds.length} aria-label="Quiz progress"/>
      <h2 ref={prompt} tabIndex={-1}>{round.clue}</h2>
      <div className="choices">{round.options.map(option => {
        const correct = round.game.id === option.id
        return <button key={option.id} disabled={Boolean(selected)}
          className={selected && correct ? 'right' : selected === option.id ? 'wrong' : ''}
          onClick={() => setAnswers([...answers, option.id])}>
          {option.name}{selected && correct && <Check size={18}/>}
        </button>
      })}</div>
      <p role="status">{selected ? (selected === round.game.id ? 'Correct! ' : 'The answer is ' + round.game.name + '. ') + 'Score ' + score + ' / ' + answers.length : 'Pick one answer.'}</p>
      {selected && <button className="primary-button" ref={next} onClick={() => {
        if(index+1===rounds.length) onScore(score,rounds.length)
        setIndex(index+1)
      }}>
        {index + 1 === rounds.length ? 'See results' : 'Next clue'} <ArrowRight size={16}/>
      </button>}
    </> : <>
      <h2 ref={prompt} tabIndex={-1}>You scored {score} out of {rounds.length}</h2>
      <p>Open a game to learn how to play.</p>
      {rounds.map(({ game }, i) => <button key={game.id} className="review-game" onClick={() => onOpen(game)}>
        {answers[i] === game.id ? <Check size={16}/> : <X size={16}/>} {game.name}<ArrowUpRight size={16}/>
      </button>)}
      <button className="primary-button" onClick={() => {
        setRounds(makeQuiz(games)); setIndex(0); setAnswers([])
      }}>Play again <ArrowRight size={16}/></button>
    </>}
  </Dialog>
}
