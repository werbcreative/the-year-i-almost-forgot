import { roman } from './content.js';
import { setScene, chime } from './sound.js';
import { esc, icon } from './ui.js';

export const SCENE_ART = {
  kitchen: '/scenes/kitchen.webp',
  town: '/scenes/town.webp',
  rain: '/scenes/rain.webp',
  sea: '/scenes/sea.webp',
  shore: '/scenes/shore.webp',
};

// Where the eye should land when a portrait screen crops the painting.
const FOCUS = { kitchen: '22%', town: '30%', rain: '34%', sea: '62%', shore: '72%' };

// Each sentence becomes one subtitle. Long sentences break at a comma, and
// failing that into even runs of words, so no cue is over 20 words.
const MAX_WORDS = 20;
function split(t) {
  const words = t.split(/\s+/);
  if (words.length <= MAX_WORDS) return [t];
  const cut = t.indexOf(', ', Math.floor(t.length / 3));
  if (cut > 0 && cut < t.length * 0.75) return [...split(t.slice(0, cut + 1)), ...split(t.slice(cut + 2))];
  const parts = Math.ceil(words.length / MAX_WORDS);
  const size = Math.ceil(words.length / parts);
  const out = [];
  for (let i = 0; i < words.length; i += size) out.push(words.slice(i, i + size).join(' '));
  return out;
}
export function sentences(text) {
  const parts = String(text).match(/[^.!?…]+(?:[.!?…]+["'’”)\]]*|$)/g) || [text];
  return parts.flatMap((s) => split(s.trim())).filter(Boolean);
}

const readMs = (line) => Math.max(2600, 900 + line.split(/\s+/).length * 330);
const CARD = 2600; // chapter title card
const LEAD = 2200; // subtitles begin while the card is still fading

function buildScenes(film) {
  const list = [{ kind: 'title', art: 'shore', duration: 6200 }];
  film.chapters.forEach((ch, i) => {
    const lines = sentences(ch.text);
    let t = LEAD;
    const cues = lines.map((line) => {
      const cue = { line, start: t, end: t + readMs(line) };
      t = cue.end + 250;
      return cue;
    });
    list.push({ kind: 'chapter', i, art: ch.scene || 'shore', cues, duration: t + 900 });
  });
  list.push({ kind: 'closing', art: 'shore', duration: 7000 + film.closing.split(/\s+/).length * 110 });
  list.push({ kind: 'credits', art: null, duration: 15000 });
  return list;
}

function creditsHtml(film) {
  const cast = [{ name: 'You', role: 'Yourself' }, ...(film.cast || [])];
  const by = film.director ? esc(film.director) : 'You';
  return `
    <div class="roll">
      <p class="cr-title">${esc(film.title)}</p>
      <div class="cr-block">
        <p class="cr-head">Starring</p>
        ${cast.map((c) => `<p class="cr-pair"><span>${esc(c.name)}</span><span>${c.role ? `as ${esc(c.role)}` : ''}</span></p>`).join('')}
      </div>
      ${film.places?.length ? `<div class="cr-block"><p class="cr-head">Filmed on location</p>${film.places.map((p) => `<p class="cr-one">${esc(p)}</p>`).join('')}</div>` : ''}
      <div class="cr-block"><p class="cr-head">Written and directed by</p><p class="cr-one">${by}</p></div>
      <div class="cr-block"><p class="cr-head">Shot on</p><p class="cr-one">Ordinary days, 2026</p></div>
      <p class="cr-note">Every scene began as a memory.</p>
      <p class="cr-fin">The End</p>
    </div>`;
}

/**
 * Plays a film as a sequence of painted scenes with subtitles.
 * Time is driven by one clock so pausing freezes cards, subtitles and the reel together.
 */
export function createPlayer(root, film, { label, onEnd, onExit }) {
  const scenes = buildScenes(film);
  Object.values(SCENE_ART).forEach((src) => { const img = new Image(); img.src = src; });

  root.innerHTML = `
    <section class="player" aria-label="Film player">
      <div class="glow" aria-hidden="true"></div>
      <div class="player-top">
        ${label ? `<span class="badge">${esc(label)}</span>` : '<span></span>'}
        <button class="icon-btn quiet" data-act="exit" aria-label="Leave the film">${icon('close')}</button>
      </div>
      <div class="stage">
        <div class="screen">
          <div class="frame" aria-hidden="true"></div>
          <div class="overlay" aria-live="polite"></div>
        </div>
        <p class="subtitle" aria-live="polite"></p>
      </div>
      <div class="player-bottom">
        <div class="reel" aria-hidden="true">${scenes.map(() => '<span class="seg"><i></i></span>').join('')}</div>
        <div class="controls" role="group" aria-label="Playback">
          <button class="icon-btn" data-act="prev" aria-label="Previous scene">${icon('prev')}</button>
          <button class="icon-btn big" data-act="toggle" aria-label="Pause">${icon('pause')}</button>
          <button class="icon-btn" data-act="next" aria-label="Next scene">${icon('next')}</button>
          <button class="icon-btn" data-act="replay" aria-label="Replay from the start">${icon('replay')}</button>
        </div>
      </div>
    </section>`;

  const el = root.querySelector('.player');
  const frame = root.querySelector('.frame');
  const glow = root.querySelector('.glow');
  const overlay = root.querySelector('.overlay');
  const subtitle = root.querySelector('.subtitle');
  const bars = [...root.querySelectorAll('.seg i')];
  const toggleBtn = root.querySelector('[data-act="toggle"]');

  let idx = -1;
  let elapsed = 0;
  let last = performance.now();
  let paused = false;
  let alive = true;
  let cue = -1;
  let raf = 0;
  let idle = 0;

  function paint(art) {
    const shot = document.createElement('div');
    shot.className = 'shot' + (art ? '' : ' black');
    if (art) {
      shot.style.backgroundImage = `url(${SCENE_ART[art]})`;
      shot.style.setProperty('--fx', FOCUS[art]);
    }
    // Alternate the slow camera move so consecutive scenes do not feel identical.
    shot.dataset.move = String(idx % 3);
    frame.querySelectorAll('.shot:not(.out)').forEach((old) => {
      old.classList.add('out');
      setTimeout(() => old.remove(), 1400);
    });
    frame.append(shot);
    glow.style.backgroundImage = art ? `url(${SCENE_ART[art]})` : 'none';
    glow.classList.toggle('dark', !art);
  }

  function render() {
    const s = scenes[idx];
    paint(s.art);
    el.dataset.kind = s.kind;
    let html = '';
    if (s.kind === 'title') {
      html = `<div class="card title-card">
        <p class="kicker">${film.director ? `A film by ${esc(film.director)}` : 'A film about your 2026'}</p>
        <h1 class="sc-title">${esc(film.title)}</h1>
        ${film.tagline ? `<p class="sc-tag">${esc(film.tagline)}</p>` : ''}
      </div>`;
    } else if (s.kind === 'chapter') {
      const ch = film.chapters[s.i];
      html = `<div class="card chapter-card"><p class="kicker">Chapter ${roman(s.i + 1)}</p><h2 class="sc-heading">${esc(ch.title)}</h2></div>`;
    } else if (s.kind === 'closing') {
      html = `<div class="card closing-card"><p class="sc-closing">${esc(film.closing)}</p></div>`;
    } else {
      html = creditsHtml(film);
    }
    overlay.innerHTML = html;
    overlay.querySelector('.roll')?.style.setProperty('--roll', `${s.duration}ms`);
    setSubtitle('');
    cue = -1;
    setScene(idx);
  }

  function setSubtitle(text) {
    subtitle.classList.remove('on');
    if (!text) { subtitle.textContent = ''; return; }
    void subtitle.offsetWidth;
    subtitle.textContent = text;
    subtitle.classList.add('on');
  }

  function show(i) {
    idx = Math.max(0, Math.min(scenes.length - 1, i));
    elapsed = 0;
    bars.forEach((b, n) => (b.style.transform = `scaleX(${n < idx ? 1 : 0})`));
    render();
  }

  function tick(now) {
    if (!alive) return;
    const dt = Math.min(250, now - last);
    last = now;
    if (!paused) {
      elapsed += dt;
      const s = scenes[idx];
      bars[idx].style.transform = `scaleX(${Math.min(1, elapsed / s.duration)})`;
      if (s.kind === 'chapter') {
        overlay.firstElementChild?.classList.toggle('gone', elapsed > CARD);
        const at = s.cues.findIndex((c) => elapsed >= c.start && elapsed < c.end);
        if (at !== cue) {
          cue = at;
          setSubtitle(at >= 0 ? s.cues[at].line : '');
        }
      }
      if (elapsed >= s.duration) {
        if (idx < scenes.length - 1) show(idx + 1);
        else return finish();
      }
    }
    raf = requestAnimationFrame(tick);
  }

  function setPaused(value) {
    paused = value;
    el.classList.toggle('is-paused', paused);
    toggleBtn.innerHTML = icon(paused ? 'play' : 'pause');
    toggleBtn.setAttribute('aria-label', paused ? 'Play' : 'Pause');
    wake();
  }

  function finish() {
    destroy();
    onEnd();
  }

  // Controls fade away while the film plays, and return on any movement.
  function wake() {
    el.classList.remove('idle');
    clearTimeout(idle);
    if (!paused) idle = setTimeout(() => el.classList.add('idle'), 2800);
  }

  const actions = {
    toggle: () => setPaused(!paused),
    prev: () => show(elapsed > 2500 ? idx : idx - 1),
    next: () => (idx < scenes.length - 1 ? show(idx + 1) : finish()),
    replay: () => { setPaused(false); show(0); },
    exit: () => { destroy(); onExit(); },
  };

  function onClick(e) {
    wake();
    const btn = e.target.closest('[data-act]');
    if (btn && root.contains(btn) && Object.hasOwn(actions, btn.dataset.act)) {
      chime(btn.dataset.act === 'toggle' ? 1 : 1.5);
      actions[btn.dataset.act]();
      return;
    }
    if (e.target.closest('.screen')) actions.toggle();
  }

  function onKey(e) {
    if (e.target.closest?.('input, textarea')) return;
    wake();
    const act = { ' ': 'toggle', k: 'toggle', ArrowRight: 'next', ArrowLeft: 'prev', Escape: 'exit' }[e.key];
    if (!act) return;
    e.preventDefault();
    actions[act]();
  }

  function onVisibility() {
    if (document.hidden && !paused) setPaused(true);
  }

  function destroy() {
    if (!alive) return;
    alive = false;
    cancelAnimationFrame(raf);
    clearTimeout(idle);
    root.removeEventListener('click', onClick);
    root.removeEventListener('pointermove', wake);
    document.removeEventListener('keydown', onKey);
    document.removeEventListener('visibilitychange', onVisibility);
  }

  root.addEventListener('click', onClick);
  root.addEventListener('pointermove', wake);
  document.addEventListener('keydown', onKey);
  document.addEventListener('visibilitychange', onVisibility);
  show(0);
  wake();
  raf = requestAnimationFrame((t) => { last = t; tick(t); });
  toggleBtn.focus({ preventScroll: true });

  return { destroy };
}
