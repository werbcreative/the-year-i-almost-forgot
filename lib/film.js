export const SCENES = ['kitchen', 'town', 'rain', 'sea', 'shore']
const clean = (v, max) => typeof v === 'string' && v.trim().length <= max ? v.trim() : ''
// Written lines that run slightly long are shortened at a word, not thrown away.
const fit = (v, max) => {
  if (typeof v !== 'string') return ''
  const t = v.trim().replace(/\s+/g, ' ')
  if (t.length <= max) return t
  const cut = t.slice(0, max - 1)
  const space = cut.lastIndexOf(' ')
  return (space > max * 0.6 ? cut.slice(0, space) : cut).replace(/[\s,;:]+$/, '') + '…'
}
export function memories(data) {
  if (!Array.isArray(data) || data.length < 2 || data.length > 5) return null
  const items = data.map(a => ({ question: clean(a?.question, 240), answer: clean(a?.answer, 400) }))
  return items.every(a => a.question && a.answer) ? items : null
}
// Films made before scenes and credits existed are still valid: the extras are optional.
export function film(data) {
  if (!Array.isArray(data?.chapters) || data.chapters.length < 2 || data.chapters.length > 5) return null
  const title = fit(data.title, 100)
  const closing = fit(data.closing, 400)
  const chapters = data.chapters.map((c, i) => ({
    title: fit(c?.title, 100),
    text: fit(c?.text, 640),
    scene: SCENES.includes(c?.scene) ? c.scene : SCENES[i % SCENES.length],
  }))
  if (!title || !closing || !chapters.every(c => c.title && c.text)) return null
  const story = { title, chapters, closing }
  const tagline = fit(data.tagline, 140)
  if (tagline) story.tagline = tagline
  const cast = (Array.isArray(data.cast) ? data.cast : [])
    .map(c => ({ name: fit(c?.name, 60), role: fit(c?.role, 80) }))
    .filter(c => c.name)
    .slice(0, 6)
  if (cast.length) story.cast = cast
  const places = (Array.isArray(data.places) ? data.places : []).map(p => fit(p, 60)).filter(Boolean).slice(0, 4)
  if (places.length) story.places = places
  const director = fit(data.director, 40)
  if (director) story.director = director
  return story
}
export const json = (body, status = 200) => Response.json(body, { status, headers: {'Cache-Control':'private, no-store'} })
export async function read(req) {
  if (!req.headers.get('content-type')?.startsWith('application/json')) return null
  const body = await req.text()
  if (body.length > 12000) return null
  try { return JSON.parse(body) } catch { return null }
}
