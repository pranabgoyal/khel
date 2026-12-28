import { useState } from 'react'
import { ArrowUpRight, ArrowRight } from 'lucide-react'
import { guideFor } from './discovery.js'
import { Artwork } from './Discovery.jsx'

function archive(id, slug, title, body) {
  return { id, title, body, tag:'From the playground', source:'D’source · IIT Bombay',
    url:'https://www.dsource.in/resource/indian-games/' + slug }
}

const notes = [
  { id:1012, tag:'Game roots', title:'Why do snakes send you down?',
    body:'Indian versions of the game that became Snakes and Ladders taught lessons about choices. Virtues helped a player climb, while vices sent them sliding back. The race to the last square once carried a moral lesson.',
    source:'NCERT · The Primary Teacher', url:'https://ejournals.ncert.gov.in/index.php/tpt/article/download/1387/1322/2518#page=1' },
  { id:1003, tag:'Player spotlight', title:'Pardeep Narwal’s first thousand',
    body:'In Season 7, Pardeep Narwal became the first player to reach 1,000 raid points in Pro Kabaddi. Watch how a raider slips past defenders on the way back across the line.',
    source:'Pro Kabaddi · Raid records',url:'https://www.prokabaddi.com/features/1000-raid-points-club-pkl' },
  archive(1005,'outdoor-games/lagori','Seven stones, or eleven?', 'The name Seven Stones suggests a fixed tower. One documented version of Lagori allows seven to eleven flat stones. Try a taller stack and see how much longer the rebuild takes.'),
  archive(1011,'board-games/chauka-bara','A cousin of Ludo', 'Chauka Bara belongs to the Parcheesi family. If you know Ludo, look for familiar safe spaces. On this five-by-five board, the centre and the midpoint of each edge protect a pawn.'),
  { id:1004, tag:'Player spotlight', title:'Two captains, one World Cup',
    body:'Priyanka Ingle led the Indian women’s team and Prateek Waikar led the men’s team at the first Kho Kho World Cup in 2025. When you watch a chase, look for the moment a player hands it over to a seated teammate.',
    source:'Outlook India · India squads',url:'https://www.outlookindia.com/sports/others/kho-kho-world-cup-india-squads-announced-prateek-waikar-to-captain-men-priyanka-ingle-to-lead-women' },
  { id:1004, tag:'A modern twist', title:'What makes a Wazir different?',
    body:'In the first Ultimate Kho Kho season, one attacker could take on a special role called the Wazir. A Wazir had more freedom to chase but still had to respect the centre lane and pass the chase with a proper Kho. A power play allowed two Wazirs to attack.',
    source:'Ultimate Kho Kho · Inaugural season',url:'https://www.ultimatekhokho.com/news/what-all-to-expect-in-the-inaugural-ultimate-kho-kho-season' },
  archive(1009,'board-games/pallankuzi','A board made of earth', 'In Tamil, kuzhi means pit. Players without a carved Pallankuzhi board have dug hollows in the ground and used seeds, shells or small stones as counters.'),
  archive(1002,'outdoor-games/gilli-danda','One game, four playgrounds', 'Ask for Kitti Pul in Tamil, Danguli in Bengali, Chinni Dandu in Kannada or Viti Dandu in Marathi. The names change, but the two sticks are a clue that you are watching Gilli Danda.'),
  archive(1010,'board-games/adu-puli-attam','Can the goats win without a capture?', 'Yes. The two players have different goals. In the version documented by D’source, the tigers win by capturing five goats. The goats win by leaving the tigers with no legal move.'),
  archive(1001,'outdoor-games/aankh-micholi','Caught you! But who are you?', 'In one variation of Aankh Micholi, a catch alone does not end the turn. The blindfolded player also has to identify the person they caught.'),
  archive(1007,'outdoor-games/stapoo','Hopscotch by another name', 'A chalk grid in West Bengal might be called Kith Kith. In Maharashtra the game is also known as Chhipri. For a large group, draw extra grids so more players get a turn.'),
  archive(1008,'outdoor-games/kokla-chappaki','A song that hides a move', 'In this Punjabi circle game, the seeker sings while dropping a cloth behind someone. Keeping the song going helps hide the moment the chase is about to begin.'),
  archive(1006,'outdoor-games/marbles','Kanchey or Golli Gundu?', 'These are two names for marbles. In one version, players draw a circle about two to three feet across. Try changing the diameter and compare how far each shot has to travel.'),
  { id:1012, tag:'Regional names', title:'One board, many names',
    body:'A familiar board can travel under very different names. In parts of northern India it was called Gyan Chaupar, while in Nepal it was known as Nagapasa. Which name did you grow up with?',
    source:'NCERT · The Primary Teacher', url:'https://ejournals.ncert.gov.in/index.php/tpt/article/download/1387/1322/2518#page=1' }
]

function Note({note}) {
  return <>
    <div className="eyebrow">{note.tag}</div>
    <h3>{note.title}</h3>
    <p>{note.body}</p>
    <a href={note.url} target="_blank" rel="noreferrer">{note.source} <ArrowUpRight size={14}/></a>
  </>
}

export function GameNotes({game}) {
  if (!guideFor(game)) return null
  return notes.filter(n=>n.id===game.id).map(n=><aside className="game-note" key={n.title}><Note note={n}/></aside>)
}

export default function Stories({games,onOpen}) {
  const [index,setIndex] = useState(0)
  const available = notes.filter(n=>games.some(g=>g.id===n.id && guideFor(g)))
  if (!available.length) return null
  const note = available[index%available.length]
  const game = games.find(g=>g.id===note.id)
  return <section className="field-notes" aria-label="Stories from the games">
    <Artwork game={game} large/>
    <div>
      <div aria-live="polite"><Note note={note}/></div>
      <div className="plan-actions">
        <button className="primary-button" onClick={()=>onOpen(game)}>Explore {game.name}</button>
        {available.length>1 && <button className="outline-button" onClick={()=>setIndex(index+1)} aria-label="Next story">Next story · {index%available.length+1}/{available.length} <ArrowRight size={16}/></button>}
      </div>
    </div>
  </section>
}
