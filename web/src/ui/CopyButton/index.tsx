import { useEffect, useRef, useState, type ReactNode } from 'react';
import { cx } from '../../lib/format';
import s from './CopyButton.module.css';

export interface CopyButtonProps {
  /* what goes on the clipboard */
  text: string;
  /* what the button says before and after. With `compact` they are read to screen readers only. */
  label: ReactNode;
  copiedLabel: ReactNode;
  /* icon only, for a tight spot such as beside an address */
  compact?: boolean;
  /* plate: ink button. outline: outlined. */
  variant?: 'plate' | 'outline';
  onCopied?: () => void;
  className?: string;
}

async function put(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* fall through to the old way */
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}

/* Copies text and says so: the icon turns to a tick, the label changes, and the change is announced. */
export function CopyButton({ text, label, copiedLabel, compact, variant = 'outline', onCopied, className }: CopyButtonProps) {
  const [done, setDone] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const copy = async () => {
    if (!(await put(text))) return;
    setDone(true);
    onCopied?.();
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setDone(false), 2200);
  };

  return (
    <button type="button" className={cx(s.copy, s[variant], compact && s.compact, done && s.done, className)} onClick={copy} data-done={done || undefined}>
      <svg className={s.icon} viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
        <g className={s.sheets} fill="none" stroke="currentColor" strokeWidth="1.5">
          <rect x="5.25" y="5.25" width="8" height="8" rx="1" />
          <path d="M10.75 2.75h-7a1 1 0 0 0-1 1v7" />
        </g>
        <path className={s.tick} d="M3 8.6 6.4 12 13 4.6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="square" />
      </svg>
      {compact ? null : (
        /* both labels share one cell, so the button is as wide as the longer one and never changes size */
        <span className={s.label} aria-hidden="true">
          <span className={done ? s.off : s.on}>{label}</span>
          <span className={done ? s.on : s.off}>{copiedLabel}</span>
        </span>
      )}
      <span className="sr-only" aria-live="polite">
        {done ? copiedLabel : label}
      </span>
    </button>
  );
}
