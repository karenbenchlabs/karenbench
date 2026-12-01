/* Small hooks for motion and visibility. No animation library: see DESIGN.md section 2. */

import { useEffect, useRef, useState, useSyncExternalStore, type RefObject } from 'react';

const RM = '(prefers-reduced-motion: reduce)';

function subscribeRM(cb: () => void) {
  const mq = window.matchMedia(RM);
  mq.addEventListener('change', cb);
  return () => mq.removeEventListener('change', cb);
}

/* True when the visitor asked for less motion. Scripted motion must jump instead of ease. */
export function useReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribeRM,
    () => window.matchMedia(RM).matches,
    () => false
  );
}

function subscribeVisible(cb: () => void) {
  document.addEventListener('visibilitychange', cb);
  return () => document.removeEventListener('visibilitychange', cb);
}

/* False while the tab is in the background. */
export function usePageVisible(): boolean {
  return useSyncExternalStore(
    subscribeVisible,
    () => !document.hidden,
    () => true
  );
}

/* True while the element is on screen (or once it has been, with once). */
export function useInView<T extends Element>(opts: { once?: boolean; margin?: string } = {}): [RefObject<T | null>, boolean] {
  const ref = useRef<T | null>(null);
  const [seen, setSeen] = useState(false);
  const { once = false, margin = '0px' } = opts;
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setSeen(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            setSeen(true);
            if (once) io.disconnect();
          } else if (!once) setSeen(false);
        }
      },
      { rootMargin: margin }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [once, margin]);
  return [ref, seen];
}

/* A clock that ticks while the tab is visible. For ages ("2 min ago"). */
export function useNow(everyMs = 1000): number {
  const [now, setNow] = useState(() => Date.now());
  const visible = usePageVisible();
  useEffect(() => {
    if (!visible) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), everyMs);
    return () => window.clearInterval(id);
  }, [everyMs, visible]);
  return now;
}

/* A damped spring with hard stops, integrated at a fixed step. The meter's needle runs on this.
   omega: natural frequency in rad/s. zeta: damping ratio (below 1 overshoots).
   The caller gets every new position through onFrame and nothing is re-rendered by React. */
export interface SpringOpts {
  omega: number;
  zeta: number;
  min: number;
  max: number;
  /* how much speed survives hitting a stop */
  bounce: number;
  onFrame: (x: number) => void;
  /* called once each time the spring comes to rest on its target */
  onRest?: (x: number) => void;
}

export interface Spring {
  set(target: number): void;
  jump(x: number): void;
  stop(): void;
  readonly x: number;
}

export function createSpring(start: number, o: SpringOpts): Spring {
  let x = start;
  let v = 0;
  let target = start;
  let raf = 0;
  let last = 0;
  const H = 1 / 240;

  const frame = (now: number) => {
    let dt = Math.min(0.064, (now - last) / 1000);
    last = now;
    while (dt > 0) {
      const h = Math.min(H, dt);
      const a = -o.omega * o.omega * (x - target) - 2 * o.zeta * o.omega * v;
      v += a * h;
      x += v * h;
      if (x < o.min) {
        x = o.min;
        v = -v * o.bounce;
      } else if (x > o.max) {
        x = o.max;
        v = -v * o.bounce;
      }
      dt -= h;
    }
    if (Math.abs(x - target) < 0.02 && Math.abs(v) < 0.08) {
      x = target;
      v = 0;
      raf = 0;
      o.onFrame(x);
      o.onRest?.(x);
      return;
    }
    o.onFrame(x);
    raf = requestAnimationFrame(frame);
  };

  return {
    set(t) {
      target = t;
      if (!raf) {
        last = performance.now();
        raf = requestAnimationFrame(frame);
      }
    },
    jump(to) {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      x = to;
      target = to;
      v = 0;
      o.onFrame(x);
      o.onRest?.(x);
    },
    stop() {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    },
    get x() {
      return x;
    }
  };
}
