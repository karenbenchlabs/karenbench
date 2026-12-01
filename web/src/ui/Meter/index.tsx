import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { SCORE_MAX, tierBands, tierIndex } from '../../lib/kb';
import { createSpring, useReducedMotion, type Spring } from '../../lib/motion';
import { cx } from '../../lib/format';
import s from './Meter.module.css';

/* The Karen meter: a moving coil panel meter. Spec in DESIGN.md section 4.
   The face is static SVG. The needle is its own layer and only ever rotates. */

/* How long the needle rests on the pin between two specimens. A readout beside the meter should
   change after this long, so the name and the swing arrive together. */
export const METER_ZERO_MS = 360;
/* How long the power on sweep holds full scale. */
export const METER_SELF_TEST_MS = 640;

export interface MeterMark {
  id: string;
  value: number;
}

export interface MeterProps {
  /* the reading, 0 to 100. null: nothing on the meter, needle at rest. */
  value: number | null;
  /* identity of what is being read. With `zero`, a new specimen makes the needle fall to the pin first. */
  specimen?: string | number | null;
  /* fall to the pin between specimens. Leave off when the reading follows a pointer: then it swings straight across. */
  zero?: boolean;
  /* sweep to full scale once when the meter first appears */
  selfTest?: boolean;
  /* the measured population: one dot per entry on the inner arc */
  marks?: MeterMark[];
  /* the dot to fill */
  activeMark?: string | null;
  /* pointer is over a dot (or left it: null) */
  onMark?: (id: string | null) => void;
  /* the needle has come to rest on the reading of this specimen. Until then nothing beside the meter
     should state that reading: during the power on sweep the needle is at full scale. */
  onSettle?: (specimen: string | number | null | undefined) => void;
  /* small lettering on the bezel under the window */
  plateLeft?: string;
  plateRight?: string;
  /* what a screen reader says for the whole instrument, for example
     "GPT-6 Luna: KarenScore 27 of 100, HOA board member" */
  label: string;
  className?: string;
}

/* Geometry, in face units. The pivot is below the window, as on a real panel meter. */
const W = 560;
const H = 268;
const CX = 280;
const CY = 332;
const SWEEP = 120;
const R_NAME = 298;
const R_BAND = 287;
const R_TICK = 277;
const R_NUM = 242;
const R_POP = 222;
const R_KN = 198;
const R_KN_NUM = 183;
const PIN = 2.4;

const deg = (v: number) => ((v - SCORE_MAX / 2) * SWEEP) / SCORE_MAX;
const rad = (v: number) => (deg(v) * Math.PI) / 180;
const pt = (r: number, v: number): [number, number] => [CX + r * Math.sin(rad(v)), CY - r * Math.cos(rad(v))];
const n2 = (n: number) => n.toFixed(2);

function arc(r: number, a: number, b: number): string {
  const [x0, y0] = pt(r, a);
  const [x1, y1] = pt(r, b);
  return `M${n2(x0)} ${n2(y0)}A${r} ${r} 0 0 1 ${n2(x1)} ${n2(y1)}`;
}

function ray(r0: number, r1: number, v: number): string {
  const [x0, y0] = pt(r0, v);
  const [x1, y1] = pt(r1, v);
  return `M${n2(x0)} ${n2(y0)}L${n2(x1)} ${n2(y1)}`;
}

/* Dots that would overlap move one row inward: a dot plot bent along the arc. */
function place(marks: MeterMark[]): Array<MeterMark & { row: number }> {
  const sorted = [...marks].sort((a, b) => a.value - b.value);
  const rows: number[][] = [];
  const NEED = 1.45;
  return sorted.map((m) => {
    let row = 0;
    while (rows[row] && rows[row].some((v) => Math.abs(v - m.value) < NEED)) row++;
    (rows[row] ||= []).push(m.value);
    return { ...m, row };
  });
}

const NEEDLE = `M${CX - 2.5} ${CY - 40}L${CX - 0.6} ${CY - 281}L${CX + 0.6} ${CY - 281}L${CX + 2.5} ${CY - 40}Z`;

export function Meter({ value, specimen, zero = false, selfTest = false, marks, activeMark, onMark, onSettle, plateLeft, plateRight, label, className }: MeterProps) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const reduced = useReducedMotion();
  const needle = useRef<HTMLDivElement | null>(null);
  const shadow = useRef<HTMLDivElement | null>(null);
  const spring = useRef<Spring | null>(null);
  const want = useRef(0);
  const hold = useRef<number | undefined>(undefined);
  const first = useRef(true);
  const lastSpecimen = useRef(specimen);
  const hasReading = useRef(false);
  const settled = useRef(onSettle);
  settled.current = onSettle;
  /* during the power on sweep the face marks no class and fills no dot: the needle is not on a reading */
  const [testing, setTesting] = useState(selfTest);

  /* the spring writes straight to the two needle layers: no React render per frame */
  useEffect(() => {
    const write = (x: number) => {
      const t = `rotate(${deg(x).toFixed(3)}deg)`;
      if (needle.current) needle.current.style.transform = t;
      if (shadow.current) shadow.current.style.transform = t;
    };
    const rest = () => {
      /* at rest in the middle of a scripted move (full scale, the pin) is not a reading */
      if (hold.current === undefined && hasReading.current) settled.current?.(lastSpecimen.current);
    };
    const sp = createSpring(0, { omega: 11, zeta: 0.58, min: -PIN, max: SCORE_MAX + PIN, bounce: 0.32, onFrame: write, onRest: rest });
    spring.current = sp;
    write(0);
    return () => {
      sp.stop();
      window.clearTimeout(hold.current);
      hold.current = undefined;
      spring.current = null;
      /* if the effect runs again (strict mode in development) the power on sweep starts over */
      first.current = true;
    };
  }, []);

  useEffect(() => {
    const sp = spring.current;
    if (!sp) return;
    const target = value == null || !isFinite(value) ? 0 : Math.max(0, Math.min(SCORE_MAX, value));
    const changed = specimen !== lastSpecimen.current;
    const wasFirst = first.current;
    want.current = target;
    first.current = false;
    lastSpecimen.current = specimen;
    hasReading.current = value != null;

    if (reduced) {
      window.clearTimeout(hold.current);
      hold.current = undefined;
      setTesting(false);
      sp.jump(target);
      return;
    }
    /* a scripted move (self test, zeroing) ends by going to whatever is wanted by then */
    const script = (to: number, ms: number) => {
      sp.set(to);
      window.clearTimeout(hold.current);
      hold.current = window.setTimeout(() => {
        hold.current = undefined;
        setTesting(false);
        spring.current?.set(want.current);
      }, ms);
    };
    if (wasFirst && selfTest) script(SCORE_MAX, METER_SELF_TEST_MS);
    else if (!zero) {
      window.clearTimeout(hold.current);
      hold.current = undefined;
      sp.set(target);
    } else if (hold.current !== undefined) {
      /* already on its way to the pin or to full scale: it will pick up the new reading when it gets there */
    } else if (changed && !wasFirst) script(0, METER_ZERO_MS);
    else sp.set(target);
  }, [value, specimen, zero, selfTest, reduced]);

  const bands = useMemo(() => tierBands(), []);
  const active = value == null || testing ? -1 : tierIndex(value);
  const dots = useMemo(() => place(marks ?? []), [marks]);

  const ticks = useMemo(() => {
    const major: string[] = [];
    const minor: string[] = [];
    for (let v = 0; v <= SCORE_MAX; v += 2) (v % 10 === 0 ? major : minor).push(ray(R_TICK, R_TICK - (v % 10 === 0 ? 17 : 8), v));
    const kn: string[] = [];
    for (let v = 0; v <= SCORE_MAX; v += 10) kn.push(ray(R_KN, R_KN - (v % 20 === 0 ? 6 : 4), v));
    return { major: major.join(''), minor: minor.join(''), kn: kn.join('') };
  }, []);

  const tens = useMemo(() => Array.from({ length: SCORE_MAX / 10 + 1 }, (_, i) => i * 10), []);

  return (
    <div className={cx(s.meter, className)} role="img" aria-label={label}>
      <div className={s.window}>
        <svg className={s.face} viewBox={`0 0 ${W} ${H}`} aria-hidden="true" focusable="false">
          <defs>
            <pattern id={`${uid}h`} width="4.5" height="4.5" patternUnits="userSpaceOnUse" patternTransform="rotate(52)">
              <rect width="2.2" height="4.5" className={s.hatch} />
            </pattern>
            {bands.map((b) => (
              <path key={b.index} id={`${uid}z${b.index}`} d={arc(R_NAME, b.min, b.max)} />
            ))}
          </defs>

          {/* the classes: a segmented band outside the scale, the last one hatched in pen */}
          <g className={s.bands} fill="none">
            {bands.map((b) => (
              <path
                key={b.index}
                d={arc(R_BAND, b.min + 0.45, b.max - 0.45)}
                className={cx(s.band, b.index === active && s.bandOn, b.last && s.bandRed)}
                style={b.last && b.index !== active ? { stroke: `url(#${uid}h)` } : undefined}
              />
            ))}
          </g>
          <g className={s.names}>
            {bands.map((b) => {
              /* the lettering must fit its arc: squeeze it if a future class name is longer */
              const room = ((b.max - b.min) * SWEEP * Math.PI * R_NAME) / (SCORE_MAX * 180) - 10;
              const natural = b.name.length * 6.1;
              return (
                <text key={b.index} className={cx(s.name, b.index === active && s.nameOn, b.last && s.nameRed)}>
                  <textPath href={`#${uid}z${b.index}`} startOffset="50%" textAnchor="middle" {...(natural > room ? { textLength: room, lengthAdjust: 'spacingAndGlyphs' } : null)}>
                    {b.name}
                  </textPath>
                </text>
              );
            })}
          </g>

          {/* the score scale */}
          <path d={arc(R_TICK, 0, SCORE_MAX)} className={s.baseline} fill="none" />
          <path d={ticks.minor} className={s.tickMinor} fill="none" />
          <path d={ticks.major} className={s.tickMajor} fill="none" />
          <g className={s.nums}>
            {tens.map((v) => {
              const [x, y] = pt(R_NUM, v);
              return (
                <text key={v} x={n2(x)} y={n2(y)} className={cx(s.num, v % 20 !== 0 && s.numOdd)} textAnchor="middle" dominantBaseline="central">
                  {v}
                </text>
              );
            })}
          </g>

          {/* every measured model, as a dot */}
          {dots.length ? (
            <g className={s.pop}>
              <path d={arc(R_POP, 0, SCORE_MAX)} className={s.popLine} fill="none" />
              {dots.map((d) => {
                const [x, y] = pt(R_POP - d.row * 6.6, d.value);
                const on = !testing && d.id === activeMark;
                return (
                  <g key={d.id} className={cx(s.dot, on && s.dotOn)} onPointerEnter={onMark ? () => onMark(d.id) : undefined} onPointerLeave={onMark ? () => onMark(null) : undefined}>
                    {onMark ? <circle cx={n2(x)} cy={n2(y)} r="7" className={s.dotHit} /> : null}
                    <circle cx={n2(x)} cy={n2(y)} r={on ? 3.4 : 2.7} className={s.dotMark} />
                  </g>
                );
              })}
            </g>
          ) : null}

          {/* the same scale in karens */}
          <g className={s.knScale}>
            <path d={arc(R_KN, 0, SCORE_MAX)} className={s.knLine} fill="none" />
            <path d={ticks.kn} className={s.knLine} fill="none" />
            {tens
              .filter((v) => v % 20 === 0)
              .map((v) => {
                const [x, y] = pt(R_KN_NUM, v);
                return (
                  <text key={v} x={n2(x)} y={n2(y)} className={s.knNum} textAnchor="middle" dominantBaseline="central">
                    {v === 0 ? '0' : (v / SCORE_MAX).toFixed(1)}
                  </text>
                );
              })}
          </g>

          {/* the unit, printed on the face the way a voltmeter prints V */}
          <text x={CX} y={249} className={s.unit} textAnchor="middle">
            Kn
          </text>
        </svg>

        <div className={s.shadowOffset}>
          <div ref={shadow} className={s.layer}>
            <svg viewBox={`0 0 ${W} ${H}`} aria-hidden="true" focusable="false">
              <path d={NEEDLE} className={s.needleShadow} />
            </svg>
          </div>
        </div>
        <div ref={needle} className={s.layer}>
          <svg viewBox={`0 0 ${W} ${H}`} aria-hidden="true" focusable="false">
            <path d={NEEDLE} className={s.needle} />
          </svg>
        </div>
        <div className={s.lip} />
      </div>

      <div className={s.bezel}>
        <span className={cx(s.plate, 't-label')}>{plateLeft}</span>
        <svg className={s.screw} viewBox="0 0 14 14" width="14" height="14" aria-hidden="true">
          <circle cx="7" cy="7" r="6" />
          <path d="M3.2 9.2 10.8 4.8" />
        </svg>
        <span className={cx(s.plate, 't-label')}>{plateRight}</span>
      </div>
    </div>
  );
}
