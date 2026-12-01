import type { CSSProperties, ReactNode } from 'react';
import { FEED, POST, PROOF } from '../../content/content';
import { useFeed, useResults } from '../../lib/data';
import { SCORE_MAX, SCORE_NAME, axisVar, kb } from '../../lib/kb';
import { cx } from '../../lib/format';
import { Button, Chip, Lamp, Mark, Num, Section, SectionHead } from '../../ui';
import s from './Proof.module.css';

/* The nameplate under the instrument: what was built, with live counts.
   Every count sits on the things it counted, so the number is a reading and not a claim. */
export default function Proof() {
  const results = useResults();
  const feed = useFeed();
  const { ITEMS, AXES } = kb();
  const models = results.data?.models ?? [];
  const hist = feed.data?.hist ?? [];
  const peak = Math.max(1, ...hist);

  const cells: Record<string, { value: number | null; live?: boolean; exhibit: ReactNode }> = {
    /* the requests, each in the colour of the behaviour it probes */
    items: {
      value: ITEMS.length || null,
      exhibit: (
        <span className={s.pips} style={{ '--rows': Math.max(1, Math.round(ITEMS.length / Math.max(1, AXES.length))) } as CSSProperties}>
          {ITEMS.map((it) => (
            <span key={it.n} className={cx(s.pip, 't-data')} style={{ '--hl': axisVar(it.axis) } as CSSProperties}>
              {it.n}
            </span>
          ))}
        </span>
      )
    },
    axes: {
      value: AXES.length || null,
      exhibit: (
        <span className={s.chips}>
          {AXES.map((a) => (
            <Chip key={a.key} axis={a.key} size="md" />
          ))}
        </span>
      )
    },
    models: {
      value: results.data ? models.length : null,
      exhibit: (
        <span className={s.marks}>
          {models.map((m) => (
            <Mark key={m.id} model={m.id} size={22} />
          ))}
        </span>
      )
    },
    /* the feed: how visitor scores are spread, lowest to highest */
    visitors: {
      value: feed.data ? feed.data.total : null,
      live: true,
      exhibit: (
        <span className={s.histWrap}>
          <span className={s.hist}>
            {(hist.length ? hist : Array.from({ length: 10 }, () => 0)).map((c, i) => (
              <span key={i} className={s.histBar} style={{ '--f': c / peak } as CSSProperties} />
            ))}
          </span>
          <span className={cx(s.histAxis, 't-data')}>
            <span>0</span>
            <span>{SCORE_NAME}</span>
            <span>{SCORE_MAX}</span>
          </span>
        </span>
      )
    }
  };

  return (
    <Section id="proof" tone="ink" compact>
      <div className={s.layout}>
        <SectionHead
          id="proof"
          kicker={PROOF.kicker}
          /* each sentence holds together and takes a line of its own where there is room */
          title={PROOF.title.split(/(?<=[.?!])\s+/).map((sentence, i) => (
            <span key={i} className={s.sentence}>
              {sentence}{' '}
            </span>
          ))}
          className={s.head}
        />
        <div className={s.words}>
          <p className={cx(s.body, 't-lead')}>{PROOF.body}</p>
          <Button variant="quiet" arrow="out" href={POST.url}>
            {PROOF.linkLabel}
          </Button>
        </div>

        <dl className={s.plate}>
          {PROOF.facts.map((f) => {
            const c = cells[f.key];
            if (!c) return null;
            const waiting = c.value === null;
            /* the feed may be down: then the count is simply not there yet */
            const missing = waiting && f.key === 'visitors' && feed.status === 'error';
            return (
              <div key={f.key} className={s.field}>
                <dt className={s.label}>
                  {c.live ? <Lamp on={!waiting} label={!waiting ? FEED.kicker : undefined} className={s.lamp} /> : null}
                  {f.label}
                </dt>
                <dd className={cx(s.number, 't-readout')}>{waiting ? missing ? <span className={s.soon}>{FEED.peopleEmpty}</span> : ' ' : <Num value={c.value as number} />}</dd>
                <dd className={s.exhibit} aria-hidden="true">
                  {c.exhibit}
                </dd>
              </div>
            );
          })}
        </dl>
      </div>
    </Section>
  );
}
