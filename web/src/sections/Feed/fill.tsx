import { Fragment, type ReactNode } from 'react';

/* Templates from content.ts: "Found {found} of {of} answers." filled with { found: 9, of: 10 }.
   The values may be nodes (a number set as data), so the result is a list of nodes. */
export function fill(template: string, values: Record<string, ReactNode>): ReactNode {
  return template.split(/(\{[a-zA-Z]+\})/g).map((part, i) => {
    const m = /^\{([a-zA-Z]+)\}$/.exec(part);
    if (!m) return part ? <Fragment key={i}>{part}</Fragment> : null;
    return <Fragment key={i}>{values[m[1]] ?? ''}</Fragment>;
  });
}

/* The same, as plain text: for a link, a label read aloud, a canvas. */
export function fillText(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{([a-zA-Z]+)\}/g, (_all, k: string) => (k in values ? String(values[k]) : ''));
}
