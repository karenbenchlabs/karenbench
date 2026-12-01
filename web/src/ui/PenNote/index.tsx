import type { CSSProperties, ReactNode } from 'react';
import { cx } from '../../lib/format';
import s from './PenNote.module.css';

export interface PenNoteProps {
  /* a line from PEN in content.ts */
  children: ReactNode;
  /* degrees off level; keep it between -8 and 8 */
  tilt?: number;
  size?: 'sm' | 'md' | 'lg';
  /* wait before it is written, ms */
  delay?: number;
  /* place it with your own class: absolute, in white space, never over content */
  className?: string;
}

/* Something Karen wrote on the page. Decoration: hidden from screen readers, never interactive,
   never the only place a fact appears. At most one per section. */
export function PenNote({ children, tilt = -4, size = 'md', delay = 0, className }: PenNoteProps) {
  return (
    <span className={cx(s.note, s[size], className)} style={{ '--tilt': `${tilt}deg`, '--delay': `${delay}ms` } as CSSProperties} aria-hidden="true">
      {children}
    </span>
  );
}

export interface PenSquiggleProps {
  delay?: number;
  className?: string;
}

/* The wave from under the Kn mark, as an underline. Stretches to the width of whatever it is placed under. */
export function PenSquiggle({ delay = 0, className }: PenSquiggleProps) {
  return (
    <svg className={cx(s.squiggle, className)} viewBox="0 0 120 12" preserveAspectRatio="none" aria-hidden="true" style={{ '--delay': `${delay}ms` } as CSSProperties}>
      <path d="M2 8 q14.5 -8 29 0 t29 0 t29 0 t29 0" fill="none" stroke="currentColor" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/* One star out of five, in pen. For the footer. */
export function PenStars({ of = 5, lit = 1, className }: { of?: number; lit?: number; className?: string }) {
  const star = 'M10 1.6l2.5 5.4 5.9.7-4.4 4 1.2 5.8L10 14.6 4.8 17.5 6 11.7l-4.4-4 5.9-.7z';
  return (
    <svg className={cx(s.stars, className)} viewBox={`0 0 ${of * 22} 20`} width={of * 22} height={20} aria-hidden="true">
      {Array.from({ length: of }, (_, i) => (
        <path key={i} d={star} transform={`translate(${i * 22} 0) rotate(${(i % 2 ? 4 : -5) + i} 10 10)`} fill={i < lit ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
      ))}
    </svg>
  );
}
