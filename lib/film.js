const clean = (v, max) => typeof v === 'string' && v.trim().length <= max ? v.trim() : ''
export function memories(data) {
  if (!Array.isArray(data) || data.length < 2 || data.length > 5) return null
  const items = data.map(a => ({ question: clean(a?.question, 240), answer: clean(a?.answer, 400) }))
  return items.every(a => a.question && a.answer) ? items : null
}
export function film(data) {
  if (!Array.isArray(data?.chapters) || data.chapters.length < 2 || data.chapters.length > 5) return null
  const title = clean(data.title, 100)
  const closing = clean(data.closing, 400)
  const chapters = data.chapters.map(c => ({title: clean(c?.title, 100), text: clean(c?.text, 640)}))
  return title && closing && chapters.every(c => c.title && c.text) ? {title, chapters, closing} : null
}
export const json = (body, status = 200) => Response.json(body, { status, headers: {'Cache-Control':'private, no-store'} })
export async function read(req) {
  if (!req.headers.get('content-type')?.startsWith('application/json')) return null
  const body = await req.text()
  if (body.length > 12000) return null
  try { return JSON.parse(body) } catch { return null }
}
