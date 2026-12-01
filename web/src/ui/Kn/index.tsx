import { kn as knText, cx } from '../../lib/format';
import s from './Kn.module.css';

/* The unit symbol, set the way the mark sets it. Never type "Kn" as plain text beside a number. */
export function Kn({ className }: { className?: string }) {
  return (
    <abbr className={cx(s.kn, 't-notation', className)} title="karen">
      Kn
    </abbr>
  );
}

/* A score written in karens: 27 becomes 0.27 Kn. */
export function KnValue({ score, className }: { score: number; className?: string }) {
  return (
    <span className={cx(s.value, className)}>
      <span className={s.figure}>{knText(score)}</span>
      {' '}
      <Kn />
    </span>
  );
}
