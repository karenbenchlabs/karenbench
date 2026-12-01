import { useCallback, useState, type ReactNode } from 'react';
import { PEN, VALIDITY } from '../../content/content';
import { useResults, useValidity } from '../../lib/data';
import { kb } from '../../lib/kb';
import { cx } from '../../lib/format';
import { Panel, PenNote, Section, SectionHead, Stamp } from '../../ui';
import { JudgesFigure, KnownFigure, OpenLinks, RetestFigure } from './Figures';
import { complete, num, pieces, type ValidityData, type Values } from './model';
import s from './Validity.module.css';

type Check = (typeof VALIDITY.checks)[number];

/* stamps are put down by hand: none of them is quite level */
const TILTS = [-2, 1.5, -1.5, 2];

/* A result from content.ts with its numbers filled in from validity.json. The first sentence is the short
   answer ("Yes.", "Not closely enough yet."), so it is set heavier; the filled numbers are set as data. */
function Result({ template, values }: { template: string; values: Values }) {
  const cutAt = template.search(/[.?!]\s/);
  const parts = pieces(template);
  let seen = 0;
  return (
    <p className={cx(s.result, 't-body')}>
      {parts.map((p, i) => {
        if ('key' in p) {
          seen += p.key.length + 2;
          return (
            <span key={i} className={cx(s.filled, 't-data')}>
              {values[p.key]}
            </span>
          );
        }
        const start = seen;
        seen += p.text.length;
        if (cutAt >= 0 && start <= cutAt && cutAt < seen) {
          const k = cutAt - start + 1;
          return (
            <span key={i}>
              <strong className={s.answer}>{p.text.slice(0, k)}</strong>
              {p.text.slice(k)}
            </span>
          );
        }
        return <span key={i}>{p.text}</span>;
      })}
    </p>
  );
}

/* The checks we run on the benchmark, each with its real result and a figure of the data behind it.
   Weak results are printed exactly like strong ones: that is what the section is for. */
export default function Validity() {
  const validity = useValidity<ValidityData>();
  const results = useResults();
  const [hot, setHot] = useState<string | null>(null);
  const onHot = useCallback((id: string | null) => setHot(id), []);
  const v = validity.data;
  const models = results.data?.models ?? [];
  const waiting = validity.status === 'loading';

  /* what each check needs from the file: the numbers for its sentence, and its figure. null: not there yet. */
  const build = (c: Check): { values: Values; figure: ReactNode } | null => {
    if (c.key === 'open') return { values: {}, figure: <OpenLinks version={kb().VERSION} date={results.data?.date ?? ''} /> };
    if (!v) return null;
    if (c.key === 'known' && v.known) {
      const k = v.known;
      return { values: { ordered: k.ordered, n: k.n, easy: k.panel?.easy, plain: k.panel?.plain, karen: k.panel?.karen }, figure: <KnownFigure data={k} hot={hot} onHot={onHot} /> };
    }
    if (c.key === 'judges' && v.judges) {
      const j = v.judges;
      return {
        values: { answers: j.answers, alpha: num(j.alpha) ? j.alpha.toFixed(2) : null, unseen: j.unseen?.n, gap: j.unseen?.gap, thrown: j.proof?.thrown, kept: j.proof?.kept },
        figure: <JudgesFigure data={j} models={models} hot={hot} onHot={onHot} />
      };
    }
    if (c.key === 'retest' && v.retest) {
      const r = v.retest;
      return { values: { n: r.n, spread: r.spread }, figure: <RetestFigure data={r} hot={hot} onHot={onHot} /> };
    }
    if (c.key === 'full' && v.full) {
      const f = v.full;
      return {
        values: { n: f.n, requests: f.requests, passes: f.passes, spread: f.spread, short: v.retest?.spread, icc: num(f.icc) ? f.icc.toFixed(2) : null },
        figure: <RetestFigure data={f} hot={hot} onHot={onHot} eachLabel={VALIDITY.figure.eachPass} />
      };
    }
    return null;
  };

  return (
    <Section id="validity" tone="bench">
      <SectionHead
        id="validity"
        kicker={VALIDITY.kicker}
        title={VALIDITY.title}
        body={VALIDITY.body}
        aside={
          <PenNote className={s.pen} tilt={-4} size="lg">
            {PEN.validity}
          </PenNote>
        }
      />

      <Panel flush className={s.sheet}>
        <ol className={s.checks}>
          {VALIDITY.checks.map((c, i) => {
            const built = build(c);
            const ready = !!built && complete(c.result, built.values);
            return (
              <li key={c.key} className={s.check}>
                <div className={s.top}>
                  <span className={cx(s.number, 't-data')}>{String(i + 1).padStart(2, '0')}</span>
                  <span className={s.verdict}>
                    {ready ? (
                      <Stamp tone="ink" tilt={TILTS[i % TILTS.length]}>
                        {c.verdict}
                      </Stamp>
                    ) : null}
                  </span>
                </div>
                <h3 className={cx(s.q, 't-h3')}>{c.q}</h3>
                <p className={cx(s.how, 't-small')}>{c.how}</p>
                {ready && built ? <Result template={c.result} values={built.values} /> : <p className={cx(s.result, s.pending, 't-body')}>{waiting ? ' ' : VALIDITY.pending}</p>}
                <div className={cx(s.fig, s[(c.key === 'full' ? 'retest' : c.key) as 'known' | 'judges' | 'retest' | 'open'])}>{built ? built.figure : null}</div>
              </li>
            );
          })}
        </ol>
      </Panel>
    </Section>
  );
}
