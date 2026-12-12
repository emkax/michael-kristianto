"use client";

import { useEffect, useRef } from "react";
import { gsap, ScrollTrigger } from "@/animations/gsap";
import { supportsWebGL, useSceneSettings } from "./useSceneSettings";
import type { LandscapeHandle, Readout } from "./landscape";

export interface TrainingSceneProps {
  enabled: boolean;
  quality: "auto" | "high" | "low";
  mobile: boolean;
  interactive: boolean;
  showReadout: boolean;
  /** Server-rendered still of the landscape, shown until WebGL is ready. */
  fallback: React.ReactNode;
}

function cssVar(name: string, fallback: string) {
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return value || fallback;
}

/** Load the loss surface as the About section approaches the viewport. */
export function TrainingScene({ enabled, quality, mobile, interactive, showReadout, fallback }: TrainingSceneProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const readoutRef = useRef<HTMLDivElement>(null);
  const stepRef = useRef<HTMLSpanElement>(null);
  const lossRef = useRef<HTMLSpanElement>(null);
  const stateRef = useRef<HTMLSpanElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const { active, low, narrow, motion } = useSceneSettings({ enabled, mobile, quality });

  useEffect(() => {
    const host = hostRef.current;
    const section = host?.closest<HTMLElement>("[data-loss]");
    const root = rootRef.current;
    if (!host || !section || !root || !active || !supportsWebGL()) return;
    const setState = (state: "fallback" | "ready") => { root.dataset.scene = state; };

    let scene: LandscapeHandle | null = null;
    let disposed = false;
    const cleanups: (() => void)[] = [];

    const onReadout = (readout: Readout) => {
      const el = readoutRef.current;
      if (!el) return;
      // Keep the label clear of the navigation bar and the landscape edges.
      const clear = readout.y > 10 && readout.y < readout.boundsHeight - 85 && readout.x < readout.boundsWidth - 220;
      el.dataset.visible = String(readout.visible && clear);
      el.style.transform = `translate3d(${readout.x.toFixed(1)}px, ${readout.y.toFixed(1)}px, 0)`;
      if (stepRef.current) stepRef.current.textContent = String(readout.step).padStart(4, "0");
      if (lossRef.current) lossRef.current.textContent = readout.loss.toFixed(3);
      if (stateRef.current) stateRef.current.textContent = readout.settled ? "converged" : "descending";
    };

    const start = async () => {
      try {
        const { createLandscape } = await import("./landscape");
        if (disposed) return;
        scene = createLandscape({
          container: host,
          quality: low ? "low" : "high",
          animate: true,
          interactive: interactive && motion === "full" && window.matchMedia("(pointer: fine)").matches,
          additive: document.documentElement.dataset.theme !== "light",
          colors: {
            low: cssVar("--accent", "#a17aff"),
            high: cssVar("--scene-high", "#8d919b"),
            head: cssVar("--scene-head", "#f4f1ea"),
          },
          onReadout: showReadout && !narrow ? onReadout : undefined,
        });
      } catch {
        setState("fallback");
        return;
      }
      setState("ready");
      const handle = scene;

      const intro = gsap.to(handle.intro, { value: 1, duration: motion === "full" ? 1.6 : .85, ease: "power2.inOut", delay: 0.1 });
      cleanups.push(() => intro.kill());

      // Pause rendering when the landscape is off screen or the tab is hidden.
      let onScreen = false;
      let contextLost = false;
      const sync = () => handle.setActive(!contextLost && onScreen && document.visibilityState === "visible");
      const canvas = host.querySelector("canvas");
      const onContextLost = () => {
        contextLost = true;
        sync();
        setState("fallback");
      };
      const onContextRestored = () => {
        contextLost = false;
        handle.resize();
        sync();
        setState("ready");
      };
      canvas?.addEventListener("webglcontextlost", onContextLost);
      canvas?.addEventListener("webglcontextrestored", onContextRestored);

      const observer = new IntersectionObserver(([entry]) => {
        onScreen = entry.isIntersecting;
        sync();
      });
      observer.observe(section);
      document.addEventListener("visibilitychange", sync);
      sync();
      cleanups.push(() => {
        observer.disconnect();
        document.removeEventListener("visibilitychange", sync);
        canvas?.removeEventListener("webglcontextlost", onContextLost);
        canvas?.removeEventListener("webglcontextrestored", onContextRestored);
      });

      const resizeObserver = new ResizeObserver(() => handle.resize());
      resizeObserver.observe(host);
      cleanups.push(() => resizeObserver.disconnect());

      const onPointerMove = (event: PointerEvent) => handle.setPointer(event.clientX, event.clientY);
      const onPointerLeave = () => handle.clearPointer();
      section.addEventListener("pointermove", onPointerMove, { passive: true });
      section.addEventListener("pointerleave", onPointerLeave);
      cleanups.push(() => {
        section.removeEventListener("pointermove", onPointerMove);
        section.removeEventListener("pointerleave", onPointerLeave);
      });

      if (interactive && motion === "full") {
        const onClick = (event: MouseEvent) => {
          if (event.detail === 0 || (event.target instanceof Element && event.target.closest("a,button"))) return;
          handle.pulseAt(event.clientX, event.clientY);
        };
        section.addEventListener("click", onClick);
        cleanups.push(() => section.removeEventListener("click", onClick));
      }

      if (motion === "full") {
        const trigger = ScrollTrigger.create({
          trigger: section,
          start: "top 65%",
          end: "bottom top",
          onUpdate: (self) => handle.setScroll(self.progress * .46),
        });
        cleanups.push(() => trigger.kill());
      }
    };

    const approach = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      approach.disconnect();
      void start();
    }, { rootMargin: "420px" });
    approach.observe(section);
    return () => {
      disposed = true;
      approach.disconnect();
      cleanups.forEach((cleanup) => cleanup());
      scene?.dispose();
      setState("fallback");
    };
  }, [active, narrow, low, motion, interactive, showReadout]);

  return (
    <div ref={rootRef} className="training-scene" data-scene="fallback" aria-hidden="true">
      {fallback}
      <div ref={hostRef} className="absolute inset-0" />
      {showReadout && (
        <div ref={readoutRef} className="training-readout hidden md:block" data-visible="false">
          <div className="training-readout-card t-data ml-4 -mt-2 whitespace-nowrap text-muted">
            <span className="inline-flex items-center gap-1.5 text-fg">
              <span className="size-1.5 rounded-full bg-accent" aria-hidden="true" />
              sgd+momentum
            </span>
            <br />
            step <span ref={stepRef}>0000</span> · loss <span ref={lossRef}>0.000</span>
            <br />
            <span ref={stateRef}>descending</span>
          </div>
        </div>
      )}
    </div>
  );
}
