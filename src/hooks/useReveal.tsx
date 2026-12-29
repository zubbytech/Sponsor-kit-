import React, { useEffect, useRef, useState } from 'react';

/**
 * Scroll-reveal + count-up helpers (no animation library).
 * Transform/opacity only; respects prefers-reduced-motion by showing
 * content immediately with no transition.
 */

export function prefersReducedMotion(): boolean {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

/** Adds `is-revealed` to the element the first time it enters the viewport. */
export function useReveal<T extends HTMLElement = HTMLDivElement>() {
  const ref = useRef<T | null>(null);
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (prefersReducedMotion() || typeof IntersectionObserver === 'undefined') {
      setRevealed(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setRevealed(true);
            observer.disconnect();
            break;
          }
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return { ref, revealed };
}

/** Wrapper that fades/slides its children up when scrolled into view. */
export function Reveal({
  children,
  className = '',
  delayMs = 0,
  as: Tag = 'div',
}: {
  children: React.ReactNode;
  className?: string;
  delayMs?: number;
  as?: 'div' | 'section';
}) {
  const { ref, revealed } = useReveal<HTMLDivElement>();
  return (
    <Tag
      ref={ref as React.RefObject<HTMLDivElement>}
      data-reveal=""
      style={delayMs ? { transitionDelay: `${delayMs}ms` } : undefined}
      className={`reveal ${revealed ? 'is-revealed' : ''} ${className}`}
    >
      {children}
    </Tag>
  );
}

/** Animated number that counts up when it first becomes visible. */
export function CountUp({
  value,
  suffix = '',
  prefix = '',
  durationMs = 1100,
  className = '',
}: {
  value: number;
  suffix?: string;
  prefix?: string;
  durationMs?: number;
  className?: string;
}) {
  const { ref, revealed } = useReveal<HTMLSpanElement>();
  // Small totals (e.g. "Up to 3 Tabs") show their real value immediately;
  // counting through 0/1/2 reads as wrong data.
  const [display, setDisplay] = useState(value <= 10 ? value : 0);

  useEffect(() => {
    if (!revealed || value <= 10) {
      setDisplay(value);
      return;
    }
    if (prefersReducedMotion()) {
      setDisplay(value);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(Math.round(value * eased));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [revealed, value, durationMs]);

  return (
    <span ref={ref} className={className}>
      {prefix}
      {display}
      {suffix}
    </span>
  );
}
