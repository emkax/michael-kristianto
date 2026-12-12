"use client";

import { useEffect, useRef, useState } from "react";
import { gsap, ScrollTrigger } from "@/animations/gsap";
import { getMotionLevel } from "@/animations/motion";
import type { LandscapeHandle, Quality, Readout } from "./landscape";

export interface HeroSceneProps {
  enabled: boolean;
  quality: "auto" | "high" | "low";
  mobile: boolean;
  interactive: boolean;
  showReadout: boolean;
  /** Server-rendered still of the landscape, shown until WebGL is ready. */
  fallback: React.ReactNode;
}

type SceneState = "pending" | "ready" | "fallback";

function supportsWebGL(): boolean {
  try {
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("webgl2");
    context?.getExtension("WEBGL_lose_context")?.loseContext();
    return Boolean(context);
  } catch {
    return false;
  }
}

function pickQuality(setting: HeroSceneProps["quality"], narrow: boolean): Quality {
  if (setting !== "auto") return setting;
  const nav = navigator as Navigator & { deviceMemory?: number };
  const weak = (nav.hardwareConcurrency ?? 8) <= 4 || (nav.deviceMemory ?? 8) <= 4;
  return narrow || weak ? "low" : "high";
}

function cssVar(name: string, fallback: string) {
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return value || fallback;
}

/**
 * Hosts the WebGL landscape. three.js is loaded with a dynamic import once
 * the browser is idle, so it never competes with the first paint. When 3D is
 * off, unsupported or disabled on phones, the server-rendered still stays.
 */
export function HeroScene({ enabled, quality, mobile, interactive, showReadout, fallback }: HeroSceneProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const readoutRef = useRef<HTMLDivElement>(null);
  const stepRef = useRef<HTMLSpanElement>(null);
  const lossRef = useRef<HTMLSpanElement>(null);
  const stateRef = useRef<HTMLSpanElement>(null);
  const [state, setState] = useState<SceneState>("pending");

  useEffect(() => {
    const host = hostRef.current;
    const section = host?.closest<HTMLElement>("[data-hero]");
    if (!host || !section) return;

    const narrow = window.matchMedia("(max-width: 767px)").matches;
    // The server-rendered still is already on screen; it simply stays.
    if (!enabled || (narrow && !mobile) || !supportsWebGL()) return;

    const motion = getMotionLevel();
    const animate = motion !== "off";
    let scene: LandscapeHandle | null = null;
    let disposed = false;
    const cleanups: (() => void)[] = [];

    const onReadout = (readout: Readout) => {
      const el = readoutRef.current;
      if (!el) return;
      // Keep the label clear of the navigation bar and the hero's bottom row.
      const clear = readout.y > 130 && readout.y < readout.boundsHeight - 220 && readout.x < readout.boundsWidth - 220;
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
          quality: pickQuality(quality, narrow),
          animate,
          interactive: interactive && animate && window.matchMedia("(pointer: fine)").matches,
          additive: document.documentElement.dataset.theme !== "light",
          colors: {
            low: cssVar("--accent", "#5b8cff"),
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

      if (animate) {
        const intro = gsap.to(handle.intro, { value: 1, duration: motion === "full" ? 3.2 : 1.6, ease: "power2.inOut", delay: 0.1 });
        cleanups.push(() => intro.kill());
      }

      // Pause rendering when the hero is off screen or the tab is hidden.
      let onScreen = true;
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
          start: "top top",
          end: "bottom top",
          onUpdate: (self) => handle.setScroll(self.progress),
        });
        cleanups.push(() => trigger.kill());
      }
    };

    const idle = window.requestIdleCallback
      ? window.requestIdleCallback(() => void start(), { timeout: 900 })
      : window.setTimeout(() => void start(), 120);

    return () => {
      disposed = true;
      if (window.cancelIdleCallback) window.cancelIdleCallback(idle);
      else window.clearTimeout(idle);
      cleanups.forEach((cleanup) => cleanup());
      scene?.dispose();
    };
  }, [enabled, quality, mobile, interactive, showReadout]);

  return (
    <div className="hero-scene" data-scene={state} aria-hidden="true">
      {fallback}
      <div ref={hostRef} className="absolute inset-0" />
      {showReadout && (
        <div ref={readoutRef} className="hero-readout hidden md:block" data-visible="false">
          <div className="hero-readout-card t-data ml-4 -mt-2 whitespace-nowrap text-muted">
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
