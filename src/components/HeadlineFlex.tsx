"use client";

import { useEffect } from "react";
import { SplitText } from "@/animations/gsap";
import { useMotionLevel } from "@/animations/motion";

const BASE_WEIGHT = 530;
const PEAK_WEIGHT = 690;
const WIDTH = 100;

/**
 * Letters of the hero headline grow heavier near the cursor, using the
 * weight axis of the variable font. Mouse and full motion only; the static
 * headline is untouched everywhere else.
 */
export function HeadlineFlex({ target }: { target: string }) {
  const motion = useMotionLevel();
  useEffect(() => {
    const heading = document.getElementById(target);
    const area = heading?.closest<HTMLElement>("[data-hero]");
    if (!heading || !area) return;
    if (motion !== "full" || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;

    let disposed = false;
    let split: SplitText | null = null;
    let chars: HTMLElement[] = [];
    let centers: { x: number; y: number }[] = [];
    let weights: number[] = [];
    let pointer: { x: number; y: number } | null = null;
    let frame = 0;
    let radius = 240;
    let box = { left: 0, top: 0 };
    let boxDirty = true;
    const cleanups: (() => void)[] = [];

    const updateBox = () => {
      const rect = heading.getBoundingClientRect();
      box = { left: rect.left, top: rect.top };
      boxDirty = false;
    };

    const measure = () => {
      updateBox();
      centers = chars.map((char) => {
        const rect = char.getBoundingClientRect();
        return { x: rect.left - box.left + rect.width / 2, y: rect.top - box.top + rect.height / 2 };
      });
      radius = parseFloat(getComputedStyle(heading).fontSize) * 1.9;
    };

    const tick = () => {
      frame = 0;
      if (boxDirty) updateBox();
      let moving = false;
      chars.forEach((char, i) => {
        let goal = BASE_WEIGHT;
        if (pointer) {
          const dx = pointer.x - (box.left + centers[i].x);
          const dy = pointer.y - (box.top + centers[i].y);
          const falloff = Math.max(0, 1 - Math.hypot(dx, dy) / radius);
          goal = BASE_WEIGHT + (PEAK_WEIGHT - BASE_WEIGHT) * falloff * falloff;
        }
        const next = weights[i] + (goal - weights[i]) * 0.16;
        if (Math.abs(goal - next) > 0.5) moving = true;
        if (Math.round(next) !== Math.round(weights[i])) {
          char.style.fontVariationSettings = `"wdth" ${WIDTH}, "wght" ${Math.round(next)}`;
        }
        weights[i] = next;
      });
      if (moving) frame = requestAnimationFrame(tick);
    };
    const wake = () => {
      if (!frame) frame = requestAnimationFrame(tick);
    };

    const start = async () => {
      await document.fonts.ready;
      // Let the CSS entrance finish so positions are measured at rest.
      await Promise.all(heading.getAnimations({ subtree: true }).map((animation) => animation.finished.catch(() => undefined)));
      if (disposed) return;

      // Screen readers read the label; the per-letter spans are hidden from them.
      heading.setAttribute("aria-label", (heading.textContent ?? "").replace(/\s+/g, " ").trim());
      const lines = Array.from(heading.querySelectorAll<HTMLElement>(".rise-line > span"));
      lines.forEach((line) => line.setAttribute("aria-hidden", "true"));
      split = SplitText.create(lines, { type: "chars", charsClass: "flex-char", aria: "none" });
      chars = split.chars as HTMLElement[];
      weights = chars.map(() => BASE_WEIGHT);
      measure();

      const onMove = (event: PointerEvent) => {
        pointer = { x: event.clientX, y: event.clientY };
        wake();
      };
      const onLeave = () => {
        pointer = null;
        wake();
      };
      const onScroll = () => {
        boxDirty = true;
      };
      area.addEventListener("pointermove", onMove, { passive: true });
      area.addEventListener("pointerleave", onLeave);
      window.addEventListener("scroll", onScroll, { passive: true });
      const resize = new ResizeObserver(measure);
      resize.observe(heading);
      cleanups.push(() => {
        area.removeEventListener("pointermove", onMove);
        area.removeEventListener("pointerleave", onLeave);
        window.removeEventListener("scroll", onScroll);
        resize.disconnect();
        lines.forEach((line) => line.removeAttribute("aria-hidden"));
        heading.removeAttribute("aria-label");
      });
    };
    void start();

    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      cleanups.forEach((cleanup) => cleanup());
      split?.revert();
    };
  }, [target, motion]);

  return null;
}
