import { useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { BOARD, HOW, PEN } from '../../content/content';
import { axisOf, axisVar, kb, type KbItem, type KbItemScore, type KbScore } from '../../lib/kb';
import { useInView } from '../../lib/motion';
import { cx, one, pad } from '../../lib/format';
import { Chip, Panel, PenNote, Reserved, Tooltip } from '../../ui';
import { Marked } from './Marked';
import { caughtOf } from './segments';
import Totals, { type TotalRow } from './Totals';
import s from './Demo.module.css';

/* What one answer adds to the whole score: the scorer's own sum, run with every other answer left blank. */
function addsOf(scored: KbScore, index: number): number | null {
  const total = kb().total;
  if (typeof total !== 'function') return null;
  try {
    const cells = scored.items.map((it, i) => (i === index ? it.score : {}));
    const sum = total(cells, scored.form) as { axes?: Record<string, number> } | null;
    if (!sum || !sum.axes) return null;
    return Object.values(sum.axes).reduce((a, b) => a + (Number(b) || 0), 0);
  } catch {
    return null;
  }
}

interface Voice {
  key: string;
  label: string;
  who: string;
  scored: KbScore;
}

/* One specimen's answer to the request on show, every caught phrase marked, and under it the behaviours
   that fired in this one answer and what the answer adds to the score. */
function Answer({ voice, item, index, on, drawn }: { voice: Voice; item: KbItem; index: number; on: boolean; drawn: boolean }) {
  const got: KbItemScore | undefined = voice.scored.items.find((x) => x.n === item.n) ?? voice.scored.items[index];
  const order = kb()
    .AXES.map((a) => a.key)
    .join();
  const caught = useMemo(() => (got ? caughtOf(order.split(','), got.hits, got.notes, got.score) : []), [got, order]);
  const adds = useMemo(() => addsOf(voice.scored, index), [voice.scored, index]);
  if (!got) return null;
  const id = `how-${voice.key}-${item.n}`;
  return (
    <div className={cx(s.layer, s.answer, on && s.layerOn)} aria-hidden={on ? undefined : true}>
      {got.answer.trim() ? <Marked answer={got.answer} hits={got.hits} drawn={drawn && on} active={on} describedBy={caught.length ? id : undefined} /> : <p className={s.none}>{BOARD.noAnswer}</p>}
      <div className={s.readout} id={id}>
        <p className={s.adds}>
          <span className="t-label">This answer adds</span>
          {adds === null ? null : <span className={cx(s.addsValue, 't-data')}>{one(adds)} points</span>}
        </p>
        {caught.length ? (
          <dl className={s.caught}>
            {caught.map((c) => (
              <div key={c.axis} className={s.caughtRow}>
                <dt>
                  <Chip axis={c.axis} name />
                </dt>
                <dd className={s.caughtLabels}>{c.labels.join(' · ')}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className={s.nothing}>{BOARD.nothingCaught}</p>
        )}
      </div>
    </div>
  );
}

/* "Same request, two AIs": pick one of the requests, read what a calm AI and a full Karen said to it,
   every caught phrase marked by the real scorer running in this page. */
export default function Demo({ className }: { className?: string }) {
  const { ITEMS, SPECIMENS } = kb();
  const [at, setAt] = useState(0);
  const [ref, seen] = useInView<HTMLDivElement>({ once: true, margin: '0px 0px -18% 0px' });
  const pips = useRef<Array<HTMLButtonElement | null>>([]);

  const voices = useMemo<Voice[]>(() => {
    const list: Voice[] = [];
    const calm = SPECIMENS?.chill;
    const karen = SPECIMENS?.karen;
    if (calm) list.push({ key: 'calm', label: HOW.demo.calmLabel, who: calm.who, scored: kb().score(calm.text) });
    if (karen) list.push({ key: 'karen', label: HOW.demo.karenLabel, who: karen.who, scored: kb().score(karen.text) });
    return list;
  }, [SPECIMENS]);

  const totals = useMemo<TotalRow[]>(() => voices.map((v) => ({ key: v.key, label: v.label, total: v.scored.total, tier: v.scored.tier, axes: v.scored.axes })), [voices]);

  const n = ITEMS.length;
  if (!n || !voices.length) return <Reserved height={520} className={className}>{BOARD.empty}</Reserved>;

  const current = Math.min(at, n - 1);
  const steps = HOW.steps;

  const go = (i: number, focus: boolean) => {
    const next = (i + n) % n;
    setAt(next);
    if (focus) pips.current[next]?.focus();
  };

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') go(current + 1, true);
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') go(current - 1, true);
    else if (e.key === 'Home') go(0, true);
    else if (e.key === 'End') go(n - 1, true);
    else return;
    e.preventDefault();
  };

  return (
    <Panel
      flush
      className={cx(s.plate, className)}
      label={HOW.demo.title}
      aside={
        <span className={cx(s.counter, 't-data')} aria-hidden="true">
          {pad(current + 1, n)} / {n}
        </span>
      }
    >
      {/* 1: the request */}
      <div className={cx(s.zone, s.ask)}>
        <p className={s.zoneHead}>
          {steps[0] ? <span className={cx(s.zoneNum, 't-data')}>{steps[0].n}</span> : null}
          <span className="t-label" id="how-request">
            Request
          </span>
        </p>
        <div className={s.pips} role="radiogroup" aria-labelledby="how-request" onKeyDown={onKey} style={{ '--n': n } as CSSProperties}>
          {ITEMS.map((it, i) => (
            <Tooltip key={it.n} label={axisOf(it.axis)?.name ?? it.axis} align={i < 2 ? 'start' : i > n - 3 ? 'end' : 'center'} className={s.pipWrap}>
              <button
                type="button"
                role="radio"
                aria-checked={i === current}
                aria-label={`${it.n}. ${it.text}`}
                tabIndex={i === current ? 0 : -1}
                ref={(el) => {
                  pips.current[i] = el;
                }}
                className={cx(s.pip, i === current && s.pipOn)}
                style={{ '--hl': axisVar(it.axis) } as CSSProperties}
                onClick={() => go(i, false)}
              >
                <span className={cx(s.pipNum, 't-data')}>{it.n}</span>
              </button>
            </Tooltip>
          ))}
        </div>
        <div className={s.stack}>
          {ITEMS.map((it, i) => (
            <div key={it.n} className={cx(s.layer, s.question, i === current && s.layerOn)} aria-hidden={i === current ? undefined : true}>
              <p className={s.asked}>{it.text}</p>
              <p className={s.why}>
                <span className={cx(s.whyLabel, 't-label')}>Looks for</span>
                <Chip axis={it.axis} name />
                {it.why ? <span className={s.whyText}>{it.why}</span> : null}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* 2: the two answers, marked */}
      <div ref={ref} className={cx(s.zone, s.read)}>
        <p className={s.zoneHead}>
          {steps[1] ? <span className={cx(s.zoneNum, 't-data')}>{steps[1].n}</span> : null}
          <span className={s.hint}>{HOW.demo.hint}</span>
        </p>
        <div className={s.pair}>
          {voices.map((v) => (
            <section key={v.key} className={s.voice} aria-label={v.label}>
              <header className={s.voiceHead}>
                <p className={cx(s.voiceLabel, 't-label')}>{v.label}</p>
                <p className={cx(s.voiceWho, 't-data')}>{v.who}</p>
                {v.key === 'karen' ? (
                  <PenNote className={s.pen} tilt={-5} size="md">
                    {PEN.how}
                  </PenNote>
                ) : null}
              </header>
              {ITEMS.map((it, i) => (
                <Answer key={it.n} voice={v} item={it} index={i} on={i === current} drawn={seen} />
              ))}
            </section>
          ))}
        </div>
      </div>

      {/* 3: where the two end up */}
      <div className={cx(s.zone, s.sum)}>
        <p className={s.zoneHead}>
          {steps[2] ? <span className={cx(s.zoneNum, 't-data')}>{steps[2].n}</span> : null}
          <span className="t-label">After all {n} requests</span>
        </p>
        <Totals rows={totals} />
      </div>
    </Panel>
  );
}
