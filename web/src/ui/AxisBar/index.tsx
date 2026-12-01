import type { CSSProperties } from 'react';
import { axisMax, axisOf, axisVar } from '../../lib/kb';
import { cx, one } from '../../lib/format';
import { Chip } from '../Chip';
import s from './AxisBar.module.css';

export interface AxisBarProps {
  /* the behaviour's key from KarenBench.AXES */
  axis: string;
  /* the reading, 0 to max. null draws the empty scale and no number */
  value: number | null;
  /* top of the scale; defaults to an equal share of 100 (20 with five behaviours) */
  max?: number;
  /* row: letter, name, scale, value on one line. cell: a narrow column for five across on a phone. */
  layout?: 'row' | 'cell';
  className?: string;
}

/* One behaviour reading: a printed scale with a stroke of that behaviour's highlighter laid along it.
   Only the stroke moves, and only by transform. */
export function AxisBar({ axis, value, max, layout = 'row', className }: AxisBarProps) {
  const top = max ?? axisMax();
  const ax = axisOf(axis);
  const has = typeof value === 'number' && isFinite(value);
  const frac = has && top > 0 ? Math.max(0, Math.min(1, (value as number) / top)) : 0;
  return (
    <div className={cx(s.bar, s[layout], className)} style={{ '--hl': axisVar(axis), '--f': frac } as CSSProperties}>
      <span className={s.id}>
        <Chip axis={axis} name={layout === 'row'} size={layout === 'row' ? 'md' : 'sm'} label={ax?.name} />
      </span>
      <span className={s.scale} aria-hidden="true">
        <span className={s.stroke} />
      </span>
      <span className={cx(s.value, 't-data')}>
        {has ? one(value as number) : ''}
        {has ? <span className="sr-only"> of {top}</span> : null}
      </span>
    </div>
  );
}
