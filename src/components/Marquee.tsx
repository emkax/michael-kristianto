"use client";

import { useRef } from "react";
import { gsap, ScrollTrigger, useGSAP } from "@/animations/gsap";
import { useMotionLevel } from "@/animations/motion";

/**
 * A band of large type between two sections. It drifts on its own, speeds up
 * with scroll velocity and follows the scroll direction, so the page feels
 * like it has momentum. Decorative (aria-hidden); the same words appear as
 * real content in the Expertise section. Static under reduced motion.
 */
export function Marquee({ items, reverse = false }: { items: string[]; reverse?: boolean }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);

  const motion = useMotionLevel();
  useGSAP(
    () => {
      const root = rootRef.current;
      const track = trackRef.current;
      if (!root || !track) return;
      if (motion === "off") return;

      const base = reverse ? -1 : 1;
      const loop = gsap.fromTo(
        track,
        { xPercent: reverse ? -50 : 0 },
        { xPercent: reverse ? 0 : -50, duration: items.length * (motion === "full" ? 5 : 8), ease: "none", repeat: -1 },
      );
      loop.pause();

      const scaleTo = gsap.quickTo(loop, "timeScale", { duration: 0.35, ease: "power3.out" });
      let settleCall: gsap.core.Tween | null = null;
      let lastDirection = base;

      const trigger = ScrollTrigger.create({
        trigger: root,
        start: "top bottom",
        end: "bottom top",
        onToggle: (self) => (self.isActive ? loop.play() : loop.pause()),
        onUpdate: (self) => {
          if (motion !== "full") return;
          lastDirection = (self.direction || 1) * base;
          const boost = Math.min(Math.abs(self.getVelocity()) / 260, 6);
          scaleTo(lastDirection * (1 + boost));
          settleCall?.kill();
          settleCall = gsap.delayedCall(0.18, () => {
            scaleTo(lastDirection);
          });
        },
      });
      return () => {
        settleCall?.kill();
        trigger.kill();
        loop.kill();
      };
    },
    { scope: rootRef, dependencies: [items, reverse, motion], revertOnUpdate: true },
  );

  const group = (copy: number) => (
    <div className="marquee-group" key={copy}>
      {items.map((item, index) => (
        <span key={`${copy}-${item}`} className={`marquee-item ${index % 2 ? "marquee-outline" : ""}`}>
          {item}
          <svg viewBox="0 0 28 28" className="marquee-mark" aria-hidden="true">
            <path d="M3 6.5c4.2 0 5.6 3.4 7.4 7.6 1.6 3.7 3.3 6.6 7.6 7.2 2.2.3 4.2-.1 6-1" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
            <circle cx="18" cy="21.3" r="2.6" fill="var(--accent)" />
          </svg>
        </span>
      ))}
    </div>
  );

  return (
    <div ref={rootRef} className="marquee" aria-hidden="true">
      <div ref={trackRef} className="marquee-track">
        {group(0)}
        {group(1)}
      </div>
    </div>
  );
}
