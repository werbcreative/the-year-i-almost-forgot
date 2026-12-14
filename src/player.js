import {createReel} from './reel.js'
import { roman } from './content.js';
import { setScene, chime } from './sound.js';
import { esc, icon } from './ui.js';

const words = (text) =>
  esc(text)
    .split(/\s+/)
    .filter(Boolean)
    .map((w, i) => `<span class="w" style="--i:${i}">${w}</span>`)
    .join(' ');

function sceneDuration(scene, film) {
  if (scene.kind === 'title') return 6500;
  if (scene.kind === 'closing') return 8000 + (film.closing.split(/\s+/).length * 120);
  const text = film.chapters[scene.i].text;
  const count = text.split(/\s+/).length;
  return Math.max(9000, Math.min(24000, 4200 + count * 340));
}

/**
 * Chapter playback with pause, previous, next and replay.
 * Returns { destroy }.
 */
export function createPlayer(root, film, { label, onEnd, onExit }) {
  const scenes = [
    { kind: 'title' },
    ...film.chapters.map((_, i) => ({ kind: 'chapter', i })),
    ...(film.closing ? [{ kind: 'closing' }] : []),
  ];
  const art = createReel();
  let idx = 0;
  let timer = null;
  let startedAt = 0;
  let remaining = 0;
  let paused = false;
  let alive = true;

  root.innerHTML = `
    <section class="player" aria-label="Film player">
      <div class="player-top">
        ${label ? `<span class="badge">${esc(label)}</span>` : '<span></span>'}
        <button class="icon-btn quiet" data-act="exit" aria-label="Leave the film">${icon('close')}</button>
      </div>
      <div class="stage" aria-live="polite"></div>
      <div class="player-bottom">
        <div class="reel" aria-hidden="true">
          ${scenes.map(() => '<span class="seg"><i></i></span>').join('')}
        </div>
        <div class="controls" role="group" aria-label="Playback">
          <button class="icon-btn" data-act="prev" aria-label="Previous chapter">${icon('prev')}</button>
          <button class="icon-btn big" data-act="toggle" aria-label="Pause">${icon('pause')}</button>
          <button class="icon-btn" data-act="next" aria-label="Next chapter">${icon('next')}</button>
          <button class="icon-btn" data-act="replay" aria-label="Replay from the start">${icon('replay')}</button>
        </div>
        <p class="kbd-hint" aria-hidden="true">Space to pause · Arrow keys to move</p>
      </div>
    </section>`;

  const stage = root.querySelector('.stage');
  const segs = [...root.querySelectorAll('.seg')];
  const toggleBtn = root.querySelector('[data-act="toggle"]');

  function render() {
    const s = scenes[idx];
    art.show(s.kind === "chapter" ? s.i : -1);
    let html = '';
    if (s.kind === 'title') {
      html = `
        <p class="sc-eyebrow">A film in ${film.chapters.length} chapter${film.chapters.length === 1 ? '' : 's'}</p>
        <h1 class="sc-title">${esc(film.title)}</h1>
        <p class="sc-year">2026</p>`;
    } else if (s.kind === 'chapter') {
      const ch = film.chapters[s.i];
      html = `
        <p class="sc-eyebrow">Chapter ${roman(s.i + 1)}</p>
        ${ch.title ? `<h2 class="sc-heading">${esc(ch.title)}</h2>` : ''}
        <p class="sc-text">${words(ch.text)}</p>`;
    } else {
      html = `
        <p class="sc-closing">${words(film.closing)}</p>
        <p class="sc-eyebrow late">End of reel</p>`;
    }
    const scene = document.createElement('div');
    scene.className = `scene scene-${s.kind}`;
    scene.innerHTML = html;
    const old = stage.querySelector('.scene:not(.leaving)');
    if (old) {
      old.classList.add('leaving');
      old.setAttribute('aria-hidden', 'true');
      setTimeout(() => old.remove(), 700);
    }
    stage.appendChild(scene);
    setScene(idx);
  }

  function paintReel(duration) {
    segs.forEach((seg, i) => {
      const bar = seg.firstElementChild;
      bar.style.animation = 'none';
      seg.classList.toggle('done', i < idx);
      seg.classList.toggle('now', i === idx);
      if (i === idx) {
        void bar.offsetWidth;
        bar.style.animation = 'reel-fill linear forwards';
        // Inline !important keeps the timing honest under reduced motion too.
        bar.style.setProperty('animation-duration', `${duration}ms`, 'important');
        bar.style.animationPlayState = paused ? 'paused' : 'running';
      }
    });
  }

  function run() {
    clearTimeout(timer);
    startedAt = performance.now();
    timer = setTimeout(advance, remaining);
  }

  function setPausedUI() {
    root.querySelector('.player').classList.toggle('is-paused', paused);
    toggleBtn.innerHTML = icon(paused ? 'play' : 'pause');
    toggleBtn.setAttribute('aria-label', paused ? 'Play' : 'Pause');
    const bar = segs[idx] && segs[idx].firstElementChild;
    if (bar) bar.style.animationPlayState = paused ? 'paused' : 'running';
  }

  function show(i) {
    idx = Math.max(0, Math.min(scenes.length - 1, i));
    const d = sceneDuration(scenes[idx], film);
    remaining = d;
    render();
    paintReel(d);
    if (!paused) run();
    else clearTimeout(timer);
  }

  function advance() {
    if (!alive) return;
    if (idx < scenes.length - 1) show(idx + 1);
    else finish();
  }

  function finish() {
    clearTimeout(timer);
    destroy();
    onEnd();
  }

  function pause() {
    if (paused) return;
    paused = true;
    clearTimeout(timer);
    remaining = Math.max(400, remaining - (performance.now() - startedAt));
    setPausedUI();
  }

  function resume() {
    if (!paused) return;
    paused = false;
    setPausedUI();
    run();
  }

  const actions = {
    toggle: () => (paused ? resume() : pause()),
    prev: () => show(idx - 1),
    next: () => (idx < scenes.length - 1 ? show(idx + 1) : finish()),
    replay: () => {
      paused = false;
      setPausedUI();
      show(0);
    },
    exit: () => {
      destroy();
      onExit();
    },
  };

  function onClick(e) {
    const btn = e.target.closest('[data-act]');
    if (!btn || !root.contains(btn) || !Object.hasOwn(actions, btn.dataset.act)) return;
    chime(btn.dataset.act === 'toggle' ? 1 : 1.5);
    actions[btn.dataset.act]();
  }

  function onKey(e) {
    if (e.target.closest('input, textarea')) return;
    const map = { ' ': 'toggle', k: 'toggle', ArrowRight: 'next', ArrowLeft: 'prev', Escape: 'exit' };
    const act = map[e.key];
    if (!act) return;
    e.preventDefault();
    actions[act]();
  }

  function onVisibility() {
    if (document.hidden) pause();
  }

  function destroy() {
    if (!alive) return;
    alive = false;
    art.destroy();
    clearTimeout(timer);
    root.removeEventListener('click', onClick);
    document.removeEventListener('keydown', onKey);
    document.removeEventListener('visibilitychange', onVisibility);
  }

  root.addEventListener('click', onClick);
  document.addEventListener('keydown', onKey);
  document.addEventListener('visibilitychange', onVisibility);
  show(0);
  toggleBtn.focus({ preventScroll: true });

  return { destroy };
}
