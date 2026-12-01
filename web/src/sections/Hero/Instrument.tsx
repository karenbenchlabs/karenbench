import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BOARD, FEED, HERO, PROOF, SITE } from '../../content/content';
import { feedSince, leading, useFeed, useResults, type Feed, type Loaded, type ResultModel } from '../../lib/data';
import { SCORE_MAX, SCORE_NAME, kb, tierBands, tierIndex } from '../../lib/kb';
import { useInView, usePageVisible, useReducedMotion } from '../../lib/motion';
import { cx, pad } from '../../lib/format';
import { Ago, AxisBar, KnValue, Lamp, Mark, Meter, METER_ZERO_MS, Num, Panel, Stamp } from '../../ui';
import s from './Instrument.module.css';

/* How long one model stays on the meter. */
const DWELL = 4600;
const TICK = 3800;

/* The latest results from the feed, one at a time. When the feed is not answering the line falls back
   to what the file says, in the same space. */
function Ticker({ feed, models, date, paused }: { feed: Loaded<Feed>; models: number; date: string; paused: boolean }) {
  const rows = feed.data?.recent ?? [];
  const reduced = useReducedMotion();
  const visible = usePageVisible();
  const [at, setAt] = useState(0);
  const count = Math.min(rows.length, 8);

  useEffect(() => {
    if (reduced || paused || !visible || count < 2) return;
    const id = window.setInterval(() => setAt((a) => (a + 1) % count), TICK);
    return () => window.clearInterval(id);
  }, [reduced, paused, visible, count]);

  const row = count ? rows[at % count] : null;
  const modelsLabel = PROOF.facts.find((f) => f.key === 'models')?.label ?? '';

  return (
    <div className={s.ticker}>
      <span className={s.tickerHead}>
        <Lamp on={!!row} label={row ? FEED.kicker : undefined} />
        <span className="t-label">{row ? FEED.title : date}</span>
      </span>
      {row ? (
        <span key={String(row.id)} className={s.tickerRow}>
          <Mark mark={row.mark} model={row.who} size={22} eager />
          <span className={s.tickerWho}>{row.who}</span>
          <span className={cx(s.tickerScore, 't-data')}>{row.score}</span>
          <span className={cx(s.tickerTag, 't-label')}>{row.src === 'visitor' ? FEED.visitorTag : FEED.runTag}</span>
          <Ago since={feedSince(feed, row.t)} className={s.tickerAgo} />
        </span>
      ) : (
        <span className={s.tickerRow}>
          {models ? (
            <span className={s.tickerWho}>
              <span className="t-data">{models}</span> {modelsLabel}
            </span>
          ) : null}
        </span>
      )}
    </div>
  );
}

function Readout({ model, hidden, failed }: { model: ResultModel | null; hidden: boolean; failed: boolean }) {
  const bands = tierBands();
  const ti = model ? tierIndex(model.score) : 0;
  const tier = model ? kb().tier(model.score) : '';
  return (
    <div className={cx(s.readout, hidden && s.readoutOut)} aria-live="off">
      <div className={s.who}>
        <Mark model={model?.id ?? null} size={44} eager className={s.whoMark} />
        <div className={s.whoText}>
          <p className={cx(s.modelName, 't-h3')}>{model?.name ?? (failed ? BOARD.empty : ' ')}</p>
          <p className={cx(s.maker, 't-label')}>{model?.maker ?? ' '}</p>
        </div>
      </div>
      <div className={s.score}>
        <p className={cx(s.scoreLabel, 't-label')}>{SCORE_NAME}</p>
        <p className={cx(s.scoreValue, 't-readout')}>{model ? <Num value={model.score} duration={620} whenSeen={false} group={false} minChars={2} /> : ' '}</p>
      </div>
      <div className={s.class}>{model ? <Stamp tone={bands[ti]?.last ? 'pen' : 'ink'} stampKey={model.id}>{tier}</Stamp> : null}</div>
      <p className={s.kn}>{model ? <KnValue score={model.score} /> : ' '}</p>
    </div>
  );
}

export default function Instrument({ className }: { className?: string }) {
  const results = useResults();
  const feed = useFeed();
  const reduced = useReducedMotion();
  const visible = usePageVisible();
  const [ref, inView] = useInView<HTMLDivElement>();
  const models = useMemo(() => leading(results.data?.models ?? []), [results.data]);
  const axes = kb().AXES;

  const [step, setStep] = useState(0);
  const [pinned, setPinned] = useState<number | null>(null);
  const [paused, setPaused] = useState(false);
  /* False while the meter runs its power on sweep. Until the needle has settled on the first reading
     nothing beside the meter states a name, a number or a class: a needle at full scale next to a
     low number would be wrong for half a second. */
  const [ready, setReady] = useState(false);
  const onSettle = useCallback((specimen: string | number | null | undefined) => {
    if (specimen != null) setReady(true);
  }, []);

  const n = models.length;
  const current = n ? Math.min(pinned ?? step, n - 1) : 0;
  const model = n ? models[current] : null;
  const running = ready && !reduced && !paused && visible && inView && pinned === null && n > 1;

  /* step through the measured models */
  useEffect(() => {
    if (!running) return;
    const id = window.setTimeout(() => setStep((i) => (i + 1) % n), DWELL);
    return () => window.clearTimeout(id);
  }, [running, step, n]);

  /* the readout changes when the needle leaves the pin for the new reading, not before */
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (shown === current) return;
    if (reduced || pinned !== null) {
      setShown(current);
      return;
    }
    const id = window.setTimeout(() => setShown(current), METER_ZERO_MS);
    return () => window.clearTimeout(id);
  }, [current, shown, reduced, pinned]);

  const shownModel = n && ready ? models[Math.min(shown, n - 1)] : null;

  /* on a phone the tray scrolls sideways: keep the model on the meter in view, without moving the page */
  const tray = useRef<HTMLOListElement | null>(null);
  useEffect(() => {
    const el = tray.current;
    if (!el || !ready || el.scrollWidth <= el.clientWidth + 1) return;
    const item = el.children[current] as HTMLElement | undefined;
    if (!item) return;
    const left = item.offsetLeft - el.offsetLeft - (el.clientWidth - item.offsetWidth) / 2;
    el.scrollTo({ left: Math.max(0, left), behavior: reduced ? 'auto' : 'smooth' });
  }, [current, ready, reduced]);
  const marks = useMemo(() => models.map((m) => ({ id: m.id, value: m.score })), [models]);
  const onMark = useCallback((id: string | null) => setPinned(id === null ? null : Math.max(0, models.findIndex((m) => m.id === id))), [models]);

  const label = model && ready ? `${HERO.meterLabel}: ${model.name}, ${SCORE_NAME} ${model.score} of ${SCORE_MAX}, ${kb().tier(model.score)}` : HERO.meterLabel;
  const version = kb().VERSION;

  return (
    <Panel
      object
      flush
      className={cx(s.instrument, className)}
      label={HERO.meterLabel}
      aside={
        <>
          <span className={cx(s.counter, 't-data')} aria-hidden="true">
            {n && ready ? `${pad(current + 1, n)} / ${n}` : ''}
          </span>
          {n > 1 && !reduced ? (
            <button type="button" className={s.pause} onClick={() => setPaused((p) => !p)}>
              <span className="sr-only">{paused ? 'Play' : 'Pause'}</span>
              <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
                {paused ? <path d="M3 1.5v9l7.5-4.5z" /> : <path d="M2.5 1.5h2.5v9H2.5zM7 1.5h2.5v9H7z" />}
              </svg>
            </button>
          ) : null}
        </>
      }
    >
      <div ref={ref} className={s.body}>
        <Meter
          className={s.meter}
          value={model ? model.score : null}
          specimen={model ? model.id : null}
          zero={pinned === null}
          selfTest
          marks={marks}
          activeMark={model?.id ?? null}
          onMark={onMark}
          onSettle={onSettle}
          plateLeft={version ? `${SITE.name} v${version}` : SITE.name}
          plateRight={results.data?.date}
          label={label}
        />

        <Readout model={shownModel} hidden={!ready || shown !== current} failed={results.status === 'error'} />

        {/* during the power on sweep the five scales are there, empty: print, not a reading */}
        <div className={cx(s.axes, ready && shown !== current && s.axesOut)}>
          {axes.map((a) => (
            <AxisBar key={a.key} axis={a.key} value={shownModel ? (shownModel.axes[a.key] ?? 0) : null} />
          ))}
        </div>

        {/* the specimen tray: every measured model. Hover or focus one to put it on the meter. */}
        <ol ref={tray} className={s.tray} aria-label={PROOF.facts.find((f) => f.key === 'models')?.label}>
          {models.map((m, i) => (
            <li key={m.id} className={s.trayItem}>
              <button
                type="button"
                className={cx(s.trayButton, ready && i === current && s.trayOn, i === current && running && s.trayRunning)}
                aria-label={m.name}
                aria-pressed={ready && i === current}
                onPointerEnter={(e) => {
                  if (e.pointerType === 'mouse') setPinned(i);
                }}
                onPointerLeave={(e) => {
                  if (e.pointerType === 'mouse') setPinned(null);
                }}
                onFocus={(e) => {
                  if (e.currentTarget.matches(':focus-visible')) setPinned(i);
                }}
                onBlur={() => setPinned(null)}
                onClick={() => setStep(i)}
              >
                <Mark model={m.id} size="fill" eager />
              </button>
            </li>
          ))}
        </ol>

        <Ticker feed={feed} models={n} date={results.data?.date ?? ''} paused={paused || !inView} />
      </div>
    </Panel>
  );
}
