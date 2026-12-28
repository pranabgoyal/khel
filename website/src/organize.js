import { fitsGroup, guideFor } from './discovery.js'
import { playerLimit } from './play.js'

export function groupSizes(game) {
  const all = Array.from({length:playerLimit-1}, (_,i) => i+2)
  const matches = all.filter(n => fitsGroup(game,n))
  return matches.length || /^\d/.test(game.players) ? matches : all
}

export function arrange(names, count, teams, random = Math.random) {
  const players = Array.from({length:count}, (_,i) => names[i] || 'Player ' + (i+1))
  for (let i=count-1;i>0;i--) {
    const j = Math.floor(random()*(i+1))
    const other = players[j]
    players[j] = players[i]
    players[i] = other
  }
  if (!teams) return 'Turn order · ' + players.join(' → ')
  const half = Math.ceil(count/2)
  return 'Team A · ' + players.slice(0,half).join(', ') + '\nTeam B · ' + players.slice(half).join(', ')
}

export function invitation(game, count, date, minutes, venue, lineup) {
  return ['Let’s play ' + game.name + '!', date && new Date(date).toLocaleString(undefined, {weekday:'short', day:'numeric', month:'short', year:'numeric', hour:'numeric',minute:'2-digit',timeZoneName:'short'}),
    minutes + ' minutes · ' + count + ' players', venue.trim(),
    game.equipment?.length && 'Bring ' + game.equipment.join(', '), lineup, guideFor(game)?.url].filter(Boolean).join('\n')
}

function escapeText(value) {
  return value.replaceAll('\\','\\\\').replace(/\r\n?|\n/g,'\\n').replace(/[,;]/g, c => '\\'+c)
}
function stamp(date) {
  return date.toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'')
}

export function calendar(game, date, minutes, venue, message) {
  const start = new Date(date)
  const lines = ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Khel//Game night//EN','BEGIN:VEVENT',
    'UID:'+crypto.randomUUID()+'@khel.local','DTSTAMP:'+stamp(new Date()),'DTSTART:'+stamp(start),
    'DTEND:'+stamp(new Date(start.getTime()+minutes*60000)), 'SUMMARY:'+escapeText(game.name),
    'LOCATION:'+escapeText(venue),'DESCRIPTION:'+escapeText(message),'END:VEVENT','END:VCALENDAR','']
  const encoder = new TextEncoder()
  return lines.map(line => {
    let bytes = 0
    let output = ''
    for (const char of line) {
      const length = encoder.encode(char).length
      if (bytes+length > 75) { output += '\r\n '; bytes = 1 }
      output += char
      bytes += length
    }
    return output
  }).join('\r\n')
}
