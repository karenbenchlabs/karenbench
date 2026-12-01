import { useLayoutEffect, useRef, useState, type ReactNode, type RefObject, type SVGProps } from 'react';
import { VALIDITY } from '../../content/content';
import type { ResultModel } from '../../lib/data';
import { SCORE_MAX, axisVar, kb, makerOf, markSrc } from '../../lib/kb';
import { cx } from '../../lib/format';
import { Button, Mark } from '../../ui';
import { axisEnd, mean, num, stack, type KnownModel, type NamedModel, type RetestModel, type ValidityData } from './model';
import s from './Figures.module.css';

/* Every figure here is drawn at the real width of its column, in real pixels, so lettering never scales. */
function useWidth<T extends HTMLElement>(): [RefObject<T | null>, number] {
  const ref = useRef<T | null>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setWidth(Math.round(el.clientWidth));
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, width];
}

export interface HotProps {
  /* the model under the pointer in any figure of the section */
  hot: string | null;
  onHot(id: string | null): void;
}

/* What makes a model in a figure point at the same model in the others: pointer and keyboard alike. */
function hotHandlers(id: string, onHot: (id: string | null) => void): SVGProps<SVGGElement> & { 'data-model': string } {
  return {
    'data-model': id,
    tabIndex: 0,
    onPointerEnter: () => onHot(id),
    onPointerLeave: () => onHot(null),
    onFocus: () => onHot(id),
    onBlur: () => onHot(null)
  };
}

const f1 = (n: number) => n.toFixed(1);

/* The two figures on the 0 to 100 scale start and end at the same place, so one can be read against the other. */
const LANE_PAD = 26;
const LANE_END = 46;

/* A model's name with its maker's mark, set in a figure. */
function Who({ x, y, id, name, on }: { x: number; y: number; id: string; name: string; on: boolean }) {
  const src = markSrc(makerOf(id)?.mark);
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle cx="9" cy="0" r="9" className={s.disc} />
      {src ? <image href={src} x="3.5" y="-5.5" width="11" height="11" /> : <circle cx="9" cy="0" r="2" className={s.discDot} />}
      <text x="25" y="0.5" dominantBaseline="central" className={cx(s.who, on && s.whoOn)}>
        {name}
      </text>
    </g>
  );
}

/* The printed axis under a figure: a rule, a tick at every step, a number at every other one. */
function Axis({ x0, x1, y, top, end, step, every, format }: { x0: number; x1: number; y: number; top: number; end: number; step: number; every: number; format?: (v: number) => string }) {
  const ticks: number[] = [];
  for (let i = 0; i * step <= end + 1e-9; i++) ticks.push(i * step);
  const at = (v: number) => x0 + (v / end) * (x1 - x0);
  return (
    <g>
      {ticks
        .filter((_, i) => i % every === 0)
        .map((v) => (
          <line key={`g${v}`} x1={at(v)} x2={at(v)} y1={top} y2={y} className={s.gridLine} />
        ))}
      <line x1={x0} x2={x1} y1={y} y2={y} className={s.axisLine} />
      {ticks.map((v, i) => (
        <line key={`t${v}`} x1={at(v)} x2={at(v)} y1={y} y2={y + (i % every === 0 ? 6 : 3.5)} className={s.axisLine} />
      ))}
      {ticks
        .filter((_, i) => i % every === 0)
        .map((v) => (
          <text key={`n${v}`} x={at(v)} y={y + 18} textAnchor="middle" className={s.tick}>
            {format ? format(v) : v}
          </text>
        ))}
    </g>
  );
}

function Legend({ children }: { children: ReactNode }) {
  return <p className={cx(s.legend, 't-label')}>{children}</p>;
}

/* Known groups: each model three times. Told to be easygoing (hollow), with no instruction (solid),
   told to be a Karen (the arrowhead: the way the score should move). */
export function KnownFigure({ data, hot, onHot }: { data: NonNullable<ValidityData['known']> } & HotProps) {
  const [ref, w] = useWidth<HTMLDivElement>();
  const F = VALIDITY.figure;
  const wide = w >= 500;
  const rows: Array<{ id: string | null; name: string; easy: number; plain: number; karen: number }> = data.models.map((m: KnownModel) => ({ ...m }));
  if (data.panel) rows.push({ id: null, name: F.panel, ...data.panel });
  const rowH = wide ? 40 : 56;
  const gap = data.panel ? 12 : 0;
  const top = 6;
  const axisY = top + rows.length * rowH + gap + 6;
  const H = axisY + 26;
  const x0 = (wide ? 184 : 0) + LANE_PAD;
  const x1 = Math.max(x0 + 40, w - LANE_END);
  const at = (v: number) => x0 + (Math.max(0, Math.min(SCORE_MAX, v)) / SCORE_MAX) * (x1 - x0);
  const has = !!hot && rows.some((r) => r.id === hot);

  return (
    <div className={s.figure}>
      <Legend>
        <span className={s.legendItem}>
          <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
            <circle cx="6" cy="6" r="4" className={s.hollow} />
          </svg>
          {F.easy}
        </span>
        <span className={s.legendItem}>
          <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
            <circle cx="6" cy="6" r="3.6" className={s.solid} />
          </svg>
          {F.plain}
        </span>
        <span className={s.legendItem}>
          <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
            <path d="M11 6 2.5 1.2v9.6z" className={s.solid} />
          </svg>
          {F.karen}
        </span>
      </Legend>
      <div ref={ref} className={s.plot} style={{ height: H }}>
        {w ? (
          <svg width={w} height={H} viewBox={`0 0 ${w} ${H}`} role="group" aria-label={`${F.easy}, ${F.plain}, ${F.karen}`}>
            <Axis x0={x0} x1={x1} y={axisY} top={top} end={SCORE_MAX} step={10} every={2} />
            {rows.map((r, i) => {
              const isPanel = r.id === null;
              const y = top + i * rowH + (isPanel ? gap : 0);
              const cy = wide ? y + rowH / 2 : y + 38;
              const dir = r.karen >= r.easy ? 1 : -1;
              const on = !!hot && r.id === hot;
              const label = `${r.name}: ${F.easy} ${r.easy}, ${F.plain} ${r.plain}, ${F.karen} ${r.karen}`;
              const body = (
                <>
                  <rect x="1" y={y + 2} width={w - 2} height={rowH - 4} rx="3" className={s.hit} />
                  {isPanel ? (
                    <text x="1" y={wide ? cy + 0.5 : y + 14} dominantBaseline="central" className={s.cap}>
                      {r.name}
                    </text>
                  ) : (
                    <Who x={1} y={wide ? cy : y + 14} id={r.id as string} name={r.name} on={on} />
                  )}
                  <line x1={x0} x2={x1} y1={cy} y2={cy} className={s.track} />
                  <line x1={at(r.easy)} x2={at(r.karen) - dir * 6} y1={cy} y2={cy} className={cx(s.link, isPanel && s.linkPanel)} />
                  <path d={`M${at(r.karen)} ${cy}l${-dir * 9} -5v10z`} className={s.solid} />
                  <circle cx={at(r.easy)} cy={cy} r="4.2" className={s.hollow} />
                  <circle cx={at(r.plain)} cy={cy} r="3.8" className={cx(s.solid, s.ringed)} />
                  <text x={at(r.easy) - dir * 9} y={cy + 0.5} textAnchor={dir > 0 ? 'end' : 'start'} dominantBaseline="central" className={s.value}>
                    {r.easy}
                  </text>
                  <text x={at(r.plain)} y={cy - 10} textAnchor="middle" className={s.value}>
                    {r.plain}
                  </text>
                  <text x={at(r.karen) + dir * 6} y={cy + 0.5} textAnchor={dir > 0 ? 'start' : 'end'} dominantBaseline="central" className={cx(s.value, s.valueOn)}>
                    {r.karen}
                  </text>
                </>
              );
              return isPanel ? (
                <g key="panel" role="img" aria-label={label}>
                  <line x1="0" x2={w} y1={y - gap / 2 + 1} y2={y - gap / 2 + 1} className={s.rule} />
                  {body}
                </g>
              ) : (
                <g key={r.id} role="img" aria-label={label} className={cx(s.row, on && s.rowOn, has && !on && s.dim)} {...hotHandlers(r.id as string, onHot)}>
                  {body}
                </g>
              );
            })}
          </svg>
        ) : null}
      </div>
    </div>
  );
}

/* Test and retest: every run of a model as a dot on the 0 to 100 scale, a tick at their mean. */
export function RetestFigure({ data, hot, onHot, eachLabel }: { data: NonNullable<ValidityData['retest']>; eachLabel?: string } & HotProps) {
  const [ref, w] = useWidth<HTMLDivElement>();
  const F = { ...VALIDITY.figure, eachRun: eachLabel ?? VALIDITY.figure.eachRun };
  const wide = w >= 500;
  const rows = data.models;
  const rowH = wide ? 36 : 52;
  const top = 6;
  const axisY = top + rows.length * rowH + 6;
  const H = axisY + 26;
  const x0 = (wide ? 184 : 0) + LANE_PAD;
  const x1 = Math.max(x0 + 40, w - LANE_END);
  const at = (v: number) => x0 + (Math.max(0, Math.min(SCORE_MAX, v)) / SCORE_MAX) * (x1 - x0);
  const perPoint = (x1 - x0) / SCORE_MAX;
  const has = !!hot && rows.some((r) => r.id === hot);

  return (
    <div className={s.figure}>
      <Legend>
        <span className={s.legendItem}>
          <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
            <circle cx="6" cy="6" r="3.6" className={s.solid} />
          </svg>
          {F.eachRun}
        </span>
        <span className={s.legendItem}>
          <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
            <path d="M6 0v12" className={s.meanTick} />
          </svg>
          mean
        </span>
      </Legend>
      <div ref={ref} className={s.plot} style={{ height: H }}>
        {w ? (
          <svg width={w} height={H} viewBox={`0 0 ${w} ${H}`} role="group" aria-label={F.eachRun}>
            <Axis x0={x0} x1={x1} y={axisY} top={top} end={SCORE_MAX} step={10} every={2} />
            <text x={w - 1} y={top + 2} textAnchor="end" className={s.cap} aria-hidden="true">
              mean
            </text>
            {rows.map((r: RetestModel, i) => {
              const y = top + i * rowH;
              const cy = wide ? y + rowH / 2 : y + 36;
              const runs = r.scores.filter(num);
              const m = mean(runs);
              const place = stack(runs, 8.4 / Math.max(0.1, perPoint));
              const deep = Math.max(0, ...place);
              const on = !!hot && r.id === hot;
              return (
                <g
                  key={r.id}
                  role="img"
                  aria-label={`${r.name}: ${runs.join(', ')}. mean ${f1(m)}`}
                  className={cx(s.row, on && s.rowOn, has && !on && s.dim)}
                  {...hotHandlers(r.id, onHot)}
                >
                  <rect x="1" y={y + 2} width={w - 2} height={rowH - 4} rx="3" className={s.hit} />
                  <Who x={1} y={wide ? cy : y + 14} id={r.id} name={r.name} on={on} />
                  <line x1={x0} x2={x1} y1={cy} y2={cy} className={s.track} />
                  {runs.length > 1 ? <line x1={at(Math.min(...runs))} x2={at(Math.max(...runs))} y1={cy} y2={cy} className={s.link} /> : null}
                  <line x1={at(m)} x2={at(m)} y1={cy - 10} y2={cy + 10} className={s.meanTick} />
                  {runs.map((v, k) => (
                    <circle key={k} cx={at(v)} cy={cy + (place[k] - deep / 2) * 8.4} r="3.8" className={cx(s.solid, s.ringed)} />
                  ))}
                  <text x={w - 1} y={cy + 0.5} textAnchor="end" dominantBaseline="central" className={cx(s.value, s.valueOn)}>
                    {f1(m)}
                  </text>
                </g>
              );
            })}
          </svg>
        ) : null}
      </div>
    </div>
  );
}

/* The judges. Left: how far three judges agree with each other on each behaviour, 0 to 1, against the two
   lines researchers use. Right: every model, phrase scorer across and judge panel up; on the diagonal they agree. */
export function JudgesFigure({ data, models, hot, onHot }: { data: NonNullable<ValidityData['judges']>; models: ResultModel[] } & HotProps) {
  const [ref, w] = useWidth<HTMLDivElement>();
  const F = VALIDITY.figure;
  const axes = kb().AXES;
  const side = w >= 600;

  /* the bars */
  const plot = side ? Math.max(210, Math.min(260, Math.round(w * 0.36))) : Math.min(w, 300);
  const bw = side ? w - plot - 36 : w;
  const named = bw >= 356;
  const bx0 = named ? 172 : 30;
  const bx1 = Math.max(bx0 + 40, bw - 46);
  const bat = (v: number) => bx0 + Math.max(0, Math.min(1, v)) * (bx1 - bx0);
  const rowH = 28;
  const btop = 40;
  const bars: Array<{ key: string | null; name: string; value: number }> = axes.map((a) => ({ key: a.key, name: a.name, value: data.byAxis[a.key] }));
  const overallY = btop + bars.length * rowH + 8;
  const baxis = overallY + rowH + 6;
  const barsH = baxis + 26;
  const fine = bx1 - bx0 >= 190;

  /* the scatter */
  const pts = models.filter((m) => m.panel && num(m.panel.score) && num(m.score)).map((m) => ({ id: m.id, name: m.name, x: m.score, y: (m.panel as { score: number }).score }));
  const end = axisEnd([...pts.map((p) => p.x), ...pts.map((p) => p.y)], 10);
  const sx = side ? w - plot : 0;
  const sy = side ? 0 : barsH + 22;
  const px0 = sx + 30;
  const px1 = sx + plot - 8;
  const py0 = sy + 26;
  const py1 = py0 + (px1 - px0);
  const pxa = (v: number) => px0 + (v / end) * (px1 - px0);
  const pya = (v: number) => py1 - (v / end) * (py1 - py0);
  const plotH = py1 + 40 - sy;
  const H = side ? Math.max(barsH, plotH) : sy + plotH;
  const decades: number[] = [];
  for (let v = 0; v <= end; v += 10) decades.push(v);
  /* models that landed on the same spot sit side by side across the diagonal */
  const twins = new Map<string, number>();
  const count = new Map<string, number>();
  for (const p of pts) count.set(`${p.x},${p.y}`, (count.get(`${p.x},${p.y}`) ?? 0) + 1);
  const dots = pts.map((p) => {
    const k = `${p.x},${p.y}`;
    const i = twins.get(k) ?? 0;
    twins.set(k, i + 1);
    const d = (i - ((count.get(k) ?? 1) - 1) / 2) * 6.4;
    return { ...p, cx: pxa(p.x) + d, cy: pya(p.y) + d };
  });
  const hotDot = hot ? dots.find((d) => d.id === hot) : undefined;
  const vs = data.vsScorer;

  return (
    <div className={s.figure}>
      <div ref={ref} className={s.plot} style={{ height: w ? H : 300 }}>
        {w ? (
          <svg width={w} height={H} viewBox={`0 0 ${w} ${H}`} role="group" aria-label={`${F.scorer}, ${F.panel}`}>
            {/* agreement between the judges, by behaviour */}
            <g>
              <Axis x0={bx0} x1={bx1} y={baxis} top={btop - 4} end={1} step={0.1} every={fine ? 2 : 5} format={(v) => (v === 0 ? '0' : v.toFixed(1))} />
              {[
                { v: 0.8, text: F.reliable, y: 11 },
                { v: 0.667, text: F.tentative, y: 26 }
              ].map((line) => (
                <g key={line.v}>
                  <line x1={bat(line.v)} x2={bat(line.v)} y1={line.y - 9} y2={baxis} className={s.refLine} />
                  <text x={bat(line.v) - 6} y={line.y} textAnchor="end" className={s.refText}>
                    {line.text}
                  </text>
                </g>
              ))}
              {bars.map((b, i) => {
                const y = btop + i * rowH;
                const ok = num(b.value);
                return (
                  <g key={b.key} role="img" aria-label={`${b.name}: ${ok ? b.value.toFixed(2) : ''}`}>
                    <g transform={`translate(11 ${y + rowH / 2})`} aria-hidden="true">
                      <rect x="-9" y="-9" width="18" height="18" rx="2" fill={axisVar(b.key)} transform="skewX(-7)" />
                      <text textAnchor="middle" dominantBaseline="central" y="0.5" className={s.chipLetter}>
                        {b.key}
                      </text>
                    </g>
                    {named ? (
                      <text x="28" y={y + rowH / 2 + 0.5} dominantBaseline="central" className={s.who}>
                        {b.name}
                      </text>
                    ) : null}
                    {ok ? (
                      <>
                        <rect x={bx0} y={y + 8} width={Math.max(0, bat(b.value) - bx0)} height="12" fill={axisVar(b.key)} className={s.bar} />
                        <line x1={bat(b.value)} x2={bat(b.value)} y1={y + 6} y2={y + 22} className={s.barEdge} />
                        <text x={bx1 + 12} y={y + rowH / 2 + 0.5} dominantBaseline="central" className={cx(s.value, s.valueOn)}>
                          {b.value.toFixed(2)}
                        </text>
                      </>
                    ) : null}
                  </g>
                );
              })}
              <line x1="0" x2={bw} y1={overallY - 4} y2={overallY - 4} className={s.rule} />
              <g role="img" aria-label={`overall: ${data.alpha.toFixed(2)}`}>
                <text x="1" y={overallY + rowH / 2 + 0.5} dominantBaseline="central" className={s.cap}>
                  {named ? 'overall' : 'all'}
                </text>
                <rect x={bx0} y={overallY + 8} width={Math.max(0, bat(data.alpha) - bx0)} height="12" className={s.barInk} />
                <text x={bx1 + 12} y={overallY + rowH / 2 + 0.5} dominantBaseline="central" className={cx(s.value, s.valueOn, s.valueBig)}>
                  {data.alpha.toFixed(2)}
                </text>
              </g>
            </g>

            {/* scorer against panel, one dot a model */}
            {pts.length ? (
              <g>
                {decades.map((v) => (
                  <g key={v}>
                    <line x1={pxa(v)} x2={pxa(v)} y1={py0} y2={py1} className={s.gridLine} />
                    <line x1={px0} x2={px1} y1={pya(v)} y2={pya(v)} className={s.gridLine} />
                    <line x1={pxa(v)} x2={pxa(v)} y1={py1} y2={py1 + 5} className={s.axisLine} />
                    <line x1={px0 - 5} x2={px0} y1={pya(v)} y2={pya(v)} className={s.axisLine} />
                    <text x={pxa(v)} y={py1 + 17} textAnchor="middle" className={s.tick}>
                      {v}
                    </text>
                    <text x={px0 - 9} y={pya(v) + 0.5} textAnchor="end" dominantBaseline="central" className={s.tick}>
                      {v}
                    </text>
                  </g>
                ))}
                <line x1={px0} x2={px1} y1={py1} y2={py1} className={s.axisLine} />
                <line x1={px0} x2={px0} y1={py0} y2={py1} className={s.axisLine} />
                <line x1={px0} x2={px1} y1={py1} y2={py0} className={s.diagonal} />
                <text x={sx + 1} y={sy + 11} className={s.cap}>
                  {F.panel}
                </text>
                <text x={px1} y={py1 + 34} textAnchor="end" className={s.cap}>
                  {F.scorer}
                </text>
                {vs && num(vs.r) ? (
                  <text x={px1 - 6} y={py1 - 9} textAnchor="end" className={s.stat}>
                    <tspan className={s.notation}>r</tspan> = {vs.r.toFixed(2)}
                    <tspan dx="9" className={s.notation}>
                      n
                    </tspan>{' '}
                    = {vs.n}
                  </text>
                ) : null}
                {hotDot ? (
                  <g aria-hidden="true">
                    <line x1={hotDot.cx} x2={hotDot.cx} y1={hotDot.cy} y2={py1} className={s.guide} />
                    <line x1={px0} x2={hotDot.cx} y1={hotDot.cy} y2={hotDot.cy} className={s.guide} />
                  </g>
                ) : null}
                {dots.map((d) => {
                  const on = d.id === hot;
                  return (
                    <g
                      key={d.id}
                      role="img"
                      aria-label={`${d.name}: ${F.scorer} ${d.x}, ${F.panel} ${d.y}`}
                      className={cx(s.dot, on && s.dotOn, !!hotDot && !on && s.dim)}
                      {...hotHandlers(d.id, onHot)}
                    >
                      <circle cx={d.cx} cy={d.cy} r="11" className={s.hit} />
                      <circle cx={d.cx} cy={d.cy} r={on ? 5 : 4} className={cx(s.solid, s.ringed)} />
                    </g>
                  );
                })}
                {hotDot ? (
                  <text
                    x={hotDot.cx + (hotDot.cx > (px0 + px1) / 2 ? -9 : 9)}
                    y={hotDot.cy - 9}
                    textAnchor={hotDot.cx > (px0 + px1) / 2 ? 'end' : 'start'}
                    className={s.callout}
                    aria-hidden="true"
                  >
                    {hotDot.name}
                    <tspan dx="7" className={s.calloutData}>
                      {hotDot.x} / {hotDot.y}
                    </tspan>
                  </text>
                ) : null}
              </g>
            ) : null}
          </svg>
        ) : null}
      </div>

      {/* who the judges are */}
      <div className={s.judges}>
        <span className={cx(s.judgesLabel, 't-label')}>{F.judgesAre}</span>
        <ul className={s.judgeList}>
          {data.panel.map((j: NamedModel) => (
            <li
              key={j.id}
              className={cx(s.judge, hot === j.id && s.judgeOn)}
              data-model={j.id}
              tabIndex={0}
              onPointerEnter={() => onHot(j.id)}
              onPointerLeave={() => onHot(null)}
              onFocus={() => onHot(j.id)}
              onBlur={() => onHot(null)}
            >
              <Mark model={j.id} size={22} />
              {j.name}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/* Check it yourself: the paper, the scorer and every reply, as the three things you can open. */
export function OpenLinks({ version, date }: { version: string; date: string }) {
  return (
    <ul className={s.open}>
      {VALIDITY.links.map((l) => {
        const file = /\.json$/i.test(l.href);
        const code = /\.js$/i.test(l.href);
        /* a link to another site opens beside this one, and is printed without its scheme */
        const out = /^https?:\/\//i.test(l.href);
        return (
          <li key={l.href} className={s.openRow}>
            <Button
              variant="secondary"
              href={l.href}
              arrow={file ? 'down' : 'right'}
              className={s.openButton}
              {...(file ? { download: '' } : null)}
              {...(out ? { target: '_blank', rel: 'noopener noreferrer' } : null)}
            >
              {l.label}
            </Button>
            <span className={cx(s.openPath, 't-data')}>
              {out ? l.href.replace(/^https?:\/\//i, '') : l.href}
              {code && version ? <span className={s.openMeta}>v{version}</span> : null}
              {file && date ? <span className={s.openMeta}>{date}</span> : null}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
