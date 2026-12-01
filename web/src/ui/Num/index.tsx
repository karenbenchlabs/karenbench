import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { useInView, useReducedMotion } from '../../lib/motion';
import { cx } from '../../lib/format';
import s from './Num.module.css';

export interface NumProps {
  value: number;
  /* digits after the point */
  decimals?: number;
  /* group thousands with a comma */
  group?: boolean;
  /* how long the count takes, ms */
  duration?: number;
  /* wait before counting, ms (to land with the needle) */
  delay?: number;
  /* wait until the number is on screen before the first count */
  whenSeen?: boolean;
  /* reserve room for at least this many characters so nothing shifts while it counts */
  minChars?: number;
  className?: string;
}

function write(n: number, decimals: number, group: boolean): string {
  const fixed = n.toFixed(decimals);
  if (!group) return fixed;
  const [a, b] = fixed.split('.');
  const withCommas = a.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return b ? `${withCommas}.${b}` : withCommas;
}

const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

/* A number that counts to its value: from 0 the first time, from the old value after that.
   Tabular figures and a reserved width, so the line never moves. Screen readers get the final value only. */
export function Num({ value, decimals = 0, group = true, duration = 700, delay = 0, whenSeen = true, minChars, className }: NumProps) {
  const reduced = useReducedMotion();
  const [ref, seen] = useInView<HTMLSpanElement>({ once: true, margin: '0px 0px -8% 0px' });
  const [shown, setShown] = useState(0);
  const from = useRef(0);
  const go = !whenSeen || seen;

  useEffect(() => {
    if (!go) return;
    if (reduced || duration <= 0) {
      from.current = value;
      setShown(value);
      return;
    }
    const a = from.current;
    const b = value;
    if (a === b) {
      setShown(b);
      return;
    }
    let raf = 0;
    let t0 = 0;
    const step = (now: number) => {
      if (!t0) t0 = now + delay;
      const t = Math.max(0, Math.min(1, (now - t0) / duration));
      const x = a + (b - a) * easeOut(t);
      from.current = x;
      setShown(x);
      if (t < 1) raf = requestAnimationFrame(step);
      else from.current = b;
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, go, reduced, duration, delay]);

  const final = write(value, decimals, group);
  const chars = Math.max(minChars ?? 0, final.length);
  return (
    <span ref={ref} className={cx(s.num, className)} style={{ '--ch': chars } as CSSProperties}>
      <span aria-hidden="true">{write(shown, decimals, group)}</span>
      <span className="sr-only">{final}</span>
    </span>
  );
}
