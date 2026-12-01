import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from 'react';
import { cx } from '../../lib/format';
import s from './Button.module.css';

type Common = {
  /* primary: ink plate. secondary: outlined. quiet: a text link with an arrow. */
  variant?: 'primary' | 'secondary' | 'quiet';
  size?: 'md' | 'sm';
  /* a small drawn arrow after the label: down for a jump within the page, out for another site */
  arrow?: 'right' | 'down' | 'out';
  /* fill the width of the parent */
  block?: boolean;
  children: ReactNode;
  className?: string;
};

type AsLink = Common & { href: string } & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'className' | 'children' | 'href'>;
type AsButton = Common & { href?: undefined } & Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'className' | 'children'>;

export type ButtonProps = AsLink | AsButton;

function Arrow({ dir }: { dir: 'right' | 'down' | 'out' }) {
  const d = dir === 'right' ? 'M2 7h9M7.5 3.5 11 7l-3.5 3.5' : dir === 'down' ? 'M7 2v9M3.5 7.5 7 11l3.5-3.5' : 'M4 10l6-6M5 4h5v5';
  return (
    <svg className={cx(s.arrow, s[dir])} viewBox="0 0 14 14" width="14" height="14" aria-hidden="true">
      <path d={d} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="square" />
    </svg>
  );
}

export function Button(props: ButtonProps) {
  const { variant = 'primary', size = 'md', arrow, block, children, className, ...rest } = props;
  const cls = cx(s.btn, s[variant], s[size], block && s.block, className);
  const inner = (
    <>
      <span className={s.label}>{children}</span>
      {arrow ? <Arrow dir={arrow} /> : null}
    </>
  );
  if (typeof props.href === 'string') {
    const a = rest as Omit<AsLink, keyof Common>;
    const external = /^https?:/i.test(a.href);
    return (
      <a className={cls} {...a} {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : null)}>
        {inner}
      </a>
    );
  }
  const b = rest as Omit<AsButton, keyof Common>;
  return (
    <button type="button" className={cls} {...b}>
      {inner}
    </button>
  );
}
