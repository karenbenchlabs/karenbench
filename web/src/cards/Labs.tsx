import { COIN, LABS, PEN, SITE } from '../content/content';
import { cx } from '../lib/format';
import { Meter, PenNote } from '../ui';
import s from './Labs.module.css';

/* The header picture for KarenBench Labs, the account the project is published under.
     /card.html?card=labsBanner   1500 by 500  the X header
   tools/labs.py renders it to ../brand/labs. The profile picture is the mascot herself (the same script fits
   her into the circle a profile picture is cut to), so she is not drawn a second time here. */

/* where the needle stands: inside the fifth class */
const NEEDLE = 74;

export default function LabsCards() {
  return (
    <main className={s.stage}>
      <div className={cx(s.card, s.labsBanner)} data-card="labsBanner">
        <div className={s.words}>
          <p className={s.statement}>
            <span className={s.datum} aria-hidden="true" />
            {LABS.statement}
          </p>
          <h1 className={s.title}>
            {LABS.nameLines.map((line) => (
              <span key={line} className={s.titleLine}>
                {line}
              </span>
            ))}
          </h1>
        </div>
        <p className={s.line}>{LABS.line}</p>
        <PenNote className={s.pen} tilt={-4}>
          {PEN.hero}
        </PenNote>
        <div className={s.bannerDial}>
          <Meter value={NEEDLE} plateLeft={LABS.name} plateRight={LABS.site} label={LABS.name} />
        </div>
        {SITE.coin.address ? (
          <p className={s.ca}>
            <span className={s.caLabel}>{COIN.short}</span>
            {SITE.coin.address}
          </p>
        ) : null}
        <p className={s.links}>{LABS.github}</p>
        <div className={s.ruler} aria-hidden="true" />
      </div>
    </main>
  );
}
