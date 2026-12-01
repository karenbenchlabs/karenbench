import type { ReactNode } from 'react';
import { cx } from '../../lib/format';
import s from './Section.module.css';

export interface SectionProps {
  /* the nav anchor */
  id: string;
  /* the band colour. Paper and bench alternate down the page; ink is used once, by Proof. */
  tone?: 'paper' | 'bench' | 'ink';
  /* id of the heading that names this section (SectionHead sets it as `${id}-title`) */
  labelledBy?: string;
  /* tighter band, for something that is not a full chapter (Proof, the footer) */
  compact?: boolean;
  className?: string;
  children: ReactNode;
}

/* The frame of a band: full width colour, the container, the vertical rhythm. Every section uses it,
   so no section sets its own outer padding. */
export function Section({ id, tone = 'paper', labelledBy, compact, className, children }: SectionProps) {
  return (
    <section id={id} data-tone={tone} aria-labelledby={labelledBy ?? `${id}-title`} className={cx(s.section, s[tone], compact && s.compact, className)}>
      <div className={cx('container', s.inner)}>{children}</div>
    </section>
  );
}
