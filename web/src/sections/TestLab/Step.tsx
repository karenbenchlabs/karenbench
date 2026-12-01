import type { ReactNode } from 'react';
import { cx } from '../../lib/format';
import s from './Step.module.css';

export interface StepHeadProps {
  /* which step of the procedure this is */
  n: number;
  id: string;
  /* the instruction, from content.ts */
  children: ReactNode;
  /* something in the white beside the heading (Karen's note) */
  aside?: ReactNode;
  className?: string;
}

/* The heading of one step: the datum square grown to hold a numeral, then the instruction. */
export function StepHead({ n, id, children, aside, className }: StepHeadProps) {
  return (
    <div className={cx(s.head, className)}>
      <h3 id={id} className={cx(s.title, 't-h3')}>
        <span className={cx(s.no, 't-readout')} aria-hidden="true">
          {n}
        </span>
        <span className="sr-only">{n}. </span>
        <span className={s.text}>{children}</span>
      </h3>
      {aside}
    </div>
  );
}
