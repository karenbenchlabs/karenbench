import type { CSSProperties } from 'react';
import { cx } from '../../lib/format';
import s from './Tally.module.css';

/* Tally marks are bundled in fives. */
const BUNDLE = 5;

export interface TallyProps {
  /* the behaviour, in the words the sources use */
  label: string;
  /* how many sources name it */
  count: number;
  /* out of how many sources read */
  of: number;
  /* ink the marks (set once the tally has been seen) */
  inked: boolean;
  className?: string;
}

/* One line of evidence: a stroke for every source we read, inked for each one that names the behaviour.
   Print, not highlighter: this is a count of sources, not a reading from the instrument. */
export function Tally({ label, count, of, inked, className }: TallyProps) {
  const total = Math.max(0, Math.round(of));
  const n = Math.max(0, Math.min(total, Math.round(count)));
  return (
    <div className={cx(s.tally, inked && s.inked, className)}>
      <p className={s.label}>{label}</p>
      <span className={s.marks} aria-hidden="true">
        {Array.from({ length: total }, (_, i) => (
          <span key={i} className={cx(s.mark, i < n && s.on, i % BUNDLE === BUNDLE - 1 && i < total - 1 && s.last)} style={{ '--i': i } as CSSProperties} />
        ))}
      </span>
      <p className={cx(s.count, 't-data')}>
        <span className={s.n}>{count}</span> of {of}
      </p>
    </div>
  );
}
