import { getDatabase } from '@netlify/database'
import { film, json, read } from '../../lib/film.js'

export default async function share(req) {
  try {
    if (req.method === 'POST') {
      const story = film(await read(req))
      if (!story) return json({error:'Check your film has a title, at least two scenes and an ending.'},400)
      const { sql } = getDatabase()
      const id = crypto.randomUUID()
      await sql`INSERT INTO films (id, film) VALUES (${id}, ${JSON.stringify(story)}::jsonb)`
      return json({id},201)
    }
    if (req.method !== 'GET') return json({error:'Open the link in your browser.'},405)
    const id = new URL(req.url).searchParams.get('id')
    const missing = () => json({error:'We couldn’t find this film. Check that you copied the whole link.'},404)
    if (!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(id)) return missing()
    const { sql } = getDatabase()
    const [row] = await sql`SELECT film FROM films WHERE id = ${id}`
    return row ? json(row.film) : missing()
  } catch (err) {
    console.error('Film storage unavailable',err.name,err.code)
    return json({error:'We couldn’t reach the film library. Please try again in a moment.'},503)
  }
}
export const config = {path:'/api/share',rateLimit:{windowLimit:40,windowSize:60,aggregateBy:['ip','domain']}}
