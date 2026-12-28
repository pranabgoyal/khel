import { seedGames } from '../server/seedData.js'

const guides = {
  catch: ['PYv-bASZPyE', 'One player follows the sound of friends while wearing a blindfold.'],
  gilli: ['d7nDzgs1UXg', 'A long stick flicks a small tapered wooden peg into the air.'],
  kabaddi: ['xG9fd-DRumQ', 'A lone raider tries to tag defenders and cross back over the centre line.'],
  kho: ['TaltAedkATg', 'Seated teammates face alternate directions and pass on the chase with a tap.'],
  lagori: ['oq_3DNyD1IA', 'One team rebuilds a tower of seven stones while dodging a ball.'],
  marbles: ['z2VfYy94Y1E', 'A flick of the fingers sends a glass sphere towards others in a circle.'],
  stapoo: ['fZzswQaICfM', 'Toss a marker into a chalk grid, then hop past its square on one foot.'],
  kokla: ['hHnU41fhv0M', 'Someone quietly drops a cloth behind a seated player to start a chase.'],
  pallankuzhi: ['uZuGWhBECbQ', 'Players sow counters one pit at a time along two rows of hollows.'],
  adu: ['P6faXD4jyGU', 'Three tigers hunt while a herd of goats tries to block their paths.'],
  chauka: ['FVnhALWZSBA', 'Four cowrie shells decide how pawns race towards the centre of a five-by-five grid.'],
  moksha: ['XlNchWuuJTQ', 'Ladders speed your climb, but landing on a snake sends you sliding down.']
}

export function guideFor(game) {
  const seed = seedGames.find(s => s.id === game.id && s.name === game.name)
  const guide = seed && guides[seed.image]
  if (guide) return { url: 'https://www.youtube.com/watch?v=' + guide[0], clue: guide[1] }
}

export function artKey(game) {
  return Object.hasOwn(guides, game.image) ? game.image : null
}

export function fitsGroup(game, size) {
  if (!size) return true
  const match = /^(\d+)(?:(\+)|[-–](\d+))?$/.exec(game.players?.replaceAll(' ', ''))
  if (!match) return false
  const [, min, plus, max] = match
  return size >= Number(min) && (Boolean(plus) || size <= Number(max || min))
}

function shuffle(items) {
  const copy = [...items]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    const temp = copy[i]
    copy[i] = copy[j]
    copy[j] = temp
  }
  return copy
}

export function makeQuiz(games) {
  const available = games.filter(guideFor)
  if (available.length < 2) return []
  return shuffle(available).slice(0, 5).map(game => ({
    game, clue: guideFor(game).clue,
    options: shuffle([game, ...shuffle(available.filter(g => g.id !== game.id)).slice(0, 3)])
  }))
}
