import WelcomeTour from './WelcomeTour.jsx'
import {CircleUserRound} from 'lucide-react'
import {useMember} from './member.js'
import {Account,Contribution,Queue} from './Community.jsx'
import {FieldGuide,Kit} from './FieldGuide.jsx'
import Analytics from './Analytics.jsx'
import Pipeline from './Pipeline.jsx'
import { activityKey, readActivity } from './metrics.js'
import Planner from './Planner.jsx'
import Stories, { GameNotes } from './Stories.jsx'
import { groupSizes } from './organize.js'
import { lazy, Suspense } from 'react'
import { Play, PlayShelf } from './Play.jsx'
import { playable, playerLimit, places } from './play.js'
import './play.css'
import { useEffect, useMemo, useState } from 'react'
import { ArrowRight, Heart, MapPin, Menu, Search, Sparkles, Users, X, Clock3, Brain, Bookmark, Plus, Pencil, Trash2, Lock, LogOut } from 'lucide-react'
import { seedGames } from '../server/seedData.js'
import { fetchCatalog, filterGames, readSaved, storageKey } from './catalog.js'
import './styles.css'
import './admin.css'
import './discovery.css'
import './planning.css'
import './insights.css'
import './community.css'
import { Artwork, Checklist, Dialog, Featured, Quiz, VideoLink } from './Discovery.jsx'
import { fitsGroup, guideFor } from './discovery.js'

const Atlas = lazy(() => import('./Atlas.jsx'))

const emptyGame = {
  id: '', name: '', native: '', type: 'Outdoor', category: 'Children’s Game',
  players: '', region: '', accent: '#2f6a54', image: '', description: '',
  aliases: '', equipment: '', categories: ''
}

function displayCategories(game) {
  return (game.categories || [game.category]).filter(c => c && !['Outdoor Game', 'Indoor Game'].includes(c))
}

function Research({ game }) {
  return <div className="research">
    {game.origin && <p><strong>Origins</strong> {game.origin}</p>}
    {game.rules?.map(rule => <details key={rule.ruleset_id}>
      <summary>How to play · {rule.ruleset_name}</summary>
      <p>{rule.setup_instructions}</p>
      <p><strong>Winning condition</strong> {rule.winning_condition}</p>
    </details>)}
    {!!game.sources?.length && <details>
      <summary>Sources ({game.sources.length})</summary>
      <ol>{game.sources.map(source => <li key={source.source_id}>
        {/^https?:\/\//i.test(source.source_url)
          ? <a href={source.source_url} target="_blank" rel="noreferrer">{source.title}</a>
          : source.title}
      </li>)}</ol>
    </details>}
  </div>
}

export default function App() {
  const [games, setGames] = useState(seedGames)
  const [page,setPage] = useState(window.location.hash)
  const [activity,setActivity] = useState(readActivity)
  const member = useMember()
  const [account,setAccount] = useState(false)
  const [queue,setQueue] = useState(false)
  const [kit,setKit] = useState(null)
  const [played,setPlayed] = useState(null)
  const report = page === '#guide' || page === '#analytics' || page === '#pipeline'
  const [tour,setTour] = useState(!report)
  const [planning, setPlanning] = useState(null)
  const [playing, setPlaying] = useState(null)
  const [region, setRegion] = useState('')
  const available = games.filter(playable)
  const [size, setSize] = useState('')
  const [quiz, setQuiz] = useState(false)
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('All Games')
  const [selected, setSelected] = useState(null)
  const [guestSaved, setSaved] = useState(readSaved)
  const saved = member.user?.saved || guestSaved
  const [savedOnly, setSavedOnly] = useState(false)
  const [offline, setOffline] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [adminOpen, setAdminOpen] = useState(false)
  const [authenticated, setAuthenticated] = useState(false)
  const [loginOpen, setLoginOpen] = useState(false)
  const [password, setPassword] = useState('')
  const [editor, setEditor] = useState(null)
  const [form, setForm] = useState(emptyGame)
  const [loading, setLoading] = useState(true)
  const [readOnly, setReadOnly] = useState(false)
  const [source, setSource] = useState('')
  const [pending, setPending] = useState(false)
  const [problem, setProblem] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    function changePage() {
      setTour(false)
      setPage(window.location.hash)
      setQueue(false)
      setAccount(false)
      setKit(null)
      setMenuOpen(false)
      setLoginOpen(false)
      setPassword('')
      setAdminOpen(false)
      setSelected(null)
      setPlaying(null)
      setPlanning(null)
      setQuiz(false)
      window.scrollTo({top:0,behavior:'instant'})
    }
    window.addEventListener('hashchange',changePage)
    return () => window.removeEventListener('hashchange',changePage)
  }, [])
  function saveActivity(value) {
    setActivity(value)
    try { localStorage.setItem(activityKey, JSON.stringify(value)) }
    catch { setNotice('Activity will only last until you reload.') }
  }
  function openGame(game) {
    member.setError('')
    saveActivity({...activity, views:{...activity.views,[game.id]:(activity.views[game.id] || 0)+1}})
    setSelected(game)
  }
  function loadGames(signal) {
    return fetchCatalog(seedGames, signal).then(result => {
      if (signal?.aborted) return
      setGames(result.games)
      setSource(result.source || '')
      setSelected(current => result.games.find(game => game.id === current?.id) || null)
      setReadOnly(Boolean(result.readOnly))
      setOffline(result.offline)
      setLoading(false)
      return result
    })
  }

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    loadGames(signal)
    fetch('/api/auth/status', { signal })
      .then(response => response.ok && response.json())
      .then(data => { if (!signal.aborted) setAuthenticated(Boolean(data.authenticated)) })
      .catch(() => { if (!signal.aborted) setAuthenticated(false) })
    return () => controller.abort()
  }, [])

  // Keep the bundled catalogue usable while a sleeping host starts. A manual
  // refresh cancels the background read so old responses cannot replace edits.
  useEffect(() => {
    if (!offline || loading) return
    const controller=new AbortController()
    let remaining=10
    let timer
    async function retryRead() {
      const result=await loadGames(controller.signal)
      if (result?.offline && --remaining>0) timer=setTimeout(retryRead,6000)
    }
    timer=setTimeout(retryRead,4000)
    return ()=>{clearTimeout(timer);controller.abort()}
  }, [offline,loading])

  function refreshGames() {
    setLoading(true)
    return loadGames()
  }

  const categories = [...new Set(['All Games', 'Outdoor', 'Indoor', ...games.flatMap(displayCategories)])]
  const filtered = useMemo(() => filterGames(games, query, category, savedOnly ? saved : null).filter(g => fitsGroup(g, size) && (!region || places(g).includes(region))),
    [games, query, category, savedOnly, saved, size, region])
  const savedCount = games.filter(game => saved.includes(game.id)).length
  const canEdit = !offline && !loading && !readOnly

  function browse(term = '', onlySaved = false, place = '') {
    setRegion(place)
    setSize('')
    setQuery(term)
    setCategory('All Games')
    setSavedOnly(onlySaved)
    setMenuOpen(false)
    document.getElementById('collection')?.scrollIntoView({ behavior: 'smooth' })
  }

  async function toggleSaved(id) {
    if (member.user) {
      if (member.busy) return
      if (!await member.send('favorites/'+id,'PUT',{saved:!saved.includes(id)})) setNotice('Could not sync favorites. Check your player account.')
      else setGames(current=>current.map(g=>g.id===id && g.popularity ? {...g,popularity:{...g.popularity,favorites:Math.max(0,g.popularity.favorites+(saved.includes(id)?-1:1))}}:g))
      return
    }
    const next = saved.includes(id) ? saved.filter(value => value !== id) : [...saved, id]
    setSaved(next)
    try {
      localStorage.setItem(storageKey, JSON.stringify(next))
    } catch {
      setNotice('Bookmarks are available only until you reload this page.')
    }
  }

  async function request(path, method, body, success) {
    if (pending) return
    setPending(true)
    setProblem('')
    try {
      const response = await fetch(path, {
        method, credentials: 'include', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      })
      if (!response.ok) {
        const data = await response.json().catch(() => ({}))
        if (response.status === 401 && path.startsWith('/api/games')) {
          setAuthenticated(false)
          setAdminOpen(false)
          setLoginOpen(true)
          setProblem('Session expired. Sign in again to resume.')
        } else setProblem(data.error || 'Request failed. Please try again.')
        return
      }
      await success()
    } catch {
      setProblem('Connection interrupted. Check the collection before retrying.')
    } finally {
      setPending(false)
    }
  }

  function dismissLogin() {
    if (pending) return
    setPassword('')
    setProblem('')
    setLoginOpen(false)
  }

  function login(event) {
    event.preventDefault()
    setPassword('')
    request('/api/auth/login', 'POST', { password }, () => {
      setAuthenticated(true)
      setLoginOpen(false)
      setPassword('')
      setAdminOpen(true)
    })
  }

  function logout() {
    request('/api/auth/logout', 'POST', undefined, () => {
      setAuthenticated(false)
      setAdminOpen(false)
      setEditor(null)
      setForm(emptyGame)
    })
  }

  function openEditor(game = null) {
    setProblem('')
    if (game) {
      setEditor(game)
      setForm({
        id: game.id, name: game.name || '', native: game.native || '', type: game.type || 'Outdoor',
        category: game.category || 'Children’s Game', players: game.players || '', region: game.region || '',
        accent: game.accent || '#2f6a54', image: game.image || '', description: game.description || '',
        categories: (game.categories || []).filter(c => c !== game.category).join(', '),
        aliases: (game.aliases || []).join(', '), equipment: (game.equipment || []).join(', ')
      })
    } else {
      setEditor(null)
      setForm({ ...emptyGame, id: null, category: source === 'PostgreSQL' ? "Children's Game" : emptyGame.category })
    }
  }

  async function saveGame(event) {
    event.preventDefault()
    const payload = {
      ...form,
      id: editor?.id,
      categories: [...new Set([form.category.trim(), ...form.categories.split(',').map(s => s.trim()).filter(Boolean)])],
      aliases: form.aliases.split(',').map(value => value.trim()).filter(Boolean),
      equipment: form.equipment.split(',').map(value => value.trim()).filter(Boolean)
    }
    await request(editor ? '/api/games/' + editor.id : '/api/games', editor ? 'PUT' : 'POST', payload, async () => {
      setNotice(editor ? 'Game updated.' : 'Game created.')
      setEditor(null)
      setForm(emptyGame)
      await refreshGames()
    })
  }

  function deleteGame(game) {
    if (!window.confirm('Delete ' + game.name + ' and all related records, including rules, reviews and favorites?')) return
    request('/api/games/' + game.id, 'DELETE', undefined, async () => {
      setNotice('Game deleted.')
      if (editor?.id === game.id) {
        setEditor(null)
        setForm(emptyGame)
      }
      if (member.user) await member.send('me','GET')
      else if (saved.includes(game.id)) await toggleSaved(game.id)
      await refreshGames()
    })
  }

  const sourceLabel = loading ? 'Connecting…' : offline ? 'Bundled archive' : source
  return (
    <div className="site-shell">
      <header className="nav">
        <button className="brand" onClick={() => { if (report) window.location.hash = ''; setRegion(''); setSize(''); setSavedOnly(false); setCategory('All Games'); setQuery(''); window.scrollTo({ top: 0, behavior: 'smooth' }) }}>
          <span className="brand-mark">K</span><span>khel<span>.</span></span>
        </button>
        <nav className={menuOpen ? 'nav-links open' : 'nav-links'}>
          {report ? <a href="#home">Back to Khel</a> : <>
          <button onClick={() => browse()}>Explore</button>
          {available.length > 0 && <button onClick={() => { setMenuOpen(false); document.getElementById('play')?.scrollIntoView() }}>Play</button>}
          {games.some(g => g.region?.trim() || g.regions?.length) && <button onClick={() => { setMenuOpen(false); document.getElementById('regions')?.scrollIntoView({ behavior: 'smooth' }) }}>Regions</button>}
          <button onClick={() => { setMenuOpen(false); document.getElementById('story')?.scrollIntoView({ behavior: 'smooth' }) }}>Our story</button>
          </>}
          <a href="#guide" aria-current={page==='#guide'?'page':undefined}>Field guide</a>
          <a href="#analytics" aria-current={page==='#analytics'?'page':undefined}>Analytics</a>
          <a href="#pipeline" aria-current={page==='#pipeline'?'page':undefined}>Pipeline</a>
        </nav>
        <div className="nav-actions">
          {!report && <><button className="icon-button" onClick={() => document.querySelector('.search-box input')?.focus()} aria-label="Search"><Search size={18}/></button>
          <button className="saved-button" aria-label="Saved games" aria-pressed={savedOnly} onClick={() => browse('', !savedOnly)}><Bookmark size={17} fill={savedOnly ? 'currentColor' : 'none'}/><span>{savedCount}</span></button>
          <button disabled={!canEdit} title={readOnly ? 'Read-only database' : 'Admin'} className="admin-nav-button" onClick={() => authenticated ? setAdminOpen(true) : setLoginOpen(true)} aria-label="Admin"><Lock size={16}/></button></>}
          <button className="icon-button player-account" aria-label="Player account" aria-pressed={Boolean(member.user)} onClick={()=>{
            setMenuOpen(false);member.setError('');setAccount(true)
            if(member.user)member.send('me','GET')
          }}><CircleUserRound size={20}/></button>
          <button className="menu-button" onClick={() => setMenuOpen(!menuOpen)} aria-label="Menu">{menuOpen ? <X/> : <Menu/>}</button>
        </div>
      </header>

      {notice && <div role="status" className="notice"><span>{notice}</span><button onClick={() => setNotice('')}><X size={14}/></button></div>}

      {page === '#guide' ? <FieldGuide games={games} member={member} onOpen={openGame} onKit={setKit} onAccount={()=>setAccount(true)}/> :
       page === '#analytics' ? <Analytics games={games} source={sourceLabel} activity={activity} save={saveActivity}/> :
       page === '#pipeline' ? <Pipeline games={games} source={sourceLabel}/> : <main>
        <section className="hero">
          <div className="hero-copy">
            <div className="eyebrow"><Sparkles size={14}/> A living archive of play <button className="tour-replay" onClick={()=>setTour(true)}>Take a tour</button></div>
            <h1>Every game holds<br/><em>a piece of India.</em></h1>
            <p>Find a game for your group, watch it in action and learn the rules behind India’s favourite pastimes.</p>
            <div className="hero-actions">
              <button className="primary-button" onClick={() => document.getElementById('collection')?.scrollIntoView({ behavior: 'smooth' })}>Explore the games <ArrowRight size={18}/></button>
              {games.filter(guideFor).length >= 2 && <button className="text-button quiz-launch" onClick={() => setQuiz(true)}><Brain size={20}/>Play the quiz</button>}
            </div>
          </div>
          <Featured key={String(offline)} games={games} onOpen={openGame}/>
        </section>

        <section className="marquee"><div><span>{games.length} games</span><i/><span>{loading ? 'Connecting…' : offline ? 'Bundled collection' : source + (readOnly ? ' · read only' : ' collection')}</span><i/><span>Regional names</span><i/><span>Traditional games</span></div></section>

        <section className="collection" id="collection">
          {offline && <p role="status">Live database unavailable. Browsing the read-only archive. <button className="outline-button" disabled={loading} onClick={refreshGames}>Retry</button></p>}
          <div className="section-heading">
            <div><div className="eyebrow">The collection</div><h2>{savedOnly ? 'Saved games' : 'Choose your game'}</h2></div>
            <div className="discovery-tools">
              <label className="size-filter"><Users size={17}/> Players
                <select value={size} onChange={event => setSize(event.target.value)}>
                  <option value="">Any</option>
                  {Array.from({length:playerLimit-1}, (_,i) => <option key={i} value={i+2}>{i+2}</option>)}
                </select>
              </label>
              <div className="search-box"><Search size={18}/><input maxLength={100} aria-label="Search games" value={region || query} onChange={event => { setRegion(''); setQuery(event.target.value) }} placeholder="Search name, region or alias…"/><button aria-label="Clear search" onClick={() => { setRegion(''); setQuery('') }} className={region || query ? 'visible' : ''}><X size={16}/></button></div></div>
          </div>
          <div className="filters">{categories.map(item => <button key={item} className={category === item ? 'active' : ''} onClick={() => setCategory(item)}>{item}</button>)}</div>
          <div className="results-meta"><span aria-live="polite">{loading ? 'Loading archive…' : `${filtered.length} ${filtered.length === 1 ? 'game' : 'games'} found`}</span>{(region || size || query || savedOnly || category !== 'All Games') && <button onClick={() => browse()}>Clear filters</button>}</div>
          {region && <p className="group-note">Linked to {region}</p>}
          {size && <p className="group-note">Group size 2–24. Showing games for {size} players. Games without a recorded player count are hidden.</p>}
          {!loading && !filtered.length && <p role="status">{!games.length ? 'The collection is empty.' : savedOnly && !savedCount ? 'Tap the heart on a game to save it here.' : 'No matches. Try another search or clear the filters.'}</p>}
          <div className="game-grid">
            {filtered.map((game, index) => (
              <article className="game-card" key={game.id || game._id} onClick={() => openGame(game)}>
                <div className="card-art-wrap"><Artwork key={String(offline)} game={game}/><button className={saved.includes(game.id) ? 'heart saved' : 'heart'} onClick={event => { event.stopPropagation(); toggleSaved(game.id) }} aria-label={`Save ${game.name}`} aria-pressed={saved.includes(game.id)}><Heart size={18} fill={saved.includes(game.id) ? 'currentColor' : 'none'}/></button><span className="game-number">{String(index + 1).padStart(2, '0')}</span></div>
                <div className="card-content"><div className="card-tags"><span>{game.category}</span><span>{game.type}</span>{game.players && game.players !== 'Not specified' && <span className="count"><Users size={12}/> {game.players}</span>}</div><h3>{game.name}</h3><p>{game.description}</p><div className="card-footer"><span><MapPin size={14}/>{game.region?.split(' · ')[0] || 'Region not listed'}</span><button aria-label={`Open ${game.name}`}><ArrowRight size={17}/></button></div></div>
              </article>
            ))}
          </div>
        </section>

        <PlayShelf games={available} onPlay={setPlaying}/>
        <Stories games={games} onOpen={openGame}/>
        <Suspense fallback={<section id="regions">Loading map…</section>}>
          <Atlas games={games} onOpen={openGame} browse={place => browse(place, false, place)}/>
        </Suspense>

        <section className="story" id="story"><div className="story-art"><div className="story-ring ring-a"/><div className="story-ring ring-b"/><span>खेल</span><small>play is culture</small></div><div className="story-copy"><div className="eyebrow">Why we gather</div><h2>A record of simple joys.</h2><p>Before screens and schedules, play was a shared language. It was improvised in courtyards and streets, carried across villages and remembered through names.</p><p>The archive brings traditional games together so they can be found, played and passed on again.</p></div></section>
      </main>}

      <footer><button className="brand footer-brand" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}><span className="brand-mark">K</span><span>khel<span>.</span></span></button><p>India’s living games, thoughtfully archived.</p></footer>

      {tour && !report && <WelcomeTour onClose={()=>setTour(false)}/>}
      {account && <Account games={games} member={member} onClose={()=>setAccount(false)} onOpen={game=>{setAccount(false);openGame(game)}}/>}
      {queue && <Queue member={member} onClose={()=>setQueue(false)}/>}
      {kit && <Kit game={kit} onClose={()=>setKit(null)}/>}
      {planning && <Planner game={planning} onClose={() => { setSelected(planning); setPlanning(null) }}/>}
      {playing && <Play game={playing} onClose={() => setPlaying(null)} onLearn={() => { setSelected(playing); setPlaying(null) }}/>}
      {quiz && <Quiz games={games} onScore={async(score,total)=>{
        if(member.user && !await member.send('activity','POST',{score,total})) setNotice('Quiz result was not saved.')
      }} onClose={() => setQuiz(false)} onOpen={game => { setQuiz(false); openGame(game) }}/>}
      {selected && <Dialog label="game" className="game-modal" onClose={() => {setPlayed(null); setSelected(null)}}>
        <div className="modal-art">
          <Artwork game={selected} large/>
          <VideoLink game={selected}/>
          {groupSizes(selected).length > 0 && <button className="outline-button" onClick={() => { setPlanning(selected); setSelected(null) }}>Plan a game</button>}
          {playable(selected) && <button className="primary-button" onClick={() => { setPlaying(selected); setSelected(null) }}>Play mini-game</button>}
          {authenticated && canEdit && <button className="modal-edit" onClick={() => {
            openEditor(selected); setAdminOpen(true); setSelected(null)
          }}><Pencil size={16}/> Edit</button>}
        </div>
        <div className="modal-copy">
          <div className="modal-tags">{displayCategories(selected).map(c => <span key={c}>{c}</span>)}<span>{selected.type}</span></div>
          <h2>{selected.name}</h2>
          <div className="native-name">{selected.native}</div>
          <p>{selected.description}</p>
          <div className="modal-facts">
            <div><Users size={18}/><span>Players<strong>{selected.players || 'Varies'}</strong></span></div>
            {selected.duration && <div><Clock3 size={18}/><span>Duration<strong>{selected.duration} min</strong></span></div>}
            <div><MapPin size={18}/><span>Region<strong>{selected.region || 'Not listed'}</strong></span></div>
          </div>
          <div className="member-links">
            <button onClick={()=>setKit(selected)}>Printable kit</button>
            {member.user && <button disabled={member.busy || played===selected.id} onClick={async()=>{
              if(await member.send('activity','POST',{game:selected.id})) setPlayed(selected.id)
            }}>{played===selected.id?'Play recorded':'I played this'}</button>}
          </div>
          {member.error && <p role="alert">{member.error}</p>}
          <Research game={selected}/>
          <Checklist game={selected}/>
          <GameNotes game={selected}/>
          <Contribution member={member} game={selected} onSignIn={()=>setAccount(true)}/>
          {!!selected.aliases?.length && <div className="modal-section"><h3>Names &amp; variations</h3><div>{selected.aliases.map(alias => <span key={alias}>{alias}</span>)}</div></div>}
        </div>
      </Dialog>}

      {loginOpen && <div className="modal-backdrop admin-backdrop" onMouseDown={dismissLogin}><form className="login-panel" aria-busy={pending} onKeyDown={e=>{ if (e.key==='Escape') dismissLogin() }} onSubmit={login} onMouseDown={event => event.stopPropagation()}><button type="button" className="modal-close" aria-label="Close login" onClick={dismissLogin}><X size={20}/></button><Lock size={24}/><h2>Admin access</h2><p>Sign in to manage the {source} archive.</p>{problem && <p role="alert">{problem}</p>}<input type="password" autoComplete="current-password" required value={password} onChange={event => setPassword(event.target.value)} placeholder="Admin password" autoFocus/><button disabled={pending} className="primary-button" type="submit">Sign in <ArrowRight size={17}/></button></form></div>}

      {adminOpen && authenticated && canEdit && <div className="modal-backdrop admin-backdrop" onMouseDown={() => setAdminOpen(false)}><div className="admin-panel" aria-busy={pending} onMouseDown={event => event.stopPropagation()}><div className="admin-header"><div><span>{source} archive</span><h2>Manage games</h2></div><div><button className="admin-primary" disabled={pending} onClick={() => openEditor()}><Plus size={16}/> Add game</button><button className="admin-icon" disabled={pending} onClick={logout} aria-label="Log out"><LogOut size={17}/></button><button className="admin-icon" onClick={() => setAdminOpen(false)} aria-label="Close"><X size={17}/></button></div></div>
        {!member.unavailable && <button className="review-queue" onClick={()=>setQueue(true)}>Review heritage contributions →</button>}
        {problem && <p role="alert">{problem}</p>}<div className="admin-body">
          {form.id !== '' && <form className="game-editor" onSubmit={saveGame}><h3>{editor ? 'Edit game' : 'Create game'}</h3><div className="form-grid"><label>ID<input readOnly value={form.id ?? 'Automatic'}/></label><label>Name<input value={form.name} onChange={event => setForm({...form, name: event.target.value})} required/></label><label>Native name<input value={form.native} onChange={event => setForm({...form, native: event.target.value})}/></label><label>Environment<select value={form.type} onChange={event => setForm({...form, type: event.target.value})}><option>Outdoor</option><option>Indoor</option><option>Both</option></select></label><label>Category<input value={form.category} onChange={event => setForm({...form, category: event.target.value})} required/></label><label>Other categories, comma separated<input value={form.categories} onChange={event => setForm({...form, categories: event.target.value})}/></label><label>Players<input value={form.players} onChange={event => setForm({...form, players: event.target.value})}/></label><label>Regions, separated by ·<input value={form.region} onChange={event => setForm({...form, region: event.target.value})}/></label><label>Accent<input value={form.accent} onChange={event => setForm({...form, accent: event.target.value})}/></label><label>Artwork<select aria-label="Artwork" value={form.image} onChange={event => setForm({...form, image: event.target.value})}>
            <option value="">Use name on colour</option>
            {form.image && !seedGames.some(game => game.image === form.image) && <option value={form.image}>{form.image}</option>}
            {seedGames.map(game => <option key={game.id} value={game.image}>{game.name}</option>)}
          </select></label>
          <div className="art-preview wide"><Artwork game={form}/></div><label className="wide">Description<textarea value={form.description} onChange={event => setForm({...form, description: event.target.value})} required/></label><label className="wide">Aliases, comma separated<input value={form.aliases} onChange={event => setForm({...form, aliases: event.target.value})}/></label><label className="wide">Equipment, comma separated<input value={form.equipment} onChange={event => setForm({...form, equipment: event.target.value})}/></label></div><div className="editor-actions"><button type="button" onClick={() => { setEditor(null); setForm(emptyGame) }}>Cancel</button><button disabled={pending} type="submit" className="admin-primary">{pending ? 'Saving…' : 'Save game'}</button></div></form>}
          <div className="game-list"><h3>All records</h3>{games.map(game => <div className="game-list-row" key={game.id || game._id}><div><strong>{game.name}</strong><span>{game.type} · {game.region || 'No region'}</span></div><button disabled={pending} onClick={() => openEditor(game)} aria-label={`Edit ${game.name}`}><Pencil size={16}/></button><button disabled={pending} onClick={() => deleteGame(game)} aria-label={`Delete ${game.name}`}><Trash2 size={16}/></button></div>)}</div>
        </div>
      </div></div>}
    </div>
  )
}
