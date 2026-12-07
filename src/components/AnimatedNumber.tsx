import { useEffect, useRef, useState } from 'react';

interface Props {
  value: bigint;
  format: (v: bigint | number) => string;
  duration?: number;
}

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * Smoothly tweens between values. The tween uses Number (display only);
 * once finished, the exact BigInt value is shown.
 */
export function AnimatedNumber({ value, format, duration = 650 }: Props) {
  const [display, setDisplay] = useState<bigint | number>(value);
  const fromRef = useRef<number>(Number(value));
  const frameRef = useRef<number>(0);

  useEffect(() => {
    const from = fromRef.current;
    const to = Number(value);
    if (from === to || prefersReducedMotion()) {
      fromRef.current = to;
      setDisplay(value);
      return;
    }
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const current = from + (to - from) * eased;
      fromRef.current = current;
      if (t < 1) {
        setDisplay(Math.round(current));
        frameRef.current = requestAnimationFrame(tick);
      } else {
        fromRef.current = to;
        setDisplay(value);
      }
    };
    frameRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameRef.current);
  }, [value, duration]);

  return <>{format(display)}</>;
}
