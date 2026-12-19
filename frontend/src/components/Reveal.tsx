"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";

interface RevealProps {
  children: ReactNode;
  delay?: number;
  className?: string;
  yOffset?: number;
}

/**
 * Progressive-enhancement scroll reveal:
 * - Renders visible by default in SSR HTML so content never depends on JS.
 * - After hydration, only hides & fades elements that start strictly below the fold.
 * - Safety timeout guarantees every element becomes visible within 1.5s.
 * - Skips animation when IntersectionObserver is unavailable or prefers-reduced-motion is set.
 */
export function Reveal({
  children,
  delay = 0,
  className = "",
  yOffset = 16,
}: RevealProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    if (prefersReduced || typeof IntersectionObserver === "undefined") {
      setHidden(false);
      return;
    }

    const rect = el.getBoundingClientRect();
    const isBelowFold = rect.top >= window.innerHeight * 0.98;
    if (!isBelowFold) {
      setHidden(false);
      return;
    }

    setHidden(true);

    let done = false;
    const revealNow = () => {
      if (done) return;
      done = true;
      setHidden(false);
    };

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          revealNow();
          observer.disconnect();
        }
      },
      { threshold: 0.1, rootMargin: "0px 0px -16px 0px" }
    );

    observer.observe(el);

    // Safety timeout: never leave any section invisible after 1.5 s
    const safetyTimer = window.setTimeout(() => {
      revealNow();
      observer.disconnect();
    }, 1500);

    return () => {
      observer.disconnect();
      window.clearTimeout(safetyTimer);
    };
  }, []);

  return (
    <div
      ref={ref}
      className={className}
      style={{
        opacity: hidden ? 0 : 1,
        transform: hidden ? `translate3d(0, ${yOffset}px, 0)` : "translate3d(0, 0, 0)",
        transition: `opacity 520ms cubic-bezier(0.22, 1, 0.36, 1) ${delay}ms, transform 520ms cubic-bezier(0.22, 1, 0.36, 1) ${delay}ms`,
        willChange: hidden ? "opacity, transform" : "auto",
      }}
    >
      {children}
    </div>
  );
}
