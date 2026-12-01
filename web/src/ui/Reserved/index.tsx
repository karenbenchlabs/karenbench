import type { CSSProperties, ReactNode } from 'react';
import { cx } from '../../lib/format';
import s from './Reserved.module.css';

export interface ReservedProps {
  /* the height the real thing will have, so nothing moves when it arrives */
  height?: number | string;
  /* what it says. The only wording for something that is not there yet is "coming soon." (pass it from content.ts) */
  children: ReactNode;
  className?: string;
}

/* Space held for something that is not there yet: a section still to be built, data that has not arrived,
   a source that is not answering. Never a spinner, never an error box. */
export function Reserved({ height = 240, children, className }: ReservedProps) {
  return (
    <div className={cx(s.reserved, className)} style={{ '--h': typeof height === 'number' ? `${height}px` : height } as CSSProperties}>
      <span className={cx(s.text, 't-label')}>{children}</span>
    </div>
  );
}
