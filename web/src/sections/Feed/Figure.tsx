import { useId } from 'react';
import { FEED } from '../../content/content';
import type { FeedFamily } from '../../lib/data';
import { SCORE_MAX, SCORE_NAME, tierBands } from '../../lib/kb';
import { cx, int } from '../../lib/format';
import { Lamp, Mark, Panel } from '../../ui';
import s from './Figure.module.css';

export interface FigureProps {
  /* null until the feed has answered */
  families: FeedFamily[] | null;
  hist: number[] | null;
  total: number;
  /* the feed is answering */
  live: boolean;
  /* the feed is not answering */
  down: boolean;
  /* the family now on the meter */
  pinned: string | null;
  onPin: (key: string | null) => void;
}

/* heights in px: every svg cell is as wide as its column and exactly this tall */
const ROW = 34;
const BAND = 30;
const HIST = 84;
const HIST_TOP = 18;
const AXIS = 28;
/* rows held open before the feed answers, so the plate does not grow when it does */
const HOLD = 6;

const pct = (v: number) => `${(Math.max(0, Math.min(SCORE_MAX, v)) / SCORE_MAX) * 100}%`;

/* The number of results behind a mark, the way a paper writes it: n = 4 */
function N({ value, className }: { value: number; className?: string }) {
  return (
    <span className={cx(s.n, 't-data', className)}>
      <span aria-hidden="true">
        <i className="t-notation">n</i>
        <span className={s.eq}>=</span>
        {int(value)}
      </span>
      <span className="sr-only">, {int(value)}</span>
    </span>
  );
}

/* One figure, two readings, one printed scale: the median of each AI family as a dot, and under it
   where every visitor result landed. The class band along the top is the one on the meter. */
export default function Figure({ families, hist, total, live, down, pinned, onPin }: FigureProps) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const bands = tierBands();
  const cuts = bands.filter((b) => b.min > 0).map((b) => b.min);
  const bins = hist && hist.length ? hist : null;
  const peak = bins ? Math.max(1, ...bins) : 1;
  const binW = bins ? SCORE_MAX / bins.length : SCORE_MAX / 10;
  const tens = Array.from({ length: SCORE_MAX / 10 + 1 }, (_, i) => i * 10);
  const fives = Array.from({ length: SCORE_MAX / 5 + 1 }, (_, i) => i * 5).filter((v) => v % 10 !== 0);
  const rows = families ?? [];
  const waiting = families === null && !down;
  const nothing = !waiting && rows.length === 0;

  const guides = (h: number) => cuts.map((c) => <line key={c} x1={pct(c)} x2={pct(c)} y1="0" y2={h} className={s.guide} />);

  return (
    <Panel className={s.figure} label={FEED.peopleTitle} aside={<Lamp on={live} />}>
      <div className={s.plot}>
        {/* the classes, as on the dial */}
        <div className={s.line} aria-hidden="true">
          <span />
          <svg className={s.cell} width="100%" height={BAND}>
            <defs>
              <pattern id={`${uid}h`} width="4.5" height="4.5" patternUnits="userSpaceOnUse" patternTransform="rotate(52)">
                <rect width="2.2" height="4.5" className={s.hatch} />
              </pattern>
            </defs>
            {bands.map((b) => (
              <g key={b.index}>
                <rect x={pct(b.min)} width={pct(b.max - b.min)} y={BAND - 9} height="5" className={s.band} style={b.last ? { fill: `url(#${uid}h)`, opacity: 1 } : undefined} />
                <text x={pct((b.min + b.max) / 2)} y={BAND - 15} textAnchor="middle" className={cx(s.className, b.last && s.classRed)}>
                  {b.name}
                </text>
              </g>
            ))}
            {cuts.map((c) => (
              <line key={c} x1={pct(c)} x2={pct(c)} y1={BAND - 11} y2={BAND} className={s.gap} />
            ))}
          </svg>
          <span className={s.pad} />
        </div>

        {/* one row per family: the median as a dot */}
        {rows.length ? (
          <ul className={s.rows}>
            {rows.map((f) => {
              const flip = f.median > SCORE_MAX * 0.82;
              return (
                <li
                  key={f.key}
                  tabIndex={0}
                  className={cx(s.line, s.row, pinned === f.key && s.rowOn)}
                  onPointerEnter={(e) => {
                    if (e.pointerType === 'mouse') onPin(f.key);
                  }}
                  onPointerLeave={(e) => {
                    if (e.pointerType === 'mouse') onPin(null);
                  }}
                  onFocus={(e) => {
                    if (e.currentTarget.matches(':focus-visible')) onPin(f.key);
                  }}
                  onBlur={() => onPin(null)}
                >
                  <span className={s.who}>
                    <Mark mark={f.mark} model={f.name} size={22} />
                    <span className={s.id}>
                      <span className={s.name}>{f.name}</span>
                      {/* on a phone the count sits under the name, so the scale gets the width */}
                      <N value={f.n} className={s.nUnder} />
                    </span>
                  </span>
                  <svg className={s.cell} width="100%" height={ROW} aria-hidden="true">
                    {guides(ROW)}
                    <line x1="0" x2="100%" y1={ROW / 2} y2={ROW / 2} className={s.lead} />
                    <circle cx={pct(f.median)} cy={ROW / 2} r="5" className={s.dot} />
                    <text x={pct(f.median)} dx={flip ? -11 : 11} y={ROW / 2} dy="0.36em" textAnchor={flip ? 'end' : 'start'} className={s.value}>
                      {f.median}
                    </text>
                  </svg>
                  <span className="sr-only">
                    , {SCORE_NAME} {f.median}
                  </span>
                  <N value={f.n} className={s.nSide} />
                </li>
              );
            })}
          </ul>
        ) : (
          /* held open: before the feed answers, or with nothing to plot yet */
          <div className={s.line}>
            <span />
            <div className={s.hold} style={{ minHeight: (waiting ? HOLD : 3) * ROW }}>
              {nothing ? <span className={cx(s.soon, 't-label')}>{FEED.peopleEmpty}</span> : null}
            </div>
            <span className={s.pad} />
          </div>
        )}

        {/* where every result landed, on the same scale */}
        <p className={s.sub}>
          <span className="t-label">{FEED.histTitle}</span>
          {bins ? <N value={total} /> : null}
        </p>
        <div className={s.line}>
          <span />
          <svg className={s.cell} width="100%" height={HIST} aria-hidden="true">
            {guides(HIST)}
            {(bins ?? []).map((c, i) => {
              const f = c / peak;
              const h = Math.max((HIST - HIST_TOP) * f, c > 0 ? 2 : 0);
              return (
                <g key={i}>
                  <rect x={pct(i * binW)} width={pct(binW)} y={HIST_TOP} height={HIST - HIST_TOP} className={s.bar} style={{ transform: `scaleY(${h / (HIST - HIST_TOP)})` }} />
                  {c > 0 ? (
                    <text x={pct((i + 0.5) * binW)} y={HIST - h - 5} textAnchor="middle" className={s.count}>
                      {int(c)}
                    </text>
                  ) : null}
                </g>
              );
            })}
          </svg>
          <span className={s.pad} />
        </div>

        {/* the printed scale */}
        <div className={s.line} aria-hidden="true">
          <span className={cx(s.axisName, 't-label')}>{SCORE_NAME}</span>
          <svg className={s.cell} width="100%" height={AXIS}>
            <line x1="0" x2="100%" y1="0.5" y2="0.5" className={s.axis} />
            {tens.map((v) => (
              <line key={v} x1={pct(v)} x2={pct(v)} y1="0" y2="7" className={s.axis} />
            ))}
            {fives.map((v) => (
              <line key={v} x1={pct(v)} x2={pct(v)} y1="0" y2="4" className={s.axisMinor} />
            ))}
            {tens.map((v) => (
              <text key={v} x={pct(v)} y="21" textAnchor="middle" className={cx(s.tick, v % 20 !== 0 && s.tickOdd)}>
                {v}
              </text>
            ))}
          </svg>
          <span className={s.pad} />
        </div>
      </div>

      {/* the histogram again, as a table, for a screen reader */}
      {bins ? (
        <table className="sr-only">
          <caption>{FEED.histTitle}</caption>
          <tbody>
            {bins.map((c, i) => (
              <tr key={i}>
                <th scope="row">
                  {i * binW} to {i + 1 === bins.length ? SCORE_MAX : (i + 1) * binW - 1}
                </th>
                <td>{int(c)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}

      <p className={cx(s.note, 't-small')}>{FEED.peopleNote}</p>
    </Panel>
  );
}
