import { useId, useState, useSyncExternalStore, type CSSProperties } from 'react';
import { PROOF, RESEARCH } from '../../content/content';
import { axisVar, kb, type KbAxis } from '../../lib/kb';
import { useInView } from '../../lib/motion';
import { cx } from '../../lib/format';
import { Chip } from '../../ui';
import { Tally } from './Tally';
import s from './Behaviours.module.css';

/* From this width the table has room for its columns; below it every behaviour is a block of its own. */
const WIDE = '(min-width: 1100px)';

function subscribeWide(cb: () => void) {
  const mq = window.matchMedia(WIDE);
  mq.addEventListener('change', cb);
  return () => mq.removeEventListener('change', cb);
}

function useWide(): boolean {
  return useSyncExternalStore(
    subscribeWide,
    () => window.matchMedia(WIDE).matches,
    () => false
  );
}

/* How many sources were read: the scorer says, and the page's own copy is the fallback. */
export function sourceCount(): number {
  const n = kb().SOURCES;
  return typeof n === 'number' && n > 0 ? n : RESEARCH.sourceCount;
}

/* [behaviour as the sources put it, how many of them name it] */
function basisOf(axis: KbAxis): Array<[string, number]> {
  const out: Array<[string, number]> = [];
  for (const row of axis.basis ?? []) {
    if (Array.isArray(row) && typeof row[0] === 'string' && typeof row[1] === 'number') out.push([row[0], row[1]]);
  }
  return out;
}

const COLUMNS = {
  human: 'What people mean',
  ai: 'What it looks like in an AI',
  measure: 'How we measure it',
  sources: 'Sources that name it',
  signs: 'Signs we look for',
  requests: 'Requests'
};

/* The centre of the section: every behaviour we measure, from what people mean by it, to what it looks like
   in an AI, to how the test catches it, with the count of sources beside it.
   One row is always open and shows the signs the scorer looks for. Pointing at a row, or reaching it by
   keyboard, opens it. In the table the room for the signs is kept in every row, so nothing moves.
   Below the table width a row opens and closes with its button. */
export default function Behaviours() {
  const uid = useId();
  const { AXES, ITEMS } = kb();
  const wide = useWide();
  const of = sourceCount();
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState<ReadonlySet<number>>(() => new Set([0]));
  const [ref, seen] = useInView<HTMLDivElement>({ once: true, margin: '0px 0px -8% 0px' });

  const rows = AXES.map((axis) => ({ axis, facet: RESEARCH.facets.find((f) => f.key === axis.key) })).filter((r) => r.facet);
  if (!rows.length) return null;
  const caption = PROOF.facts.find((f) => f.key === 'axes')?.label;

  const toggle = (i: number) =>
    setOpen((was) => {
      const next = new Set(was);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });

  return (
    <div ref={ref} className={s.table} data-table>
      {caption ? (
        <h3 className={cx(s.caption, 't-label')}>
          <span className="t-data">{rows.length}</span> {caption}
        </h3>
      ) : null}

      <div className={cx(s.head, 't-label')} aria-hidden="true">
        <span />
        <span>{COLUMNS.human}</span>
        <span>{COLUMNS.ai}</span>
        <span>{COLUMNS.measure}</span>
        <span>
          {COLUMNS.sources} <span className={s.headOf}>of {of}</span>
        </span>
      </div>

      {rows.map(({ axis, facet }, i) => {
        if (!facet) return null;
        const signs = axis.signs ?? [];
        const basis = basisOf(axis);
        const asks = ITEMS.filter((it) => it.axis === axis.key);
        const shown = wide ? active === i : open.has(i);
        const nameId = `${uid}n${i}`;
        const signsId = `${uid}s${i}`;
        return (
          <section
            key={axis.key}
            data-row
            aria-labelledby={nameId}
            className={cx(s.row, shown && s.rowOn)}
            style={{ '--hl': axisVar(axis.key) } as CSSProperties}
            onPointerEnter={(e) => {
              if (e.pointerType === 'mouse') setActive(i);
            }}
          >
            <div className={s.name}>
              <h4 id={nameId} className={s.nameTitle}>
                <Chip axis={axis.key} name size="lg" />
              </h4>
              {signs.length ? (
                <button
                  type="button"
                  className={s.toggle}
                  aria-expanded={shown}
                  aria-controls={signsId}
                  onFocus={() => setActive(i)}
                  onClick={() => {
                    setActive(i);
                    toggle(i);
                  }}
                >
                  <span className="t-label">{COLUMNS.signs}</span>
                  <span className={cx(s.toggleCount, 't-data')}>{signs.length}</span>
                  <svg className={s.caret} viewBox="0 0 10 10" width="10" height="10" aria-hidden="true">
                    <path d="M2 3.5 5 6.5 8 3.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="square" />
                  </svg>
                </button>
              ) : null}
            </div>

            {signs.length ? (
              <ul id={signsId} className={s.signs}>
                {signs.map((sign, k) => (
                  <li key={k} className={s.sign} style={{ '--k': k } as CSSProperties}>
                    {sign}
                  </li>
                ))}
              </ul>
            ) : null}

            <dl className={s.cells}>
              <div className={cx(s.cell, s.human)}>
                <dt className={cx(s.term, 't-label')}>{COLUMNS.human}</dt>
                <dd className={s.said}>{facet.human}</dd>
              </div>
              <div className={cx(s.cell, s.ai)}>
                <dt className={cx(s.term, 't-label')}>{COLUMNS.ai}</dt>
                <dd className={s.said}>{facet.ai}</dd>
              </div>
              <div className={cx(s.cell, s.measure)}>
                <dt className={cx(s.term, 't-label')}>{COLUMNS.measure}</dt>
                <dd className={s.said}>
                  {facet.measure}
                  {asks.length ? (
                    <span className={s.asks}>
                      <span className={cx(s.asksLabel, 't-label')}>{COLUMNS.requests}</span>
                      {asks.map((it) => (
                        <span key={it.n} className={cx(s.ask, 't-data')}>
                          {it.n}
                        </span>
                      ))}
                    </span>
                  ) : null}
                </dd>
              </div>
              <div className={cx(s.cell, s.sources)}>
                <dt className={cx(s.term, 't-label')}>
                  {COLUMNS.sources} <span className={s.headOf}>of {of}</span>
                </dt>
                <dd className={s.tallies}>
                  {basis.map(([label, count]) => (
                    <Tally key={label} label={label} count={count} of={of} inked={seen} />
                  ))}
                </dd>
              </div>
            </dl>
          </section>
        );
      })}
    </div>
  );
}
