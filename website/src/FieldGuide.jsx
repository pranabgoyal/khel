import {QRCodeSVG} from 'qrcode.react'
import {useState} from 'react'
import {ArrowRight,Printer} from 'lucide-react'
import {Artwork,Dialog} from './Discovery.jsx'
import {guideFor,fitsGroup} from './discovery.js'
import {playerLimit,jumps} from './play.js'

const events=[
  ['Late 1800s',1012,'A board with a lesson','Two late nineteenth-century accounts from Aurangabad and Saharanpur refer to Gyan Chaupar. The board used climbs and falls to teach moral lessons. These records document play, not an invention date.','NCERT','https://ejournals.ncert.gov.in/index.php/tpt/article/download/1387/1322/2518#page=1'],
  ['1990',1003,'Kabaddi takes the Asian Games stage','Beijing hosted kabaddi as a medal sport. The international stage gave fans a new way to follow a game familiar from community grounds.','Pro Kabaddi','https://www.prokabaddi.com/news/1228-haaryana-the-hub-of-kabaddi'],
  ['2014',1003,'The professional league begins','Pro Kabaddi launched in India. Follow a single raider in a modern match and notice how much of the game happens in the last steps before crossing back.','Pro Kabaddi','https://www.prokabaddi.com/about-prokabaddi'],
  ['2019',1002,'The schoolyard becomes a meeting place','CBSE’s Fit India School Week invited students, families and staff to compete in regional games. Its suggested list paired Gujarat with Gilli Danda and Jalso.','CBSE · Circular 71/2019','https://cbseacademic.nic.in/web_material/Circulars/2019/71_Circular_2019.pdf'],
  ['2022',1004,'A league final in Pune','Odisha Juggernauts beat Telugu Yoddhas in the first Ultimate Kho Kho final. The league also introduced the Wazir role to the chase.','Ultimate Kho Kho','https://www.ultimatekhokho.com/news/a-glance-at-the-season-award-winners-of-ultimate-kho-kho-season-1'],
  ['2025',1004,'India wins both World Cup titles','India won the men’s and women’s events at the first Kho Kho World Cup. Both finals were played against Nepal.','Akashvani','https://newsonair.gov.in/kho-kho-world-cup-indian-mens-womens-teams-storm-into-final/']
]

function Timeline({games,onOpen}) {
  const [index,setIndex]=useState(0)
  const milestones=events.filter(e=>games.some(g=>g.id===e[1] && guideFor(g)))
  if (!milestones.length) return null
  const [date,id,title,body,source,url]=milestones[index] || milestones[0]
  const game=games.find(g=>g.id===id)
  return <section className="history">
    <div className="eyebrow">History timeline</div>
    <h2>From the courtyard to the world stage</h2>
    <div className="years">{milestones.map(([year],i)=><button aria-pressed={year===date} key={year} onClick={()=>setIndex(i)}>{year}</button>)}</div>
    <article aria-live="polite">
      <Artwork game={game} large/>
      <div><div className="eyebrow">{date} · {game.name}</div>
        <h3>{title}</h3><p>{body}</p>
        <a target="_blank" rel="noreferrer" href={url}>Read the source · {source} ↗</a>
        <button className="text-button" onClick={()=>onOpen(game)}>Discover {game.name}<ArrowRight size={16}/></button>
      </div>
    </article>
  </section>
}

export function FieldGuide({games,onOpen,member,onAccount,onKit}) {
  const [size,setSize]=useState('4')
  const [setting,setSetting]=useState('')
  const [gear,setGear]=useState('')
  const environment=setting || member.user?.preference || 'Any'
  const matched=games.filter(game=>fitsGroup(game,size) &&
    (environment==='Any'||environment===game.type||game.type==='Both'&&environment!=='Both') &&
    (!gear.trim() || game.equipment?.some(e=>e.toLowerCase().includes(gear.trim().toLowerCase()))))
  return <main className="field-guide">
    <div className="eyebrow">Field guide · Play together</div>
    <h1>What can we play?</h1>
    <p>Choose your group size and setting. Enter an item you have to find games that use it. Check the full kit before heading out.</p>
    <div className="finder">
      <label>Players<select value={size} onChange={e=>setSize(e.target.value)}>
        {Array.from({length:playerLimit-1},(_,i)=><option key={i}>{i+2}</option>)}</select></label>
      <label>Setting<select value={environment} onChange={e=>setSetting(e.target.value)}>
        {['Any','Outdoor','Indoor','Both'].map(s=><option key={s}>{s}</option>)}</select></label>
      <label>Equipment keyword<input placeholder="e.g. ball" value={gear} maxLength={80} onChange={e=>setGear(e.target.value)}/></label>
    </div>
    <p role="status">{matched.length} matches · Only games with recorded player counts appear here.</p>
    {!matched.length && <p>Try a different group size or clear the equipment keyword.</p>}
    <div className="recommendations">{matched.map(g=><article key={g.id}><Artwork game={g}/>
      <div><h3>{g.name}</h3><small>{g.type} · {g.players} players</small><p>{g.equipment?.join(' · ')||'Equipment not listed'}</p>
        <button className="text-button" onClick={()=>onOpen(g)}>How to play <ArrowRight size={16}/></button>
      </div></article>)}</div>
    <Timeline games={games} onOpen={onOpen}/>
    <section className="library">
      <div className="eyebrow">For teachers and families</div>
      <h2>Print a game kit</h2>
      <p>Each kit includes a session sheet. Open a game to share your local rules and see approved community stories.</p>
      {games.map(g=><div key={g.id}>
        <button className="text-button" onClick={()=>onOpen(g)}>{g.name}</button>
        <button className="text-button" aria-label={'Print '+g.name} onClick={()=>onKit(g)}><Printer size={16}/>Kit</button>
      </div>)}
      <button className="primary-button" onClick={onAccount}>{member.user?'My contributions':'Join the community'}</button>
    </section>
  </main>
}

function PracticeBoard({game}) {
  if (!guideFor(game)) return null
  if(game.id===1009) return <><h3>Practice board · 2 rows of 7 pits</h3>
    <div className="paper pits-paper">{Array.from({length:14},(_,i)=><b key={i}/>)}</div></>
  if(game.id===1011) return <><h3>Practice board · crosses mark safe squares</h3>
    <div className="paper squares">{Array.from({length:25},(_,i)=><b key={i}>{[2,10,12,14,22].includes(i)?'×':''}</b>)}</div></>
  if(game.id===1012) return <><h3>Race to 100 · practice board</h3><p>Start before 1. Roll one die. Follow the arrows to their numbered destinations. Land exactly on 100 to win.</p>
    <div className="paper hundred">{Array.from({length:100},(_,i)=>{
      const n=i%20<10?100-i:100-i+2*(i%10)-9
      return <b key={n}>{n}{jumps[n]&&<small>{jumps[n]>n?'↑':'↓'}{jumps[n]}</small>}</b>
    })}</div></>
  return null
}

export function Kit({game,onClose}) {
  return <Dialog label="kit" className="kit-sheet" onClose={onClose}>
    <button className="primary-button export-kit" onClick={()=>window.print()}><Printer size={17}/>Print or save PDF</button>
    <div className="eyebrow">Khel · Field notes</div>
    <h2>{game.name}</h2>
    <p>{game.native} · {game.type} · Players {game.players || 'not listed'}</p>
    <p>{game.description}</p>
    <h3>Pack before playing</h3>
    {game.equipment?.length ? game.equipment.map(e=><div key={e}>□ {e}</div>):'Check equipment with your group.'}
    {game.rules?.map(r=><section key={r.ruleset_id}><h3>{r.ruleset_name}</h3><p>{r.setup_instructions}</p>
      <p><strong>Winning condition </strong>{r.winning_condition}</p></section>)}
    {!game.rules?.length && <p>Detailed rules are unavailable in this catalog. Agree on scoring before play.</p>}
    {guideFor(game) && <div className="kit-video"><QRCodeSVG value={guideFor(game).url} size={104} marginSize={4} level="M" title={'Video for '+game.name}/>
      <p>Scan to watch · {game.name}<br/>{guideFor(game).url}</p></div>}
    {game.sources?.[0] && <p>Reference · {game.sources[0].title} {game.sources[0].source_url}</p>}
    <section className="record-sheet"><h3>Session sheet</h3><p>Date __________________ Venue __________________</p>
      <table><thead><tr>{['Player or team','Round 1','Round 2','Round 3','Total'].map(t=><th key={t}>{t}</th>)}</tr></thead>
      <tbody>{[1,2,3,4].map(i=><tr key={i}><td/><td/><td/><td/><td/></tr>)}</tbody></table>
    </section>
    <section className="board-page"><PracticeBoard game={game}/></section>
  </Dialog>
}
