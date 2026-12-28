import { places } from './play.js'

export function summarize(games, activity) {
  const regions = new Map()
  const rows = games.map(g => {
    for (const name of new Set(places(g))) regions.set(name, (regions.get(name) || 0) + 1)
    const sessions = activity.sessions.filter(s=>s.id===g.id)
    return { name:g.name, id:g.id, views:activity.views[g.id] || 0, sessions:sessions.length,
      attendance:sessions.reduce((sum,s)=>sum+s.count,0), ...g.popularity }
  })
  return { rows, regions:Array.from(regions, ([name,count])=>({name,count})) }
}

export const activityKey = 'khel.activity.v1'
export function readActivity() {
  try {
    const data = JSON.parse(localStorage.getItem(activityKey))
    if (data && data.views && typeof data.views === 'object' && Object.values(data.views).every(Number.isSafeInteger)
      && Array.isArray(data.sessions) && data.sessions.every(s=>s && Number.isInteger(s.id) &&
        Number.isInteger(s.count) && s.count>=1 && s.count<=24 && typeof s.date==='string')) return data
  } catch { /* Storage is optional. */ }
  return {views:{}, sessions:[]}
}
