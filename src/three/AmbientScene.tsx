"use client";

import { useEffect, useRef } from "react";
import { ScrollTrigger } from "@/animations/gsap";
import { supportsWebGL, useSceneSettings } from "./useSceneSettings";
import type { AmbientHandle } from "./ambient";
import { SECTION_FORMATIONS, type FormationName } from "./formations";

const OFFSETS: Record<FormationName, number> = {
  cloud: 2.7,
  network: 2.3,
  clusters: 0,
  helix: 2.5,
  trajectory: 2.4,
  rings: 2.8,
  converge: 3.1,
};

function cssVar(name: string, fallback: string) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
}

/**
 * Fixed layer behind the page that carries the ambient point cloud. It stays
 * hidden over the hero (which has its own scene), fades in as the hero leaves,
 * and changes shape as each section takes over the viewport. three.js loads
 * only when the browser is idle.
 */
export function AmbientScene({ enabled, mobile, quality }: { enabled: boolean; mobile: boolean; quality: "auto" | "high" | "low" }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const { active, low, motion } = useSceneSettings({ enabled, mobile, quality });

  useEffect(() => {
    const host = hostRef.current;
    if (!host || !active || !supportsWebGL()) return;
    let handle: AmbientHandle | null = null;
    let disposed = false;
    const cleanups: (() => void)[] = [];

    const start = async () => {
      // Sections in page order; a section without its own shape keeps the previous one.
      const sections = Array.from(document.querySelectorAll<HTMLElement>("main > section[id]")).filter((s) => s.id !== "top");
      const formations: FormationName[] = [];
      const indexFor = sections.map((section) => {
        const name = SECTION_FORMATIONS[section.id];
        if (name && formations[formations.length - 1] !== name) formations.push(name);
        return Math.max(0, formations.length - 1);
      });
      if (formations.length === 0) return;

      const clusterSizes = Array.from(document.querySelectorAll<HTMLElement>("[data-cluster-size]")).map(
        (el) => Number(el.dataset.clusterSize) || 1,
      );
      try {
        const { createAmbient } = await import("./ambient");
        if (disposed) return;
        handle = createAmbient({
          container: host,
          formations,
          formationOptions: { clusterSizes },
          count: low ? 2200 : 4200,
          maxDpr: low ? 1.1 : 1.5,
          animate: true,
          additive: document.documentElement.dataset.theme !== "light",
          colors: {
            accent: cssVar("--accent", "#a17aff"),
            muted: cssVar("--scene-high", "#8d919b"),
            head: cssVar("--scene-head", "#f4f1ea"),
          },
          offsets: formations.map((name) => OFFSETS[name]),
        });
      } catch {
        return;
      }
      const scene = handle;
      document.documentElement.dataset.artifacts = "true";
      cleanups.push(() => { delete document.documentElement.dataset.artifacts; });
      const canvas = host.querySelector("canvas");
      const onLost = () => { delete document.documentElement.dataset.artifacts; scene.setActive(false); };
      const onRestored = () => {
        document.documentElement.dataset.artifacts = "true";
        scene.resize();
        scene.setActive(!document.hidden);
      };
      canvas?.addEventListener("webglcontextlost", onLost);
      canvas?.addEventListener("webglcontextrestored", onRestored);
      cleanups.push(() => {
        canvas?.removeEventListener("webglcontextlost", onLost);
        canvas?.removeEventListener("webglcontextrestored", onRestored);
      });

      let initialTarget = 0;
      sections.forEach((section, i) => {
        const trigger = ScrollTrigger.create({
          trigger: section,
          start: "top 62%",
          end: "bottom 62%",
          onToggle: (self) => {
            if (self.isActive) scene.setTarget(indexFor[i]);
          },
        });
        if (trigger.scroll() >= trigger.start) initialTarget = indexFor[i];
        cleanups.push(() => trigger.kill());
      });
      scene.setTarget(initialTarget);

      // Hidden over the hero, fading in as it scrolls away.
      const hero = document.querySelector<HTMLElement>("[data-hero]");
      if (hero) {
        const fade = ScrollTrigger.create({
          trigger: hero,
          start: "top top",
          end: "bottom 30%",
          onUpdate: (self) => scene.setVisibility(self.progress * self.progress),
          onLeave: () => scene.setVisibility(1),
          onEnterBack: (self) => scene.setVisibility(self.progress * self.progress),
        });
        scene.setVisibility(fade.progress * fade.progress);
        cleanups.push(() => fade.kill());
      } else {
        scene.setVisibility(1);
      }

      const onPointer = (event: PointerEvent) => {
        if (event.pointerType === "touch") return;
        scene.setPointer((event.clientX / window.innerWidth) * 2 - 1, (event.clientY / window.innerHeight) * 2 - 1);
      };
      const onPointerLeave = () => scene.setPointer(0, 0);
      // Hovering a discipline lights up its cluster.
      let lastHighlight = -1;
      const onOver = (event: PointerEvent) => {
        const card = (event.target as Element | null)?.closest<HTMLElement>("[data-cluster]");
        const next = card ? Number(card.dataset.cluster) : -1;
        if (next === lastHighlight) return;
        lastHighlight = next;
        scene.setHighlight(next);
      };
      const onVisibility = () => scene.setActive(document.visibilityState === "visible");
      const onResize = () => scene.resize();
      if (motion === "full" && window.matchMedia("(pointer: fine)").matches) {
        window.addEventListener("pointermove", onPointer, { passive: true });
        document.documentElement.addEventListener("pointerleave", onPointerLeave);
        document.addEventListener("pointerover", onOver, { passive: true });
      }
      document.addEventListener("visibilitychange", onVisibility);
      onVisibility();
      window.addEventListener("resize", onResize);
      cleanups.push(() => {
        window.removeEventListener("pointermove", onPointer);
        document.documentElement.removeEventListener("pointerleave", onPointerLeave);
        document.removeEventListener("pointerover", onOver);
        document.removeEventListener("visibilitychange", onVisibility);
        window.removeEventListener("resize", onResize);
      });
    };

    const idle = window.requestIdleCallback
      ? window.requestIdleCallback(() => void start(), { timeout: 2000 })
      : window.setTimeout(() => void start(), 400);

    return () => {
      disposed = true;
      if (window.cancelIdleCallback) window.cancelIdleCallback(idle);
      else window.clearTimeout(idle);
      cleanups.forEach((cleanup) => cleanup());
      handle?.dispose();
    };
  }, [active, low, motion]);

  return <div ref={hostRef} className="ambient-scene" aria-hidden="true" />;
}
