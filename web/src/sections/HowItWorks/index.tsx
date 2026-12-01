import type { ReactNode } from 'react';
import { HOW } from '../../content/content';
import { kb } from '../../lib/kb';
import { cx } from '../../lib/format';
import { Chip, Section, SectionHead } from '../../ui';
import Demo from './Demo';
import Sum from './Sum';
import s from './HowItWorks.module.css';

/* The five behaviours, by name. Read down, the strokes spell the word. It is also the key to the marks. */
function Key() {
  const axes = kb().AXES;
  if (!axes.length) return null;
  return (
    <ul className={s.key}>
      {axes.map((a) => (
        <li key={a.key}>
          <Chip axis={a.key} name size="lg" />
        </li>
      ))}
    </ul>
  );
}

/* How it works: three steps down the left, and beside each one the part of the live plate that does it.
   Step 1 is the request, step 2 the marking, step 3 the sum. On a phone the steps come first, then the plate,
   and the plate's zones carry the same numerals. */
export default function HowItWorks() {
  const steps = HOW.steps;
  /* what a step shows under its words, by position: nothing, the key to the marks, the sum.
     The sum is one line that may not break: on a narrow phone it takes the whole row. */
  const figures: Array<{ node: ReactNode; wide?: boolean } | null> = [null, { node: <Key /> }, { node: <Sum />, wide: true }];
  /* the plate has three zones: steps and zones line up when there are three of each */
  const aligned = steps.length === 3;

  return (
    <Section id="how" tone="bench">
      <SectionHead id="how" kicker={HOW.kicker} title={HOW.title} />
      <div className={cx(s.layout, aligned && s.aligned)}>
        <ol className={s.steps}>
          {steps.map((step, i) => (
            <li key={step.n} className={s.step}>
              <span className={cx(s.num, 't-readout')} aria-hidden="true">
                {step.n}
              </span>
              <div className={s.words}>
                <h3 className={cx(s.title, 't-h3')}>{step.title}</h3>
                <p className={cx(s.body, 't-body')}>{step.body}</p>
              </div>
              {figures[i] ? <div className={cx(s.figure, figures[i]?.wide && s.figureWide)}>{figures[i]?.node}</div> : null}
            </li>
          ))}
        </ol>
        <Demo className={s.plate} />
      </div>
    </Section>
  );
}
