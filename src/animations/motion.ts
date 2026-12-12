import { useSyncExternalStore } from "react";

/*
 * Motion level for the current visitor. site.yaml sets the ceiling
 * (`motion.intensity`, rendered as <html data-motion>), and the operating
 * system's "reduce motion" setting always wins.
 */

export type MotionLevel = "full" | "subtle" | "off";

export const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

export function getMotionLevel(): MotionLevel {
  if (typeof window === "undefined") return "off";
  if (window.matchMedia(REDUCED_MOTION_QUERY).matches) return "off";
  const configured = document.documentElement.dataset.motion;
  return configured === "subtle" || configured === "off" ? configured : "full";
}

function subscribe(onChange: () => void) {
  const media = window.matchMedia(REDUCED_MOTION_QUERY);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

/** Render the same still on the server and during the first hydration pass. */
export function useMotionLevel(): MotionLevel {
  return useSyncExternalStore(subscribe, getMotionLevel, () => "off" as const);
}
