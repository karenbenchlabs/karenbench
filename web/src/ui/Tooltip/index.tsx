import { cloneElement, isValidElement, useId, type ReactElement, type ReactNode } from 'react';
import { cx } from '../../lib/format';
import s from './Tooltip.module.css';

export interface TooltipProps {
  /* what the callout says */
  label: ReactNode;
  /* the thing it points at: one element that can take focus (a button, a link) */
  children: ReactElement<{ 'aria-describedby'?: string }>;
  side?: 'top' | 'bottom';
  /* where the label sits along the target, so it stays on screen near an edge */
  align?: 'start' | 'center' | 'end';
  className?: string;
}

/* A callout: a label on a hairline leader, as on a technical drawing. Opens on hover and on keyboard focus,
   with no script. The target is described by it for screen readers. */
export function Tooltip({ label, children, side = 'top', align = 'center', className }: TooltipProps) {
  const id = useId();
  const child = isValidElement(children) ? cloneElement(children, { 'aria-describedby': id }) : children;
  return (
    <span className={cx(s.wrap, className)}>
      {child}
      <span role="tooltip" id={id} className={cx(s.tip, s[side], s[align])}>
        <span className={s.text}>{label}</span>
      </span>
    </span>
  );
}
