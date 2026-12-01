import { cx } from '../../lib/format';
import s from './Lamp.module.css';

export interface LampProps {
  /* lit: data is arriving. Unlit: the source is not answering. */
  on?: boolean;
  /* said to screen readers, for example "live" */
  label?: string;
  className?: string;
}

/* The pilot lamp. It is the only sign for live data on the page, and the only thing besides the meter
   that moves on its own. Put it beside the label of anything that can change while the page is open. */
export function Lamp({ on = true, label, className }: LampProps) {
  return (
    <span className={cx(s.lamp, on ? s.on : s.off, className)} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true} />
  );
}
