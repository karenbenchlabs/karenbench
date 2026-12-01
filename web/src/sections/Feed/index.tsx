import { useCallback, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { FEED, SITE } from '../../content/content';
import { feedSince, useFeed } from '../../lib/data';
import { SCORE_MAX, SCORE_NAME, kb, tierBands, tierIndex } from '../../lib/kb';
import { useReducedMotion } from '../../lib/motion';
import { cx, int } from '../../lib/format';
import { Ago, Lamp, Mark, Meter, Num, Panel, Reserved, Section, SectionHead, Stamp, type MeterMark } from '../../ui';
import { fill } from './fill';
import Figure from './Figure';
import { useMine } from './mine';
import s from './Feed.module.css';

/* How many results the list shows. New ones enter at the top and the oldest leave at the bottom. */
const ROWS = 8;
/* From this width the section has a meter of its own beside the list. Keep in step with the CSS. */
const WIDE = '(min-width: 1000px)';
const EASE = 'cubic-bezier(0.2, 0.7, 0.2, 1)';

interface Row {
  key: string;
  who: string;
  mark: string;
  score: number;
  tier: string;
  src: 'visitor' | 'run';
  /* local clock, ms */
  since: number;
  /* added from this browser */
  mine: boolean;
}

type Pin = { kind: 'row' | 'family'; key: string } | null;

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

/* A score on a 0 to 100 line: lets the eye run down the list and see where results sit. */
function Track({ score }: { score: number }) {
  const x = `${(Math.max(0, Math.min(SCORE_MAX, score)) / SCORE_MAX) * 100}%`;
  return (
    <svg className={s.track} width="100%" height="14" aria-hidden="true">
      <line x1="0" x2="100%" y1="11.5" y2="11.5" className={s.trackLine} />
      <line x1="0.5" x2="0.5" y1="7" y2="12" className={s.trackLine} />
      <line x1="50%" x2="50%" y1="8.5" y2="12" className={s.trackLine} />
      <line x1="100%" x2="100%" y1="7" y2="12" className={s.trackLine} transform="translate(-0.5 0)" />
      <line x1={x} x2={x} y1="2" y2="12" className={s.trackMark} />
    </svg>
  );
}

export default function Feed() {
  const feed = useFeed();
  const mine = useMine();
  const reduced = useReducedMotion();
  const wide = useWide();
  const data = feed.data;
  const down = !data && feed.status === 'error';
  const live = !!data;

  /* The list: what the server has, with anything this visitor just added on top until the next poll brings it. */
  const rows = useMemo<Row[]>(() => {
    if (!data) return [];
    const have = new Set(data.recent.map((r) => String(r.id)));
    const early: Row[] = mine.rows.filter((m) => !have.has(String(m.id))).map((m) => ({ key: String(m.id), who: m.who, mark: m.mark, score: m.score, tier: m.tier, src: 'visitor', since: m.since, mine: true }));
    const rest: Row[] = data.recent.map((r) => ({ key: String(r.id), who: r.who, mark: r.mark, score: r.score, tier: r.tier, src: r.src, since: feedSince(feed, r.t), mine: mine.ids.has(String(r.id)) }));
    return [...early, ...rest].slice(0, ROWS);
  }, [data, feed, mine]);

  /* the count runs ahead of the poll by what this visitor added */
  const ahead = data ? Math.max(0, mine.total - data.total) : 0;
  const total = data ? data.total + ahead : 0;
  const today = data ? data.today + ahead : 0;

  /* New results enter at the top with one motion and the rest move down to make room.
     Rows are all one height, so a row's move is how many places it dropped. */
  const listRef = useRef<HTMLOListElement | null>(null);
  const places = useRef<Map<string, number>>(new Map());
  const primed = useRef(false);
  const order = rows.map((r) => r.key).join('|');
  useLayoutEffect(() => {
    const list = listRef.current;
    const keys = order ? order.split('|') : [];
    const next = new Map(keys.map((k, i) => [k, i]));
    if (list && primed.current && !reduced && typeof list.animate === 'function') {
      const items = Array.from(list.children) as HTMLElement[];
      const step = items[0]?.offsetHeight ?? 0;
      let entered = 0;
      for (const el of items) {
        const k = el.dataset.key ?? '';
        const was = places.current.get(k);
        const now = next.get(k) ?? 0;
        if (was === undefined) {
          el.animate(
            [
              { opacity: 0, transform: 'translateY(-10px)' },
              { opacity: 1, transform: 'none' }
            ],
            { duration: 420, delay: 140 + 40 * entered++, easing: EASE, fill: 'backwards' }
          );
        } else if (was !== now && step) {
          el.animate([{ transform: `translateY(${(was - now) * step}px)` }, { transform: 'none' }], { duration: 420, easing: EASE });
        }
      }
    }
    if (keys.length) primed.current = true;
    places.current = next;
  }, [order, reduced]);

  /* What the section's meter reads: the row or the family under the pointer, otherwise the newest result. */
  const [pin, setPin] = useState<Pin>(null);
  const pinRow = useCallback((key: string | null) => setPin(key === null ? null : { kind: 'row', key }), []);
  const pinFamily = useCallback((key: string | null) => setPin(key === null ? null : { kind: 'family', key }), []);
  const family = pin?.kind === 'family' ? (data?.families.find((f) => f.key === pin.key) ?? null) : null;
  const row = family ? null : ((pin?.kind === 'row' ? rows.find((r) => r.key === pin.key) : null) ?? rows[0] ?? null);
  const reading = family ? family.median : row ? row.score : null;
  const marks = useMemo<MeterMark[]>(() => rows.map((r) => ({ id: r.key, value: r.score })), [rows]);
  const tierOf = (score: number) => ({ name: kb().tier(score), last: !!tierBands()[tierIndex(score)]?.last });
  const cls = reading === null ? null : tierOf(reading);
  const onName = family ? family.name : (row?.who ?? '');
  const version = kb().VERSION;

  const tag = (r: Row) => (r.mine ? 'yours' : r.src === 'visitor' ? FEED.visitorTag : FEED.runTag);

  return (
    <Section id="feed" tone="paper">
      <SectionHead id="feed" kicker={FEED.kicker} title={FEED.title} body={FEED.body} />

      <div className={s.grid}>
        {/* Just measured */}
        {down ? (
          <Reserved className={s.reserved} height="var(--list-h)">
            {FEED.peopleEmpty}
          </Reserved>
        ) : (
          <Panel
            flush
            className={s.listPanel}
            label={
              <span className={s.count}>
                <Lamp on={live} label={live ? FEED.kicker : undefined} />
                <span>{data ? fill(FEED.count, { total: <Num value={total} />, today: <Num value={today} /> }) : ' '}</span>
              </span>
            }
          >
            {data && data.total + ahead === 0 ? <p className={cx(s.empty, 't-small')}>{FEED.empty}</p> : null}
            <ol ref={listRef} className={s.list} aria-label={FEED.title}>
              {rows.map((r) => {
                const on = wide && !family && row?.key === r.key;
                return (
                  <li
                    key={r.key}
                    data-key={r.key}
                    className={cx(s.row, on && s.rowOn, r.mine && s.rowMine)}
                    tabIndex={wide ? 0 : undefined}
                    onPointerEnter={(e) => {
                      if (e.pointerType === 'mouse') pinRow(r.key);
                    }}
                    onPointerLeave={(e) => {
                      if (e.pointerType === 'mouse') pinRow(null);
                    }}
                    onFocus={(e) => {
                      if (e.currentTarget.matches(':focus-visible')) pinRow(r.key);
                    }}
                    onBlur={() => pinRow(null)}
                  >
                    <Mark mark={r.mark} model={r.who} size={28} className={s.mark} />
                    <span className={s.who}>{r.who}</span>
                    <Track score={r.score} />
                    <span className={cx(s.score, 't-readout')}>
                      <span className="sr-only">{SCORE_NAME} </span>
                      {r.score}
                    </span>
                    <span className={s.meta}>
                      <span className={cx(s.tier, 't-label')}>{r.tier}</span>
                      <span className={cx(s.tag, 't-label', r.mine && s.tagMine)}>{tag(r)}</span>
                      <Ago since={r.since} className={s.ago} />
                    </span>
                  </li>
                );
              })}
            </ol>
          </Panel>
        )}

        {/* The section's meter: point at a result, or at a family in the figure, and it reads it. */}
        <Panel flush className={s.meterPanel}>
          <Meter
            className={s.meter}
            value={reading}
            specimen={family ? `family:${family.key}` : row ? `row:${row.key}` : null}
            zero={pin === null}
            marks={marks}
            activeMark={row && !family ? row.key : null}
            onMark={pinRow}
            plateLeft={version ? `${SITE.name} v${version}` : SITE.name}
            plateRight={FEED.title}
            label={reading === null ? FEED.title : `${onName}: ${SCORE_NAME} ${reading} of ${SCORE_MAX}, ${cls?.name ?? ''}`}
          />
          <div className={s.read}>
            <div className={s.readWho}>
              {reading !== null ? <Mark mark={family ? family.mark : row?.mark} model={onName} size={36} /> : null}
              <p className={cx(s.readName, 't-h3')}>{reading === null ? ' ' : onName}</p>
            </div>
            <p className={cx(s.readScore, 't-readout')}>{reading ?? ' '}</p>
            <div className={s.readClass}>
              {cls ? (
                <Stamp tone={cls.last ? 'pen' : 'ink'} size="sm" stampKey={cls.name}>
                  {cls.name}
                </Stamp>
              ) : null}
            </div>
            <p className={s.readMeta}>
              {family ? (
                <>
                  <span className={cx(s.tag, 't-label')}>median</span>
                  <span className="t-data">
                    <i className="t-notation">n</i> = {int(family.n)}
                  </span>
                </>
              ) : row ? (
                <>
                  <span className={cx(s.tag, 't-label', row.mine && s.tagMine)}>{tag(row)}</span>
                  <Ago since={row.since} className={s.ago} />
                </>
              ) : (
                ' '
              )}
            </p>
          </div>
        </Panel>

        {/* What visitors measured, by AI, and where their results land */}
        <div className={s.figure}>
          <Figure families={data ? data.families : null} hist={data ? data.hist : null} total={total} live={live} down={down} pinned={family?.key ?? null} onPin={pinFamily} />
        </div>
      </div>
    </Section>
  );
}
