import { cx } from '../../lib/format';
import { Kn } from '../../ui';
import s from './Specimen.module.css';

/* Karen, the bench, kept the way a standards lab keeps its reference artefact: under a bell jar, on a base,
   with a figure number and a scale bar. The photograph has a white studio ground, so it sits on paper only. */
export default function Specimen({ className, caption = true }: { className?: string; caption?: boolean }) {
  /* On a wide screen the specimen is on the first screen and is fetched first.
     On a phone it is two screens down: there it waits its turn. */
  const first = typeof window !== 'undefined' && window.matchMedia('(min-width: 1100px)').matches;
  return (
    <figure className={cx(s.specimen, className)}>
      <div className={s.stage}>
        <img
          className={s.photo}
          src="/img/mascot%20800.jpg"
          srcSet="/img/mascot%20800.jpg 800w, /img/mascot%201600.jpg 1600w"
          sizes="(min-width: 1100px) 260px, (min-width: 600px) 280px, 62vw"
          width="800"
          height="800"
          alt="Karen, the bench: a glossy white robot park bench with amber wood slats, hands on its hips, and the head of a frowning woman with a blonde bob and sunglasses pushed up into her hair."
          loading={first ? 'eager' : 'lazy'}
          fetchPriority={first ? 'high' : 'auto'}
          decoding="async"
        />
        {/* the bell jar and its base, drawn as on a plate in a catalogue */}
        <svg className={s.jar} viewBox="0 0 300 330" preserveAspectRatio="none" aria-hidden="true">
          <path className={s.glass} d="M22 306V140C22 62 78 20 150 20s128 42 128 120v166" />
          <path className={s.glassInner} d="M30 306V142C30 70 82 29 150 29s120 41 120 113v164" />
          <path className={s.glint} d="M48 150c0-46 22-80 58-96" />
          <circle className={s.knob} cx="150" cy="12" r="7" />
          <path className={s.base} d="M6 306h288v9H6z" />
        </svg>
      </div>

      {caption ? (
        <figcaption className={s.caption}>
          <SpecimenCaption />
        </figcaption>
      ) : null}
    </figure>
  );
}

/* The figure label: number, name, what it is, and the scale bar. */
export function SpecimenCaption() {
  return (
    <>
      <span className={s.line}>
        <span className={cx(s.fig, 't-notation')}>Fig. 1</span>
        <span className={s.name}>Karen, the bench</span>
      </span>
      <span className={s.line}>
        <span className={cx(s.role, 't-label')}>Reference specimen</span>
        <span className={s.scale} aria-hidden="true">
          <span className={s.rule} />
          <span className={cx(s.scaleLabel, 't-data')}>
            1.00 <Kn />
          </span>
        </span>
      </span>
    </>
  );
}
