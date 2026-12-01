import { useCallback, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { BOARD, PEN } from '../../content/content';
import { allFull, leading, useResults, useValidity, type ResultModel } from '../../lib/data';
import { SCORE_MAX, SCORE_NAME, kb, tierIndex, tierName } from '../../lib/kb';
import { usePageVisible, useReducedMotion } from '../../lib/motion';
import { cx, one } from '../../lib/format';
import { Chip, KnValue, Mark, Num, PenNote, Section, SectionHead, Tooltip } from '../../ui';
import Instrument from './Instrument';
import { Lane, LaneKey, ScaleHead } from './Lane';
import Transcript from './Transcript';
import { BY_SCORE, beatsOf, fill, pieces, readingAfter, sortModels, type Reading, type SortKey } from './model';
import { useReplay } from './useReplay';
import s from './Board.module.css';

/* what this section needs from validity.json: how far one run of the short form moves, and one pass of the full form */
interface Retest {
  retest?: { spread?: number } | null;
  full?: { spread?: number; requests?: number; passes?: number } | null;
}

type Depth = 'full' | 'short';

interface RowProps {
  model: ResultModel;
  sort: SortKey;
  active: boolean;
  open: boolean;
  panelId: string;
  setRef(el: HTMLLIElement | null): void;
  onPoint(): void;
  onToggle(): void;
  children?: ReactNode;
}

/* One model. The whole row is one button: pointing at it (or focusing it) puts the model on the meter,
   pressing it opens what the model said. */
function Row({ model, sort, active, open, panelId, setRef, onPoint, onToggle, children }: RowProps) {
  const byAxis = sort !== BY_SCORE;
  const runs = model.scores ?? [];
  return (
    <li ref={setRef} className={cx(s.row, active && s.rowOn, open && s.rowOpen)}>
      <button
        type="button"
        className={s.face}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onPointerEnter={(e) => {
          if (e.pointerType === 'mouse') onPoint();
        }}
        onFocus={(e) => {
          if (e.currentTarget.matches(':focus-visible')) onPoint();
        }}
        onClick={onToggle}
      >
        <Mark model={model.id} size={36} className={s.mark} />
        <span className={s.who}>
          <span className={s.name}>{model.name}</span>
          <span className={cx(s.maker, 't-label')}>{model.maker}</span>
        </span>
        <Lane model={model} first={byAxis ? sort : null} />
        <span className={s.score}>
          <span className={cx(s.scoreValue, 't-readout')}>
            <Num value={model.score} group={false} minChars={2} duration={520} />
          </span>
          <span className={s.scoreSub}>
            {byAxis ? (
              <>
                <Chip axis={sort} size="sm" />
                <span className="t-data">{one(model.axes[sort] ?? 0)}</span>
              </>
            ) : (
              <KnValue score={model.score} />
            )}
          </span>
        </span>
        <svg className={s.chev} viewBox="0 0 14 14" width="14" height="14" aria-hidden="true">
          <path d="M5 2.5 9.5 7 5 11.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="square" />
        </svg>
        <span className="sr-only">
          {`. ${tierName(model.score)}. ${runs.join(', ')}. `}
          {model.panel ? `${BOARD.panelLabel}: ${model.panel.score}. ` : ''}
          {BOARD.openLabel}
        </span>
      </button>
      {children}
    </li>
  );
}

/* The leaderboard: every model we measured on one printed scale, the one instrument they share, and what each
   of them actually said. results.json is a file, so the section carries its date and no lamp. */
export default function Board() {
  const results = useResults();
  const validity = useValidity<Retest>();
  const reduced = useReducedMotion();
  const visible = usePageVisible();
  const uid = useId();
  const panelId = `${uid}said`;
  const axes = kb().AXES;

  /* Two readings of the same models: the full form (every request we have, several passes) and the short form
     (the ten requests a visitor can run). The full form leads once every model has answered it. */
  const base = useMemo(() => results.data?.models ?? [], [results.data]);
  const canFull = useMemo(() => allFull(base), [base]);
  const [depthPick, setDepthPick] = useState<Depth | null>(null);
  const isFull = canFull && (depthPick ?? 'full') === 'full';
  const models = useMemo(() => (isFull ? leading(base) : base), [base, isFull]);
  const date = results.data?.date ?? '';
  const spread = isFull ? validity.data?.full?.spread : validity.data?.retest?.spread;
  const fullRequests = base[0]?.full?.requests ?? 0;
  const fullPasses = validity.data?.full?.passes ?? 0;
  const ticksLabel = isFull ? BOARD.passesLabel : BOARD.runsLabel;
  const hasSpread = typeof spread === 'number' && isFinite(spread);

  const [sort, setSort] = useState<SortKey>(BY_SCORE);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);

  const sorted = useMemo(() => sortModels(models, sort), [models, sort]);
  const active = models.find((m) => m.id === activeId) ?? models[0] ?? null;
  const openModel = models.find((m) => m.id === openId) ?? null;

  /* the open model's stored reply, scored again here, so the marks are the scorer's own */
  const openScore = useMemo(() => (openModel ? kb().score(openModel.reply, 'A') : null), [openModel]);
  const beats = useMemo(() => (openScore ? openScore.items.map(beatsOf) : null), [openScore]);
  const replay = useReplay(beats, visible && !reduced);

  /* While a replay runs it owns the meter. Paused, the pointer drives the meter again. */
  const shown = replay.playing && openModel ? openModel : active;
  const replayOn = !!replay.at && !!openScore && !!beats && !!shown && shown.id === openId;
  const counted = replay.at && beats ? replay.at.step + (replay.at.lit >= (beats[replay.at.step] ?? 1) ? 1 : 0) : 0;
  const reading = useMemo<Reading | null>(() => {
    if (!shown) return null;
    if (replayOn && openScore) return readingAfter(openScore, counted);
    return { score: shown.score, axes: shown.axes };
  }, [shown, replayOn, openScore, counted]);

  const rowEls = useRef(new Map<string, HTMLLIElement>());
  const listEl = useRef<HTMLOListElement | null>(null);

  const playing = replay.playing;
  const point = useCallback(
    (id: string | null) => {
      if (id && !playing) setActiveId(id);
    },
    [playing]
  );

  /* Opening or closing an answer sheet must not move the row that was pressed. */
  const keep = useRef<{ id: string; top: number } | null>(null);
  const reveal = useRef<{ id: string; block: ScrollLogicalPosition } | null>(null);
  const toggle = (id: string, from: 'row' | 'instrument' | 'close') => {
    const el = rowEls.current.get(id);
    if (from === 'row' && el) keep.current = { id, top: el.getBoundingClientRect().top };
    else reveal.current = { id, block: from === 'close' ? 'nearest' : 'start' };
    setActiveId(id);
    setOpenId((o) => (o === id ? null : id));
  };

  useLayoutEffect(() => {
    const k = keep.current;
    const r = reveal.current;
    keep.current = null;
    reveal.current = null;
    if (k) {
      const el = rowEls.current.get(k.id);
      const moved = el ? el.getBoundingClientRect().top - k.top : 0;
      if (Math.abs(moved) > 1) window.scrollBy({ top: moved, left: 0, behavior: 'instant' });
    } else if (r) {
      const el = rowEls.current.get(r.id);
      const box = el?.getBoundingClientRect();
      /* only when the row is not where the visitor can see it */
      if (el && box && (box.top < 80 || box.top > window.innerHeight * 0.6)) el.scrollIntoView({ block: r.block, behavior: r.block === 'start' && !reduced ? 'smooth' : 'instant' });
    }
  }, [openId, reduced]);

  /* Sorting: rows slide from where they were to where they are (first, last, invert, play). */
  const before = useRef<Map<string, number> | null>(null);
  const remember = () => {
    const tops = new Map<string, number>();
    rowEls.current.forEach((el, id) => tops.set(id, el.getBoundingClientRect().top));
    before.current = tops;
  };
  const changeSort = (key: SortKey) => {
    if (key === sort) return;
    remember();
    setSort(key);
  };
  const changeDepth = (d: Depth) => {
    if ((d === 'full') === isFull) return;
    remember();
    setDepthPick(d);
  };

  useLayoutEffect(() => {
    const was = before.current;
    before.current = null;
    if (!was || reduced) return;
    const moved: HTMLLIElement[] = [];
    rowEls.current.forEach((el, id) => {
      const top = was.get(id);
      if (top === undefined) return;
      const d = top - el.getBoundingClientRect().top;
      if (Math.abs(d) < 1) return;
      el.style.transition = 'none';
      el.style.transform = `translateY(${d}px)`;
      moved.push(el);
    });
    if (!moved.length) return;
    void listEl.current?.offsetHeight;
    for (const el of moved) {
      el.style.transition = '';
      el.style.transform = '';
    }
  }, [sort, isFull, reduced]);

  /* how far one run moves, either side of the model on the meter: drawn as a band down the lanes */
  const band =
    hasSpread && active
      ? (() => {
          const lo = Math.max(0, active.score - (spread as number));
          const hi = Math.min(SCORE_MAX, active.score + (spread as number));
          return { '--tol-x': lo, '--tol-w': (hi - lo) / SCORE_MAX } as CSSProperties;
        })()
      : undefined;

  const failed = results.status === 'error';

  return (
    <Section id="board" tone="paper">
      <SectionHead
        id="board"
        kicker={BOARD.kicker}
        title={BOARD.title}
        body={BOARD.body}
        aside={
          <PenNote className={s.pen} tilt={-4} size="lg">
            {PEN.board}
          </PenNote>
        }
      />

      <div className={s.layout}>
        <div className={s.aside}>
          <Instrument
            model={shown}
            reading={reading}
            models={models}
            date={date}
            failed={failed}
            replay={replayOn && replay.at && openScore ? { step: replay.at.step, of: openScore.items.length } : null}
            open={!!shown && shown.id === openId}
            controls={shown && shown.id === openId ? panelId : undefined}
            onOpen={() => shown && toggle(shown.id, 'instrument')}
            onMark={point}
            runsLabel={ticksLabel}
          />
        </div>

        <div className={s.main}>
          {canFull ? (
            <div className={s.depth}>
              <div className={s.depthPick} role="group" aria-label={BOARD.depthLabel}>
                <span className={cx(s.sortLabel, 't-label')}>{BOARD.depthLabel}</span>
                <button type="button" className={cx(s.sortButton, isFull && s.sortOn)} aria-pressed={isFull} onClick={() => changeDepth('full')}>
                  {fill(BOARD.depthOption, { n: fullRequests })}
                </button>
                <button type="button" className={cx(s.sortButton, !isFull && s.sortOn)} aria-pressed={!isFull} onClick={() => changeDepth('short')}>
                  {fill(BOARD.depthOption, { n: kb().ITEMS.length })}
                </button>
              </div>
              <p className={cx(s.depthNote, 't-small')}>
                {isFull ? fill(BOARD.depthNoteFull, { n: fullRequests, passes: fullPasses }) : fill(BOARD.depthNoteShort, { n: kb().ITEMS.length })}
              </p>
            </div>
          ) : null}
          <div className={s.toolbar}>
            <p className={cx(s.tie, 't-small')}>
              {hasSpread ? (
                <>
                  <span className={s.tieSwatch} aria-hidden="true" />
                  <span>
                    {pieces(isFull ? BOARD.tieNoteFull : BOARD.tieNote).map((p, i) =>
                      'key' in p ? (
                        <span key={i} className={cx(s.tieValue, 't-data')}>
                          {p.key === 'spread' ? spread : p.key === 'gap' ? Math.ceil((spread as number) * 2) : ''}
                        </span>
                      ) : (
                        <span key={i}>{p.text}</span>
                      )
                    )}
                  </span>
                </>
              ) : null}
            </p>
            <div className={s.sort} role="group" aria-label={BOARD.sortLabel}>
              <span className={cx(s.sortLabel, 't-label')}>{BOARD.sortLabel}</span>
              <button type="button" className={cx(s.sortButton, sort === BY_SCORE && s.sortOn)} aria-pressed={sort === BY_SCORE} onClick={() => changeSort(BY_SCORE)}>
                {SCORE_NAME}
              </button>
              {axes.map((a, i) => (
                <Tooltip key={a.key} label={a.name} align={i >= axes.length - 2 ? 'end' : 'center'}>
                  <button type="button" className={cx(s.sortButton, s.sortAxis, sort === a.key && s.sortOn)} aria-pressed={sort === a.key} onClick={() => changeSort(a.key)}>
                    <Chip axis={a.key} />
                  </button>
                </Tooltip>
              ))}
            </div>
          </div>

          <div className={s.thead} aria-hidden="true">
            <LaneKey className={s.key} runsLabel={ticksLabel} />
            <ScaleHead activeTier={reading ? tierIndex(reading.score) : -1} />
            <span className={cx(s.scoreHead, 't-label')}>{SCORE_NAME}</span>
          </div>

          {sorted.length ? (
            <ol ref={listEl} className={s.rows} style={band}>
              {sorted.map((m) => (
                <Row
                  key={m.id}
                  model={m}
                  sort={sort}
                  active={!!active && m.id === active.id}
                  open={m.id === openId}
                  panelId={panelId}
                  setRef={(el) => {
                    if (el) rowEls.current.set(m.id, el);
                    else rowEls.current.delete(m.id);
                  }}
                  onPoint={() => point(m.id)}
                  onToggle={() => toggle(m.id, 'row')}
                >
                  {m.id === openId && openScore ? (
                    <Transcript id={panelId} model={m} score={openScore} date={date} replay={replay} reduced={reduced} runsLabel={ticksLabel} onClose={() => toggle(m.id, 'close')} />
                  ) : null}
                </Row>
              ))}
            </ol>
          ) : (
            <div className={cx(s.rows, s.reserved)}>{failed ? <span className="t-label">{BOARD.empty}</span> : null}</div>
          )}

          <div className={s.notes}>
            <p className="t-small">{BOARD.panelNote}</p>
            {results.data?.note ? <p className="t-small">{results.data.note}</p> : null}
            <p className={cx(s.date, 't-data')}>{date}</p>
          </div>
        </div>
      </div>
    </Section>
  );
}
