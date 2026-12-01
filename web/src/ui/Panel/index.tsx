import type { HTMLAttributes, ReactNode } from 'react';
import { cx } from '../../lib/format';
import s from './Panel.module.css';

export interface PanelProps extends Omit<HTMLAttributes<HTMLElement>, 'title'> {
  /* paper: the default plate. bench: a recessed well. dial: the face of an instrument. */
  tone?: 'paper' | 'bench' | 'dial';
  /* plate lettering along the top edge */
  label?: ReactNode;
  /* something small at the right end of the label strip: a lamp, a counter, a control */
  aside?: ReactNode;
  /* the element to render */
  as?: 'div' | 'section' | 'article' | 'aside' | 'figure';
  /* no inner padding: the content runs to the edges */
  flush?: boolean;
  /* this plate is an object standing on the page (the hero instrument). One per page. */
  object?: boolean;
  children?: ReactNode;
}

/* A plate: paper, a hairline, a small radius, no shadow. Do not nest more than one deep. */
export function Panel({ tone = 'paper', label, aside, as = 'div', flush, object, className, children, ...rest }: PanelProps) {
  const Tag = as;
  return (
    <Tag className={cx(s.panel, s[tone], flush && s.flush, object && s.object, className)} {...rest}>
      {label || aside ? (
        <div className={s.strip}>
          <span className={cx(s.label, 't-label')}>{label}</span>
          {aside ? <span className={s.aside}>{aside}</span> : null}
        </div>
      ) : null}
      {flush ? children : <div className={s.body}>{children}</div>}
    </Tag>
  );
}
