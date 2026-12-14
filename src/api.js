// Network layer. Every call either returns validated data or throws an Error
// with a message that is safe to show. Nothing here ever invents a result.

const TIMEOUT_MS = 70000;

async function request(url, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeout || TIMEOUT_MS);
  let res;
  try {
    res = await fetch(url, {
      method: options.method || 'GET',
      body: options.body,
      signal: controller.signal,
      headers: { Accept: 'application/json', ...(options.body ? { 'Content-Type': 'application/json' } : {}) },
    });
  } catch (err) {
    throw new Error(
      err && err.name === 'AbortError'
        ? 'That took longer than it should. Please try again.'
        : 'We could not reach the studio. Check your connection and try again.'
    );
  } finally {
    clearTimeout(timer);
  }

  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }

  if (!res.ok || !data || typeof data !== 'object' || data.error) {
    const msg = data && typeof data.error === 'string' && data.error.trim()
      ? data.error.trim()
      : `Something went wrong on our side (${res.status}). Please try again.`;
    throw new Error(msg);
  }
  return data;
}

const str = (v) => (typeof v === 'string' ? v.trim() : '');

export function normalizeFilm(data) {
  if (!data || typeof data !== 'object') return null;
  const title = str(data.title);
  const closing = str(data.closing);
  const chapters = Array.isArray(data.chapters)
    ? data.chapters
        .map((c) => ({ title: str(c && c.title), text: str(c && c.text) }))
        .filter((c) => c.title || c.text)
    : [];
  if (!title || !chapters.length) return null;
  return { title, chapters, closing };
}

export async function composeFilm(answers) {
  const data = await request('/api/compose', {
    method: 'POST',
    body: JSON.stringify({ answers }),
  });
  const film = normalizeFilm(data);
  if (!film) throw new Error('Your film came back incomplete. Please try again.');
  return film;
}

export async function shareFilm(film) {
  const data = await request('/api/share', {
    method: 'POST',
    body: JSON.stringify({ title: film.title, chapters: film.chapters, closing: film.closing }),
    timeout: 20000,
  });
  const id = str(data.id);
  if (!id) throw new Error('The link could not be created. Please try again.');
  return id;
}

export async function loadSharedFilm(id) {
  const data = await request(`/api/share?id=${encodeURIComponent(id)}`, { timeout: 20000 });
  const film = normalizeFilm(data);
  if (!film) throw new Error('This film could not be opened.');
  return film;
}
