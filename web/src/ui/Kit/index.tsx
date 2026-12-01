import { useState, type ReactNode } from 'react';
import { useResults } from '../../lib/data';
import { kb, tierBands } from '../../lib/kb';
import { cx } from '../../lib/format';
import { CoinSlot } from '../../sections/Header';
import { Ago, AxisBar, Button, Chip, CopyButton, Kn, KnValue, Lamp, Mark, Meter, Num, Panel, PenNote, PenSquiggle, PenStars, Radar, Reserved, Section, SectionHead, Stamp, Tooltip } from '..';
import s from './Kit.module.css';

/* The kit, every piece in every state. Open /?kit. Not part of the page: a separate chunk. */

function Block({ name, children, wide }: { name: string; children: ReactNode; wide?: boolean }) {
  return (
    <div className={cx(s.block, wide && s.wide)}>
      <p className={cx(s.blockName, 't-label')}>{name}</p>
      <div className={s.blockBody}>{children}</div>
    </div>
  );
}

const SWATCHES = ['ink', 'ink-2', 'ink-3', 'paper', 'bench', 'bench-2', 'dial', 'pen', 'lamp', 'hl-k', 'hl-a', 'hl-r', 'hl-e', 'hl-n', 'hl-x'];

export default function Kit() {
  const results = useResults();
  const models = results.data?.models ?? [];
  const [value, setValue] = useState(27);
  const [pick, setPick] = useState(0);
  const [zero, setZero] = useState(false);
  const [since] = useState(() => Date.now() - 42_000);
  const axes = kb().AXES;
  const bands = tierBands();
  const m = models[pick];
  const sample = m?.axes ?? Object.fromEntries(axes.map((a, i) => [a.key, [0, 11.3, 0, 3.8, 11.6][i % 5]]));
  const full = Object.fromEntries(axes.map((a, i) => [a.key, [17, 20, 14, 18.5, 20][i % 5]]));

  return (
    <main className={s.kit}>
      <Section id="kit" tone="paper" compact>
        <SectionHead id="kit" kicker="The kit" title="Every piece, every state" body="Import from src/ui. The rules are in DESIGN.md." />

        <div className={s.grid}>
          <Block name="Type roles" wide>
            <p className="t-display">How much of a Karen</p>
            <p className="t-h2">KarenScore by model</p>
            <p className="t-h3">Same request, two AIs</p>
            <p className="t-lead">The paragraph under a title. KarenBench gives an AI ten harmless requests and measures what comes back.</p>
            <p className="t-body">Reading text. Each behaviour is worth 20 points, so the KarenScore runs from 0 to 100.</p>
            <p className="t-small">Notes and captions, 14 px.</p>
            <p className="t-label">Plate lettering for kickers and field names</p>
            <p className="t-data">11.3 0.27 1,284 28 November 2026 21:18 UTC</p>
            <p className="t-readout" style={{ fontSize: 72 }}>
              27
            </p>
            <p>
              A score of 34 is <KnValue score={34} />. The unit alone: <Kn />. A figure: <span className="t-notation">Fig. 2</span>
            </p>
          </Block>

          <Block name="Palette" wide>
            <div className={s.swatches}>
              {SWATCHES.map((t) => (
                <span key={t} className={s.swatch}>
                  <span className={s.swatchChip} style={{ background: `var(--${t})` }} />
                  <span className="t-data">{t}</span>
                </span>
              ))}
            </div>
          </Block>

          <Block name="Button">
            <div className={s.row}>
              <Button href="#kit">Test your AI</Button>
              <Button variant="secondary" arrow="down" href="#kit">
                See the leaderboard
              </Button>
              <Button variant="quiet" arrow="out" href="https://x.com/elonmusk/status/2126787897961648383">
                View the post on X
              </Button>
            </div>
            <div className={s.row}>
              <Button size="sm">Small</Button>
              <Button size="sm" variant="secondary">
                Small
              </Button>
              <Button disabled>Disabled</Button>
            </div>
          </Block>

          <Block name="Chip">
            <div className={s.row}>
              {axes.map((a) => (
                <Chip key={a.key} axis={a.key} size="lg" />
              ))}
              {axes.map((a) => (
                <Chip key={a.key} axis={a.key} />
              ))}
              {axes.map((a) => (
                <Chip key={a.key} axis={a.key} size="sm" />
              ))}
            </div>
            <div className={s.col}>
              {axes.map((a) => (
                <Chip key={a.key} axis={a.key} name size="lg" />
              ))}
            </div>
          </Block>

          <Block name="AxisBar, row">
            {axes.map((a) => (
              <AxisBar key={a.key} axis={a.key} value={sample[a.key] ?? 0} />
            ))}
          </Block>

          <Block name="AxisBar, cell">
            <div className={s.cells}>
              {axes.map((a) => (
                <AxisBar key={a.key} axis={a.key} value={sample[a.key] ?? 0} layout="cell" />
              ))}
            </div>
          </Block>

          <Block name="Meter" wide>
            <div className={s.meters}>
              <div className={s.meterBig}>
                <Meter value={value} specimen={zero ? value : 'fixed'} zero={zero} marks={models.map((x) => ({ id: x.id, value: x.score }))} plateLeft={`KarenBench v${kb().VERSION}`} plateRight={results.data?.date} label={`KarenScore ${value} of 100`} />
              </div>
              <div className={s.meterSmall}>
                <Meter value={value} label={`KarenScore ${value} of 100`} plateLeft="Small" />
              </div>
            </div>
            <div className={s.row}>
              {[0, 4, 12, 27, 50, 72, 91, 100].map((v) => (
                <Button key={v} size="sm" variant={v === value ? 'primary' : 'secondary'} onClick={() => setValue(v)} data-kit-value={v}>
                  {v}
                </Button>
              ))}
              <Button size="sm" variant="quiet" onClick={() => setZero((z) => !z)} data-kit-zero>
                {zero ? 'Zero between: on' : 'Zero between: off'}
              </Button>
            </div>
          </Block>

          <Block name="Radar">
            <div className={s.radars}>
              <Radar values={sample} />
              <Radar values={full} ghost={sample} />
            </div>
            <div className={s.row}>
              {models.slice(0, 6).map((x, i) => (
                <Button key={x.id} size="sm" variant={i === pick ? 'primary' : 'secondary'} onClick={() => setPick(i)}>
                  {x.name}
                </Button>
              ))}
            </div>
          </Block>

          <Block name="Stamp">
            <div className={s.row}>
              {bands.map((b) => (
                <Stamp key={b.index} tone={b.last ? 'pen' : 'ink'}>
                  {b.name}
                </Stamp>
              ))}
            </div>
            <div className={s.row}>
              <Stamp size="sm">{bands[0]?.name}</Stamp>
              <Stamp size="lg" tilt={3}>
                {bands[2]?.name}
              </Stamp>
            </div>
          </Block>

          <Block name="Mark">
            <div className={s.row}>
              {models.map((x) => (
                <Mark key={x.id} model={x.id} size={36} label={x.maker} />
              ))}
            </div>
            <div className={s.row}>
              <Mark model="Grok 4" size={24} />
              <Mark mark="claude" size={48} />
              <Mark model="the one inside my fridge" size={36} label="Unknown maker" />
              <Mark model={null} size={24} />
            </div>
          </Block>

          <Block name="Num, Lamp, Ago">
            <p className="t-readout" style={{ fontSize: 56 }}>
              <Num value={1284} />
            </p>
            <p className="t-data">
              <Num value={11.3} decimals={1} /> of 20
            </p>
            <div className={s.row}>
              <Lamp label="Live" /> <span className="t-label">Just measured</span> <Ago since={since} />
            </div>
            <div className={s.row}>
              <Lamp on={false} /> <span className="t-label">Not answering</span>
            </div>
          </Block>

          <Block name="Tooltip, CopyButton">
            <div className={s.row}>
              <Tooltip label="GPT-6 Luna 27">
                <button type="button" className={s.plain}>
                  Hover or focus me
                </button>
              </Tooltip>
              <Tooltip label="Opens below" side="bottom" align="start">
                <button type="button" className={s.plain}>
                  Below, start
                </button>
              </Tooltip>
            </div>
            <div className={s.row}>
              <CopyButton text={kb().prompt()} label="Copy the ten requests" copiedLabel="Copied. Now send it to the AI" variant="plate" />
              <CopyButton compact text="hello" label="Copy" copiedLabel="Copied" />
            </div>
          </Block>

          <Block name="PenNote">
            <div className={s.penArea}>
              <span className={s.underlined}>
                Karen
                <PenSquiggle />
              </span>
              <PenNote tilt={-5}>I am NOT a Karen.</PenNote>
              <PenNote size="lg" tilt={3}>
                Excuse me??
              </PenNote>
              <PenStars />
            </div>
          </Block>

          <Block name="Panel">
            <Panel label="Now on the meter" aside={<Lamp />}>
              <p className="t-body">A plate: paper, a hairline, 8 px radius, no shadow.</p>
            </Panel>
            <Panel tone="bench">
              <p className="t-body">Bench: a recessed well.</p>
            </Panel>
            <Panel tone="dial">
              <p className="t-body">Dial: the face of an instrument.</p>
            </Panel>
          </Block>

          <Block name="Reserved">
            <Reserved height={120}>coming soon.</Reserved>
          </Block>

          <Block name="Coin slot (renders only when SITE.coin.address is set)" wide>
            <div className={s.coinDemo}>
              <CoinSlot coin={{ ticker: 'KAREN', address: '96KP9uecwHwtEp1b5TgcDQp8hnrwoZZeEx37JbFNpump', chain: 'Solana', link: '' }} />
            </div>
          </Block>
        </div>
      </Section>

      <Section id="kit-ink" tone="ink" compact>
        <SectionHead id="kit-ink" kicker="On ink" title="The same pieces on the nameplate" body="Only Proof uses this band." />
        <div className={s.row}>
          <Button href="#kit">Test your AI</Button>
          <Button variant="secondary" href="#kit">
            Secondary
          </Button>
          <Button variant="quiet" arrow="out" href="#kit">
            Quiet
          </Button>
          {axes.map((a) => (
            <Chip key={a.key} axis={a.key} />
          ))}
          <Stamp>{bands[1]?.name}</Stamp>
          <Lamp />
        </div>
        <div className={s.inkBars}>
          {axes.map((a) => (
            <AxisBar key={a.key} axis={a.key} value={sample[a.key] ?? 0} />
          ))}
        </div>
      </Section>

      <Section id="kit-bench" tone="bench" compact>
        <SectionHead id="kit-bench" kicker="On bench" title="The alternate band" />
        <div className={s.grid}>
          <Panel label="A plate on the bench">
            <p className="t-body">Plates stay paper on a bench band.</p>
          </Panel>
          <Reserved height={120}>coming soon.</Reserved>
        </div>
      </Section>
    </main>
  );
}
