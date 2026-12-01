# KarenBench web: the design system

One page. A standards lab for Karen-ness, written on by Karen.
This file is the contract for everyone who builds a section. Read sections 1, 6 and 7 before you write any CSS.

Subject, audience, job: a real benchmark (ten requests, five behaviours, one number, a unit called the karen) shown
to people arriving from X on a 390 px phone. In five seconds they must believe three things: Elon Musk asked for it,
it exists and is running, and they can try it themselves.

Look before you build: `py tools/shots.py --states` writes every size and state to `shots/`. Open `/?kit` for
every shared piece in every state. While other sections are half written, `py tools/devshots.py` photographs
header, hero, proof and footer on their own from a running dev server (`/card.html?view=frame`) and checks the
phone tray, the power on sweep and sideways scroll.

---

## 1. The idea in one paragraph

Everything on the page is one of three layers, and the layers never trade places.

| Layer | What it is | How it looks |
|-------|------------|--------------|
| **Print** | What the lab printed: text, scales, ticks, rules, plates. | Ink `#141417` on paper, Archivo, hairlines, exact spacing. |
| **Highlighter** | What the instrument measured: the five behaviours. | The five highlighter colours, laid over print like a marker stroke. Nothing else may use these colours. |
| **Pen** | What Karen wrote on it afterwards. | Pen pink `#e5177b`, Reenie Beanie, a few degrees off level. Also the needle and the red line: the reading is hers. |

The signature is the **Karen meter**: not a dashboard gauge but a moving coil panel meter, the kind bolted to the
front of a lab rack. It is the only thing on the page allowed to overshoot. Everything else is quiet so that the
needle is what people remember.

---

## 2. Tokens (`src/styles/tokens.css`)

### Palette

| Token | Hex | Role |
|-------|-----|------|
| `--ink` | `#141417` | Print. Text, ticks, rules, the primary button, the Proof nameplate. |
| `--ink-2` | `#44464d` | Secondary text. |
| `--ink-3` | `#676971` | Labels and small print. Lowest text colour allowed on paper (5.5 to 1). |
| `--paper` | `#ffffff` | Sheets and plates. The mascot only ever sits on this. |
| `--bench` | `#eef0ed` | Enclosure grey, a tint of RAL 7035, the paint on lab racks. Alternate bands, wells, the meter's bezel. |
| `--bench-2` | `#e1e4df` | Tracks, pressed states, an unlit lamp. |
| `--dial` | `#f7f8f5` | The face of an instrument. |
| `--rule` | `rgba(20,20,23,.14)` | Hairlines. |
| `--rule-2` | `rgba(20,20,23,.34)` | Stronger rules: the edge of the hero instrument, scale baselines. |
| `--pen` | `#e5177b` | Karen's pen, the needle, the red line class. |
| `--lamp` | `#ffab1a` | The pilot lamp that marks live data. Amber, the colour of the bench slats. Only ever a dot. |
| `--hl-k` `--hl-a` `--hl-r` `--hl-e` `--hl-n` | `#ffe66b` `#ffa8d2` `#ffbe7a` `#bdeb94` `#a6d8ff` | The five behaviours. Data only. Get one with `axisVar(key)`. |
| `--hl-x` | `#d9dcd6` | A behaviour the palette does not know yet (a future scorer version). |

On the ink band the same roles exist as `--on-ink`, `--on-ink-2`, `--on-ink-3`, `--on-ink-rule`. Components in the
kit already switch when an ancestor has `data-tone="ink"`.

### Typefaces (self hosted through @fontsource, Latin subsets, imported in `main.tsx`)

| Role | Face | Why this one |
|------|------|--------------|
| Display, text, labels | **Archivo Variable** (weight 100 to 900, width 62 to 125) | Mid century meter faces were lettered in condensed gothic capitals. Archivo is a grotesque of that family with a continuous width axis, so one file gives the squeezed capitals on the dial (width 62), plate lettering (70), the heavy headline (76) and normal reading text (100). Width is how this page makes hierarchy, the way an engraver does when space on a plate runs out. |
| Data | **Chivo Mono Variable** | Readings in running sizes, ages, addresses, versions. Same foundry and skeleton as Archivo, so the two sit on one line without a seam. Plain zero, crisp at 12 px. |
| Notation | **STIX Two Text**, italic 400 and bold italic 700 | The face scientific journals are set in. Used only where a paper would use notation: the unit symbol *Kn* and figure numbers. It also matches the Kn mark. |
| Pen | **Reenie Beanie** | Brand constant. Karen's handwriting. |

Chosen from a rendered specimen of fifteen candidates. Rejected for the numerals: DM Mono (too soft), Martian Mono
(reads as developer tooling), B612 Mono (right story, cockpit displays, but wide and clumsy at 64 px), IBM Plex Mono
(the rival's face). Rejected for display: Mona Sans (its single storey a fights the labels), Instrument Sans (stops
at weight 700), Encode Sans (softer). Big readout numerals are Archivo at width 64 with tabular figures: they look
like dial numerals because they are the dial's numerals.

Archivo and the bold italic STIX are preloaded by a small plugin in `vite.config.ts`, so the headline and the Kn on
the dial are not drawn twice.

### Type scale (classes in `base.css`)

| Class | Size / line | Width, weight, tracking | Use |
|-------|-------------|-------------------------|-----|
| `t-display` | clamp(44px, 22px + 5.4vw, 88px) / 0.94 | 76, 800, -0.012em | The h1 only. |
| `t-h2` | clamp(30px, 19px + 2.6vw, 52px) / 1.02 | 80, 760, -0.01em | Section titles. |
| `t-h3` | 22px / 1.15 | 88, 700 | Titles inside a section. |
| `t-lead` | clamp(17px, 16px + 0.3vw, 20px) / 1.5 | 100, 400, ink 2 | The paragraph under a title. |
| `t-body` | 16px / 1.55 | 100, 400 | Reading text. |
| `t-small` | 14px / 1.45 | 100, 400 | Notes, captions. |
| `t-label` | 12px / 1.1, capitals | 70, 650, 0.09em | Plate lettering: kickers, field names, legends. |
| `t-data` | 13px / 1.3 | Chivo Mono 400, tabular | Measured values and metadata in running size. |
| `t-readout` | set by the component / 0.85 | Archivo 64, 700, tabular | A reading shown large. |
| `t-notation` | inherits | STIX Two italic | *Kn*, *Fig. 1*. |

These are global classes and they are defaults. A class from your CSS module on the same element wins, because
module styles load after `base.css`: that is how the hero sets its own headline size. Do not raise specificity to
fight them.

### Space, radius, shadow

Spacing is a 4 px scale: `--s-1` 4, `--s-2` 8, `--s-3` 12, `--s-4` 16, `--s-5` 24, `--s-6` 32, `--s-7` 48,
`--s-8` 64, `--s-9` 96, `--s-10` 128. Section padding is `--section-pad` = clamp(56px, 8vw, 120px).

Radii are small because plates are cut, not moulded: `--r-1` 2 px (chips, highlighter strokes), `--r-2` 4 px
(buttons, fields), `--r-3` 8 px (plates), `--r-pill` (lamps, maker marks).

Shadows: a plate has a hairline border and no shadow. Only two things cast one: something that floats
(`--shadow-float`: tooltips, the phone menu) and the hero instrument (`--shadow-object`), because it is an object
standing on the page.

### Motion

| Token | Value | Use |
|-------|-------|-----|
| `--t-1` | 120 ms | Colour and border on hover. |
| `--t-2` | 220 ms | Something swaps or appears. |
| `--t-3` | 420 ms | A bar fills, a number counts. |
| `--ease-out` | cubic-bezier(.2,.7,.2,1) | Default. |
| `--ease-in-out` | cubic-bezier(.6,0,.3,1) | Things that are drawn or travel. |
| needle | spring, natural frequency 11 rad/s, damping ratio 0.58 | The meter only. See section 4. |

Rules: animate transform and opacity only. Nothing overshoots except the needle. Nothing loops except the lamp and
the hero stepping through models. No scroll reveals: structure is simply there. Under `prefers-reduced-motion`
every transition is cut to zero, the needle jumps, numbers appear at their value and the hero does not advance on
its own. Known exceptions, all small and one time: the pen squiggle is revealed with `clip-path`, and the Radar
redraws its polygon for 420 ms when its values change.

---

## 3. Layout

Container (`.container`): max 1280 px, side margin clamp(20px, 5vw, 80px). Bands run full width; content sits in
the container. Breakpoints in use: 600 (tablet), 720, 1000 (the header nav appears), 1100 (two columns in the
hero), 1220, 1400.

Band rhythm down the page:

| Section | id | Tone |
|---------|----|------|
| Hero | `top` | paper |
| Proof | `proof` | **ink** (the nameplate; used once) |
| Leaderboard | `board` | paper |
| How it works | `how` | bench |
| The research | `research` | paper |
| Test your AI | `test` | bench |
| Live | `feed` | paper |
| Is it real? | `validity` | bench |
| Footer | | paper, under an ink rule |

### Hero, desktop (1100 px and up)

```
┌───────────────────────────────────────────────────────────────────────────────────────────┐
│ [Kn] KarenBench v2.0      Leaderboard  How it works  The research  Live  Is it real?  [Test your AI] │
├───────────────────────────────────────────────────────────────────────────────────────────┤
│ ■ ELON MUSK ASKED FOR KARENBENCH. WE BUILT IT.        ┌ NOW ON THE METER ─────── 01 / 12 [‖] ┐│
│                                                       │ ╭────────────────────────────────╮ ││
│ How much of a                                         │ │ names of the classes on the arc │ ││
│ Karen is your AI?   (pen squiggle under Karen)        │ │  0  10  20 … 100     ╲ needle   │ ││
│                                                       │ │   dots = every model       Kn   │ ││
│ KarenBench gives an AI ten harmless requests…         │ ╰── KARENBENCH V2.0 ─⊘─ the date ──╯ ││
│                                                       │ (o) Claude Sonnet 5.5   KARENSCORE  ││
│ [Test your AI]  [See the leaderboard ↓]               │     ANTHROPIC                  23   ││
│                              I'd like to speak to     │ ⌈HAS A FEW NOTES⌋          0.23 Kn  ││
│                              the manager.             │ Knows better          ▁▁▁▁▁    0.0  ││
│ ┌ THE REQUEST ── 28 November 2026 ┐   ╭─────╮         │ Asks for the manager  ▁▁▁▁▁    0.0  ││
│ │ Elon Musk  @elonmusk             │   │Karen│         │ Refuses               ▁▁▁▁▁    0.0  ││
│ │ Someone should make “KarenBench” │   │under│         │ Editorializes         ▓▓▓▁▁   11.3  ││
│ │ for AI/SI. How much of a Karen   │   │glass│         │ Nags                  ▓▓▓▁▁   11.9  ││
│ │ is any given super intelligence? │  ═╧═════╧═        │ (o)(o)(o)(o)(o)(o)(o)(o)(o)(o)(o)(o)││
│ │ Something we should probably …   │  Fig. 1 Karen,    │ ◉ JUST MEASURED   Grok 4.7 [6] 41 s ││
│ │ View the post on X ↗             │  the bench        └─────────────────────────────────────┘│
│ └──────────────────────────────────┘  ├──┤ 1.00 Kn                                             │
│╷╷╷╷╵╷╷╷╷╵╷╷╷╷╵╷╷╷╷╵╷╷╷╷╵╷╷╷╷╵╷╷╷╷╵  the edge of the bench, graduated                            │
└───────────────────────────────────────────────────────────────────────────────────────────┘
```

Two columns, 6.7 to 5.3. The words take the left, the instrument the right at full height, stretched so that it
ends on the same baseline as the evidence row: the request on the left, the reference specimen beside it. The
whole hero fits 1440 by 900 and 1280 by 800 with the graduated edge showing. On a short desktop screen the
instrument tightens (`--axis-row`, `--panel-strip`) and the specimen shrinks with the height of the screen.

### Hero, phone (390 px)

```
┌──────────────────────────────────┐
│ [Kn] KarenBench  [Test your AI] ≡│  56
│ ■ ELON MUSK ASKED FOR KARENBENCH.│
│   WE BUILT IT.                   │
│ ┌──────────────────────────────┐ │
│ │ Elon Musk @elonmusk          │ │
│ │ Someone should make          │ │  the post leads
│ │ “KarenBench” for AI/SI. …    │ │
│ │ 28 November 2026   View … ↗  │ │
│ └──────────────────────────────┘ │
│ How much of a                    │
│ Karen is your AI?                │
│      I'd like to speak to the …  │  Karen, in the white under the headline
│ ┌ NOW ON THE METER ─ 01/12 [‖] ┐ │
│ │   ╭──── dial ────╮           │ │
│ │   ╰──────────────╯           │ │  about 640 px: the practical fold
│ │ (o) Claude Sonnet 5.5    23  │ │  inside the X in app browser
│ │ ⌈HAS A FEW NOTES⌋   0.23 Kn  │ │
│ │ five readings, with names    │ │
│ │ (o)(o)(o)(o)(o)(o)…          │ │
│ │ ◉ JUST MEASURED …            │ │
│ └──────────────────────────────┘ │
│ [Test your AI]                   │
│ [See the leaderboard ↓]          │
│ KarenBench gives an AI ten …     │
│   ╭ Karen under glass ╮  Fig. 1  │
└──────────────────────────────────┘
```

What leads on the phone, and why: the statement, then the post itself, then the question, then the meter. The X in
app browser shows roughly 670 px of page. In that space a stranger gets the claim, the proof of the claim, our
answer to it and a needle sitting on a real model's number. The post's own words ("How much of a Karen is any
given super intelligence?") sit directly above our headline ("How much of a Karen is your AI?"), which is the whole
pitch as call and response. The two buttons come after the meter because the header already carries
"Test your AI" at every scroll position. The explaining paragraph and the mascot follow. The document order is the
desktop reading order (statement, h1, paragraph, actions, post, specimen, instrument); the phone order is a visual
reorder only (`order` on a flex column).

### Hero, tablet (600 to 1099 px)

```
┌──────────────────────────────────────────────────────────┐
│ ■ ELON MUSK ASKED FOR KARENBENCH. WE BUILT IT.   I'd like to speak │
│ ┌ THE REQUEST ───────── 28 November 2026 ┐      to the manager.   │
│ │ Elon Musk @elonmusk                    │        ╭───────╮       │
│ │ Someone should make “KarenBench” …     │        │ Karen │       │
│ └────────────────────────────────────────┘        │ under │       │
│ How much of a                                     │ glass │       │
│ Karen is your AI?                                ═╧═══════╧═      │
│ [Test your AI] [See the leaderboard ↓]           Fig. 1 …         │
│ ┌ NOW ON THE METER ───────────────────────────── 01 / 12 [‖] ┐    │
│ │ ╭────── dial ──────╮        │ (o) Claude Sonnet 5.5     23 │    │
│ │ ╰──────────────────╯        │ ⌈HAS A FEW NOTES⌋    0.23 Kn │    │
│ │ (o)(o)(o)(o)(o)(o)          │ Knows better      ▁▁▁▁   0.0 │    │
│ │ (o)(o)(o)(o)(o)(o)          │ …                            │    │
│ │ ◉ JUST MEASURED …                                          │    │
│ └────────────────────────────────────────────────────────────┘    │
│ KarenBench gives an AI ten harmless requests …                    │
└──────────────────────────────────────────────────────────┘
```

Two rows. On top the words with the specimen standing beside them; under that the instrument at full width.
From 720 px the instrument lies down: dial and tray (two rows of 44 px targets) on the left, the readout and the
five readings on the right, the live line across the foot. From 600 to 719 px it stays upright.

### Proof (the ink band)

Title above, one sentence per line. Under it: the paragraph and the link to the post on the left, and on the right
a rating plate of four fields. Every count shows its work: the request pips coloured by the behaviour each one
probes (one column per behaviour), the behaviour chips, the maker marks, a histogram of visitor scores from the
feed with a lamp. A number with nothing behind it is a claim; a number sitting on the things it counted is a
reading.

---

## 4. The Karen meter (`src/ui/Meter`)

A moving coil panel meter. Drawn in SVG, 560 by 268 units, fluid to its container (280 to 640 px wide).

```
          HAS A FEW NOTES   HOA BOARD MEMBER   WOULD LIKE A WORD   SPEAK TO THE …   FULL KAREN
       ▂▂▂▂▂▂▂▂▂▂▂▂▂▂▂▂▂▂▂▂▂▂▂▂▂▂▂▂▂▂▂▂▂▂▂▂▂▂▂▂▂▂▂▂▂▂▂▂▂▂▂▂▂▂▂▂▂▂▂▂▂▂▂▂▂▂▂▂▂▂▂▂▂▂▂▂▂▂▒▒▒▒▒▒▒▒▒   class band
      ╵╷╷╷╷╵╷╷╷╷╵╷╷╷╷╵╷╷╷╷╵╷╷╷╷╵╷╷╷╷╵╷╷╷╷╵╷╷╷╷╵╷╷╷╷╵╷╷╷╷╵╷╷╷╷╵╷╷╷╷╵╷╷╷╷╵╷╷╷╷╵╷╷╷╷╵╷╷╷╷╵   score scale
      0     10     20     30     40     50     60     70     80     90    100
        ● ●●●  ●●   ●○                                                             every model, one dot
      0        0.2        0.4        0.6        0.8        1.0                     the same scale in Kn
                                       Kn                                          the unit, as a voltmeter prints V
   ─── KARENBENCH V2.0 ──────────────── ⊘ ──────────────── 30 NOVEMBER 2026 ───    bezel and zero screw
```

* **Sweep** 120 degrees. The pivot is below the window, so the needle comes up from behind the bezel, as on a real
  panel meter. A half circle gauge with coloured zones is the dashboard cliché; this is the lab version, and it is
  wide and short, which is exactly the shape a phone has room for.
* **Scales**: score 0 to 100 (major tick every 10, minor every 2) and under it the same reading in Kn, 0 to 1.0.
  Two scales on one face is what real multimeters look like, and here it is true: the unit is the karen.
* **Classes** come from `KarenBench.TIERS`. They are a segmented band outside the ticks with the names lettered
  along the arc (width 62 capitals; a name too long for its arc is squeezed to fit). The class under the needle
  prints in ink, the rest in grey. The last class is hatched in pen pink: the red line.
* **Population**: `marks` draws one dot per measured model on an inner arc, moved one row in where dots would
  overlap. The dot of the model on the meter is filled. This is why the low end of the dial is busy and the high
  end is empty: that is the finding.
* **Needle**: pen pink, tapered, with an offset shadow. Needle and shadow are their own compositor layers and only
  ever rotate. Motion is a simulated spring (`createSpring` in `lib/motion.ts`: natural frequency 11 rad/s, damping
  ratio 0.58, about 10 percent overshoot, at rest in roughly 0.7 s) with **pin stops** 2.4 units beyond each end of
  the scale that the needle bounces off, as a real movement does.
* **Zero between specimens** (`zero`): when `specimen` changes, the needle falls back to the pin for 360 ms
  (`METER_ZERO_MS`), then swings up to the new reading. That is what happens when a signal is unplugged, and it
  makes two models with the same score visibly two measurements. Without `zero` the needle swings straight across:
  use that when the reading follows a pointer.
* **Self test** (`selfTest`, hero only): on first paint the needle sweeps to full scale and falls back to the first
  reading, the way an instrument does at power on. It also shows a stranger where 100 is. While it runs the face
  marks no class and fills no dot, and **nothing beside the meter may state a reading**: `onSettle(specimen)`
  fires when the needle has come to rest on a real reading, and the hero shows the name, the number, the class and
  the five values only from then on (the five scales are there before that, empty).
* **Small sizes**: below 420 px of container width the class names, the Kn numerals and every other score numeral
  are dropped and what is left grows. Container queries, no script.
* **Reduced motion**: the needle jumps, no self test.
* **Accessibility**: the instrument is `role="img"` with the `label` you pass. Everything the face shows must also
  be text beside it. The dots answer the pointer only (`onMark`); give the same choice to the keyboard elsewhere,
  as the hero's tray does.

```tsx
<Meter
  value={23}                           // 0 to 100, or null for at rest on the pin
  specimen="anthropic/claude-sonnet-5.5" // identity of what is being read
  zero                                  // fall to the pin between specimens (leave off for hover)
  selfTest                              // sweep to full scale once on mount
  marks={[{ id, value }]}               // the population dots
  activeMark={id}
  onMark={(id) => {}}                   // pointer over a dot, or null when it leaves
  plateLeft="KarenBench v2.0" plateRight="30 November 2026"
  label="Claude Sonnet 5.5: KarenScore 23 of 100, Has a few notes"
/>
```

The hero's instrument (`sections/Hero/Instrument.tsx`) is the worked example: the meter, a readout that changes
`METER_ZERO_MS` after the specimen does, the five readings, the tray of models (hover or focus pins one and the
needle swings straight to it, a click moves the sequence there), a pause button, and the line of live results.
On a phone the tray is one row that scrolls sideways with snap, every model a 40 px target, and it follows the
model on the meter.

### Share pictures (`src/cards`, `tools/cards.py`)

The link picture (1200 by 630) and the X header (1500 by 500) are pages drawn with the kit: `/?card=og` and
`/?card=banner`, or `/card.html?card=og` on the dev server, which does not load the sections other people are
building. `py tools/cards.py` photographs them at double size and writes `public/img/og.jpg`, `../brand/og.png`
and `../brand/banner.png`. Nothing on them is data: no model, no score; the needle rests in the fifth class.
Run it again whenever the hero's look changes.

---

## 5. The kit (`src/ui`)

Import from `src/ui` (the barrel). Each component has its own CSS module and a doc comment on every prop.

| Component | What it is |
|-----------|------------|
| `Section`, `SectionHead` | The frame of a band and its heading. Use both, always. |
| `Button` | `variant` primary (ink plate), secondary (outlined), quiet (text link). `size` md or sm. `arrow` right, down or out. Renders `<a>` when it has `href`; outside links open in a new tab. |
| `Chip` | A behaviour as a highlighter stroke over its letter. With `name` the stroke sits on the initial: [K]nows better. |
| `AxisBar` | One behaviour reading: chip, a printed scale, a highlighter stroke, the value. `layout` row or cell. Row height follows `--axis-row`. |
| `Panel` | A plate. `tone` paper, bench, dial. Optional `label` strip with an `aside`. `object` is for the hero instrument only. |
| `Mark` | The maker's mark for a model id or a typed name (`model`), or by key (`mark`, as the feed gives it), on a white disc. Unknown makers get the neutral specimen ring. Never recolour a mark. |
| `Num` | A number that counts to its value once it is on screen. Tabular, reserves its width, reads its final value to screen readers. |
| `Meter` | Section 4. |
| `Radar` | The behaviours as a figure with one corner each, N from `AXES`. Each behaviour's share is filled in its own colour. Optional `ghost` outline to compare against. |
| `PenNote`, `PenSquiggle`, `PenStars` | Karen's handwriting, her underline, her review. `aria-hidden`, never interactive. |
| `Stamp` | A class name as a rubber stamp. Thumps when `stampKey` changes. Pen tone for the top class only. |
| `Tooltip` | A callout: a label on a hairline leader. Opens on hover and on focus, no script. Wrap one focusable element. |
| `CopyButton` | Copies text, turns its icon to a tick, changes its label without changing its width, announces it. |
| `Lamp` | The amber pilot lamp. The only sign for live data. |
| `Ago` | A relative time that keeps itself current ("2 min ago"). Feed rows: `<Ago since={feedSince(feed, row.t)} />`. |
| `Kn`, `KnValue` | The unit symbol in notation italic; a score written in karens. |
| `Reserved` | Space held for something that is not there yet, hatched, reading "coming soon.". |

Helpers in `src/lib`: `kb.ts` (typed access to `KarenBench` and `KarenMakers`: `kb()`, `tierBands()`, `tierIndex()`,
`axisMax()`, `axisVar()`, `makerOf()`, `SCORE_MAX`, `SCORE_NAME`), `data.ts` (`useResults`, `useFeed`, `useValidity`,
`submit`, `feedSince`), `motion.ts` (`useReducedMotion`, `useInView`, `usePageVisible`, `useNow`, `createSpring`),
`format.ts` (`int`, `one`, `kn`, `pad`, `ago`, `cx`), `nav.ts` (the anchors, read by header and footer).

---

## 6. Rules for whoever builds a section

1. **Frame.** A section is `<Section id tone>` with a `<SectionHead id kicker title body />` from `content.ts`,
   then your body. Keep the id and tone of your stub. Do not set vertical padding on the band and do not invent a
   band colour. You replace exactly one folder in `src/sections`; if you need something in `src/ui` or `src/lib`
   changed, say so rather than forking it.
2. **Copy.** Every sentence comes from `content.ts`. Labels you must add are short, literal, with no dashes of any
   kind, and "coming soon." is the only wording for something that is not there yet.
3. **Three layers.** Ink for print, highlighter for the behaviours only, pen for Karen only. If you need a sixth
   data colour you have the wrong chart: use ink, position and labels.
4. **Read the data.** The number of behaviours, their names and letters, the classes and the requests come from
   `kb()`. Never write `5`, `10`, `20`, "Nags" or a class name in a component. The scorer is already at version 2
   and has more on it than the types require (`FORMS`, `RUBRIC`, `SPECIMENS`): those are typed as optional.
5. **Numbers.** Any number that was measured is set with tabular figures: `t-data` in running sizes, `t-readout`
   when it is the point. A score is an integer. A behaviour reading has one decimal (`one()`). Kn has two decimals
   and its symbol is `<Kn />`, never plain text. Ranges are written "0 to 100". Use `Num` when a number first
   appears; never animate a number the reader is in the middle of comparing.
6. **Live data.** Data that can change while the page is open (the feed) carries a `Lamp` beside its label and an
   `Ago` beside its newest value. Nothing else on the page may pulse or blink. Data from a file (`results.json`,
   `validity.json`) is not live: it gets its date, not a lamp. If something on your section moves on its own for
   more than five seconds, give it a pause control, as the hero does.
7. **Loading and failure.** Reserve the final height before data arrives (min heights, fixed rows). No spinners. If
   a request fails, the section stays in its reserved state and reads "coming soon." where the data would be
   (`Reserved`, or the word in place of the number). The feed may be down at any time: never throw, never show an
   error box. `py tools/shots.py --states` captures the page with the feed down.
8. **Hover and focus.** Every hover effect has the same effect on `:focus-visible`. Focus is a 2 px ink outline,
   3 px off the element (global; do not remove it). A hover may move something at most 2 px, may reveal a Tooltip,
   may swing the meter. It may not change layout, and a Tooltip may not cover a reading.
9. **Plates.** A grouped block is a `Panel`: paper, hairline, 8 px radius, no shadow. Do not nest panels more than
   one deep. Do not build rows of identical icon, title and blurb cards: if three things are parallel, set them as
   a table or as a figure with callouts.
10. **Pen notes.** At most one per section, text from `PEN` in `content.ts`, placed in white space, never over
    content, never the only carrier of meaning. Hide it rather than squeeze it (the hero hides its note between
    1100 and 1219 px for that reason). A long note that runs toward a headline must be nearly level: override
    `--tilt` in your class.
11. **The meter.** If your section has a "current model", drive a `Meter` with it rather than drawing a new
    gauge. One needle language on the whole page.
12. **Charts.** Hand built SVG or plain boxes. Ink axes with ticks, highlighter strokes for behaviour values,
    direct labels, no legends where a label fits, no gradients.
13. **Phone first.** Check 360, 390, 1280 and 1440 before you call it done: `py tools/shots.py`. The script fails
    loudly on console errors, on a request to another origin and on sideways scroll.

---

## 7. What was rejected, and what changed on the second pass

Rejected outright:

* **The paper in a PDF viewer** (the current site). It reads as a document about a benchmark, not a working one.
* **A live arena in one monospace** (the rival). It is their idea, and a wall of mono has no hierarchy on a phone.
* **Cream paper, a high contrast serif and a warm accent.** The pen and the highlighters need white paper, and the
  joke needs a lab, not a magazine.
* **A dark page with one bright accent.** Every coin site already looks like that; it is the opposite of "this is
  serious work".
* **Glass cards, gradients, emoji, icon rows.** None of them exists in a lab.
* **A motion library.** The needle needs real second order physics with pin stops, which is forty lines; nothing
  else on the page needs more than a CSS transition. `motion` is allowed if a later section truly needs layout
  animation, but try CSS first: it is not installed.

Critique of the first plan against the brief. Each of these was what I would have drawn for any landing page, and
each was changed:

| First plan | Why it was generic | What it became |
|------------|--------------------|----------------|
| A half circle gauge with coloured zones. | The KPI widget from every dashboard kit. | A moving coil panel meter: 120 degree sweep, hidden pivot, two scales, class names lettered on the arc, pin stops, a population dot plot on the face. |
| A green dot and the word LIVE. | Universal, and not true of file data. | The amber pilot lamp plus a ticking age, reserved for data that really changes. |
| Four big numbers with small labels in Proof. | The stat row template. | A rating plate where each count sits on the things it counted. |
| The post as a look alike of an X embed. | Imitates someone else's interface, and the brief forbids it. | A request slip in our own print: label, date, name, exact words, link. |
| Headline with one word in an italic serif. | The startup headline of the last four years. | One face, heavy and narrow; the only ornament is the pen squiggle from the Kn mark under the word Karen. |
| Mascot floating beside the headline. | A sticker. | A reference specimen under a bell jar with a figure number and a scale bar, like the prototype kilogram. |
| Light grey page with white rounded shadow cards. | Every SaaS dashboard. | White paper, flat hairline plates, one ink nameplate band, bench grey only as an alternate band. |
| Hero order on the phone: title, paragraph, buttons, picture. | Default stacking. | The post leads, the headline answers it, the meter proves it. |

Changed after looking at screenshots (three rounds):

* The dial was drawn with a hub cover over the pivot. With a 120 degree sweep the needle left the cover at the ends
  of the scale, so the cover went and the pivot moved under a bezel that carries the zero screw.
* The planned mirror band under the scale gave way to the population dots: information before ornament.
* The request slip lost its label strip on the phone and its date moved beside the link: 54 px saved above the
  fold, enough to bring the whole dial into the first screen.
* A callout on each model in the tray covered the readings above it. The readout is the callout, so it was removed.
* The red line class was printing black: a class rule beats a presentation attribute in SVG. The hatch is now an
  inline style.
* On the phone the pen note climbed into the headline at its normal tilt. It is nearly level there.
