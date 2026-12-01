import type { ReactNode } from 'react';
import { cx } from '../../lib/format';
import s from './SectionHead.module.css';

export interface SectionHeadProps {
  /* the id of the section this heads; the title gets `${id}-title` */
  id: string;
  kicker?: ReactNode;
  title: ReactNode;
  body?: ReactNode;
  /* something that belongs to the whole section and sits opposite the heading: a lamp, a filter, a link */
  aside?: ReactNode;
  /* heading level. A section title is h2. */
  level?: 2 | 3;
  className?: string;
}

/* The heading of a section: plate lettering for the kicker, the title, one paragraph.
   Text comes from content.ts. */
export function SectionHead({ id, kicker, title, body, aside, level = 2, className }: SectionHeadProps) {
  const H = level === 2 ? 'h2' : 'h3';
  return (
    <header className={cx(s.head, aside ? s.withAside : null, className)}>
      <div className={s.main}>
        {kicker ? (
          <p className={cx(s.kicker, 't-label')}>
            <span className={s.datum} aria-hidden="true" />
            {kicker}
          </p>
        ) : null}
        <H id={`${id}-title`} className={cx(s.title, level === 2 ? 't-h2' : 't-h3')}>
          {title}
        </H>
        {body ? <p className={cx(s.body, 't-lead')}>{body}</p> : null}
      </div>
      {aside ? <div className={s.aside}>{aside}</div> : null}
    </header>
  );
}
