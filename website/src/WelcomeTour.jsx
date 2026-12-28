import { useState } from 'react'
import { ArrowLeft, ArrowRight, Compass, Gamepad2, Users, Database } from 'lucide-react'
import { Artwork, Dialog } from './Discovery.jsx'
import { seedGames } from '../server/seedData.js'
import './tour.css'

const steps = [
  {
    title: 'Welcome to Khel', label: 'Explore', icon: Compass, art: 'lagori',
    text: 'Discover India’s traditional games and the stories behind them. Pick a region on the map or open a game card for rules, equipment and a video.'
  },
  {
    title: 'Find your next game', label: 'Play', icon: Gamepad2, art: 'moksha',
    text: 'Try a mini-game or take the quiz. Playing in person? Use the Field guide to match your group and gear, print a kit, then choose Plan a game to invite friends.'
  },
  {
    title: 'Share how you play', label: 'Community', icon: Users, art: 'kokla',
    text: 'Tap a heart to save a favorite. Create a player profile to keep your scores and share a local rule or childhood memory. An admin reviews each story before it appears.'
  },
  {
    title: 'Behind the games', label: 'Project', icon: Database, art: 'pallankuzhi',
    text: 'Open Analytics to see regional patterns and log attendance. Curious how this college project works? Pipeline shows how React requests game records from the connected database through Express.'
  }
]

export default function WelcomeTour({onClose}) {
  const [index,setIndex] = useState(0)
  const {title,label,icon:Icon,art,text} = steps[index]
  const last = index === steps.length - 1
  const game = seedGames.find(g=>g.image===art)
  function advance() {
    if (last) onClose()
    else setIndex(index+1)
  }

  return <Dialog label="welcome tour" className="welcome-tour" onClose={onClose}>
    <div className="tour-scene">
      <Artwork key={art} game={game} large/>
      <span>{game.name}</span>
    </div>
    <div className="tour-copy">
      <div aria-live="polite" aria-atomic="true">
        <div className="tour-caption"><Icon size={17}/>{label}<span>{index+1} of {steps.length}</span></div>
        <div className="tour-track" aria-hidden="true">{steps.map((step,i)=>
          <i key={step.art} className={i<=index?'filled':''}/>)}</div>
        <h2>{title}</h2>
        <p>{text}</p>
      </div>
      <div className="tour-controls">
        {index>0 && <button className="tour-back" aria-label="Previous step" onClick={()=>setIndex(index-1)}><ArrowLeft size={18}/></button>}
        {!last && <button className="tour-skip" onClick={onClose}>Skip tour</button>}
        <button className="primary-button" onClick={advance}>{last?'Explore Khel':'Next'}<ArrowRight size={17}/></button>
      </div>
    </div>
  </Dialog>
}
