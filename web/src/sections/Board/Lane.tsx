import type { CSSProperties } from 'react';
import { BOARD } from '../../content/content';
import type { ResultModel } from '../../lib/data';
import { SCORE_MAX, axisVar, kb, tierBands } from '../../lib/kb';
import { cx } from '../../lib/format';
import { runTicks, segments } from './model';
import s from './Lane.module.css';

/* Under this many points a stroke is too short to carry its letter. */
const LETTER_MIN = 3.4;

const pct = (v: number) => `${Math.max(0, Math.min(SCORE_MAX, v))}%`;

/* The hollow mark: where the judge panel put the same replies. */
function PanelMark({ className, style }: { className?: string; style?: CSSProperties }) {
  return (
    <svg className={className} style={style} viewBox="0 0 10 8" width="11" height="9" aria-hidden="true">
      <path d="M1.2 1h7.6L5 7z" />
    </svg>
  );
}

/* One model on the printed 0 to 100 scale.
   Above the line: the score as the behaviours it is made of, each a stroke of its highlighter, ending on
   the solid mark (the mean), and the hollow mark of the judge panel pointing down at its own score.
   Below the line: one tick for every run. Decoration for the eye: the same facts are in the row's text. */
export function Lane({ model, first }: { model: ResultModel; first: string | null }) {
  const axes = kb().AXES;
  const bands = tierBands();
  const segs = segments(model, first);
  const panel = model.panel && typeof model.panel.score === 'number' ? model.panel.score : null;
  return (
    <span className={s.lane} aria-hidden="true">
      <span className={s.grid}>
        {bands.slice(1).map((b) => (
          <i key={b.index} style={{ left: pct(b.min) }} />
        ))}
      </span>
      {/* how far one run moves, either side of the model on the meter */}
      <span className={s.tolerance} />
      <span className={s.inner}>
        {panel !== null ? <PanelMark className={s.panel} style={{ left: pct(panel) }} /> : null}
        <span className={s.strokes}>
          {axes.map((a) => {
            const g = segs[a.key];
            if (!g || g.w <= 0) return null;
            return (
              <span key={a.key} className={cx(s.slot, first && first !== a.key && s.slotDim)} style={{ '--x': g.x } as CSSProperties}>
                <span className={s.stroke} style={{ '--w': g.w / SCORE_MAX, '--hl': axisVar(a.key) } as CSSProperties}>
                  {g.w >= LETTER_MIN ? a.key : null}
                </span>
              </span>
            );
          })}
        </span>
        <span className={s.baseline} />
        <span className={s.mean} style={{ left: pct(model.score) }} />
        <span className={s.runs}>
          {runTicks(model.scores ?? []).map((t, i) => (
            <i key={i} style={{ left: pct(t.v), '--row': t.row } as CSSProperties} />
          ))}
        </span>
      </span>
    </span>
  );
}

/* The scale the lanes share, printed once at the head of the table: the classes from KarenBench.TIERS as a
   segmented band with their names on leaders, the last one hatched in pen like the red line on the meter,
   then the ticks and the number each class starts at. */
export function ScaleHead({ activeTier, className }: { activeTier: number; className?: string }) {
  const bands = tierBands();
  const major: string[] = [];
  const minor: string[] = [];
  for (let v = 0; v <= SCORE_MAX; v += 2) (v % 10 === 0 ? major : minor).push(`M${v} 0V${v % 10 === 0 ? 7 : 3.5}`);
  const stops = [...bands.map((b) => b.min), SCORE_MAX];
  return (
    <span className={cx(s.scale, className)} aria-hidden="true">
      <span className={s.names}>
        {bands.map((b, i) => {
          const edge = i === 0 ? s.nameFirst : b.last ? s.nameLast : null;
          const mid = (b.min + b.max) / 2;
          return (
            <span
              key={b.index}
              className={cx(s.name, i % 2 ? s.nameLow : s.nameHigh, edge, b.index === activeTier && s.nameOn, b.last && s.nameRed)}
              style={edge ? undefined : { left: pct(mid) }}
            >
              <span className={s.nameText}>{b.name}</span>
            </span>
          );
        })}
      </span>
      <span className={s.band}>
        {bands.map((b) => (
          <i key={b.index} className={cx(b.index === activeTier && s.bandOn, b.last && s.bandRed)} style={{ left: pct(b.min), width: `${b.max - b.min}%` }} />
        ))}
      </span>
      <svg className={s.ticks} viewBox={`0 0 ${SCORE_MAX} 7`} preserveAspectRatio="none" focusable="false">
        <path d={minor.join('')} className={s.tickMinor} />
        <path d={major.join('')} className={s.tickMajor} />
      </svg>
      <span className={cx(s.nums, 't-data')}>
        {stops.map((v) => (
          <span key={v} style={{ left: pct(v) }}>
            {v}
          </span>
        ))}
      </span>
    </span>
  );
}

/* What the three kinds of mark on a lane are. */
export function LaneKey({ className, runsLabel }: { className?: string; runsLabel?: string }) {
  return (
    <span className={cx(s.key, className)}>
      <span className={cx(s.keyItem, 't-label')}>
        <span className={s.keyMean} aria-hidden="true" />
        mean
      </span>
      <span className={cx(s.keyItem, 't-label')}>
        <span className={s.keyRun} aria-hidden="true" />
        {runsLabel ?? BOARD.runsLabel}
      </span>
      <span className={cx(s.keyItem, 't-label')}>
        <PanelMark className={s.keyPanel} />
        {BOARD.panelLabel}
      </span>
    </span>
  );
}
