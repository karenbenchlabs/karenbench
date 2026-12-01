import { useEffect, useId, useRef, useState } from 'react';
import { SITE, SOCIAL } from '../../content/content';
import { kb } from '../../lib/kb';
import { NAV, PRIMARY } from '../../lib/nav';
import { cx } from '../../lib/format';
import { Button, CopyButton } from '../../ui';
import s from './Header.module.css';

export interface Coin {
  ticker: string;
  address: string;
  chain: string;
  link: string;
}

/* The coin address with a copy button. Renders nothing at all until SITE.coin.address is set. */
export function CoinSlot({ coin = SITE.coin, className }: { coin?: Coin; className?: string }) {
  if (!coin.address) return null;
  const a = coin.address;
  const short = a.length > 14 ? `${a.slice(0, 5)}…${a.slice(-5)}` : a;
  const ticker = coin.ticker ? `$${coin.ticker.replace(/^\$/, '')}` : coin.chain;
  return (
    <div className={cx(s.coin, className)}>
      {coin.link ? (
        <a className={cx(s.coinTicker, 't-label')} href={coin.link} target="_blank" rel="noopener noreferrer">
          {ticker}
        </a>
      ) : (
        <span className={cx(s.coinTicker, 't-label')}>{ticker}</span>
      )}
      <span className={cx(s.coinAddress, 't-data')} title={a}>
        <span className={s.coinFull}>{a}</span>
        <span className={s.coinShort} aria-hidden="true">
          {short}
        </span>
      </span>
      <CopyButton compact text={a} label="Copy the coin address" copiedLabel="Copied" className={s.coinCopy} />
    </div>
  );
}

export default function Header() {
  const [stuck, setStuck] = useState(false);
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const wrap = useRef<HTMLElement | null>(null);
  const version = kb().VERSION;

  useEffect(() => {
    const onScroll = () => setStuck(window.scrollY > 4);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const onDown = (e: PointerEvent) => {
      if (wrap.current && !wrap.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onDown);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onDown);
    };
  }, [open]);

  return (
    <header ref={wrap} className={cx(s.header, stuck && s.stuck)}>
      <div className={cx('container', s.bar)}>
        <a className={s.brand} href="#top" aria-label={`${SITE.name}, top of the page`}>
          <img src="/img/kn.svg" width="30" height="30" alt="" />
          <span className={s.name}>{SITE.name}</span>
          {version ? <span className={cx(s.version, 't-data')}>v{version}</span> : null}
        </a>

        <nav className={s.nav} aria-label="Sections">
          {NAV.map((n) => (
            <a key={n.id} href={n.href} className={s.link}>
              {n.label}
            </a>
          ))}
        </nav>

        <div className={s.actions}>
          <span className={s.social}>
            {SOCIAL.map((l) => (
              <a key={l.key} className={s.socialLink} href={l.href} target="_blank" rel="noopener noreferrer" title={l.title}>
                <img src={l.icon} width="18" height="18" alt="" />
                <span className="sr-only">{l.title}</span>
              </a>
            ))}
          </span>
          <CoinSlot className={s.coinInBar} />
          <Button size="sm" href={PRIMARY.href} className={s.cta}>
            {PRIMARY.label}
          </Button>
          <button type="button" className={s.menuButton} aria-expanded={open} aria-controls={menuId} onClick={() => setOpen((o) => !o)}>
            <span className="sr-only">Menu</span>
            <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true" className={cx(s.menuIcon, open && s.menuIconOpen)}>
              <path d="M3 7h14" />
              <path d="M3 13h14" />
            </svg>
          </button>
        </div>
      </div>

      <CoinSlot className={s.coinRow} />

      <div id={menuId} className={cx(s.menu, open && s.menuOpen)} hidden={!open}>
        <nav className={cx('container', s.menuList)} aria-label="Sections">
          {NAV.map((n) => (
            <a key={n.id} href={n.href} className={s.menuLink} onClick={() => setOpen(false)}>
              {n.label}
            </a>
          ))}
          {SOCIAL.map((l) => (
            <a key={l.key} href={l.href} className={cx(s.menuLink, s.menuOut)} target="_blank" rel="noopener noreferrer" onClick={() => setOpen(false)}>
              <img src={l.icon} width="18" height="18" alt="" />
              {l.title}
            </a>
          ))}
        </nav>
      </div>
    </header>
  );
}
