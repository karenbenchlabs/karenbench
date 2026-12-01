import type { CSSProperties } from 'react';
import { axisOf, axisVar } from '../../lib/kb';
import { cx } from '../../lib/format';
import s from './Chip.module.css';

export interface ChipProps {
  /* the behaviour's key from KarenBench.AXES, for example "K" */
  axis: string;
  /* also print the behaviour's name. When the name starts with its letter the stroke sits on the initial:
     [K]nows better, [A]sks for the manager. Read down a list, the strokes spell the word. */
  name?: boolean;
  size?: 'sm' | 'md' | 'lg';
  /* text for screen readers; defaults to the behaviour's name */
  label?: string;
  className?: string;
}

/* A behaviour, as a highlighter stroke over its letter. The colour means that behaviour everywhere on the page. */
export function Chip({ axis, name = false, size = 'md', label, className }: ChipProps) {
  const ax = axisOf(axis);
  const full = ax?.name ?? '';
  const spoken = label ?? (full || axis);
  const joined = full.toUpperCase().startsWith(axis.toUpperCase());
  const rest = joined ? full.slice(axis.length) : full;
  return (
    <span className={cx(s.chip, s[size], name && s.named, name && joined && s.joined, className)} style={{ '--hl': axisVar(axis) } as CSSProperties}>
      <span className={s.letter} aria-hidden="true">
        {axis}
      </span>
      {name && rest ? (
        <span className={s.name} aria-hidden="true">
          {rest}
        </span>
      ) : null}
      <span className="sr-only">{spoken}</span>
    </span>
  );
}
