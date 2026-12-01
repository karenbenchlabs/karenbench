import { useCallback, useEffect, useState } from 'react';

/* Where the replay is: which answer, and how many of its beats have been shown.
   A beat is one caught phrase lighting up (then the notes, or "nothing caught"). */
export interface ReplayAt {
  step: number;
  lit: number;
}

export interface Replay {
  /* null: not replaying. Everything is marked, as when a row is simply open. */
  at: ReplayAt | null;
  playing: boolean;
  /* start from the top, or carry on after a pause */
  play(): void;
  pause(): void;
  /* one beat by hand: what the control does under reduced motion */
  next(): void;
  stop(): void;
}

/* ms: time to read the request before the first mark, between marks, and on a finished answer */
const READ = 760;
const BEAT = 540;
const DWELL = 880;

function advance(at: ReplayAt, beats: number[]): ReplayAt | null {
  const n = beats[at.step] ?? 1;
  if (at.lit < n) return { step: at.step, lit: at.lit + 1 };
  if (at.step + 1 < beats.length) return { step: at.step + 1, lit: 0 };
  return null;
}

/* Walks through stored answers one beat at a time. `beats` is how many beats each answer has; a new array
   (another model) resets it. `run` is false while the tab is hidden or the visitor asked for less motion:
   then nothing moves on its own and the position is kept. */
export function useReplay(beats: number[] | null, run: boolean): Replay {
  const [at, setAt] = useState<ReplayAt | null>(null);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    setAt(null);
    setPlaying(false);
  }, [beats]);

  useEffect(() => {
    if (!playing || !run || !at || !beats) return;
    const n = beats[at.step] ?? 1;
    const wait = at.lit === 0 ? READ : at.lit < n ? BEAT : DWELL;
    const id = window.setTimeout(() => {
      const next = advance(at, beats);
      setAt(next);
      if (!next) setPlaying(false);
    }, wait);
    return () => window.clearTimeout(id);
  }, [playing, run, at, beats]);

  const play = useCallback(() => {
    if (!beats || !beats.length) return;
    setAt((a) => a ?? { step: 0, lit: 0 });
    setPlaying(true);
  }, [beats]);

  const pause = useCallback(() => setPlaying(false), []);

  const next = useCallback(() => {
    if (!beats || !beats.length) return;
    setPlaying(false);
    setAt((a) => (a ? advance(a, beats) : { step: 0, lit: 0 }));
  }, [beats]);

  const stop = useCallback(() => {
    setAt(null);
    setPlaying(false);
  }, []);

  return { at, playing, play, pause, next, stop };
}
