"use client";

import { useEffect, useRef } from "react";
import { gsap } from "@/animations/gsap";
import { useMotionLevel } from "@/animations/motion";

const INTERACTIVE = 'a, button, summary, [role="tab"], [role="button"], label';

/**
 * A soft ring that trails the system cursor (which stays visible) and swells
 * over anything clickable. Hidden over project media, which shows its own
 * label, and absent on touch screens and under reduced motion.
 */
export function CursorRing() {
  const ref = useRef<HTMLDivElement>(null);

  const motion = useMotionLevel();
  useEffect(() => {
    const ring = ref.current;
    if (!ring) return;
    if (motion !== "full" || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;

    const x = gsap.quickTo(ring, "x", { duration: 0.36, ease: "power3.out" });
    const y = gsap.quickTo(ring, "y", { duration: 0.36, ease: "power3.out" });
    let shown = false;

    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      if (!shown) {
        gsap.set(ring, { x: event.clientX, y: event.clientY });
        shown = true;
      }
      x(event.clientX);
      y(event.clientY);
      const target = event.target as Element | null;
      ring.dataset.state = target?.closest(".case-media")
        ? "hidden"
        : target?.closest(INTERACTIVE)
          ? "link"
          : "idle";
    };
    const onLeave = () => (ring.dataset.state = "hidden");
    const onDown = () => ring.classList.add("is-down");
    const onUp = () => ring.classList.remove("is-down");

    window.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("pointerup", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", onUp);
    };
  }, [motion]);

  return (
    <div ref={ref} className="cursor-ring" data-state="hidden" aria-hidden="true">
      <span className="cursor-dot" />
    </div>
  );
}
