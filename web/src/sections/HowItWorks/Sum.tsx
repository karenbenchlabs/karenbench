import { Fragment, type CSSProperties } from 'react';
import { SCORE_MAX, SCORE_NAME, axisMax, axisVar, kb } from '../../lib/kb';
import { cx } from '../../lib/format';
import { KnValue } from '../../ui';
import s from './Sum.module.css';

/* The sum, written out: every behaviour is worth the same share, and the shares make the whole scale.
   How many behaviours there are and what each is worth are read from the scorer.
   A grid that fills by column: the letter, the number under it, then the sign in a column of its own. */
export default function Sum({ className }: { className?: string }) {
  const axes = kb().AXES;
  if (!axes.length) return null;
  const share = axisMax();
  const worth = Number.isInteger(share) ? String(share) : share.toFixed(1);
  const spoken = `${axes.map((a) => `${a.name} ${worth}`).join(', ')}. ${SCORE_NAME} ${SCORE_MAX}.`;
  return (
    <div className={cx(s.sum, className)} role="img" aria-label={spoken}>
      {axes.map((a, i) => (
        <Fragment key={a.key}>
          {i > 0 ? <span className={s.sign}>+</span> : null}
          <span className={s.letter}>{a.key}</span>
          <span className={cx(s.worth, 't-readout')} style={{ '--hl': axisVar(a.key) } as CSSProperties}>
            {worth}
          </span>
        </Fragment>
      ))}
      <span className={s.sign}>=</span>
      <span className={cx(s.letter, s.name)}>{SCORE_NAME}</span>
      <span className={cx(s.whole, 't-readout')}>{SCORE_MAX}</span>
      <span className={s.unit}>
        <KnValue score={SCORE_MAX} />
      </span>
    </div>
  );
}
