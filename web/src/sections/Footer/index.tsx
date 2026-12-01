import { COIN, FOOTER, POST, PROOF, SITE, SOCIAL, VALIDITY } from '../../content/content';
import { kb } from '../../lib/kb';
import { NAV, PRIMARY } from '../../lib/nav';
import { cx } from '../../lib/format';
import { CopyButton, PenNote, PenStars } from '../../ui';
import s from './Footer.module.css';

export default function Footer() {
  const version = kb().VERSION;
  const follow = SOCIAL.filter((l) => l.key === 'x').map((l) => ({ label: l.title, href: l.href }));
  const sources = [...VALIDITY.links, { label: PROOF.linkLabel, href: POST.url }, ...follow];
  return (
    <footer className={s.footer} data-tone="paper">
      <div className={cx('container', s.inner)}>
        <div className={s.id}>
          <a className={s.brand} href="#top" aria-label={`${SITE.name}, top of the page`}>
            <img src="/img/kn.svg" width="40" height="40" alt="" loading="lazy" />
            <span className={s.name}>{SITE.name}</span>
            {version ? <span className={cx(s.version, 't-data')}>v{version}</span> : null}
          </a>
          <p className={cx(s.indie, 't-small')}>{FOOTER.indie}</p>
          {SITE.coin.address ? (
            <div className={s.coin}>
              <p className={cx(s.coinLabel, 't-label')}>{COIN.label.replace('{chain}', SITE.coin.chain)}</p>
              <div className={s.coinLine}>
                <span className={cx(s.coinAddress, 't-data')}>{SITE.coin.address}</span>
                <CopyButton compact text={SITE.coin.address} label={COIN.copy} copiedLabel={COIN.copied} className={s.coinCopy} />
              </div>
            </div>
          ) : null}
        </div>

        <nav className={s.col} aria-label="Sections">
          <ul className={s.list}>
            {[...NAV, PRIMARY].map((n) => (
              <li key={n.id}>
                <a className={s.link} href={n.href}>
                  {n.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <nav className={s.col} aria-label="Sources">
          <ul className={s.list}>
            {sources.map((l) => {
              const out = /^https?:/i.test(l.href);
              return (
                <li key={l.href}>
                  <a className={s.link} href={l.href} {...(out ? { target: '_blank', rel: 'noopener noreferrer' } : null)}>
                    {l.label}
                  </a>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* Karen's review of the whole thing */}
        <div className={s.review} aria-hidden="true">
          <PenStars className={s.stars} />
          <PenNote tilt={-3} size="lg" className={s.pen}>
            {FOOTER.penNote}
          </PenNote>
        </div>
      </div>
    </footer>
  );
}
