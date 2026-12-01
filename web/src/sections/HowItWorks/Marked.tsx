import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { axisOf, axisVar, type KbHit } from '../../lib/kb';
import { cx } from '../../lib/format';
import { Chip } from '../../ui';
import { runsOf, type Caught } from './segments';
import s from './Marked.module.css';

/* How far apart the words of the highlighter arrive, and where the wait stops growing. */
const WORD_MS = 34;
const LAST_MS = 1100;

export interface MarkedProps {
  /* one answer, as the scorer split it out */
  answer: string;
  /* what the scorer caught in it: character offsets into answer */
  hits: KbHit[];
  /* draw the marks. False until the reader has the answer in front of them. */
  drawn: boolean;
  /* this answer is the one on show: only then can its marks take focus */
  active: boolean;
  /* id of the text under the answer that lists what was caught, behaviour by behaviour */
  describedBy?: string;
  className?: string;
}

interface Tip {
  /* which mark */
  i: number;
  /* the middle of the line of the mark that is pointed at, and its top, inside the box */
  x: number;
  y: number;
  caught: Caught[];
}

/* An answer with every caught phrase marked in its behaviour's highlighter.
   The kit Tooltip wraps one box, and a marked phrase runs over line ends, so the callout here is placed
   by hand: same label on the same hairline leader, set over the line that is pointed at. */
export function Marked({ answer, hits, drawn, active, describedBy, className }: MarkedProps) {
  const runs = useMemo(() => runsOf(answer, hits), [answer, hits]);
  const box = useRef<HTMLDivElement | null>(null);
  const tipEl = useRef<HTMLSpanElement | null>(null);
  const [tip, setTip] = useState<Tip | null>(null);
  const [open, setOpen] = useState(false);

  const show = useCallback((el: HTMLElement, i: number, caught: Caught[], clientY?: number) => {
    const b = box.current;
    if (!b) return;
    const lines = Array.from(el.getClientRects());
    if (!lines.length) return;
    const line = (clientY == null ? undefined : lines.find((r) => clientY >= r.top - 1 && clientY <= r.bottom + 1)) ?? lines[0];
    const frame = b.getBoundingClientRect();
    setTip({ i, x: line.left + line.width / 2 - frame.left, y: line.top - frame.top, caught });
    setOpen(true);
  }, []);

  const hide = useCallback(() => setOpen(false), []);

  /* put the label over the line, kept inside the box, with the leader still on the phrase */
  useLayoutEffect(() => {
    const b = box.current;
    const t = tipEl.current;
    if (!b || !t || !tip) return;
    const w = t.offsetWidth;
    const left = Math.max(0, Math.min(b.clientWidth - w, tip.x - w / 2));
    t.style.left = `${left}px`;
    t.style.bottom = `${b.clientHeight - tip.y + 7}px`;
    t.style.setProperty('--lead', `${Math.max(6, Math.min(w - 6, tip.x - left))}px`);
  }, [tip]);

  /* a tap anywhere else puts the label away; so does leaving this answer */
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      const target = e.target as Element | null;
      if (!target || !box.current || !box.current.contains(target) || !target.closest('mark')) setOpen(false);
    };
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, [open]);

  useEffect(() => {
    if (!active) setOpen(false);
  }, [active]);

  let word = 0;
  let mark = -1;
  const body: ReactNode[] = runs.map((run) => {
    if (run.kind === 'text') return <span key={run.start}>{run.text}</span>;
    mark += 1;
    const i = mark;
    const on = open && tip?.i === i;
    return (
      <mark
        key={run.start}
        className={cx(s.mark, on && s.markOn)}
        tabIndex={active ? 0 : -1}
        aria-describedby={describedBy}
        onPointerEnter={(e) => {
          if (e.pointerType === 'mouse') show(e.currentTarget, i, run.caught, e.clientY);
        }}
        onPointerLeave={(e) => {
          if (e.pointerType === 'mouse') hide();
        }}
        onFocus={(e) => show(e.currentTarget, i, run.caught)}
        onBlur={hide}
        onClick={(e) => show(e.currentTarget, i, run.caught, e.clientY)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') hide();
        }}
      >
        {run.pieces.map((piece, p) =>
          (piece.text.match(/\S+\s*|\s+/g) ?? []).map((w, k) => {
            const wait = Math.min(LAST_MS, word * WORD_MS);
            word += 1;
            return (
              <span
                key={`${p}.${k}`}
                className={cx(s.word, piece.axes.length > 1 && s.two)}
                style={{ '--hl': axisVar(piece.axes[0]), '--hl2': axisVar(piece.axes[1]), '--wait': `${wait}ms` } as CSSProperties}
              >
                {w}
              </span>
            );
          })
        )}
      </mark>
    );
  });

  return (
    <div ref={box} className={cx(s.box, drawn && s.drawn, className)}>
      <p className={s.text}>{body}</p>
      <span ref={tipEl} className={cx(s.tip, open && s.tipOpen)} aria-hidden="true">
        <span className={s.tipText}>
          {(tip?.caught ?? []).map((c) => (
            <span key={c.axis} className={s.tipRow}>
              <span className={s.tipAxis}>
                <Chip axis={c.axis} size="sm" />
                <span className={s.tipName}>{axisOf(c.axis)?.name ?? c.axis}</span>
              </span>
              <span className={s.tipLabel}>{c.labels.join(', ')}</span>
            </span>
          ))}
        </span>
      </span>
    </div>
  );
}
