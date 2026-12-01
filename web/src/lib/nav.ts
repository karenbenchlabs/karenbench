/* The anchors of the page, in page order. Header and footer both read this.
   Labels are the sections' own kickers from content.ts, so the nav never drifts from the page. */

import { BOARD, FEED, HOW, RESEARCH, TEST, VALIDITY } from '../content/content';

export interface NavItem {
  id: string;
  href: string;
  label: string;
}

export const SECTION_IDS = {
  top: 'top',
  proof: 'proof',
  board: 'board',
  how: 'how',
  research: 'research',
  test: 'test',
  feed: 'feed',
  validity: 'validity'
} as const;

export const NAV: NavItem[] = [
  { id: SECTION_IDS.board, href: '#board', label: BOARD.kicker },
  { id: SECTION_IDS.how, href: '#how', label: HOW.kicker },
  { id: SECTION_IDS.research, href: '#research', label: RESEARCH.kicker },
  { id: SECTION_IDS.feed, href: '#feed', label: FEED.kicker },
  { id: SECTION_IDS.validity, href: '#validity', label: VALIDITY.kicker }
];

/* The primary action lives apart from the nav: it is a button, everywhere. */
export const PRIMARY: NavItem = { id: SECTION_IDS.test, href: '#test', label: TEST.kicker };
