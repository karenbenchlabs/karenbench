import type { CSSProperties } from 'react';
import { RESEARCH } from '../../content/content';
import { cx } from '../../lib/format';
import s from './Timeline.module.css';

/* Units of the drawing. The ruler is as wide as the list under it, whatever that is. */
const W = 1000;
const LINE = 14;
const FOOT = 58;

/* The word's history as a printed ruler.
   Where there is room the ruler is true to scale, a tick a year, so the reader sees how long the word sat
   still and how fast the last part went. The moments could not be read at their true places (three of them
   fall within six years), so each hangs from the ruler on a leader and is set in an even row underneath.
   On a phone the ruler runs down the page and the moments follow each other. */
export default function Timeline({ className }: { className?: string }) {
  const moments = RESEARCH.timeline;
  if (!moments.length) return null;
  const years = moments.map((m) => parseInt(m.date, 10));
  const from = Math.min(...years);
  const to = Math.max(...years);
  const scaled = years.every((y) => Number.isFinite(y)) && to > from;
  const n = moments.length;
  const x = (year: number) => ((year - from) / (to - from)) * W;

  let minor = '';
  let five = '';
  let decade = '';
  const decades: number[] = [];
  let leaders = '';
  let dots = '';
  if (scaled) {
    for (let y = from; y <= to; y++) {
      const at = x(y).toFixed(2);
      if (y % 10 === 0) {
        decade += `M${at} ${LINE}V${LINE - 11}`;
        decades.push(y);
      } else if (y % 5 === 0) five += `M${at} ${LINE}V${LINE - 8}`;
      else minor += `M${at} ${LINE}V${LINE - 5}`;
    }
    /* A leader drops from the moment's true place, runs level to the column its words are set in, and
       drops again. Later moments run deeper, so no two leaders ever cross. */
    const step = (FOOT - LINE - 14) / Math.max(1, n - 1);
    moments.forEach((_, i) => {
      const a = x(years[i]).toFixed(2);
      const b = ((i / n) * W).toFixed(2);
      const level = (LINE + 7 + i * step).toFixed(2);
      leaders += `M${a} ${LINE}V${level}H${b}V${FOOT}`;
      dots += `M${a} ${LINE}h0`;
    });
  }

  return (
    <figure className={cx(s.timeline, className)}>
      <figcaption className={cx(s.caption, 't-label')}>
        The word, {moments[0].date} to {moments[n - 1].date}
      </figcaption>

      {scaled ? (
        <div className={s.ruler} aria-hidden="true">
          {decades.map((y) => (
            <span key={y} className={cx(s.decade, 't-data')} style={{ '--at': x(y) / W } as CSSProperties}>
              {y}
            </span>
          ))}
          <svg className={s.scale} viewBox={`0 0 ${W} ${FOOT}`} preserveAspectRatio="none" focusable="false">
            <path className={s.leader} d={leaders} />
            <path className={s.line} d={`M0 ${LINE}H${W}`} />
            <path className={s.tickMinor} d={minor} />
            <path className={s.tick} d={five} />
            <path className={s.tick} d={decade} />
            <path className={s.dot} d={dots} />
          </svg>
        </div>
      ) : null}

      <ol className={s.moments} style={{ '--n': n } as CSSProperties}>
        {moments.map((m) => (
          <li key={m.date} className={s.moment}>
            <span className={cx(s.date, 't-readout')}>{m.date}</span>
            <p className={s.what}>{m.what}</p>
          </li>
        ))}
      </ol>
    </figure>
  );
}
