import { useEffect, useRef, useState } from 'react';
import { axisMax, axisVar, kb } from '../../lib/kb';
import { useReducedMotion } from '../../lib/motion';
import { cx, one } from '../../lib/format';
import s from './Radar.module.css';

export interface RadarProps {
  /* readings by behaviour key, each 0 to max. Missing keys read 0. */
  values: Record<string, number> | null;
  /* top of every spoke; defaults to an equal share of 100 */
  max?: number;
  /* a second, fainter outline to compare against (for example the median) */
  ghost?: Record<string, number> | null;
  /* the letter chips at the corners */
  letters?: boolean;
  /* what a screen reader says; defaults to a list of the readings */
  label?: string;
  className?: string;
}

const SIZE = 240;
const C = SIZE / 2;
const R = 84;
const R0 = R * 0.13;
const R_LETTER = R + 21;

const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

/* The behaviours as a figure with one corner each. The number of corners comes from KarenBench.AXES.
   Each behaviour's share of the figure is filled with its own highlighter, so the shape and the colours
   say the same thing. Fills the width of its parent, square. */
export function Radar({ values, max, ghost, letters = true, label, className }: RadarProps) {
  const axes = kb().AXES;
  const n = axes.length;
  const top = max ?? axisMax();
  const reduced = useReducedMotion();
  const target = axes.map((a) => Math.max(0, Math.min(top, values?.[a.key] ?? 0)));
  const key = target.join(',');
  const [shown, setShown] = useState<number[]>(target);
  const from = useRef<number[]>(target);

  useEffect(() => {
    const a = from.current;
    const b = key.split(',').map(Number);
    if (reduced || a.length !== b.length) {
      from.current = b;
      setShown(b);
      return;
    }
    let raf = 0;
    let t0 = 0;
    const step = (now: number) => {
      if (!t0) t0 = now;
      const t = Math.min(1, (now - t0) / 420);
      const e = easeOut(t);
      const cur = b.map((v, i) => a[i] + (v - a[i]) * e);
      from.current = cur;
      setShown(cur);
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [key, reduced]);

  if (n < 3) return null;

  const ang = (i: number) => (-90 + (360 / n) * i) * (Math.PI / 180);
  const at = (i: number, r: number): [number, number] => [C + r * Math.cos(ang(i)), C + r * Math.sin(ang(i))];
  const rOf = (v: number) => R0 + (R - R0) * (top > 0 ? v / top : 0);
  const poly = (pts: Array<[number, number]>) => pts.map((p) => `${p[0].toFixed(2)},${p[1].toFixed(2)}`).join(' ');
  const ring = (r: number) => poly(axes.map((_, i) => at(i, r)));

  const vals = shown.length === n ? shown : target;
  const P = vals.map((v, i) => at(i, rOf(v)));
  const mid = (a: [number, number], b: [number, number]): [number, number] => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const ghostPts = ghost ? axes.map((a, i) => at(i, rOf(Math.max(0, Math.min(top, ghost[a.key] ?? 0))))) : null;

  const spoken = label ?? axes.map((a, i) => `${a.name} ${one(target[i])} of ${top}`).join(', ');

  return (
    <svg className={cx(s.radar, className)} viewBox={`0 0 ${SIZE} ${SIZE}`} role="img" aria-label={spoken}>
      {/* the printed grid */}
      <g className={s.grid} fill="none">
        {[0.25, 0.5, 0.75, 1].map((f) => (
          <polygon key={f} points={ring(R0 + (R - R0) * f)} className={f === 1 ? s.edge : undefined} />
        ))}
        {axes.map((_, i) => {
          const [x0, y0] = at(i, R0);
          const [x1, y1] = at(i, R);
          return <line key={i} x1={x0} y1={y0} x2={x1} y2={y1} />;
        })}
      </g>

      {/* each behaviour's share of the figure, in its highlighter */}
      <g className={s.fills}>
        {axes.map((a, i) => {
          const prev = P[(i - 1 + n) % n];
          const next = P[(i + 1) % n];
          return <polygon key={a.key} points={poly([[C, C], mid(prev, P[i]), P[i], mid(P[i], next)])} fill={axisVar(a.key)} />;
        })}
      </g>

      {ghostPts ? <polygon points={poly(ghostPts)} className={s.ghost} fill="none" /> : null}
      <polygon points={poly(P)} className={s.shape} fill="none" />
      {P.map((p, i) => (
        <circle key={axes[i].key} cx={p[0]} cy={p[1]} r="2.6" className={s.vertex} />
      ))}

      {letters
        ? axes.map((a, i) => {
            const [x, y] = at(i, R_LETTER);
            return (
              <g key={a.key} transform={`translate(${x.toFixed(2)} ${y.toFixed(2)})`} aria-hidden="true">
                <rect x="-10" y="-10" width="20" height="20" rx="2" fill={axisVar(a.key)} transform="skewX(-7)" />
                <text className={s.letter} textAnchor="middle" dominantBaseline="central">
                  {a.key}
                </text>
              </g>
            );
          })
        : null}
    </svg>
  );
}
