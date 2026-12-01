import type { ReactNode } from 'react';
import { HERO, PEN } from '../../content/content';
import { cx } from '../../lib/format';
import { Button, PenNote, PenSquiggle } from '../../ui';
import Instrument from './Instrument';
import PostCard from './PostCard';
import Specimen from './Specimen';
import s from './Hero.module.css';

/* The word Karen in the headline gets the pen wave from under the Kn mark. */
function title(text: string): ReactNode {
  const word = 'Karen';
  const at = text.indexOf(word);
  if (at < 0) return text;
  return (
    <>
      {text.slice(0, at)}
      <span className={s.karen}>
        {word}
        <PenSquiggle className={s.squiggle} delay={900} />
      </span>
      {text.slice(at + word.length)}
    </>
  );
}

/* First screen. Document order is the desktop reading order. On a phone the post is moved up to lead
   and the meter follows the headline: see DESIGN.md section 3. */
export default function Hero() {
  return (
    <section id="top" className={s.hero} aria-labelledby="hero-title">
      <div className={cx('container', s.grid)}>
        <p className={cx(s.eyebrow, 't-label')}>
          <span className={s.datum} aria-hidden="true" />
          {HERO.eyebrow}
        </p>

        <h1 id="hero-title" className={cx(s.title, 't-display')}>
          {title(HERO.title)}
        </h1>

        <p className={cx(s.sub, 't-lead')}>{HERO.sub}</p>

        <div className={s.actions}>
          <Button href={HERO.primary.href}>{HERO.primary.label}</Button>
          <Button variant="secondary" arrow="down" href={HERO.secondary.href}>
            {HERO.secondary.label}
          </Button>
        </div>

        <div className={s.evidence}>
          <PostCard className={s.post} />
          <PenNote className={s.pen} tilt={-4} delay={1700}>
            {PEN.hero}
          </PenNote>
          <Specimen className={s.specimen} />
        </div>

        <Instrument className={s.instrument} />
      </div>
      <div className={s.ruler} aria-hidden="true" />
    </section>
  );
}
