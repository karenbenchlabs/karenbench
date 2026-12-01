import type { ReactNode } from 'react';
import { HERO, PEN, SITE } from '../content/content';
import { cx } from '../lib/format';
import Specimen, { SpecimenCaption } from '../sections/Hero/Specimen';
import { Meter, PenNote, PenSquiggle } from '../ui';
import GithubCards from './Github';
import LabsCards from './Labs';
import s from './Cards.module.css';

/* The share pictures, drawn with the kit so they stay in step with the page.
     /?card=og       1200 by 630   what X and Telegram show when the link is posted
     /?card=banner   1500 by 500   the X profile header
   tools/cards.py renders them to public/img/og.jpg, ../brand/og.png and ../brand/banner.png.

   Nothing on them is data: no model, no score. The needle rests on the class every stranger knows,
   and the class names on the dial come from the scorer like everywhere else. */

/* where the needle stands on the pictures: inside the fifth class */
const NEEDLE = 74;

function Title() {
  const word = 'Karen';
  const at = HERO.title.indexOf(word);
  if (at < 0) return <>{HERO.title}</>;
  return (
    <>
      {HERO.title.slice(0, at)}
      <span className={s.karen}>
        {word}
        <PenSquiggle className={s.squiggle} />
      </span>
      {HERO.title.slice(at + word.length)}
    </>
  );
}

/* one sentence per line */
function Statement({ className }: { className?: string }) {
  return (
    <p className={cx(s.statement, className)}>
      <span className={s.datum} aria-hidden="true" />
      <span>
        {HERO.eyebrow.split(/(?<=[.?!])\s+/).map((sentence, i) => (
          <span key={i} className={s.sentence}>
            {sentence}{' '}
          </span>
        ))}
      </span>
    </p>
  );
}

function Brand() {
  return (
    <p className={s.brand}>
      <img src="/img/kn.svg" width="48" height="48" alt="" />
      <span>{SITE.name}</span>
    </p>
  );
}

const host = SITE.url.replace(/^https?:\/\//, '').replace(/\/$/, '');

function Dial({ className }: { className?: string }) {
  return (
    <div className={cx(s.dial, className)}>
      <Meter value={NEEDLE} plateLeft={SITE.name} plateRight={host} label={SITE.name} />
    </div>
  );
}

function Frame({ name, children }: { name: string; children: ReactNode }) {
  return (
    <main className={s.stage}>
      <div className={cx(s.card, s[name])} data-card={name}>
        {children}
        <div className={s.ruler} aria-hidden="true" />
      </div>
    </main>
  );
}

function OgBody() {
  return (
    <>
      <div className={s.ogWords}>
        <Brand />
        <Statement />
        <h1 className={s.ogTitle}>
          <Title />
        </h1>
        <p className={s.url}>{host}</p>
      </div>
      <Dial className={s.ogDial} />
      <Specimen caption={false} className={s.ogJar} />
      <PenNote className={s.ogPen} tilt={-4}>
        {PEN.hero}
      </PenNote>
      <div className={s.ogCaption}>
        <SpecimenCaption />
      </div>
    </>
  );
}

function Og() {
  return (
    <Frame name="og">
      <OgBody />
    </Frame>
  );
}

/* 1280 by 640: the picture GitHub shows when the repository is linked. The same composition as the share
   picture, a touch larger, centred. */
function Social() {
  return (
    <Frame name="social">
      <div className={cx(s.og, s.socialInner)}>
        <OgBody />
      </div>
    </Frame>
  );
}

function Banner() {
  return (
    <Frame name="banner">
      <div className={s.bannerWords}>
        <Statement />
        <h1 className={s.bannerTitle}>
          <Title />
        </h1>
      </div>
      <PenNote className={s.bannerPen} tilt={-4}>
        {PEN.hero}
      </PenNote>
      <Specimen caption={false} className={s.bannerJar} />
      <Dial className={s.bannerDial} />
      <p className={cx(s.url, s.bannerUrl)}>{host}</p>
    </Frame>
  );
}

export default function Cards() {
  const which = new URLSearchParams(window.location.search).get('card');
  if (which === 'board' || which === 'how' || which === 'checks' || which === 'moments') return <GithubCards which={which} />;
  if (which === 'labsBanner') return <LabsCards />;
  if (which === 'social') return <Social />;
  return which === 'banner' ? <Banner /> : <Og />;
}
