"use client";

import { RefreshCw } from "lucide-react";
import { useEffect, useRef } from "react";
import { gsap } from "@/animations/gsap";
import { getMotionLevel } from "@/animations/motion";

/**
 * "I train models on <examples>". The examples scramble through the list
 * once after load (under five seconds, so nothing moves indefinitely) and
 * settle on the first. Clicking the words shows the next one. Screen
 * readers get the whole list as one sentence.
 */
export function RotatingWords({ prefix, words }: { prefix: string; words: string[] }) {
  const wordRef = useRef<HTMLSpanElement>(null);
  const index = useRef(0);
  const tween = useRef<gsap.core.Tween | null>(null);

  const show = (next: number) => {
    const el = wordRef.current;
    if (!el) return;
    index.current = next % words.length;
    const text = words[index.current];
    tween.current?.kill();
    if (getMotionLevel() === "off") {
      el.textContent = text;
      return;
    }
    tween.current = gsap.to(el, {
      duration: 0.8,
      ease: "none",
      scrambleText: { text, chars: "lowerCase", speed: 0.6, revealDelay: 0.25 },
    });
  };

  useEffect(() => {
    if (getMotionLevel() === "off" || words.length < 2) return;
    // Cycle once through the list, then rest on the first example.
    const steps = [...words.slice(1).map((_, i) => i + 1), 0];
    const timeline = gsap.timeline({ delay: 1.6 });
    steps.forEach((step, i) => timeline.call(() => show(step), [], i * 1.15));
    return () => {
      timeline.kill();
      tween.current?.kill();
    };
    // `show` only reads refs; running once on mount is intended.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [words]);

  return (
    <p className="t-sub max-w-[30ch]">
      <span className="sr-only">
        {prefix} {words.join(", ")}.
      </span>
      <span aria-hidden="true" className="text-muted">
        {prefix}{" "}
      </span>
      <button
        type="button"
        onClick={() => show(index.current + 1)}
        className="group inline-flex items-baseline gap-2 text-left text-fg"
        aria-label="Show another example"
      >
        <span
          ref={wordRef}
          aria-hidden="true"
          className="underline decoration-accent/60 decoration-dashed decoration-1 underline-offset-[0.28em] transition-colors group-hover:decoration-accent"
        >
          {words[0]}
        </span>
        <RefreshCw
          className="size-[0.7em] self-center text-muted opacity-0 transition-[opacity,transform] duration-500 group-hover:rotate-180 group-hover:opacity-100 group-focus-visible:opacity-100"
          aria-hidden="true"
        />
      </button>
    </p>
  );
}
