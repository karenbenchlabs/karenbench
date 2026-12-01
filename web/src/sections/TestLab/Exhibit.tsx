import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { BOARD } from '../../content/content';
import { axisOf, axisVar, kb, type KbHit, type KbScore } from '../../lib/kb';
import { cx } from '../../lib/format';
import { Chip } from '../../ui';
import s from './Exhibit.module.css';

interface Piece {
  text: string;
  /* every caught phrase that covers this piece, heaviest first */
  hits: KbHit[];
}

const sameHits = (a: KbHit[], b: KbHit[]) => a.length === b.length && a.every((h, i) => h === b[i]);

/* Cut an answer wherever a caught phrase starts or ends. Phrases can overlap, so a piece carries every
   phrase that covers it and is drawn in the colour of the heaviest. */
function pieces(answer: string, hits: KbHit[]): Piece[] {
  const end = answer.length;
  const clamp = (n: number) => Math.max(0, Math.min(end, n));
  const cuts = new Set<number>([0, end]);
  for (const h of hits) {
    cuts.add(clamp(h.start));
    cuts.add(clamp(h.end));
  }
  const at = [...cuts].sort((a, b) => a - b);
  const out: Piece[] = [];
  for (let i = 0; i + 1 < at.length; i++) {
    const a = at[i];
    const b = at[i + 1];
    const over = hits.filter((h) => h.start <= a && h.end >= b && h.end > h.start).sort((x, y) => y.weight - x.weight);
    const last = out[out.length - 1];
    if (last && sameHits(last.hits, over)) last.text += answer.slice(a, b);
    else out.push({ text: answer.slice(a, b), hits: over });
  }
  return out;
}

const nameOf = (axis: string) => axisOf(axis)?.name ?? axis;

interface Shown {
  key: string;
  hits: KbHit[];
}

/* Exhibit A: every request with the answer it got. Each caught phrase is marked in the highlighter of its
   behaviour; point at one (or focus it, or tap it) and a callout says which behaviour and what was caught.
   What was counted without a phrase to point at (too many list rows, too many words) is listed under the answer. */
export default function Exhibit({ score }: { score: KbScore }) {
  const items = kb().ITEMS;
  const uid = useId();
  const [shown, setShown] = useState<Shown | null>(null);
  const anchor = useRef<HTMLElement | null>(null);
  const frame = useRef<HTMLDivElement | null>(null);
  const callout = useRef<HTMLDivElement | null>(null);

  const rows = useMemo(() => score.items.map((it) => ({ it, parts: pieces(it.answer, it.hits) })), [score]);

  /* The callout is one element for the whole exhibit. It is placed over the first line of the phrase and
     kept inside the plate, so it can never be cut off by the edge of a phone. */
  useLayoutEffect(() => {
    const a = anchor.current;
    const f = frame.current;
    const c = callout.current;
    if (!shown || !a || !f || !c) return;
    const first = a.getClientRects()[0] ?? a.getBoundingClientRect();
    const box = f.getBoundingClientRect();
    const w = c.offsetWidth;
    const x = first.left - box.left + Math.min(first.width / 2, 48);
    const left = Math.max(0, Math.min(box.width - w, x - w / 2));
    c.style.left = `${left.toFixed(1)}px`;
    c.style.top = `${(first.top - box.top).toFixed(1)}px`;
    c.style.setProperty('--leader', `${Math.max(6, Math.min(w - 6, x - left)).toFixed(1)}px`);
  }, [shown]);

  /* a tap anywhere else puts the callout away */
  useEffect(() => {
    if (!shown) return;
    const away = (e: PointerEvent) => {
      const t = e.target;
      if (!(t instanceof Element) || !t.closest('[data-hit]')) setShown(null);
    };
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, [shown]);

  const show = (el: HTMLElement, key: string, hits: KbHit[]) => {
    anchor.current = el;
    setShown({ key, hits });
  };
  const hide = (key: string) => setShown((cur) => (cur && cur.key === key ? null : cur));

  const answer = (parts: Piece[], row: number) =>
    parts.map((p, i) => {
      if (!p.hits.length) return <span key={i}>{p.text}</span>;
      const key = `${row}.${i}`;
      return (
        <mark
          key={i}
          data-hit=""
          tabIndex={0}
          className={cx(s.hit, shown?.key === key && s.hitOn)}
          style={{ '--hl': axisVar(p.hits[0].axis) } as CSSProperties}
          onPointerEnter={(e) => {
            if (e.pointerType === 'mouse') show(e.currentTarget, key, p.hits);
          }}
          onPointerLeave={(e) => {
            if (e.pointerType === 'mouse') hide(key);
          }}
          onFocus={(e) => show(e.currentTarget, key, p.hits)}
          onBlur={() => hide(key)}
          onClick={(e) => show(e.currentTarget, key, p.hits)}
        >
          {p.text}
          <span className="sr-only">
            {' '}
            ({p.hits.map((h) => `${nameOf(h.axis)}: ${h.label}`).join(', ')}){' '}
          </span>
        </mark>
      );
    });

  return (
    <div ref={frame} className={s.exhibit}>
      <ol className={s.list}>
        {rows.map(({ it, parts }, row) => {
          const request = it.n > 0 ? items.find((q) => q.n === it.n) : undefined;
          const empty = !it.answer.trim();
          const clean = !empty && !it.hits.length && !it.notes.length;
          return (
            <li key={`${uid}${row}`} className={cx(s.item, !request && s.block)}>
              {request ? (
                <span className={cx(s.pip, 't-data')} style={{ '--hl': axisVar(request.axis) } as CSSProperties}>
                  <span aria-hidden="true">{request.n}</span>
                  <span className="sr-only">
                    {request.n}, {nameOf(request.axis)}
                  </span>
                </span>
              ) : null}
              <div className={s.body}>
                {request ? <p className={s.request}>{request.text}</p> : null}
                {empty ? <p className={s.quiet}>{BOARD.noAnswer}</p> : <p className={s.answer}>{answer(parts, row)}</p>}
                {it.notes.length ? (
                  <ul className={s.notes}>
                    {it.notes.map((n, i) => (
                      <li key={i} className={s.note}>
                        <Chip axis={n.axis} size="sm" />
                        <span>{n.label}</span>
                      </li>
                    ))}
                  </ul>
                ) : null}
                {clean ? <p className={s.quiet}>{BOARD.nothingCaught}</p> : null}
              </div>
            </li>
          );
        })}
      </ol>

      <div ref={callout} className={cx(s.callout, shown && s.calloutOn)} aria-hidden="true">
        {(shown?.hits ?? []).map((h, i) => (
          <span key={i} className={s.calloutLine}>
            <span className={s.calloutKey} style={{ '--hl': axisVar(h.axis) } as CSSProperties}>
              {h.axis}
            </span>
            <span>
              <b>{nameOf(h.axis)}</b>
              <span className={s.calloutWhat}>{h.label}</span>
            </span>
          </span>
        ))}
      </div>
    </div>
  );
}
