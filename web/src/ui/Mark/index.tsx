import type { CSSProperties } from 'react';
import { makerOf, markSrc } from '../../lib/kb';
import { cx } from '../../lib/format';
import s from './Mark.module.css';

export interface MarkProps {
  /* a model id ("x-ai/grok-4.7") or a name someone typed ("Grok 4"); the maker is looked up in makers.js */
  model?: string | null;
  /* or the mark key directly, as the feed gives it ("grok") */
  mark?: string | null;
  /* diameter of the disc in px, or "fill" to take the width of its parent */
  size?: number | 'fill';
  /* alt text. Leave empty when the model's name is printed next to the mark. */
  label?: string;
  /* load at once (first screen) instead of when it scrolls near */
  eager?: boolean;
  className?: string;
}

/* The maker's own mark on a white disc, unchanged: never recoloured, never redrawn.
   A maker we have no mark for gets the neutral specimen ring. */
export function Mark({ model, mark, size = 28, label = '', eager, className }: MarkProps) {
  const key = mark || makerOf(model)?.mark || '';
  const src = markSrc(key);
  const fill = size === 'fill';
  const inner = fill ? 24 : Math.round(size * 0.58);
  return (
    <span
      className={cx(s.mark, fill && s.fill, !src && s.unknown, className)}
      style={fill ? undefined : ({ '--d': `${size}px` } as CSSProperties)}
      role={!src && label ? 'img' : undefined}
      aria-label={!src && label ? label : undefined}
    >
      {src ? (
        <img src={src} width={inner} height={inner} alt={label} loading={eager ? 'eager' : 'lazy'} decoding="async" draggable={false} />
      ) : (
        <svg viewBox="0 0 24 24" width={inner} height={inner} aria-hidden="true">
          <circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" strokeWidth="1.4" strokeDasharray="2.6 2.6" />
          <circle cx="12" cy="12" r="2" fill="currentColor" />
        </svg>
      )}
    </span>
  );
}
