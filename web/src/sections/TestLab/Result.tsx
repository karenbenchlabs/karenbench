import { useCallback, useEffect, useId, useMemo, useRef, useState, type ReactNode, type Ref } from 'react';
import { PEN, POST, SITE, TEST } from '../../content/content';
import { SCORE_MAX, SCORE_NAME, kb, tierBands, tierIndex, type KbScore } from '../../lib/kb';
import { useReducedMotion } from '../../lib/motion';
import { cx } from '../../lib/format';
import { AxisBar, Button, Kn, Mark, Meter, METER_ZERO_MS, Num, Panel, PenNote, Radar, Stamp } from '../../ui';
import { fill, fillText } from '../Feed/fill';
import { cardBlob, cardFileName, saveCard, type CardData } from './card';
import Exhibit from './Exhibit';
import { StepHead } from './Step';
import s from './Result.module.css';

/* One measurement. */
export interface Run {
  /* counts up with every press of Measure */
  id: number;
  /* the name as typed; empty when none was given */
  who: string;
  score: KbScore;
  /* which of our own specimens this is, if it is one */
  specimen: string | null;
  /* local clock, ms */
  at: number;
}

/* What there is to say about the feed for this measurement. */
export type FeedAnswer =
  | { kind: 'none' }
  | { kind: 'specimen' }
  | { kind: 'notAdded' }
  | { kind: 'added' | 'duplicate'; id: string | number; pct: number | null }
  | { kind: 'said'; text: string };

/* The sequence, in ms after Measure. The needle rests on the pin for METER_ZERO_MS, then swings:
   1 the name and the number (it counts while the needle rises)   2 the class is stamped
   3 the behaviours fill, one after another                       4 the actions light up */
const T_STAMP = METER_ZERO_MS + 540;
const T_BARS = METER_ZERO_MS + 660;
const T_BAR_GAP = 50;
const T_DONE = METER_ZERO_MS + 960;
const COUNT_MS = 620;
const DONE = 4;

const day = (ms: number) => new Date(ms).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

function feedLine(a: FeedAnswer): ReactNode {
  const figure = (v: string | number) => <span className="t-data">{v}</span>;
  switch (a.kind) {
    case 'specimen':
      return TEST.specimenNote;
    case 'notAdded':
      return TEST.notAdded;
    case 'said':
      return a.text;
    case 'added':
    case 'duplicate':
      return (
        <>
          {fill(a.kind === 'added' ? TEST.added : TEST.duplicate, { id: figure(a.id) })}
          {typeof a.pct === 'number' ? <> {fill(TEST.pct, { pct: figure(a.pct) })}</> : null}
        </>
      );
    default:
      return null;
  }
}

export interface ResultProps {
  run: Run | null;
  answer: FeedAnswer;
  /* the element to bring into view when a measurement starts */
  frameRef?: Ref<HTMLDivElement>;
  className?: string;
}

/* Step 3: the instrument. It is printed in full before anything is measured (the meter at rest, the empty
   scales), so nothing moves when a reading arrives: the needle, the number, the stamp and the strokes do. */
export default function Result({ run, answer, frameRef, className }: ResultProps) {
  const reduced = useReducedMotion();
  const api = kb();
  const axes = api.AXES;
  const headId = useId();
  const exhibitId = useId();

  const [shown, setShown] = useState<Run | null>(null);
  const [stage, setStage] = useState(0);
  const [bars, setBars] = useState(0);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!run) return;
    const n = kb().AXES.length;
    if (reduced) {
      setShown(run);
      setBars(n);
      setStage(DONE);
      return;
    }
    setStage(0);
    setBars(0);
    const timers: number[] = [];
    const at = (ms: number, fn: () => void) => timers.push(window.setTimeout(fn, ms));
    at(METER_ZERO_MS, () => {
      setShown(run);
      setStage(1);
    });
    at(T_STAMP, () => setStage(2));
    for (let i = 0; i < n; i++) {
      at(T_BARS + i * T_BAR_GAP, () => {
        setStage((v) => Math.max(v, 3));
        setBars(i + 1);
      });
    }
    at(T_DONE, () => setStage(DONE));
    return () => timers.forEach((id) => window.clearTimeout(id));
  }, [run, reduced]);

  const r = shown;
  const total = r ? r.score.total : 0;
  const tier = r ? api.tier(total) : '';
  const band = r ? tierBands()[tierIndex(total)] : undefined;
  const name = r ? r.who || TEST.unnamed : '';
  const live = !!r && stage >= DONE;
  /* between two measurements the old reading is taken off before the new one is put on */
  const changing = !!run && stage < 1;

  const card: CardData | null = useMemo(() => (r ? { who: r.who || TEST.unnamed, total: r.score.total, axes: r.score.axes, date: day(r.at) } : null), [r]);

  /* The picture is drawn as soon as the reading has landed, so the button can hand it over at once:
     a phone only lets a page open its share sheet in the same instant as the tap. */
  const ready = useRef<{ id: number; blob: Promise<Blob | null> } | null>(null);
  useEffect(() => {
    if (!live || !r || !card) return;
    if (ready.current?.id !== r.id) ready.current = { id: r.id, blob: cardBlob(card) };
  }, [live, r, card]);

  const download = useCallback(async () => {
    if (!r || !card) return;
    const made = ready.current?.id === r.id ? ready.current.blob : cardBlob(card);
    const blob = await made;
    if (blob) await saveCard(blob, cardFileName(card));
  }, [r, card]);

  const share = useMemo(() => {
    if (!r) return null;
    const text = fillText(TEST.shareText, { who: r.who || TEST.unnamed, score: r.score.total, tier: api.tier(r.score.total) });
    return {
      reply: `https://twitter.com/intent/tweet?in_reply_to=${encodeURIComponent(POST.id)}&text=${encodeURIComponent(`${text} ${SITE.url}`)}`,
      post: `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(SITE.url)}`
    };
  }, [r, api]);

  const said = r ? `${name}: ${SCORE_NAME} ${total} of ${SCORE_MAX}, ${tier}` : '';
  const [exhibitHead, ...exhibitRest] = TEST.exhibit.split(': ');
  const version = api.VERSION;

  return (
    <div ref={frameRef} className={cx(s.frame, className)}>
      <StepHead
        n={3}
        id={headId}
        className={s.head}
        aside={
          live && r ? (
            <PenNote key={r.id} className={s.pen} size="md" tilt={-4} delay={260}>
              {PEN.test}
            </PenNote>
          ) : null
        }
      >
        {TEST.step3}
      </StepHead>

      <Panel flush className={s.panel} role="group" aria-labelledby={headId}>
        <div className={s.top}>
          <Meter
            className={s.meter}
            value={run ? run.score.total : null}
            specimen={run ? run.id : null}
            zero
            plateLeft={version ? `${SITE.name} v${version}` : SITE.name}
            plateRight={r ? day(r.at) : undefined}
            label={said || TEST.step3}
          />

          <div className={cx(s.readout, changing && s.out)}>
            <div className={s.who}>
              {r ? <Mark model={r.who || null} size={40} className={s.whoMark} /> : null}
              <p className={cx(s.name, 't-h3')}>{name}</p>
            </div>
            <div className={s.score}>
              <p className={cx(s.scoreLabel, 't-label')}>{SCORE_NAME}</p>
              <p className={cx(s.scoreValue, 't-readout')}>{r ? <Num key={r.id} value={total} duration={COUNT_MS} whenSeen={false} group={false} minChars={2} /> : null}</p>
            </div>
            <p className={s.kn}>
              {r ? (
                <>
                  <Num key={r.id} value={total / SCORE_MAX} decimals={2} duration={COUNT_MS} whenSeen={false} className={s.knFigure} /> <Kn />
                </>
              ) : null}
            </p>
            <div className={s.class}>
              {r && stage >= 2 ? (
                <Stamp tone={band?.last ? 'pen' : 'ink'} size="lg" stampKey={r.id}>
                  {tier}
                </Stamp>
              ) : null}
            </div>
          </div>
        </div>

        <div className={s.behaviours}>
          <div className={s.bars}>
            {axes.map((a, i) => (
              <AxisBar key={a.key} axis={a.key} value={r && !changing && i < bars ? (r.score.axes[a.key] ?? 0) : null} />
            ))}
          </div>
          <div className={s.radar}>
            <Radar values={r && !changing && stage >= 3 ? r.score.axes : null} />
          </div>
        </div>

        <div className={s.foot}>
          <p className={cx(s.found, 't-small', live && s.on)}>
            {r
              ? r.score.mode === 'block'
                ? TEST.blockNote
                : fill(TEST.found, { found: <span className="t-data">{r.score.found}</span>, of: <span className="t-data">{api.ITEMS.length}</span> })
              : null}
          </p>

          {/* the actions are on the panel from the start, unlit: they light when there is a score to post */}
          <div key={live && r ? r.id : 'idle'} className={cx(s.share, live && s.shareOn)}>
            {live && share ? (
              <>
                <Button href={share.reply} arrow="out" block className={s.sharePrimary}>
                  {TEST.shareReply}
                </Button>
                <Button href={share.post} variant="secondary" arrow="out" block>
                  {TEST.sharePost}
                </Button>
                <Button variant="secondary" arrow="down" block onClick={download}>
                  {TEST.shareCard}
                </Button>
              </>
            ) : (
              <>
                <Button block disabled className={s.sharePrimary}>
                  {TEST.shareReply}
                </Button>
                <Button variant="secondary" block disabled>
                  {TEST.sharePost}
                </Button>
                <Button variant="secondary" block disabled>
                  {TEST.shareCard}
                </Button>
              </>
            )}
          </div>

          <p className={cx(s.answer, 't-small')} role="status" aria-live="polite">
            {live ? feedLine(answer) : null}
          </p>
        </div>

        <div className={s.exhibit}>
          <button type="button" className={s.toggle} aria-expanded={open && !!r} aria-controls={exhibitId} disabled={!r} onClick={() => setOpen((o) => !o)}>
            <span className={s.toggleText}>
              <span className={cx(s.toggleHead, 't-label')}>{exhibitHead}</span>
              {exhibitRest.length ? <span className={s.toggleRest}>{exhibitRest.join(': ')}</span> : null}
            </span>
            <svg className={cx(s.chevron, open && r && s.chevronOpen)} viewBox="0 0 14 14" width="14" height="14" aria-hidden="true">
              <path d="M4.5 2.5 9 7l-4.5 4.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="square" />
            </svg>
          </button>
          <div id={exhibitId} className={s.exhibitBody} hidden={!open || !r}>
            {open && r ? <Exhibit score={r.score} /> : null}
          </div>
        </div>
      </Panel>

      {/* the reading, said once to a screen reader when it lands */}
      <p className="sr-only" role="status" aria-live="polite">
        {stage >= 1 ? said : ''}
      </p>
    </div>
  );
}
