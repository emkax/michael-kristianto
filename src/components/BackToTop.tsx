"use client";

import { ArrowUp } from "lucide-react";
import { scrollToTarget } from "@/animations/SmoothScroll";

export function BackToTop() {
  const onClick = () => {
    // Move focus with the scroll so keyboard users land at the start.
    scrollToTarget("top", () => {
      history.replaceState(null, "", "#top");
      document.getElementById("top")?.focus({ preventScroll: true });
    });
  };

  return (
    <button type="button" onClick={onClick} className="group flex items-center gap-2 text-sm text-muted hover:text-fg">
      Back to top
      <ArrowUp
        className="size-4 transition-transform duration-500 ease-[var(--ease-out-expo)] group-hover:-translate-y-0.5"
        aria-hidden="true"
      />
    </button>
  );
}
