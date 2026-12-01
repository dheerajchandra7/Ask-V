"use client";

import Lenis from "lenis";
import { useEffect, type ReactNode } from "react";

export default function LenisProvider({ children }: { children: ReactNode }) {
  useEffect(() => {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (reducedMotion.matches) return;

    const lenis = new Lenis({
      duration: 1.05,
      easing: (t: number) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      syncTouch: false,
      touchMultiplier: 1,
    });

    let frameId = 0;
    const frame = (time: number) => {
      lenis.raf(time);
      frameId = window.requestAnimationFrame(frame);
    };

    frameId = window.requestAnimationFrame(frame);

    const handlePreferenceChange = (event: MediaQueryListEvent) => {
      if (event.matches) lenis.stop();
      else lenis.start();
    };

    reducedMotion.addEventListener("change", handlePreferenceChange);

    return () => {
      reducedMotion.removeEventListener("change", handlePreferenceChange);
      window.cancelAnimationFrame(frameId);
      lenis.destroy();
    };
  }, []);

  return children;
}
