// Draws a 2:3 film poster for the finished film. The same image is shown on the
// end card and saved or shared, so what people see is exactly what they get.

const W = 1080;
const H = 1620;
const SERIF = '"Instrument Serif", Georgia, serif';
const SANS = '"Inter Variable", system-ui, sans-serif';

function load(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

// A single word wider than the measure (a pasted link, a long name) is broken
// into pieces so nothing is drawn off the poster.
function pieces(ctx, word, max) {
  if (ctx.measureText(word).width <= max) return [word];
  const out = [];
  let part = '';
  for (const ch of word) {
    if (part && ctx.measureText(part + ch).width > max) {
      out.push(part);
      part = ch;
    } else part += ch;
  }
  if (part) out.push(part);
  return out;
}

function wrap(ctx, text, max) {
  const words = String(text).split(/\s+/).flatMap((w) => pieces(ctx, w, max));
  const lines = [];
  let line = '';
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > max && line) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

// Same line count as a greedy wrap, but with the lines as even as possible,
// so a title never ends on a lonely word.
function balanced(ctx, text, max) {
  const count = wrap(ctx, text, max).length;
  if (count < 2) return wrap(ctx, text, max);
  let lo = max / count;
  let hi = max;
  for (let i = 0; i < 14; i++) {
    const mid = (lo + hi) / 2;
    if (wrap(ctx, text, mid).length > count) lo = mid;
    else hi = mid;
  }
  return wrap(ctx, text, hi);
}

function spaced(ctx, value) {
  if ('letterSpacing' in ctx) ctx.letterSpacing = value;
}

export async function drawPoster(film) {
  await Promise.all([
    document.fonts.load(`400 150px ${SERIF}`),
    document.fonts.load(`italic 400 46px ${SERIF}`),
    document.fonts.load(`500 22px ${SANS}`),
  ]);
  const art = await load('/scenes/shore.webp');
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // Crop the painting around the figure in the red coat.
  const sw = art.height * (W / H);
  const sx = Math.max(0, Math.min(art.width - sw, art.width * 0.724 - sw / 2));
  ctx.drawImage(art, sx, 0, sw, art.height, 0, 0, W, H);

  let g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, 'rgba(5,7,22,0.55)');
  g.addColorStop(0.5, 'rgba(5,7,22,0.12)');
  g.addColorStop(0.8, 'rgba(5,7,22,0.05)');
  g.addColorStop(0.9, 'rgba(5,7,22,0.7)');
  g.addColorStop(1, 'rgba(5,7,22,0.94)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';

  if (film.tagline) {
    ctx.font = `italic 400 46px ${SERIF}`;
    ctx.fillStyle = 'rgba(255,246,232,0.92)';
    balanced(ctx, film.tagline, 820).slice(0, 3).forEach((line, i) => ctx.fillText(line, W / 2, 132 + i * 56));
  }

  // Fit the title to at most three lines.
  let size = 168;
  let lines;
  do {
    ctx.font = `400 ${size}px ${SERIF}`;
    spaced(ctx, `${-size * 0.015}px`);
    lines = wrap(ctx, film.title, 920);
    size -= 6;
  } while ((lines.length > 3 || lines.some((l) => ctx.measureText(l).width > 960)) && size > 64);
  size += 6;
  ctx.font = `400 ${size}px ${SERIF}`;
  spaced(ctx, `${-size * 0.015}px`);
  lines = balanced(ctx, film.title, 920);
  const lh = size * 0.94;
  const base = 560 + (lines.length - 1) * lh * 0.5;
  ctx.fillStyle = '#fff7ea';
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 30;
  lines.forEach((line, i) => ctx.fillText(line, W / 2, base - (lines.length - 1 - i) * lh));
  ctx.shadowBlur = 0;

  ctx.font = `500 26px ${SANS}`;
  spaced(ctx, '14px');
  ctx.fillStyle = '#f7b68c';
  if (!/2026/.test(film.title)) ctx.fillText('2026', W / 2 + 7, base + 70);

  const names = ['You', ...(film.cast || []).map((c) => c.name)].slice(0, 5);
  ctx.font = `500 21px ${SANS}`;
  spaced(ctx, '4px');
  ctx.fillStyle = 'rgba(255,246,232,0.7)';
  const billing = [`STARRING ${names.join('  ·  ').toUpperCase()}`, film.director ? `A FILM BY ${film.director.toUpperCase()}` : 'WRITTEN FROM MEMORY'];
  let y = H - 170;
  for (const text of billing) {
    for (const line of wrap(ctx, text, 900).slice(0, 2)) {
      ctx.fillText(line, W / 2, y);
      y += 34;
    }
  }
  ctx.font = `500 17px ${SANS}`;
  spaced(ctx, '5px');
  ctx.fillStyle = 'rgba(255,246,232,0.42)';
  ctx.fillText('THE YEAR I ALMOST FORGOT', W / 2, H - 52);
  return canvas;
}

export const posterBlob = (canvas) => new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.92));
