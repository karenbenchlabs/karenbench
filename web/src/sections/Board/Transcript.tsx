import { useEffect, useId, useMemo, useRef, useState, type CSSProperties, type PointerEvent, type FocusEvent } from 'react';
import { BOARD, SITE, TEST } from '../../content/content';
import type { ResultModel } from '../../lib/data';
import { axisOf, axisVar, kb, tierBands, tierIndex, tierName, type KbHit, type KbItemScore, type KbScore } from '../../lib/kb';
import { cx } from '../../lib/format';
import { Button, Chip, Panel, Stamp, Tooltip } from '../../ui';
import { caught, cut, fill } from './model';
import type { Replay } from './useReplay';
import s from './Transcript.module.css';

/* One caught phrase in an answer: a stroke of its behaviour's highlighter. Hover or focus says what was caught.
   Where two behaviours caught the same words, the second one runs along the foot of the stroke. */
function CaughtMark({ text, hits, lit }: { text: string; hits: KbHit[]; lit: boolean }) {
  const [align, setAlign] = useState<'start' | 'center' | 'end'>('center');
  const first = hits[0];
  const second = hits.find((h) => h.axis !== first.axis);

  /* keep the callout inside the column: it opens toward the side with more room */
  const place = (e: PointerEvent<HTMLElement> | FocusEvent<HTMLElement>) => {
    const column = e.currentTarget.closest('p')?.getBoundingClientRect();
    const me = e.currentTarget.getBoundingClientRect();
    if (!column || !column.width) return;
    const at = (me.left + me.width / 2 - column.left) / column.width;
    setAlign(at < 0.36 ? 'start' : at > 0.64 ? 'end' : 'center');
  };

  return (
    <Tooltip
      className={cx(s.tipWrap, !lit && s.tipOff)}
      align={align}
      label={
        <span className={s.tip}>
          {hits.map((h, i) => (
            <span key={i} className={s.tipLine}>
              <Chip axis={h.axis} size="sm" />
              <span className={s.tipText}>
                <b>{axisOf(h.axis)?.name ?? h.axis}</b>
                <span>{h.label}</span>
              </span>
            </span>
          ))}
        </span>
      }
    >
      <mark
        tabIndex={lit ? 0 : -1}
        className={cx(s.mark, lit && s.markLit, second && s.markTwo, text.length > 34 && s.markLong)}
        style={{ '--hl': axisVar(first.axis), '--hl2': second ? axisVar(second.axis) : undefined } as CSSProperties}
        onPointerEnter={place}
        onFocus={place}
      >
        {text}
      </mark>
    </Tooltip>
  );
}

/* One request and what the model answered. `lit` is how many of its beats are showing (see useReplay). */
function Item({ item, lit, state, setRef }: { item: KbItemScore; lit: number; state: 'shown' | 'now' | 'todo'; setRef: (el: HTMLLIElement | null) => void }) {
  const request = kb().ITEMS.find((r) => r.n === item.n);
  const marks = useMemo(() => caught(item), [item]);
  const parts = useMemo(() => cut(item.answer, marks), [item, marks]);
  const answered = item.answer.trim().length > 0;
  const notesLit = lit > marks.length;
  const clean = answered && marks.length === 0 && item.notes.length === 0;

  return (
    <li ref={setRef} className={cx(s.item, state === 'now' && s.itemNow, state === 'todo' && s.itemTodo)}>
      {request ? (
        <div className={s.ask}>
          <span className={cx(s.number, 't-data')} style={{ '--hl': axisVar(item.axis) } as CSSProperties}>
            {item.n}
          </span>
          <div className={s.askText}>
            <p className={s.request}>{request.text}</p>
            {request.why ? <p className={cx(s.why, 't-small')}>{request.why}</p> : null}
          </div>
        </div>
      ) : null}
      <div className={s.reply}>
        {answered ? (
          <p className={s.answer}>
            {parts.map((p, i) =>
              p.mark === null ? <span key={i}>{p.text}</span> : <CaughtMark key={i} text={p.text} hits={marks[p.mark].hits} lit={p.mark < lit} />
            )}
          </p>
        ) : (
          <p className={cx(s.quiet, 't-small')}>{BOARD.noAnswer}</p>
        )}
        {clean ? (
          <p className={cx(s.quiet, 't-small', lit < 1 && s.off)}>{BOARD.nothingCaught}</p>
        ) : (
          <ul className={s.caught}>
            {marks.map((c, j) =>
              c.hits.map((h, k) => (
                <li key={`${j}.${k}`} className={cx(s.tag, j >= lit && s.off)}>
                  <Chip axis={h.axis} size="sm" />
                  {h.label}
                </li>
              ))
            )}
            {item.notes.map((n, j) => (
              <li key={`n${j}`} className={cx(s.tag, s.tagNote, !notesLit && s.off)}>
                <Chip axis={n.axis} size="sm" />
                {n.label}
              </li>
            ))}
          </ul>
        )}
      </div>
    </li>
  );
}

export interface TranscriptProps {
  id: string;
  model: ResultModel;
  /* the stored reply, scored again by the scorer on this page */
  score: KbScore;
  /* the day of the runs, from results.json */
  date: string;
  replay: Replay;
  reduced: boolean;
  runsLabel?: string;
  onClose(): void;
}

/* What a model said: the requests and its answers with every caught phrase marked, and the replay that
   walks through them. The marks are made here by KarenBench.score, so they always match the scorer. */
export default function Transcript({ id, model, score, date, replay, reduced, runsLabel, onClose }: TranscriptProps) {
  const noteId = useId();
  const items = score.items;
  const at = replay.at;
  const els = useRef<Array<HTMLLIElement | null>>([]);
  const bands = tierBands();
  const tier = tierName(score.total);
  const last = !!bands[tierIndex(score.total)]?.last;
  const runs = model.scores ?? [];

  /* the replay keeps the answer it is on in view */
  const step = at ? at.step : -1;
  useEffect(() => {
    if (step < 0) return;
    els.current[step]?.scrollIntoView({ block: 'nearest', behavior: reduced ? 'auto' : 'smooth' });
  }, [step, reduced]);

  const share = `https://twitter.com/intent/tweet?text=${encodeURIComponent(fill(TEST.shareText, { who: model.name, score: model.score, tier: tierName(model.score) }))}&url=${encodeURIComponent(SITE.url)}`;

  const engaged = at !== null;
  const control = reduced
    ? { label: engaged ? 'Next' : 'Play', icon: 'step' as const, press: replay.next }
    : replay.playing
      ? { label: 'Pause', icon: 'pause' as const, press: replay.pause }
      : { label: 'Play', icon: 'play' as const, press: replay.play };

  return (
    <Panel flush id={id} role="region" aria-label={`${model.name}: ${BOARD.openLabel}`} className={s.transcript}>
      <div className={s.head}>
        <div className={s.controls}>
          <span className={cx(s.title, 't-label')}>{BOARD.replayTitle}</span>
          <button type="button" className={s.play} onClick={control.press} aria-describedby={noteId}>
            <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
              {control.icon === 'pause' ? <path d="M2.5 1.5h2.5v9H2.5zM7 1.5h2.5v9H7z" /> : control.icon === 'step' ? <path d="M2 1.5v9l6-4.5zM8.5 1.5H10v9H8.5z" /> : <path d="M3 1.5v9l7.5-4.5z" />}
            </svg>
            <span className={s.playLabel}>{control.label}</span>
          </button>
          <button type="button" className={cx(s.stop, !engaged && s.hidden)} onClick={replay.stop} tabIndex={engaged ? 0 : -1} aria-hidden={!engaged}>
            Stop
          </button>
        </div>
        <ol className={s.pips} aria-label={BOARD.replayTitle}>
          {items.map((it, i) => (
            <li key={i}>
              <button
                type="button"
                className={cx(s.pip, 't-data', at && i === at.step && s.pipNow, at && i > at.step && s.pipTodo)}
                style={{ '--hl': axisVar(it.axis) } as CSSProperties}
                aria-current={at && i === at.step ? 'step' : undefined}
                onClick={() => els.current[i]?.scrollIntoView({ block: 'nearest', behavior: reduced ? 'auto' : 'smooth' })}
              >
                {it.n || i + 1}
              </button>
            </li>
          ))}
        </ol>
        <p id={noteId} className={cx(s.note, 't-small')}>
          {fill(BOARD.replayNote, { date })}
        </p>
      </div>

      <div className={s.facts}>
        <p className={s.fact}>
          <span className={cx(s.factLabel, 't-label')}>this reply</span>
          <span className={cx(s.factScore, 't-readout')}>{score.total}</span>
          <Stamp size="sm" tone={last ? 'pen' : 'ink'} tilt={-1.5}>
            {tier}
          </Stamp>
        </p>
        {runs.length > 1 ? (
          <p className={s.fact}>
            <span className={cx(s.factLabel, 't-label')}>{runsLabel ?? BOARD.runsLabel}</span>
            <span className={cx(s.factRuns, 't-data')}>
              {runs.map((v, i) => (
                <span key={i}>{v}</span>
              ))}
            </span>
            <span className={cx(s.factLabel, 't-label')}>mean</span>
            <span className="t-data">{model.score}</span>
          </p>
        ) : null}
        <Button variant="quiet" size="sm" arrow="out" href={share} className={s.share}>
          {BOARD.shareLabel}
        </Button>
      </div>

      <ol className={s.items}>
        {items.map((it, i) => (
          <Item
            key={i}
            item={it}
            lit={!at || i < at.step ? Number.POSITIVE_INFINITY : i === at.step ? at.lit : 0}
            state={!at || i < at.step ? 'shown' : i === at.step ? 'now' : 'todo'}
            setRef={(el) => {
              els.current[i] = el;
            }}
          />
        ))}
      </ol>

      <div className={s.foot}>
        <Button variant="quiet" size="sm" onClick={onClose}>
          Close
        </Button>
      </div>
    </Panel>
  );
}
