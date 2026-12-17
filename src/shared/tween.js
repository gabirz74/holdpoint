// Transición de una mira a otra. Solo pide fotogramas mientras algo se mueve.
import { mix } from './spec.js';

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const ease = (t) => 1 - (1 - t) ** 3;

export function createTween(duration = 200) {
  let from = null, to = null, current = null;
  let amountFrom = 0, amountTo = 0, amount = 0;
  let start = 0, frame = 0;

  return {
    value: () => ({ spec: current, amount, moving: current !== to }),
    go(spec, show, animate, paint) {
      cancelAnimationFrame(frame);
      const still = reduced.matches || !animate || document.hidden;
      from = current ?? spec;
      to = spec;
      amountFrom = amount;
      amountTo = show ? 1 : 0;
      if (still) {
        current = to;
        amount = amountTo;
        paint();
        return;
      }
      start = performance.now();
      const step = (now) => {
        const t = Math.min(1, Math.max(0, (now - start) / duration));
        current = mix(from, to, ease(t));
        amount = t >= 1 ? amountTo : amountFrom + (amountTo - amountFrom) * ease(t);
        paint();
        if (t < 1) frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
    },
  };
}
