import india from '@svg-maps/india'
import { useState } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { places } from './play.js'

export default function Atlas({ games, onOpen, browse }) {
  const [choice, setChoice] = useState('')
  const [hover, setHover] = useState('')
  const regions = new Map()
  for (const game of games) {
    for (const name of new Set(places(game))) {
      if (!regions.has(name)) regions.set(name, [])
      regions.get(name).push(game)
    }
  }
  if (!regions.size) return null
  const region = regions.has(choice) ? choice : regions.has('Karnataka') ? 'Karnataka' : regions.keys().next().value
  const matches = regions.get(region)
  const active = regions.has(hover) ? hover : region
  return <section className="atlas" id="regions">
    <div className="atlas-copy">
      <div className="eyebrow">Regional traditions</div>
      <h2>Where India plays</h2>
      <p>Pick a region on the map or in the list. Counts reflect the links recorded in this collection.</p>
      <select value={region} aria-label="Choose region" onChange={e => setChoice(e.target.value)}>
        {[...regions].sort(([a],[b]) => a.localeCompare(b)).map(([name, entries]) => <option key={name} value={name}>{name} ({entries.length})</option>)}
      </select>
      <p aria-live="polite">{region + ' · ' + matches.length + (matches.length === 1 ? ' game' : ' games')}</p>
      <div className="atlas-list">{matches.map(g => <button key={g.id} onClick={() => onOpen(g)}>{g.name}<ArrowUpRight size={16}/></button>)}</div>
      {matches.length > 0 && <button className="outline-button" onClick={() => browse(region)}>Explore {region}</button>}
    </div>
    <div className="atlas-map">
      <div className="legend"><span>{active}</span> · {regions.get(active).length} linked</div>
      <svg viewBox={india.viewBox} aria-label="India game map" role="group">
        <g aria-hidden="true" className="land">{india.locations.map(l=><path key={l.id} d={l.path}/>)}</g>
        {india.locations.filter(l => regions.has(l.name)).map(({name,path}) => <path key={name} d={path} role="button" tabIndex="0"
          aria-label={name} aria-pressed={region === name}
          className="linked"
          onPointerEnter={() => setHover(name)} onPointerLeave={() => setHover('')}
          onFocus={() => setHover(name)} onBlur={() => setHover('')}
          onClick={() => { setChoice(name); setHover('') }}
          onKeyDown={e => { if (['Enter',' '].includes(e.key)) { e.preventDefault(); setChoice(name) } }}>
          <title>{name} · {regions.get(name).length}</title>
        </path>)}
      </svg>
      <small>Green indicates linked games. Historical boundaries. Adapted from <a href="https://mapsvg.com/maps/india">MapSVG</a> via @svg-maps/india · <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a></small>
    </div>
  </section>
}
