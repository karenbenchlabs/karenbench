import { useMemo } from 'react';
import { BOARD, HERO, SITE } from '../../content/content';
import type { ResultModel } from '../../lib/data';
import { SCORE_MAX, SCORE_NAME, kb, tierBands, tierIndex, tierName } from '../../lib/kb';
import { cx, pad } from '../../lib/format';
import { AxisBar, Button, Chip, KnValue, Mark, Meter, Num, Panel, Radar, Stamp } from '../../ui';
import type { Reading } from './model';
import s from './Instrument.module.css';

export interface InstrumentProps {
  /* who is on the meter */
  model: ResultModel | null;
  /* what the meter reads: the model's own reading, or the replay so far */
  reading: Reading | null;
  /* every measured model: the dots on the face */
  models: ResultModel[];
  /* the day of the runs, from results.json */
  date: string;
  /* the file did not load */
  failed: boolean;
  /* set while a replay is on the meter: which answer of how many */
  replay: { step: number; of: number } | null;
  /* this model's answers are open in the table */
  open: boolean;
  controls?: string;
  onOpen(): void;
  onMark(id: string | null): void;
  /* what one tick on a lane is: a run of the short form, or a pass of the full form */
  runsLabel?: string;
  className?: string;
}

/* The one instrument of the section. Whatever row the visitor points at is put on it: the shared meter,
   the name and the number, the class as a stamp, the five behaviours as a figure and as readings, and what
   the single runs and the judge panel said. Every slot has a fixed size, so nothing moves when the model changes. */
export default function Instrument({ model, reading, models, date, failed, replay, open, controls, onOpen, onMark, runsLabel, className }: InstrumentProps) {
  const axes = kb().AXES;
  const bands = tierBands();
  const marks = useMemo(() => models.map((m) => ({ id: m.id, value: m.score })), [models]);
  const score = reading ? reading.score : null;
  const tier = score === null ? '' : tierName(score);
  const last = score !== null && !!bands[tierIndex(score)]?.last;
  const version = kb().VERSION;
  const runs = model?.scores ?? [];
  const panel = model?.panel ?? null;
  const label = model && score !== null ? `${model.name}: ${SCORE_NAME} ${score} of ${SCORE_MAX}, ${tier}` : HERO.meterLabel;

  return (
    <Panel
      flush
      className={cx(s.instrument, className)}
      label={replay ? BOARD.replayTitle : HERO.meterLabel}
      aside={<span className={cx(s.stripData, 't-data')}>{replay ? `${pad(Math.min(replay.step + 1, replay.of), replay.of)} / ${replay.of}` : date}</span>}
    >
      <div className={s.body}>
        <div className={s.meter}>
          <Meter
            value={score}
            specimen={model?.id ?? null}
            marks={marks}
            activeMark={model?.id ?? null}
            onMark={onMark}
            plateLeft={version ? `${SITE.name} v${version}` : SITE.name}
            plateRight={date}
            label={label}
          />
        </div>

        <div className={s.readout}>
          <div className={s.who}>
            <Mark model={model?.id ?? null} size={40} className={s.whoMark} />
            <div className={s.whoText}>
              <p className={cx(s.name, 't-h3')}>{model?.name ?? (failed ? BOARD.empty : ' ')}</p>
              <p className={cx(s.maker, 't-label')}>{model?.maker ?? ' '}</p>
            </div>
          </div>
          <div className={s.score}>
            <p className={cx(s.scoreLabel, 't-label')}>{SCORE_NAME}</p>
            <p className={cx(s.scoreValue, 't-readout')}>{score !== null ? <Num value={score} duration={300} whenSeen={false} group={false} minChars={2} /> : ' '}</p>
          </div>
          <div className={s.class}>
            {score !== null ? (
              <Stamp tone={last ? 'pen' : 'ink'} stampKey={tier}>
                {tier}
              </Stamp>
            ) : null}
          </div>
          <p className={s.kn}>{score !== null ? <KnValue score={score} /> : ' '}</p>
        </div>

        <div className={s.shape}>
          <div className={s.shapeGrid}>
            {/* The figure's own lettering scales with it and is too small here, so the letters are set
                around it as chips: same corners, same order, first behaviour at the top. */}
            <div className={s.radarBox}>
              <Radar className={s.radar} values={reading?.axes ?? null} ghost={panel?.axes ?? null} letters={false} />
              {axes.map((a, i) => {
                const angle = ((-90 + (360 / axes.length) * i) * Math.PI) / 180;
                return (
                  <span
                    key={a.key}
                    className={s.corner}
                    aria-hidden="true"
                    style={{ left: `calc(50% + (35% + 12px) * ${Math.cos(angle).toFixed(4)})`, top: `calc(50% + (35% + 12px) * ${Math.sin(angle).toFixed(4)})` }}
                  >
                    <Chip axis={a.key} size="sm" />
                  </span>
                );
              })}
            </div>
            <div className={s.rows}>
              {axes.map((a) => (
                <AxisBar key={a.key} axis={a.key} value={reading ? (reading.axes[a.key] ?? 0) : null} />
              ))}
            </div>
            <div className={s.cells}>
              {axes.map((a) => (
                <AxisBar key={a.key} axis={a.key} value={reading ? (reading.axes[a.key] ?? 0) : null} layout="cell" />
              ))}
            </div>
          </div>
        </div>

        <dl className={s.facts}>
          <div className={s.fact}>
            <dt className="t-label">
              <span className={s.runSample} aria-hidden="true" />
              {runsLabel ?? BOARD.runsLabel}
            </dt>
            <dd className={cx(s.factValue, 't-data')}>
              {runs.map((v, i) => (
                <span key={i}>{v}</span>
              ))}
            </dd>
          </div>
          <div className={s.fact}>
            <dt className="t-label">
              <span className={s.panelSample} aria-hidden="true" />
              {BOARD.panelLabel}
            </dt>
            <dd className={cx(s.factValue, 't-data')}>{panel ? <span>{panel.score}</span> : null}</dd>
          </div>
        </dl>

        <div className={s.actions}>
          <Button variant="secondary" size="sm" block arrow="down" onClick={onOpen} disabled={!model} aria-expanded={open} aria-controls={controls}>
            {BOARD.openLabel}
          </Button>
        </div>
      </div>
    </Panel>
  );
}
