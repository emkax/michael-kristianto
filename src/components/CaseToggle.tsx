"use client";

import { Minus, Plus } from "lucide-react";
import { useState } from "react";
import { gsap, ScrollTrigger } from "@/animations/gsap";
import { getMotionLevel } from "@/animations/motion";

/**
 * Opens and closes a project's case study. The panel itself is a
 * server-rendered element (found by id) that starts collapsed and inert,
 * so the button can sit in the text column while the panel spans the
 * full grid underneath.
 */
export function CaseToggle({ target, title }: { target: string; title: string }) {
  const [open, setOpen] = useState(false);

  const toggle = () => {
    const panel = document.getElementById(target);
    if (!panel) return;
    const next = !open;
    setOpen(next);
    panel.inert = !next;

    gsap.killTweensOf(panel);
    const done = () => ScrollTrigger.refresh();
    if (getMotionLevel() === "off") {
      gsap.set(panel, { height: next ? "auto" : 0, opacity: next ? 1 : 0 });
      done();
      return;
    }
    const parts = panel.querySelectorAll("[data-case-part]");
    if (next) {
      gsap.to(panel, {
        height: "auto",
        opacity: 1,
        duration: 0.95,
        ease: "expo.out",
        onComplete: done,
      });
      const bars = panel.querySelectorAll(".results-bar");
      const dots = panel.querySelectorAll(".results-dot");
      if (parts.length) {
        gsap.fromTo(
          parts,
          { y: 18, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.9, stagger: 0.055, ease: "expo.out", clearProps: "opacity,transform" },
        );
      }
      if (bars.length) gsap.fromTo(bars, { scaleX: 0 }, { scaleX: 1, duration: 1.2, stagger: 0.08, ease: "expo.out", delay: 0.25 });
      if (dots.length) {
        gsap.fromTo(dots, { scale: 0, autoAlpha: 0 }, { scale: 1, autoAlpha: 1, duration: 0.7, stagger: 0.1, ease: "back.out(2)", delay: 0.3 });
      }
    } else {
      if (parts.length) gsap.to(parts, { opacity: 0, duration: 0.25, ease: "power2.out", overwrite: true });
      gsap.to(panel, {
        height: 0,
        opacity: 0,
        duration: 0.55,
        ease: "expo.inOut",
        onComplete: done,
      });
    }
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-expanded={open}
      aria-controls={target}
      className="group case-toggle inline-flex cursor-pointer items-center gap-2 text-[0.9375rem] font-medium"
    >
      <span className="flex size-8 items-center justify-center rounded-full border border-line-strong transition-colors duration-300 group-hover:border-fg">
        {open ? <Minus className="size-3.5" aria-hidden="true" /> : <Plus className="size-3.5" aria-hidden="true" />}
      </span>
      {open ? "Close case study" : "Case study"}
      <span className="sr-only"> for {title}</span>
    </button>
  );
}
