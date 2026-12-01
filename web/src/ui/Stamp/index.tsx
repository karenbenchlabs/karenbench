import type { CSSProperties, ReactNode } from 'react';
import { cx } from '../../lib/format';
import s from './Stamp.module.css';

export interface StampProps {
  /* what the stamp says: a class name from KarenBench.TIERS */
  children: ReactNode;
  /* ink for every class; pen for the top class (the red line) */
  tone?: 'ink' | 'pen';
  size?: 'sm' | 'md' | 'lg';
  /* degrees off level */
  tilt?: number;
  /* when this changes the stamp comes down again */
  stampKey?: string | number;
  className?: string;
}

/* A class, as a rubber stamp: double rule, plate capitals, a little off level. It thumps when it changes. */
export function Stamp({ children, tone = 'ink', size = 'md', tilt = -2, stampKey, className }: StampProps) {
  return (
    <span className={cx(s.wrap, className)} style={{ '--tilt': `${tilt}deg` } as CSSProperties}>
      <span key={stampKey} className={cx(s.stamp, s[tone], s[size])}>
        {children}
      </span>
    </span>
  );
}
