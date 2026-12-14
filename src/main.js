import './style.css';
import { QUESTIONS, SAMPLE_FILM, MAX_CHARS, MIN_ANSWERS, roman } from './content.js';
import { composeFilm, shareFilm, loadSharedFilm } from './api.js';
import { toggleSound, isSoundOn, onSoundChange, chime } from './sound.js';
import { createPlayer } from './player.js';
import { esc, icon } from './ui.js';

const app = document.querySelector('#app');

const state = {
  step: 0,
  answers: QUESTIONS.map(() => ''),
  film: null,
  source: null, // 'sample' | 'mine' | 'shared'
  shareUrl: null,
  sharedId: null,
};

let player = null;
let composeToken = 0;

/* ---------- Shell ---------- */

app.innerHTML = `
  <div class="backdrop" aria-hidden="true">
    <div class="sky"></div>
    <div class="shade"></div>
    <div class="grain"></div>
    <div class="bars"><span></span><span></span></div>
  </div>
  <header class="mast">
    <button class="wordmark" type="button" data-go="home" aria-label="The Year I Almost Forgot, home">
      The Year I <em>Almost</em> Forgot
    </button>
    <button class="sound-btn" type="button" aria-pressed="false">
      <span class="sound-icon">${icon('mute')}</span>
      <span class="sound-label">Sound off</span>
    </button>
  </header>
  <main class="view" id="view" tabindex="-1"></main>
  <article class="keepsake" aria-hidden="true"></article>
`;

const view = app.querySelector('#view');
const soundBtn = app.querySelector('.sound-btn');

soundBtn.addEventListener('click', async () => {
  const ok = await toggleSound();
  if (!ok) {
    soundBtn.querySelector('.sound-label').textContent = 'Sound unavailable';
    soundBtn.disabled = true;
  }
});

onSoundChange((on) => {
  soundBtn.setAttribute('aria-pressed', String(on));
  soundBtn.querySelector('.sound-icon').innerHTML = icon(on ? 'sound' : 'mute');
  soundBtn.querySelector('.sound-label').textContent = on ? 'Sound on' : 'Sound off';
  if (on) chime(1.25);
});

app.addEventListener('click', (e) => {
  if (e.target.closest('[data-go="home"]')) {
    e.preventDefault();
    composeToken++;
    state.sharedId = null;
    clearHash();
    goHome();
  }
});

function setView(name, html, { focus = true } = {}) {
  if (player && name !== 'player') {
    player.destroy();
    player = null;
  }
  document.body.dataset.view = name;
  view.classList.remove('enter');
  view.innerHTML = html;
  void view.offsetWidth;
  view.classList.add('enter');
  window.scrollTo(0, 0);
  if (focus) {
    const target = view.querySelector('[data-autofocus]') || view;
    target.focus({ preventScroll: true });
  }
}

function clearHash() {
  if (location.hash) history.replaceState(null, '', location.pathname + location.search);
}

const answered = () => state.answers.filter((a) => a.trim()).length;

/* ---------- Home ---------- */

function goHome() {
  setView(
    'home',
    `
    <section class="home">
      <p class="eyebrow rise" style="--d:0">A short film about your 2026</p>
      <h1 class="film-title" aria-label="The Year I Almost Forgot">
        <span class="line focus-in" style="--d:1">The Year I</span>
        <span class="line focus-in accent" style="--d:2"><em>Almost</em> Forgot</span>
      </h1>
      <p class="lede rise" style="--d:4">
        Five quiet questions. One film made from your answers.<br class="wide-only">
        Give the year a proper ending before it slips away.
      </p>
      <div class="actions rise" style="--d:5">
        <button class="btn primary" type="button" data-act="begin">
          Begin my film ${icon('arrow')}
        </button>
        <button class="btn ghost" type="button" data-act="sample">
          ${icon('play')} Watch a sample
        </button>
      </div>
      <p class="fineprint rise" style="--d:6">
        ${icon('lock')} No sign-up. Private until you share.
      </p>
    </section>`
  );
  view.querySelector('[data-act="begin"]').addEventListener('click', () => {
    chime();
    state.step = Math.min(state.step, QUESTIONS.length - 1);
    goQuestion(state.step);
  });
  view.querySelector('[data-act="sample"]').addEventListener('click', () => {
    chime();
    state.film = SAMPLE_FILM;
    state.source = 'sample';
    state.shareUrl = null;
    goPlayer();
  });
}

/* ---------- Questions ---------- */

function goQuestion(i) {
  state.step = i;
  const item = QUESTIONS[i];
  const last = i === QUESTIONS.length - 1;
  const value = state.answers[i];

  setView(
    'ask',
    `
    <section class="ask">
      <div class="progress" aria-label="Question ${i + 1} of ${QUESTIONS.length}">
        ${QUESTIONS.map(
          (_, n) =>
            `<span class="dot ${n === i ? 'now' : ''} ${state.answers[n].trim() ? 'filled' : ''}"></span>`
        ).join('')}
      </div>
      <p class="eyebrow">Question ${roman(i + 1)} of ${roman(QUESTIONS.length)}</p>
      <label class="question" for="answer">${esc(item.q)}</label>
      <p class="hint" id="hint">${esc(item.hint)}</p>
      <div class="field">
        <textarea id="answer" rows="3" maxlength="${MAX_CHARS}" aria-describedby="hint count"
          placeholder="${esc(item.placeholder)}" data-autofocus>${esc(value)}</textarea>
        <span class="field-line" aria-hidden="true"></span>
      </div>
      <div class="ask-meta">
        <span class="count" id="count" aria-live="polite"></span>
        <span class="tally">${answered()} answered · ${MIN_ANSWERS} needed</span>
      </div>
      <div class="ask-actions">
        <button class="btn text" type="button" data-act="back">${icon('back')} ${i === 0 ? 'Home' : 'Back'}</button>
        <span class="spacer"></span>
        <button class="btn text" type="button" data-act="skip">Skip</button>
        <button class="btn primary" type="button" data-act="next">
          ${last ? 'Read it back' : 'Next'} ${icon('arrow')}
        </button>
      </div>
    </section>`
  );

  const ta = view.querySelector('#answer');
  const count = view.querySelector('#count');
  const nextBtn = view.querySelector('[data-act="next"]');
  const tally = view.querySelector('.tally');

  const sync = () => {
    state.answers[i] = ta.value.slice(0, MAX_CHARS);
    const n = ta.value.length;
    count.textContent = `${n} / ${MAX_CHARS}`;
    count.classList.toggle('near', n > MAX_CHARS - 40);
    nextBtn.classList.toggle('muted', !ta.value.trim());
    tally.textContent = answered() >= MIN_ANSWERS ? `${answered()} answered · Ready to make a film` : `${MIN_ANSWERS - answered()} more to go`;
    view.querySelectorAll('.dot')[i].classList.toggle('filled', !!ta.value.trim());
    autosize(ta);
  };
  ta.addEventListener('input', sync);
  ta.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      forward();
    }
  });
  sync();
  const len = ta.value.length;
  ta.setSelectionRange(len, len);

  const forward = () => {
    chime(1.2);
    if (last) goReview();
    else goQuestion(i + 1);
  };
  nextBtn.addEventListener('click', forward);
  view.querySelector('[data-act="skip"]').addEventListener('click', () => {
    state.answers[i] = '';
    forward();
  });
  view.querySelector('[data-act="back"]').addEventListener('click', () => {
    chime(0.9);
    if (i === 0) goHome();
    else goQuestion(i - 1);
  });
}

function autosize(ta) {
  ta.style.height = 'auto';
  ta.style.height = `${ta.scrollHeight}px`;
}

/* ---------- Review ---------- */

function goReview(error = '') {
  setView(
    'review',
    `
    <section class="review">
      <p class="eyebrow">Before we roll</p>
      <h2 class="section-title">Read it back once.</h2>
      <p class="sub">Change anything you like. Clear an answer to leave it out.</p>
      <ol class="answers">
        ${QUESTIONS.map(
          (item, n) => `
          <li class="answer ${state.answers[n].trim() ? '' : 'empty'}">
            <label for="a${n}"><span class="num">${roman(n + 1)}</span>${esc(item.q)}</label>
            <div class="field">
              <textarea id="a${n}" data-n="${n}" rows="1" maxlength="${MAX_CHARS}"
                placeholder="Skipped. Write something to include it.">${esc(state.answers[n])}</textarea>
              <span class="field-line" aria-hidden="true"></span>
            </div>
          </li>`
        ).join('')}
      </ol>
      <div class="consent">
        <span class="consent-icon">${icon('spark')}</span>
        <p>
          When you press <strong>Make my film</strong>, your answers are sent to an AI model that writes your chapters.
          Nothing is published. A link only exists if you create one at the end.
        </p>
      </div>
      <p class="form-error" role="alert">${esc(error)}</p>
      ${error ? '<button class="btn ghost" data-act="original">Play my own words instead</button>' : ''}
      <div class="review-actions">
        <button class="btn text" type="button" data-act="edit">${icon('back')} Back to questions</button>
        <span class="spacer"></span>
        <span class="ready" aria-live="polite"></span>
        <button class="btn primary" type="button" data-act="make">Make my film ${icon('arrow')}</button>
      </div>
    </section>`,
    { focus: false }
  );
  view.focus({ preventScroll: true });

  if (error) {
    const original = view.querySelector('[data-act="original"]');
    original.scrollIntoView({block:'center'});
    original.onclick = () => {
      if (answered() < MIN_ANSWERS) return;
      const headings = ['A moment to keep','Who showed up','What I carried','My surprise','Next December'];
      state.film = {title:'My 2026',chapters:state.answers.map((a,i)=>({title:headings[i],text:a.trim()})).filter(c=>c.text),closing:'A year worth remembering.'};
      state.source = 'mine';
      state.shareUrl = null;
      goPlayer();
    };
  }
  const make = view.querySelector('[data-act="make"]');
  const ready = view.querySelector('.ready');
  const errorEl = view.querySelector('.form-error');

  const sync = () => {
    const n = answered();
    ready.textContent = n >= MIN_ANSWERS ? `${n} of ${QUESTIONS.length} answers` : `Answer ${MIN_ANSWERS - n} more to continue`;
    ready.classList.toggle('warn', n < MIN_ANSWERS);
    make.disabled = n < MIN_ANSWERS;
    const original = view.querySelector('[data-act="original"]');
    if (original) original.disabled = make.disabled;
  };

  view.querySelectorAll('textarea').forEach((ta) => {
    autosize(ta);
    ta.addEventListener('input', () => {
      state.answers[+ta.dataset.n] = ta.value.slice(0, MAX_CHARS);
      ta.closest('.answer').classList.toggle('empty', !ta.value.trim());
      autosize(ta);
      errorEl.textContent = '';
      sync();
    });
  });
  sync();

  view.querySelector('[data-act="edit"]').addEventListener('click', () => {
    const firstEmpty = state.answers.findIndex((a) => !a.trim());
    goQuestion(firstEmpty === -1 ? 0 : firstEmpty);
  });
  make.addEventListener('click', () => {
    if (answered() < MIN_ANSWERS) return;
    chime(1.5);
    goCompose();
  });
}

/* ---------- Compose ---------- */

async function goCompose() {
  const token = ++composeToken;
  const payload = QUESTIONS.map((item, n) => ({ question: item.q, answer: state.answers[n].trim().slice(0, MAX_CHARS) }))
    .filter((a) => a.answer);

  setView(
    'compose',
    `
    <section class="compose" aria-busy="true">
      <div class="leader" aria-hidden="true"><span></span></div>
      <p class="eyebrow">In the darkroom</p>
      <h2 class="section-title">Developing your film</h2>
      <p class="sub compose-line" aria-live="polite">Reading your answers</p>
      <button class="btn text" type="button" data-act="cancel">Cancel</button>
    </section>`
  );

  const lines = ['Reading your answers', 'Finding the thread', 'Writing your chapters', 'Setting the light'];
  let li = 0;
  const lineEl = view.querySelector('.compose-line');
  const ticker = setInterval(() => {
    li = (li + 1) % lines.length;
    lineEl.classList.remove('swap');
    void lineEl.offsetWidth;
    lineEl.textContent = lines[li];
    lineEl.classList.add('swap');
  }, 2600);

  view.querySelector('[data-act="cancel"]').addEventListener('click', () => {
    composeToken++;
    clearInterval(ticker);
    goReview();
  });

  try {
    const film = await composeFilm(payload);
    clearInterval(ticker);
    if (token !== composeToken) return;
    state.film = film;
    state.source = 'mine';
    state.shareUrl = null;
    chime(1.25);
    goPlayer();
  } catch (err) {
    clearInterval(ticker);
    if (token !== composeToken) return;
    goReview(`Your film was not made. ${err.message}`);
  }
}

/* ---------- Player ---------- */

function goPlayer() {
  setView('player', '', { focus: false });
  const label = state.source === 'sample' ? 'Sample film' : state.source === 'shared' ? 'Shared with you' : 'Your film';
  player = createPlayer(view, state.film, {
    label,
    onEnd: () => {
      player = null;
      goEnd();
    },
    onExit: () => {
      player = null;
      goEnd();
    },
  });
}

/* ---------- End card ---------- */

function goEnd() {
  const { film, source } = state;
  const shareBlock =
    source === 'mine'
      ? `<button class="btn ghost" type="button" data-act="share">${icon('link')} Share a link</button>`
      : source === 'shared'
        ? `<button class="btn ghost" type="button" data-act="copy-current">${icon('link')} Copy this link</button>`
        : '';
  const secondary =
    source === 'mine'
      ? `<button class="btn text" type="button" data-act="cut">Edit film</button><button class="btn text" type="button" data-act="edit">Edit answers</button>`
      : `<button class="btn text" type="button" data-act="own">Make your own</button>`;

  setView(
    'end',
    `
    <section class="end">
      <p class="eyebrow rise" style="--d:0">Fin</p>
      <h2 class="film-title small focus-in" style="--d:1">${esc(film.title)}</h2>
      <p class="lede rise" style="--d:2">
        ${
          source === 'sample'
            ? 'That was a sample. Yours will be written from your own answers.'
            : source === 'shared'
              ? 'Someone wanted you to see their year.'
              : 'Save a copy before closing this page, or share it with someone who was there.'
        }
      </p>
      <div class="actions rise" style="--d:3">
        <button class="btn primary" type="button" data-act="replay" data-autofocus>${icon('replay')} Watch again</button>
        ${shareBlock}
        <button class="btn ghost" type="button" data-act="print">${icon('print')} Save keepsake</button>
      </div>
      <div class="share-panel" hidden></div>
      <div class="actions minor rise" style="--d:4">
        ${secondary}
        <button class="btn text" type="button" data-act="restart">Start over</button>
      </div>
    </section>`
  );

  const panel = view.querySelector('.share-panel');
  const on = (act, fn) => {
    const el = view.querySelector(`[data-act="${act}"]`);
    if (el) el.addEventListener('click', fn);
  };

  on('replay', () => {
    chime();
    goPlayer();
  });
  on('print', () => {
    chime();
    printKeepsake();
  });
  on('share', () => {
    chime();
    if (state.shareUrl) renderShareLink(panel, state.shareUrl);
    else renderShareConfirm(panel);
  });
  on('copy-current', () => {
    renderShareLink(panel, location.href);
  });
  on('cut', editFilm);
  on('edit', () => goReview());
  on('own', () => {
    clearHash();
    goQuestion(0);
  });
  on('restart', () => {
    if (state.source === 'mine' && !confirm('Start over? Your answers and this film will be cleared from this page.')) return;
    clearHash();
    state.answers = QUESTIONS.map(() => '');
    state.step = 0;
    state.film = null;
    state.source = null;
    state.shareUrl = null;
    goHome();
  });
}

function renderShareConfirm(panel) {
  panel.hidden = false;
  panel.innerHTML = `
    <p class="share-title">Create a share link?</p>
    <p class="share-copy">
      Anyone with the link can read the finished film. It may quote your answers directly. Create a link only if you’re comfortable sharing those details.
    </p>
    <p class="form-error" role="alert"></p>
    <div class="share-actions">
      <button class="btn text" type="button" data-share="cancel">Not now</button>
      <button class="btn primary" type="button" data-share="create">Create link</button>
    </div>`;
  const create = panel.querySelector('[data-share="create"]');
  const err = panel.querySelector('.form-error');
  create.focus();
  panel.scrollIntoView({block:'nearest'});
  panel.querySelector('[data-share="cancel"]').addEventListener('click', () => {
    panel.hidden = true;
    panel.innerHTML = '';
  });
  create.addEventListener('click', async () => {
    create.disabled = true;
    create.textContent = 'Creating…';
    err.textContent = '';
    try {
      const current = state.film;
      const id = await shareFilm(current);
      if (current !== state.film) return;
      state.shareUrl = `${location.origin}${location.pathname}#watch=${encodeURIComponent(id)}`;
      chime(1.5);
      renderShareLink(panel, state.shareUrl);
    } catch (e) {
      err.textContent = `No link was created. ${e.message}`;
      create.disabled = false;
      create.textContent = 'Try again';
    }
  });
}

function renderShareLink(panel, url) {
  panel.hidden = false;
  panel.innerHTML = `
    <p class="share-title">Your link is ready</p>
    <p class="share-copy">Anyone who has it can read this film.</p>
    <div class="link-row">
      <input class="link-input" type="text" readonly value="${esc(url)}" aria-label="Share link">
      <button class="btn primary" type="button" data-share="copy">Copy</button>
    </div>
    ${navigator.share ? '<button class="btn text" type="button" data-share="native">Send with…</button>' : ''}
    <p class="copied" aria-live="polite"></p>`;
  const input = panel.querySelector('.link-input');
  const copied = panel.querySelector('.copied');
  input.addEventListener('focus', () => input.select());
  panel.querySelector('[data-share="copy"]').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(url);
      copied.textContent = 'Copied to your clipboard.';
      chime(1.5);
    } catch {
      input.focus();
      input.select();
      copied.textContent = 'Press Ctrl or Cmd + C to copy.';
    }
  });
  const native = panel.querySelector('[data-share="native"]');
  if (native) {
    native.addEventListener('click', () => {
      navigator.share({ title: state.film.title, text: 'A short film about my 2026.', url }).catch(() => {});
    });
  }
}

/* ---------- Keepsake ---------- */

function printKeepsake() {
  const { film } = state;
  const keep = app.querySelector('.keepsake');
  const date = new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });
  keep.innerHTML = `
    <header>
      <p class="k-mark">The Year I Almost Forgot</p>
      <h1>${esc(film.title)}</h1>
      <p class="k-year">2026</p>
    </header>
    ${film.chapters
      .map(
        (c, n) => `
      <section>
        <p class="k-num">Chapter ${roman(n + 1)}</p>
        ${c.title ? `<h2>${esc(c.title)}</h2>` : ''}
        <p>${esc(c.text)}</p>
      </section>`
      )
      .join('')}
    ${film.closing ? `<p class="k-closing">${esc(film.closing)}</p>` : ''}
    <footer>Kept on ${esc(date)}</footer>`;
  const prevTitle = document.title;
  document.title = `${film.title} · Keepsake`;
  window.print();
  setTimeout(() => (document.title = prevTitle), 500);
}

/* ---------- Shared links ---------- */

async function openShared(id) {
  state.sharedId = id;
  setView(
    'compose',
    `
    <section class="compose" aria-busy="true">
      <div class="leader" aria-hidden="true"><span></span></div>
      <p class="eyebrow">Someone sent you a film</p>
      <h2 class="section-title">Threading the reel</h2>
    </section>`
  );
  try {
    const film = await loadSharedFilm(id);
    if (state.sharedId !== id) return;
    state.film = film;
    state.source = 'shared';
    setView(
      'home',
      `
      <section class="home">
        <p class="eyebrow rise" style="--d:0">A film was shared with you</p>
        <h1 class="film-title small focus-in" style="--d:1">${esc(film.title)}</h1>
        <p class="lede rise" style="--d:3">${film.chapters.length} short chapter${film.chapters.length === 1 ? '' : 's'} about someone's 2026. Turn the sound on if you like.</p>
        <div class="actions rise" style="--d:4">
          <button class="btn primary" type="button" data-act="play" data-autofocus>${icon('play')} Play the film</button>
          <button class="btn ghost" type="button" data-act="own">Make your own</button>
        </div>
      </section>`
    );
    view.querySelector('[data-act="play"]').addEventListener('click', () => {
      chime();
      goPlayer();
    });
    view.querySelector('[data-act="own"]').addEventListener('click', () => {
      clearHash();
      goQuestion(0);
    });
  } catch (err) {
    if (state.sharedId !== id) return;
    setView(
      'home',
      `
      <section class="home">
        <p class="eyebrow">This reel is missing</p>
        <h2 class="section-title">We could not open that film.</h2>
        <p class="lede">${esc(err.message)}</p>
        <div class="actions">
          <button class="btn primary" type="button" data-act="retry" data-autofocus>Try again</button>
          <button class="btn ghost" type="button" data-act="own">Make your own</button>
        </div>
      </section>`
    );
    view.querySelector('[data-act="retry"]').addEventListener('click', () => openShared(id));
    view.querySelector('[data-act="own"]').addEventListener('click', () => {
      clearHash();
      goQuestion(0);
    });
  }
}

function route() {
  const match = location.hash.match(/^#watch=([^&]+)/);
  if (match) {
    let id = match[1];
    try {
      id = decodeURIComponent(id);
    } catch {
      /* keep raw */
    }
    openShared(id);
  } else if (!document.body.dataset.view) {
    goHome();
  }
}

window.addEventListener('hashchange', route);
route();

// An AI draft can miss the meaning of a memory. Let the writer have the final cut.
function editFilm() {
  const film = state.film;
  const field = (name, label, value, max) => `
    <li class="answer">
      <label for="${name}">${label}</label>
      <div class="field">
        <textarea id="${name}" name="${name}" rows="1" required maxlength="${max}">${esc(value)}</textarea>
        <span class="field-line"></span>
      </div>
    </li>`;
  setView('review', `
    <form class="review">
      <p class="eyebrow">Final cut</p>
      <h2 class="section-title">Make it sound like you.</h2>
      <p class="sub">Change any line before you share. ${state.shareUrl ? 'Links you already sent will keep the earlier version.' : 'Your edits stay on this device.'}</p>
      <ul class="answers">
        ${field('title', 'Film title', film.title, 100)}
        ${film.chapters.map((ch,i) => field('t'+i, 'Chapter '+roman(i)+' title', ch.title, 100) + field('p'+i, 'Chapter '+roman(i)+' words', ch.text, 640)).join('')}
        ${field('closing','Closing line',film.closing,400)}
      </ul>
      <div class="review-actions">
        <button type="button" class="btn text">Cancel</button>
        <span class="spacer"></span>
        <button class="btn primary" type="submit">Keep changes</button>
      </div>
    </form>`);
  const form = view.querySelector('form');
  for (const area of form.querySelectorAll('textarea')) {
    autosize(area);
    area.oninput = () => {
      autosize(area);
      area.setCustomValidity(area.value.trim() ? '' : 'Write a few words here.');
    };
  }
  form.querySelector('button').onclick = goEnd;
  form.onsubmit = event => {
    event.preventDefault();
    const data = new FormData(form);
    const read = key => data.get(key).trim();
    state.film = {
      title: read('title'),
      chapters: film.chapters.map((_,i) => ({title:read('t'+i),text:read('p'+i)})),
      closing: read('closing')
    };
    state.shareUrl = null;
    goEnd();
  };
}
