"use client";

import Lenis from "lenis";
import { useEffect } from "react";
import { gsap, ScrollTrigger } from "./gsap";
import { getMotionLevel, useMotionLevel } from "./motion";

let instance: Lenis | null = null;

/** The active smooth scroller, or null when native scrolling is in use. */
export function getLenis() {
  return instance;
}

/** Scrolls to an element or the top, with Lenis when it runs and natively otherwise. */
export function scrollToTarget(target: HTMLElement | "top", onDone?: () => void) {
  const offset = target === "top" ? 0 : -(parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 88);
  if (instance) {
    instance.scrollTo(target === "top" ? 0 : target, {
      // Lenis includes the root scroll-padding and target scroll-margin.
      duration: 1.15,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      onComplete: () => onDone?.(),
    });
    return;
  }
  const top = target === "top" ? 0 : target.getBoundingClientRect().top + window.scrollY + offset;
  window.scrollTo({ top, behavior: getMotionLevel() === "off" ? "auto" : "smooth" });
  onDone?.();
}

/**
 * Inertial scrolling for mouse wheels and trackpads. The scrollbar, keyboard
 * scrolling, sticky elements and touch stay native; Lenis only smooths wheel
 * input. It runs on GSAP's ticker so ScrollTrigger and the scroll position
 * never drift apart. Off for reduced motion and when motion is "off".
 */
export function SmoothScroll() {
  const motion = useMotionLevel();
  useEffect(() => {
    if (motion === "off") return;
    const lenis = new Lenis({ lerp: 0.1, wheelMultiplier: 0.95, smoothWheel: true, syncTouch: false });
    instance = lenis;
    document.documentElement.dataset.lenis = "on";
    lenis.on("scroll", ScrollTrigger.update);
    const raf = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(raf);
    gsap.ticker.lagSmoothing(0);

    // Same-page links glide to their target, then move focus there so
    // keyboard and screen-reader users land in the right place.
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey) return;
      const link = (event.target as Element | null)?.closest<HTMLAnchorElement>('a[href^="#"]');
      if (!link) return;
      const id = decodeURIComponent(link.hash.slice(1));
      const target = id ? document.getElementById(id) : null;
      if (!target) return;
      event.preventDefault();
      scrollToTarget(target, () => {
        if (!target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
        target.focus({ preventScroll: true });
        history.replaceState(null, "", `#${id}`);
      });
    };
    document.addEventListener("click", onClick);

    return () => {
      document.removeEventListener("click", onClick);
      gsap.ticker.remove(raf);
      delete document.documentElement.dataset.lenis;
      lenis.destroy();
      instance = null;
    };
  }, [motion]);

  return null;
}
