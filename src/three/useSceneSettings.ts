import { useSyncExternalStore } from "react";
import { useMotionLevel } from "@/animations/motion";
import type { SiteView } from "@/content/view";

type Settings = Pick<SiteView["site"]["three"], "enabled" | "mobile" | "quality">;
const NARROW_QUERY = "(max-width: 767px)";

function subscribe(onChange: () => void) {
  const media = window.matchMedia(NARROW_QUERY);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

let hasWebGL: boolean | undefined;

/** Probe once so devices without WebGL skip imports and the mesh download. */
export function supportsWebGL() {
  if (hasWebGL !== undefined) return hasWebGL;
  try {
    const context = document.createElement("canvas").getContext("webgl2");
    hasWebGL = Boolean(context);
    context?.getExtension("WEBGL_lose_context")?.loseContext();
  } catch {
    hasWebGL = false;
  }
  return hasWebGL;
}

export function useSceneSettings({ enabled, mobile, quality }: Settings) {
  const motion = useMotionLevel();
  const narrow = useSyncExternalStore(subscribe, () => window.matchMedia(NARROW_QUERY).matches, () => false);
  const active = enabled && motion !== "off" && (!narrow || mobile);
  const nav = typeof navigator === "undefined" ? null : navigator as Navigator & { deviceMemory?: number };
  const weak = (nav?.hardwareConcurrency ?? 8) <= 4 || (nav?.deviceMemory ?? 8) <= 4;
  const low = quality === "low" || (quality === "auto" && (narrow || weak));
  return { active, narrow, low, motion };
}
