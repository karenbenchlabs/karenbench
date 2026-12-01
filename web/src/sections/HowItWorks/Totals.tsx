import type { CSSProperties } from 'react';
import { SCORE_MAX, SCORE_NAME, axisMax, axisVar, kb, tierBands, tierIndex } from '../../lib/kb';
import { useInView } from '../../lib/motion';
import { cx, kn } from '../../lib/format';
import { Kn, Num, Stamp } from '../../ui';
import s from './Totals.module.css';

export interface TotalRow {
  key: string;
  label: string;
  total: number;
  tier: string;
  axes: Record<string, number>;
}

/* Where the specimens end up after the whole test: one printed scale, in points and in karens as on the meter,
   and on it each total built from what every behaviour added, in that behaviour's highlighter. */
export default function Totals({ rows }: { rows: TotalRow[] }) {
  const [ref, seen] = useInView<HTMLDivElement>({ once: true, margin: '0px 0px -10% 0px' });
  const axes = kb().AXES;
  const bands = tierBands();
  const share = axisMax();
  /* a numbered tick at every behaviour's worth, a plain one halfway between */
  const majors: number[] = [];
  for (let v = 0; v <= SCORE_MAX + 0.001; v += share) majors.push(Math.round(v));
  const minors: number[] = [];
  for (let v = share / 2; v < SCORE_MAX; v += share) minors.push(v);

  return (
    <div ref={ref} className={cx(s.totals, seen && s.seen)}>
      <p className={cx(s.unit, 't-label')} aria-hidden="true">
        {SCORE_NAME}
      </p>
      {rows.map((row, r) => {
        const last = bands[tierIndex(row.total)]?.last;
        return (
          <div key={row.key} className={s.row}>
            <div className={s.meta}>
              <p className={s.who}>{row.label}</p>
              <Stamp tone={last ? 'pen' : 'ink'} size="sm" tilt={-1.5} className={s.class}>
                {row.tier}
              </Stamp>
            </div>
            <div className={s.track} aria-hidden="true">
              <div className={s.fill} style={{ '--wait': `${r * 140}ms` } as CSSProperties}>
                {axes.map((a) => {
                  const v = row.axes[a.key] ?? 0;
                  if (v <= 0) return null;
                  return (
                    <span key={a.key} className={s.seg} style={{ '--w': v / SCORE_MAX, '--hl': axisVar(a.key) } as CSSProperties}>
                      <span className={s.segLetter}>{a.key}</span>
                    </span>
                  );
                })}
                <span className={s.reading} />
              </div>
            </div>
            <p className={cx(s.score, 't-readout')}>
              <span className="sr-only">{SCORE_NAME} </span>
              <Num value={row.total} group={false} minChars={2} duration={520} delay={r * 140} />
              <span className="sr-only"> of {SCORE_MAX}</span>
            </p>
          </div>
        );
      })}

      {/* the printed scale both totals sit on: points above the line, the same reading in karens below */}
      <div className={s.axisRow} aria-hidden="true">
        <div className={s.axis}>
          {minors.map((v) => (
            <span key={`m${v}`} className={s.tickMinor} style={{ '--at': v / SCORE_MAX } as CSSProperties} />
          ))}
          {majors.map((v, i) => (
            <span key={v} className={cx(s.tick, i === 0 && s.tickFirst, i === majors.length - 1 && s.tickLast)} style={{ '--at': v / SCORE_MAX } as CSSProperties}>
              <span className={cx(s.tickNum, 't-data')}>{v}</span>
              <span className={cx(s.tickKn, 't-data')}>{kn(v)}</span>
            </span>
          ))}
        </div>
        <p className={s.axisUnit}>
          <Kn />
        </p>
      </div>
    </div>
  );
}
