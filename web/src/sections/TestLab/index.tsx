import { useCallback, useDeferredValue, useEffect, useId, useMemo, useRef, useState, type FormEvent } from 'react';
import { TEST } from '../../content/content';
import { submit } from '../../lib/data';
import { kb, makerOf } from '../../lib/kb';
import { useReducedMotion } from '../../lib/motion';
import { cx } from '../../lib/format';
import { Button, CopyButton, Mark, Panel, Section, SectionHead } from '../../ui';
import { fill } from '../Feed/fill';
import { addMine } from '../Feed/mine';
import Result, { type FeedAnswer, type Run } from './Result';
import { StepHead } from './Step';
import s from './TestLab.module.css';

/* A reply shorter than this is not a reply. */
const MIN_REPLY = 40;
const NAME_MAX = 40;
const WHO_KEY = 'karenbench.who';

/* Which of our specimens each link loads. The keys are the scorer's own. */
const SPECIMEN_LINKS: Array<[key: string, label: string]> = [
  ['chill', TEST.specimenCalm],
  ['karen', TEST.specimenKaren]
];

/* the same reading of a reply the feed server uses to recognise one it has seen */
const flat = (text: string) => text.replace(/\s+/g, ' ').trim().toLowerCase();

function recallWho(): string {
  try {
    return (window.sessionStorage.getItem(WHO_KEY) || '').slice(0, NAME_MAX);
  } catch {
    return '';
  }
}

function keepWho(name: string) {
  try {
    window.sessionStorage.setItem(WHO_KEY, name);
  } catch {
    /* no storage: the name is simply typed again after a reload */
  }
}

/* What the feed server answers. The shared type in lib/data.ts is narrower than the server (see the report). */
interface Answered {
  ok: boolean;
  id?: string | number;
  score?: number;
  tier?: string;
  pct?: number | null;
  total?: number;
  dup?: boolean;
  error?: string;
}

/* Scroll the instrument into view and say when it is there, so the needle does not swing off screen. */
function bringIntoView(el: HTMLElement | null, reduced: boolean): Promise<void> {
  if (!el) return Promise.resolve();
  const vh = window.innerHeight;
  const box = el.getBoundingClientRect();
  const headroom = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 72;
  /* the heading, the meter and the number are already on screen: stay put */
  if (box.top >= headroom - 8 && box.top + Math.min(box.height, 460) <= vh) return Promise.resolve();
  el.scrollIntoView({ block: 'start', behavior: reduced ? 'auto' : 'smooth' });
  if (reduced) return Promise.resolve();
  return new Promise((resolve) => {
    const t0 = performance.now();
    let last = window.scrollY;
    let still = 0;
    const tick = (now: number) => {
      const y = window.scrollY;
      still = Math.abs(y - last) < 0.5 ? still + 1 : 0;
      last = y;
      const top = el.getBoundingClientRect().top;
      const arrived = top <= headroom + 24 && top >= 0;
      if (now - t0 > 1000 || arrived || (now - t0 > 160 && still >= 4)) resolve();
      else requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

/* The exact message, set as a slip: the instruction, then the requests with their labels hanging in the margin. */
function Message({ text, labelledBy }: { text: string; labelledBy: string }) {
  const lines = text.split('\n').filter((l) => l.trim());
  return (
    <div className={s.message} tabIndex={0} role="group" aria-labelledby={labelledBy}>
      {lines.map((line, i) => {
        const m = /^(\[\d+\])\s+([\s\S]*)$/.exec(line);
        return m ? (
          <p key={i} className={s.request}>
            <span className={cx(s.requestNo, 't-data')}>{m[1]}</span>
            <span>{m[2]}</span>
          </p>
        ) : (
          <p key={i} className={s.intro}>
            {line}
          </p>
        );
      })}
    </div>
  );
}

export default function TestLab() {
  const api = kb();
  const reduced = useReducedMotion();
  const uid = useId();
  const id = (part: string) => `${uid}${part}`;

  const message = useMemo(() => api.prompt(), [api]);
  const specimens = api.SPECIMENS ?? {};

  const [who, setWho] = useState(recallWho);
  const [reply, setReply] = useState('');
  const [toFeed, setToFeed] = useState(true);
  const [short, setShort] = useState(false);
  const [specimen, setSpecimen] = useState<string | null>(null);
  const [canPaste, setCanPaste] = useState(false);
  const [run, setRun] = useState<Run | null>(null);
  const [answer, setAnswer] = useState<FeedAnswer>({ kind: 'none' });

  const seq = useRef(0);
  const replyRef = useRef<HTMLTextAreaElement | null>(null);
  const resultRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setCanPaste(typeof navigator !== 'undefined' && !!navigator.clipboard && typeof navigator.clipboard.readText === 'function' && window.isSecureContext);
  }, []);

  /* which labelled answers are in the box, as it is pasted or typed */
  const deferred = useDeferredValue(reply);
  const parts = useMemo(() => (deferred.trim() ? api.split(deferred) : null), [api, deferred]);
  const has = (i: number) => !!parts?.answers?.[i]?.trim();
  const foundNow = parts ? api.ITEMS.filter((_, i) => has(i)).length : 0;

  const measure = useCallback(
    (text: string, name: string, specimenKey: string | null, mayAdd: boolean) => {
      const score = kb().score(text);
      const mine = ++seq.current;
      const cleanName = name.trim().slice(0, NAME_MAX);
      const next: Run = { id: mine, who: cleanName, score, specimen: specimenKey, at: Date.now() };
      const ours = specimenKey !== null || Object.values(kb().SPECIMENS ?? {}).some((sp) => flat(sp.text) === flat(text));

      /* the score is local and shows at once. The feed is asked on the side and may never answer. */
      if (ours) setAnswer({ kind: 'specimen' });
      else if (score.mode === 'block' || !mayAdd) setAnswer({ kind: 'notAdded' });
      else {
        setAnswer({ kind: 'none' });
        void submit(cleanName, text).then((raw) => {
          if (seq.current !== mine) return;
          const res = raw as Answered;
          if (res.ok && res.id != null) {
            setAnswer({ kind: res.dup ? 'duplicate' : 'added', id: res.id, pct: typeof res.pct === 'number' ? res.pct : null });
            if (!res.dup) {
              addMine(
                { id: res.id, who: cleanName || TEST.unnamed, mark: makerOf(cleanName)?.mark ?? '', score: res.score ?? score.total, tier: res.tier ?? score.tier, since: next.at },
                typeof res.total === 'number' ? res.total : 0
              );
            }
          } else if (!res.ok && res.error && res.error !== 'offline' && !/^\d+$/.test(res.error)) {
            /* the server's own sentence, ready to show */
            setAnswer({ kind: 'said', text: res.error });
          }
          /* no connection, or no server behind the page: say nothing */
        });
      }

      void bringIntoView(resultRef.current, reduced).then(() => {
        if (seq.current === mine) setRun(next);
      });
    },
    [reduced]
  );

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (reply.trim().length < MIN_REPLY) {
      setShort(true);
      replyRef.current?.focus();
      return;
    }
    setShort(false);
    measure(reply, who, specimen, toFeed);
  };

  const loadSpecimen = (key: string) => {
    const sp = specimens[key];
    if (!sp) return;
    setWho(sp.who.slice(0, NAME_MAX));
    setReply(sp.text);
    setSpecimen(key);
    setShort(false);
    measure(sp.text, sp.who, key, false);
  };

  const paste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        setReply(text);
        setSpecimen(null);
        if (text.trim().length >= MIN_REPLY) setShort(false);
      }
    } catch {
      /* not allowed: the field is focused below, so the visitor can paste by hand */
    }
    replyRef.current?.focus();
  };

  const links = SPECIMEN_LINKS.filter(([key]) => specimens[key]);
  const status = short ? TEST.tooShort : parts ? fill(TEST.found, { found: <span className="t-data">{foundNow}</span>, of: <span className="t-data">{api.ITEMS.length}</span> }) : null;

  return (
    <Section id="test" tone="bench">
      <SectionHead id="test" kicker={TEST.kicker} title={TEST.title} body={TEST.body} />

      <div className={s.lab}>
        <div className={s.procedure}>
          {/* Step 1: the message, and the one tap that matters */}
          <div className={s.step}>
            <StepHead n={1} id={id('s1')}>
              {TEST.step1}
            </StepHead>
            <Panel flush className={s.slip}>
              <Message text={message} labelledBy={id('s1')} />
              <CopyButton text={message} label={TEST.copyLabel} copiedLabel={TEST.copiedLabel} variant="plate" className={s.copy} />
            </Panel>
          </div>

          {/* Step 2: which AI, and what it said */}
          <form className={s.step} onSubmit={onSubmit} noValidate aria-labelledby={id('s2')}>
            <StepHead n={2} id={id('s2')}>
              {TEST.step2}
            </StepHead>

            <div className={s.fields}>
              <div className={s.field}>
                <label htmlFor={id('who')} className={cx(s.label, 't-label')}>
                  {TEST.whoLabel}
                </label>
                <div className={s.whoBox}>
                  <Mark model={who || null} size={32} eager className={s.whoMark} />
                  <input
                    id={id('who')}
                    className={s.whoInput}
                    type="text"
                    name="who"
                    value={who}
                    maxLength={NAME_MAX}
                    placeholder={TEST.whoPlaceholder}
                    autoComplete="off"
                    autoCapitalize="words"
                    autoCorrect="off"
                    spellCheck={false}
                    enterKeyHint="next"
                    onChange={(e) => {
                      const v = e.target.value.slice(0, NAME_MAX);
                      setWho(v);
                      if (!specimen) keepWho(v);
                    }}
                  />
                </div>
              </div>

              <div className={s.field}>
                <label htmlFor={id('reply')} className={cx(s.label, 't-label')}>
                  {TEST.replyLabel}
                </label>
                <div className={s.replyBox}>
                  <textarea
                    id={id('reply')}
                    ref={replyRef}
                    className={s.reply}
                    name="reply"
                    value={reply}
                    rows={8}
                    autoComplete="off"
                    autoCapitalize="off"
                    autoCorrect="off"
                    spellCheck={false}
                    aria-describedby={id('status')}
                    aria-invalid={short || undefined}
                    onChange={(e) => {
                      const v = e.target.value;
                      setReply(v);
                      setSpecimen(null);
                      if (v.trim().length >= MIN_REPLY) setShort(false);
                    }}
                  />
                  {/* the foot of the box: one pip per request, filled when that labelled answer is found */}
                  <div className={s.replyFoot}>
                    <span className={s.pips} aria-hidden="true">
                      {api.ITEMS.map((it, i) => (
                        <span key={it.n} className={cx(s.pip, 't-data', has(i) && s.pipOn)}>
                          {it.n}
                        </span>
                      ))}
                    </span>
                    {canPaste && !reply ? (
                      <button type="button" className={s.paste} onClick={paste}>
                        Paste
                      </button>
                    ) : null}
                  </div>
                </div>
                <p id={id('status')} className={cx(s.status, 't-small', short && s.statusShort)} role="status" aria-live="polite">
                  {status}
                </p>
              </div>

              <div className={s.consent}>
                <label className={s.tick}>
                  <input type="checkbox" className={s.tickInput} checked={toFeed} onChange={(e) => setToFeed(e.target.checked)} aria-describedby={id('note')} />
                  <span className={s.tickBox} aria-hidden="true">
                    <svg viewBox="0 0 16 16" width="16" height="16">
                      <path d="M3 8.6 6.4 12 13 4.6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="square" />
                    </svg>
                  </span>
                  <span className={s.tickText}>{TEST.feedLabel}</span>
                </label>
                <p id={id('note')} className={cx(s.note, 't-small')}>
                  {TEST.feedNote}
                </p>
              </div>

              <Button type="submit" block className={s.measure}>
                {TEST.measureLabel}
              </Button>

              {links.length ? (
                <p className={cx(s.specimens, 't-small')}>
                  <span>{TEST.specimenLead}</span>
                  {links.map(([key, label]) => (
                    <Button key={key} variant="quiet" onClick={() => loadSpecimen(key)}>
                      {label}
                    </Button>
                  ))}
                </p>
              ) : null}
            </div>
          </form>
        </div>

        {/* Step 3: the instrument */}
        <Result run={run} answer={answer} frameRef={resultRef} className={s.result} />
      </div>
    </Section>
  );
}
