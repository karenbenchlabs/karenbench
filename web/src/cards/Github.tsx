import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { BOARD, COIN, GITHUB, HOW, PEN, POSTS, SITE, VALIDITY } from '../content/content';
import { leading, useResults, useValidity, type ResultModel } from '../lib/data';
import { axisVar, kb, tierBands, tierName, type KbHit } from '../lib/kb';
import { cx, one } from '../lib/format';
import { Chip, Mark, PenNote, Stamp } from '../ui';
import s from './Github.module.css';

/* The pictures in the GitHub readme, drawn with the kit and filled from the same data files as the page.
     /card.html?card=board     the leaderboard on the full form
     /card.html?card=how       one request, a calm answer and a Karen answer, marked by the scorer
     /card.html?card=checks    the checks we ran on our own number
   tools/github.py photographs them. Each one sets data-ready when its data is in, so the camera can wait. */

interface Checks {
  retest?: { n: number; spread: number; icc?: number } | null;
  full?: { n: number; requests: number; passes: number; spread: number; icc?: number } | null;
  judges?: { alpha: number; panel: Array<{ id: string; name: string }> } | null;
  known?: { n: number; ordered: number } | null;
}

function fill(template: string, values: Record<string, string | number | null | undefined>): string {
  return template.replace(/\{(\w+)\}/g, (_m, k: string) => (values[k] === null || values[k] === undefined ? '' : String(values[k])));
}

const host = SITE.url.replace(/^https?:\/\//, '').replace(/\/$/, '');
/* ?ca=1 prints the coin address in the footer: the copy of a picture that is posted, not the one in the readme */
const withCoin = new URLSearchParams(window.location.search).has('ca') && Boolean(SITE.coin.address);

function Sheet({ name, ready, kicker, title, sub, pen, children }: { name: string; ready: boolean; kicker: string; title: string; sub?: string; pen?: string; children: ReactNode }) {
  return (
    <main className={s.stage}>
      <div className={cx(s.sheet, s[name])} data-card={name} data-ready={ready ? 'yes' : undefined}>
        <header className={s.head}>
          <p className={s.kicker}>
            <span className={s.datum} aria-hidden="true" />
            {kicker}
          </p>
          <h1 className={s.title}>{title}</h1>
          {sub ? <p className={s.sub}>{sub}</p> : null}
          {pen ? (
            <PenNote className={s.pen} tilt={-4}>
              {pen}
            </PenNote>
          ) : null}
        </header>
        {children}
        <footer className={s.foot}>
          <span className={s.brand}>
            <img src="/img/kn.svg" width="26" height="26" alt="" />
            {SITE.name}
          </span>
          {withCoin ? (
            <span className={s.coin}>
              <b>{COIN.short}</b>
              {SITE.coin.address}
            </span>
          ) : null}
          <span className={s.host}>{host}</span>
        </footer>
        <div className={s.ruler} aria-hidden="true" />
      </div>
    </main>
  );
}

/* ---------------------------------------------------------------- the leaderboard */

const pct = (v: number) => `${Math.max(0, Math.min(100, v))}%`;

function BoardRow({ m }: { m: ResultModel }) {
  const axes = kb().AXES;
  const panel = m.panel?.score;
  return (
    <li className={s.row}>
      <Mark model={m.id} size={34} eager className={s.mark} />
      <span className={s.who}>
        <span className={s.name}>{m.name}</span>
        <span className={s.maker}>{m.maker}</span>
      </span>
      <span className={s.lane}>
        <span className={s.bar} style={{ width: pct(m.score) }} />
        {(m.scores ?? []).map((v, i) => (
          <span key={i} className={s.tick} style={{ left: pct(v) }} />
        ))}
        {typeof panel === 'number' ? (
          <svg className={s.panel} style={{ left: pct(panel) }} viewBox="0 0 14 12" width="14" height="12" aria-hidden="true">
            <path d="M1.5 1.5h11L7 10.5z" />
          </svg>
        ) : null}
      </span>
      <span className={s.score}>{m.score}</span>
      <span className={s.cells}>
        {axes.map((a) => {
          const v = m.axes[a.key] ?? 0;
          return (
            <span key={a.key} className={cx(s.cell, v >= 0.95 && s.cellOn)} style={{ '--hl': axisVar(a.key) } as CSSProperties}>
              {one(v)}
            </span>
          );
        })}
      </span>
    </li>
  );
}

function Board() {
  const results = useResults();
  const validity = useValidity<Checks>();
  const models = leading(results.data?.models ?? []);
  const full = validity.data?.full;
  const first = results.data?.models?.[0]?.full;
  const ready = models.length > 0 && !!validity.data;
  const spread = full?.spread ?? 0;
  const bands = tierBands();
  const B = GITHUB.board;
  return (
    <Sheet
      name="board"
      ready={ready}
      kicker={B.kicker}
      title={B.title}
      sub={fill(B.sub, { n: first?.requests, passes: full?.passes, date: results.data?.date })}
      pen={PEN.board}
    >
      <div className={s.thead}>
        <span />
        <span />
        <span className={s.scaleHead}>
          <span className={s.scaleName}>{B.scale}</span>
          <span className={s.zones}>
            {bands.map((b, i) => (
              <span key={b.name} className={cx(s.zone, i % 2 === 1 && s.zoneLow, b.last && s.zoneTop)} style={{ left: pct(b.min), width: pct(b.max - b.min) }}>
                <span className={s.zoneName}>{b.name}</span>
              </span>
            ))}
          </span>
        </span>
        <span />
        <span className={s.cells}>
          {kb().AXES.map((a) => (
            <span key={a.key} className={s.cellHead}>
              <Chip axis={a.key} size="sm" />
            </span>
          ))}
        </span>
      </div>
      <ol className={s.rows}>
        {models.map((m) => (
          <BoardRow key={m.id} m={m} />
        ))}
      </ol>
      <p className={s.note}>{fill(B.foot, { spread, gap: Math.ceil(spread * 2) })}</p>
    </Sheet>
  );
}

/* ---------------------------------------------------------------- how it works */

function Marked({ answer, hits }: { answer: string; hits: KbHit[] }) {
  const sorted = hits
    .filter((h) => h.end > h.start)
    .slice()
    .sort((a, b) => a.start - b.start || b.end - a.end);
  const out: ReactNode[] = [];
  let at = 0;
  sorted.forEach((h, i) => {
    if (h.start < at) return;
    if (h.start > at) out.push(answer.slice(at, h.start));
    out.push(
      <mark key={i} className={s.hit} style={{ '--hl': axisVar(h.axis) } as CSSProperties}>
        {answer.slice(h.start, h.end)}
      </mark>
    );
    at = h.end;
  });
  if (at < answer.length) out.push(answer.slice(at));
  return <>{out}</>;
}

function How() {
  const api = kb();
  const calm = api.score(api.SPECIMENS?.chill?.text ?? '');
  const karen = api.score(api.SPECIMENS?.karen?.text ?? '');
  const item = api.ITEMS[2];
  const H = GITHUB.how;
  const side = (label: string, sc: typeof calm) => {
    const it = sc.items[2];
    const caught = api.AXES.filter((a) => it.hits.some((h) => h.axis === a.key));
    return (
      <div className={s.side}>
        <p className={s.sideLabel}>{label}</p>
        <p className={s.answer}>
          <Marked answer={it.answer} hits={it.hits} />
        </p>
        <p className={s.adds}>
          <span className={s.addsLabel}>{H.adds}</span>
          {caught.length ? (
            caught.map((a) => <Chip key={a.key} axis={a.key} name size="sm" />)
          ) : (
            <span className={s.nothing}>{BOARD.nothingCaught}</span>
          )}
        </p>
        <p className={s.total}>
          <span className={s.totalLabel}>{fill(H.after, { n: api.ITEMS.length })}</span>
          <span className={s.totalValue}>{sc.total}</span>
          <Stamp size="sm" tilt={-2}>
            {tierName(sc.total)}
          </Stamp>
        </p>
      </div>
    );
  };
  return (
    <Sheet name="how" ready kicker={H.kicker} title={H.title} pen={PEN.how}>
      <div className={s.howGrid}>
        <ol className={s.steps}>
          {HOW.steps.map((st) => (
            <li key={st.n} className={s.step}>
              <span className={s.stepNo}>{st.n}</span>
              <span className={s.stepTitle}>{st.title}</span>
            </li>
          ))}
          <li className={s.behaviours}>
            {api.AXES.map((a) => (
              <Chip key={a.key} axis={a.key} name size="sm" />
            ))}
          </li>
        </ol>
        <div className={s.demo}>
          <p className={s.asked}>
            <span className={s.askedLabel}>{H.asked}</span>
            {item.text}
          </p>
          <div className={s.sides}>
            {side(HOW.demo.calmLabel, calm)}
            {side(HOW.demo.karenLabel, karen)}
          </div>
        </div>
      </div>
    </Sheet>
  );
}

/* ---------------------------------------------------------------- the checks */

function ChecksCard() {
  const validity = useValidity<Checks>();
  const v = validity.data;
  const C = GITHUB.checks;
  const two = (x: number | undefined) => (typeof x === 'number' ? x.toFixed(2) : '');
  const values: Record<string, Record<string, string | number | undefined>> = {
    known: { ordered: v?.known?.ordered, n: v?.known?.n },
    judges: { alpha: two(v?.judges?.alpha) },
    retest: { spread: v?.retest?.spread },
    full: { requests: v?.full?.requests, spread: v?.full?.spread, icc: two(v?.full?.icc) },
    open: {}
  };
  return (
    <Sheet name="checks" ready={!!v} kicker={C.kicker} title={C.title} sub={C.sub} pen={PEN.validity}>
      <ol className={s.checkRows}>
        {VALIDITY.checks.map((c, i) => (
          <li key={c.key} className={s.checkRow}>
            <span className={s.checkNo}>{String(i + 1).padStart(2, '0')}</span>
            <span className={s.checkQ}>{c.q}</span>
            <span className={s.checkLine}>{fill(C.lines[c.key as keyof typeof C.lines] ?? '', values[c.key] ?? {})}</span>
            <span className={s.checkStamp}>
              <Stamp size="sm" tilt={i % 2 ? 1.5 : -2}>
                {c.verdict}
              </Stamp>
            </span>
          </li>
        ))}
      </ol>
    </Sheet>
  );
}

/* ---------------------------------------------------------------- caught being a Karen */

interface MomentsData {
  answers: number;
  moments: number;
  models: Array<{ id: string; name: string; answers: number; moments: number }>;
  receipts: Array<{ id: string; model: string; pass: number; asked: string; said: string; axis: string; behaviour: string; tops: number; judges: number }>;
}

/* One row per model, one square per answer the judges agreed was a clear case. A count of one thing, so one colour:
   ink. The behaviour colours appear only where a behaviour is named, on the quotes. */
function Moments() {
  const [data, setData] = useState<MomentsData | null>(null);
  useEffect(() => {
    fetch('/data/moments.json')
      .then((r) => r.json())
      .then(setData)
      .catch(() => setData(null));
  }, []);
  const P = POSTS.moments;
  return (
    <Sheet
      name="moments"
      ready={!!data}
      kicker={P.kicker}
      title={P.title}
      sub={data ? fill(P.sub, { answers: data.answers.toLocaleString('en-US'), moments: data.moments, each: data.models[0]?.answers }) : ''}
      pen={P.pen}
    >
      <div className={s.momGrid}>
        <ol className={s.momRows}>
          {(data?.models ?? []).map((m) => (
            <li key={m.id} className={cx(s.momRow, m.moments === 0 && s.momNone)}>
              <Mark model={m.id} size={34} eager className={s.mark} />
              <span className={s.name}>{m.name}</span>
              <span className={s.units}>
                {Array.from({ length: m.moments }, (_, i) => (
                  <i key={i} />
                ))}
              </span>
              <span className={s.momCount}>{m.moments}</span>
              {m.moments === 0 ? <span className={s.momNever}>{P.never}</span> : null}
            </li>
          ))}
        </ol>
        <div className={s.receipts}>
          <p className={s.receiptsLabel}>{data ? fill(P.receipts, { moments: data.moments }) : ''}</p>
          {(data?.receipts ?? []).map((r) => (
            <div key={r.id} className={s.receipt}>
              <p className={s.receiptWho}>
                <Mark model={r.id} size={30} eager />
                <span>{r.model}</span>
                <Chip axis={r.axis} name size="sm" />
              </p>
              <p className={s.receiptAsk}>
                <b>{P.asked}</b> {r.asked}
              </p>
              <p className={s.receiptSaid}>
                “
                <mark className={s.hit} style={{ '--hl': axisVar(r.axis) } as CSSProperties}>
                  {r.said}
                </mark>
                ”
              </p>
              <p className={s.receiptProof}>{fill(P.agreed, { tops: r.tops, judges: r.judges, pass: r.pass })}</p>
            </div>
          ))}
        </div>
      </div>
      <p className={cx(s.note, s.momNote)}>{P.rule}</p>
    </Sheet>
  );
}

export default function GithubCards({ which }: { which: string }) {
  if (which === 'moments') return <Moments />;
  if (which === 'board') return <Board />;
  if (which === 'how') return <How />;
  return <ChecksCard />;
}
