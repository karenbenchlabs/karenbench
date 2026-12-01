/* The score card: a 1200 by 675 PNG drawn on a canvas, in the page's own design language.
   This is the picture people attach to a post, so it is laid out for the size a timeline shows it at
   (a little under half): one huge number, the class as a stamp, the dial, the five behaviours.
   Colours and faces are read from the page's tokens, so the card cannot drift from the site. */

import { PEN, SITE, TEST } from '../../content/content';
import { SCORE_MAX, SCORE_NAME, axisMax, kb, makerOf, markSrc, tierBands, tierIndex } from '../../lib/kb';
import { kn, one } from '../../lib/format';

export interface CardData {
  /* the name to print: what was typed, or the stand in for no name */
  who: string;
  total: number;
  axes: Record<string, number>;
  /* the day of the measurement, already written out */
  date: string;
}

const W = 1200;
const H = 675;
const M = 56;

type Ctx = CanvasRenderingContext2D;
type Width = 'normal' | 'semi-condensed' | 'condensed' | 'extra-condensed';

function tokens() {
  const cs = getComputedStyle(document.documentElement);
  const v = (name: string, fallback: string) => cs.getPropertyValue(name).trim() || fallback;
  return {
    ink: v('--ink', '#141417'),
    ink2: v('--ink-2', '#44464d'),
    ink3: v('--ink-3', '#676971'),
    paper: v('--paper', '#ffffff'),
    bench: v('--bench', '#eef0ed'),
    dial: v('--dial', '#f7f8f5'),
    rule2: v('--rule-2', 'rgba(20,20,23,.34)'),
    pen: v('--pen', '#e5177b'),
    hl: (key: string) => (/^[a-z]$/i.test(key) ? v(`--hl-${key.toLowerCase()}`, '') : '') || v('--hl-x', '#d9dcd6'),
    sans: v('--font-sans', 'Arial, sans-serif'),
    data: v('--font-data', 'monospace'),
    notation: v('--font-notation', 'Georgia, serif'),
    hand: v('--font-pen', 'cursive')
  };
}

function face(ctx: Ctx, family: string, size: number, weight = 400, width: Width = 'normal', style: 'normal' | 'italic' = 'normal') {
  ctx.font = `${style} ${weight} ${width} ${size}px ${family}`;
  /* where the engine has the separate property, say it there too */
  try {
    (ctx as unknown as { fontStretch: string }).fontStretch = width;
  } catch {
    /* older engines: the shorthand above is all there is */
  }
}

function track(ctx: Ctx, px: number) {
  if ('letterSpacing' in ctx) (ctx as unknown as { letterSpacing: string }).letterSpacing = `${px}px`;
}

function fit(ctx: Ctx, text: string, max: number): string {
  if (ctx.measureText(text).width <= max) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(`${t}…`).width > max) t = t.slice(0, -1);
  return `${t.trimEnd()}…`;
}

function plate(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/* the pen wave from under the Kn mark, as wide as asked */
function wave(ctx: Ctx, x: number, y: number, w: number, amp: number, humps: number) {
  const step = w / humps;
  ctx.beginPath();
  ctx.moveTo(x, y);
  for (let i = 0; i < humps; i++) {
    const x0 = x + i * step;
    ctx.quadraticCurveTo(x0 + step / 2, y + (i % 2 ? amp : -amp), x0 + step, y);
  }
  ctx.stroke();
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!src) return resolve(null);
    const im = new Image();
    im.decoding = 'async';
    im.onload = () => resolve(im);
    im.onerror = () => resolve(null);
    im.src = src;
  });
}

/* Two lines of about the same length, for a note that has to sit in a narrow gap. */
function twoLines(text: string): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length < 2) return [text];
  let best = 1;
  let bestGap = Infinity;
  for (let i = 1; i < words.length; i++) {
    const gap = Math.abs(words.slice(0, i).join(' ').length - words.slice(i).join(' ').length);
    if (gap < bestGap) {
      bestGap = gap;
      best = i;
    }
  }
  return [words.slice(0, best).join(' '), words.slice(best).join(' ')];
}

/* The dial, simplified: the class band, the scale, the unit and the needle. Same geometry as the Meter
   (a 120 degree sweep about a pivot below the window), in the Meter's own 560 by 268 units. */
function drawDial(ctx: Ctx, t: ReturnType<typeof tokens>, x: number, y: number, w: number, value: number) {
  const FW = 560;
  const FH = 268;
  const CX = 280;
  const CY = 332;
  const SWEEP = 120;
  const R_BAND = 286;
  const R_TICK = 274;
  const R_NUM = 236;
  const k = w / FW;
  const h = FH * k;
  const ang = (v: number) => ((((v - SCORE_MAX / 2) * SWEEP) / SCORE_MAX) * Math.PI) / 180;
  const pt = (r: number, v: number): [number, number] => [CX + r * Math.sin(ang(v)), CY - r * Math.cos(ang(v))];
  const bands = tierBands();
  const active = tierIndex(value);

  ctx.save();
  plate(ctx, x, y, w, h, 8);
  ctx.fillStyle = t.dial;
  ctx.fill();
  ctx.clip();
  ctx.translate(x, y);
  ctx.scale(k, k);

  /* the classes */
  ctx.lineCap = 'butt';
  for (const b of bands) {
    const on = b.index === active;
    if (b.last && !on) {
      ctx.strokeStyle = t.pen;
      ctx.lineWidth = 2.2;
      for (let v = b.min + 0.5; v < b.max - 0.9; v += 1.12) {
        const [x0, y0] = pt(R_BAND - 5, v);
        const [x1, y1] = pt(R_BAND + 5, v + 0.75);
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.stroke();
      }
      continue;
    }
    ctx.beginPath();
    ctx.arc(CX, CY, R_BAND, ang(b.min + 0.45) - Math.PI / 2, ang(b.max - 0.45) - Math.PI / 2);
    ctx.lineWidth = 10;
    ctx.globalAlpha = on ? 1 : 0.16;
    ctx.strokeStyle = on && b.last ? t.pen : t.ink;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  /* the scale */
  ctx.strokeStyle = t.ink;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(CX, CY, R_TICK, ang(0) - Math.PI / 2, ang(SCORE_MAX) - Math.PI / 2);
  ctx.stroke();
  for (let v = 0; v <= SCORE_MAX; v += 2) {
    const major = v % 10 === 0;
    const [x0, y0] = pt(R_TICK, v);
    const [x1, y1] = pt(R_TICK - (major ? 18 : 8), v);
    ctx.lineWidth = major ? 2.6 : 1.3;
    ctx.globalAlpha = major ? 1 : 0.7;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = t.ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  face(ctx, t.sans, 27, 620, 'condensed');
  for (let v = 0; v <= SCORE_MAX; v += 20) {
    const [nx, ny] = pt(R_NUM, v);
    ctx.fillText(String(v), nx, ny);
  }

  /* the unit, printed on the face the way a voltmeter prints V */
  ctx.textBaseline = 'alphabetic';
  face(ctx, t.notation, 58, 700, 'normal', 'italic');
  ctx.fillText('Kn', CX, 250);

  /* the needle, and the shade it throws */
  const needle = (fill: string, alpha: number, dx: number, dy: number) => {
    ctx.save();
    ctx.translate(CX + dx, CY + dy);
    ctx.rotate(ang(Math.max(0, Math.min(SCORE_MAX, value))));
    ctx.beginPath();
    ctx.moveTo(-3.2, -40);
    ctx.lineTo(-0.8, -283);
    ctx.lineTo(0.8, -283);
    ctx.lineTo(3.2, -40);
    ctx.closePath();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.restore();
  };
  needle(t.ink, 0.13, 4, 4.4);
  needle(t.pen, 1, 0, 0);
  ctx.restore();

  /* the edge of the window */
  plate(ctx, x + 0.75, y + 0.75, w - 1.5, h - 1.5, 8);
  ctx.strokeStyle = t.rule2;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  return h;
}

export async function drawCard(d: CardData): Promise<HTMLCanvasElement> {
  const t = tokens();
  const api = kb();
  const total = Math.max(0, Math.min(SCORE_MAX, Math.round(d.total)));
  const bands = tierBands();
  const band = bands[tierIndex(total)];
  const tier = api.tier(total);
  const maker = makerOf(d.who);

  /* the page's faces must be in before anything is measured or drawn */
  const fonts = document.fonts;
  if (fonts) {
    const sample = `${d.who} ${tier} ${TEST.cardLine} 0123456789`;
    await Promise.allSettled([
      fonts.load(`700 extra-condensed 100px ${t.sans}`, sample),
      fonts.load(`400 24px ${t.data}`, '0123456789.'),
      fonts.load(`italic 700 40px ${t.notation}`, 'Kn'),
      fonts.load(`400 40px ${t.hand}`, PEN.test)
    ]);
    await fonts.ready;
  }
  const logo = await loadImage(markSrc(maker?.mark));

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  ctx.textBaseline = 'alphabetic';

  /* paper */
  ctx.fillStyle = t.paper;
  ctx.fillRect(0, 0, W, H);

  /* the nameplate: the Kn mark, the name, the day */
  const KN = 58;
  plate(ctx, M + 1.5, 36 + 1.5, KN - 3, KN - 3, 8);
  ctx.fillStyle = t.paper;
  ctx.fill();
  ctx.strokeStyle = t.ink;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = t.ink;
  ctx.textAlign = 'center';
  face(ctx, t.notation, 31, 700, 'normal', 'italic');
  ctx.fillText('Kn', M + KN / 2, 36 + 39);
  ctx.strokeStyle = t.pen;
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  wave(ctx, M + 11, 36 + 48, KN - 22, 4.2, 2);

  ctx.textAlign = 'left';
  ctx.fillStyle = t.ink;
  face(ctx, t.sans, 37, 780, 'semi-condensed');
  ctx.fillText(SITE.name, M + KN + 16, 36 + 42);

  ctx.textAlign = 'right';
  ctx.fillStyle = t.ink3;
  face(ctx, t.data, 21, 400);
  ctx.fillText([api.VERSION ? `v${api.VERSION}` : '', d.date].filter(Boolean).join('   '), W - M, 36 + 40);

  ctx.strokeStyle = t.rule2;
  ctx.lineWidth = 1.5;
  ctx.lineCap = 'butt';
  ctx.beginPath();
  ctx.moveTo(M, 117);
  ctx.lineTo(W - M, 117);
  ctx.stroke();

  /* left: who, and the number */
  const LEFT_END = 606;
  const D = 52;
  const cx = M + D / 2;
  const cy = 172;
  ctx.beginPath();
  ctx.arc(cx, cy, D / 2 - 0.75, 0, Math.PI * 2);
  ctx.fillStyle = logo ? '#ffffff' : t.bench;
  ctx.fill();
  ctx.strokeStyle = t.rule2;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  let drawn = false;
  if (logo) {
    try {
      const side = D * 0.58;
      ctx.drawImage(logo, cx - side / 2, cy - side / 2, side, side);
      drawn = true;
    } catch {
      drawn = false;
    }
  }
  if (!drawn) {
    /* the neutral specimen ring, as the Mark component draws it */
    ctx.strokeStyle = t.ink3;
    ctx.lineWidth = 1.8;
    ctx.setLineDash([3.4, 3.4]);
    ctx.beginPath();
    ctx.arc(cx, cy, 11, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = t.ink3;
    ctx.beginPath();
    ctx.arc(cx, cy, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.textAlign = 'left';
  ctx.fillStyle = t.ink;
  face(ctx, t.sans, 42, 720, 'semi-condensed');
  ctx.fillText(fit(ctx, d.who, LEFT_END - (M + D + 16)), M + D + 16, 187);

  ctx.fillStyle = t.ink3;
  face(ctx, t.sans, 20, 650, 'condensed');
  track(ctx, 1.9);
  ctx.fillText(SCORE_NAME.toUpperCase(), M + 2, 248);
  track(ctx, 0);

  const BASE = 470;
  ctx.fillStyle = t.ink;
  face(ctx, t.sans, 276, 700, 'extra-condensed');
  track(ctx, -3);
  const digits = String(total);
  const scoreW = ctx.measureText(digits).width - 3;
  ctx.fillText(digits, M - 7, BASE);
  track(ctx, 0);
  const afterScore = M - 7 + scoreW + 26;

  /* the same reading in karens */
  ctx.fillStyle = t.ink2;
  face(ctx, t.data, 38, 400);
  const knText = kn(total);
  ctx.fillText(knText, afterScore, BASE);
  const knW = ctx.measureText(knText).width;
  ctx.fillStyle = t.ink;
  face(ctx, t.notation, 46, 700, 'normal', 'italic');
  ctx.fillText('Kn', afterScore + knW + 12, BASE);

  /* Karen's note, in the white beside the number */
  const noteRoom = LEFT_END - afterScore - 6;
  if (noteRoom > 120) {
    const lines = twoLines(PEN.test);
    let size = 62;
    face(ctx, t.hand, size, 400);
    const widest = Math.max(...lines.map((l) => ctx.measureText(l).width));
    if (widest > noteRoom) size = Math.max(34, Math.floor((size * noteRoom) / widest));
    face(ctx, t.hand, size, 400);
    ctx.save();
    ctx.translate(afterScore + 4, 332);
    ctx.rotate((-5 * Math.PI) / 180);
    ctx.fillStyle = t.pen;
    lines.forEach((l, i) => ctx.fillText(l, i ? size * 0.2 : 0, i * size * 0.86));
    ctx.restore();
  }

  /* the class, as a rubber stamp */
  const stampColor = band?.last ? t.pen : t.ink;
  face(ctx, t.sans, 30, 760, 'condensed');
  track(ctx, 3);
  const label = tier.toUpperCase();
  const labelW = ctx.measureText(label).width - 3;
  const SH = 58;
  const SW = labelW + 44;
  ctx.save();
  ctx.translate(M + 2, 530);
  ctx.rotate((-2 * Math.PI) / 180);
  ctx.globalAlpha = 0.92;
  ctx.strokeStyle = stampColor;
  ctx.lineWidth = 3;
  plate(ctx, 1.5, -SH / 2, SW, SH, 5);
  ctx.stroke();
  ctx.globalAlpha = 0.5;
  ctx.lineWidth = 1.5;
  plate(ctx, 7, -SH / 2 + 5.5, SW - 11, SH - 11, 2);
  ctx.stroke();
  ctx.globalAlpha = 0.92;
  ctx.fillStyle = stampColor;
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 1.5 + 22, 2);
  ctx.restore();
  ctx.textBaseline = 'alphabetic';
  track(ctx, 0);

  /* right: the dial, then the five behaviours */
  const RX = 640;
  const RW = W - M - RX;
  const dialH = drawDial(ctx, t, RX, 140, RW, total);

  const axes = api.AXES;
  const top = axisMax();
  const rowsTop = 140 + dialH + 20;
  const rowsEnd = 578;
  const pitch = axes.length ? Math.min(40, (rowsEnd - rowsTop) / axes.length) : 0;
  const SCALE_X = 884;
  const SCALE_W = 178;
  axes.forEach((a, i) => {
    const y = rowsTop + i * pitch;
    const mid = y + pitch / 2;
    const value = Math.max(0, Math.min(top, d.axes[a.key] ?? 0));
    const joined = a.name.toUpperCase().startsWith(a.key.toUpperCase());

    /* the stroke of highlighter sits on the initial, and the word runs on from it */
    face(ctx, t.sans, 23, 720, 'semi-condensed');
    const initial = joined ? a.name.slice(0, a.key.length) : a.key;
    const initialW = ctx.measureText(initial).width;
    const bh = Math.min(30, pitch - 6);
    ctx.save();
    ctx.translate(RX + 2, mid - bh / 2);
    ctx.transform(1, 0, -0.12, 1, bh * 0.06, 0);
    ctx.fillStyle = t.hl(a.key);
    plate(ctx, 0, 0, initialW + 11, bh, 2);
    ctx.fill();
    ctx.restore();
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillStyle = t.ink;
    ctx.fillText(initial, RX + 7, mid + 1.5);
    face(ctx, t.sans, 23, 560, 'semi-condensed');
    const rest = joined ? a.name.slice(a.key.length) : ` ${a.name}`;
    ctx.fillText(fit(ctx, rest, SCALE_X - 18 - (RX + 7 + initialW)), RX + 7 + initialW + (joined ? 0.5 : 8), mid + 1.5);

    /* the printed scale: a baseline with a tick at every quarter */
    const sy = mid + 9;
    ctx.strokeStyle = t.rule2;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(SCALE_X, sy);
    ctx.lineTo(SCALE_X + SCALE_W, sy);
    for (let q = 0; q <= 4; q++) {
      const qx = SCALE_X + (SCALE_W * q) / 4;
      ctx.moveTo(qx, sy);
      ctx.lineTo(qx, sy - (q === 4 ? 18 : 6));
    }
    ctx.stroke();
    if (value > 0) {
      const sw = (SCALE_W * value) / top;
      ctx.save();
      ctx.globalCompositeOperation = 'multiply';
      ctx.fillStyle = t.hl(a.key);
      ctx.fillRect(SCALE_X, sy - 17, sw, 15);
      ctx.restore();
      ctx.fillStyle = t.ink;
      ctx.fillRect(SCALE_X + sw - 2.5, sy - 17, 2.5, 15);
    }

    ctx.textAlign = 'right';
    ctx.fillStyle = t.ink;
    face(ctx, t.data, 22, 400);
    ctx.fillText(one(value), W - M, mid + 2);
  });
  ctx.textBaseline = 'alphabetic';

  /* the foot: the question, and where to go */
  const FOOT = 86;
  ctx.fillStyle = t.ink;
  ctx.fillRect(0, H - FOOT, W, FOOT);
  const address = SITE.url.replace(/^https?:\/\//, '').replace(/\/$/, '');
  ctx.fillStyle = t.paper;
  ctx.textAlign = 'right';
  face(ctx, t.sans, 31, 760, 'semi-condensed');
  ctx.fillText(address, W - M, H - FOOT / 2 + 11);
  const addressW = ctx.measureText(address).width;

  ctx.textAlign = 'left';
  let lineSize = 31;
  const lineRoom = W - 2 * M - addressW - 44;
  face(ctx, t.sans, lineSize, 520, 'semi-condensed');
  const lineW = ctx.measureText(TEST.cardLine).width;
  if (lineW > lineRoom) lineSize = Math.max(22, Math.floor((lineSize * lineRoom) / lineW));
  face(ctx, t.sans, lineSize, 520, 'semi-condensed');
  ctx.fillText(TEST.cardLine, M, H - FOOT / 2 + 11);

  /* the pen wave under her name, as in the headline */
  const word = 'Karen';
  const at = TEST.cardLine.indexOf(word);
  if (at >= 0) {
    const x0 = M + ctx.measureText(TEST.cardLine.slice(0, at)).width;
    const ww = ctx.measureText(word).width;
    ctx.strokeStyle = t.pen;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    wave(ctx, x0 - 1, H - FOOT / 2 + 21, ww + 2, 3.4, 4);
  }

  return canvas;
}

export async function cardBlob(d: CardData): Promise<Blob | null> {
  try {
    const canvas = await drawCard(d);
    return await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  } catch {
    return null;
  }
}

/* "karenbench grok 4.7 27.png" */
export function cardFileName(d: CardData): string {
  const words = `${SITE.name} ${d.who} ${Math.round(d.total)}`
    .toLowerCase()
    .replace(/[^a-z0-9.]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return `${words}.png`;
}

/* Hand the finished picture to the visitor. On a phone inside an app's own browser a link to a file often
   does nothing, so there the share sheet is tried first: it has "save image" in it. Never throws. */
export async function saveCard(blob: Blob, name: string): Promise<void> {
  try {
    const coarse = window.matchMedia('(pointer: coarse)').matches;
    if (coarse && typeof File === 'function' && typeof navigator.canShare === 'function') {
      const file = new File([blob], name, { type: 'image/png' });
      if (navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({ files: [file] });
          return;
        } catch (e) {
          /* closed by the visitor: done. Anything else: fall through to the link. */
          if (e instanceof DOMException && e.name === 'AbortError') return;
        }
      }
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
  } catch {
    /* nothing to show: the score on the page is still there */
  }
}
