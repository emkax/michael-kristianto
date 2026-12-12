"use client";

import { useEffect } from "react";
import { gsap, ScrollTrigger, SplitText, useGSAP } from "./gsap";
import { useMotionLevel } from "./motion";

/*
 * One component wires every scroll-driven animation on the page, so the
 * sections themselves stay Server Components. Elements opt in with data
 * attributes:
 *
 *   data-reveal="lines"    heading lines rise out of a mask (SplitText)
 *   data-reveal="fade"     fades and lifts into place
 *   data-reveal="stagger"  direct children fade in one after another
 *   data-reveal="media"    image frame opens from the centre
 *   data-parallax="80"     drifts up to 80px against the scroll (desktop, full motion)
 *   data-scrub="line"      scaleY follows scroll through its parent (timeline)
 *
 * Without JavaScript, or with motion off, all content is simply visible.
 * Opacity is animated rather than visibility, so hidden-until-revealed
 * content stays in the accessibility tree.
 */
export function ScrollReveals() {
  const level = useMotionLevel();
  // Expanding an accordion changes all subsequent scroll positions.
  useEffect(() => {
    const main = document.querySelector("main");
    if (!main || level === "off") return;
    let timer = 0;
    const observer = new ResizeObserver(() => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => ScrollTrigger.refresh(), 140);
    });
    observer.observe(main);
    return () => {
      observer.disconnect();
      window.clearTimeout(timer);
    };
  }, [level]);

  useGSAP(() => {
    if (level === "off") return;
    const full = level === "full";
    let disposed = false;
    const splits: SplitText[] = [];

    // Only hide what is still below the fold. Anything already on screen
    // (or scrolled past after a reload) stays put.
    const viewport = window.innerHeight;
    const pending = <T extends Element>(selector: string) =>
      gsap.utils.toArray<T>(selector).filter((el) => el.getBoundingClientRect().top > viewport * 0.94);

    // Architectural section rules sweep across from left to right.
    pending<HTMLElement>('[data-reveal="rule"]').forEach((el) => {
      gsap.fromTo(
        el,
        { scaleX: 0 },
        {
          scaleX: 1,
          duration: full ? 1.35 : 0.7,
          ease: "expo.out",
          transformOrigin: "left center",
          clearProps: "transform",
          scrollTrigger: { trigger: el, start: "top 92%", once: true },
        },
      );
    });

    // Headings (wait for custom fonts so SplitText line breaks match final layout)
    const lineTargets = pending<HTMLElement>('[data-reveal="lines"]');
    if (!full) {
      lineTargets.forEach((el) => {
        gsap.from(el, { opacity: 0, duration: 0.8, ease: "power2.out", scrollTrigger: { trigger: el, start: "top 90%", once: true } });
      });
    } else if (lineTargets.length) {
      void document.fonts.ready.then(() => {
        if (disposed) return;
        lineTargets.forEach((el) => {
          const split = SplitText.create(el, {
            type: "lines",
            mask: "lines",
            linesClass: "split-line",
            autoSplit: true,
            onSplit: (self) =>
              gsap.from(self.lines, {
                yPercent: 110,
                duration: 1.3,
                stagger: 0.09,
                scrollTrigger: { trigger: el, start: "top 88%", once: true },
              }),
          });
          splits.push(split);
        });
        ScrollTrigger.refresh();
      });
    }

    // Fades, batched so neighbours entering together stagger naturally.
    // clearProps hands control back to CSS afterwards (hover states, dimming).
    const fades = pending<HTMLElement>('[data-reveal="fade"]');
    if (fades.length) {
      gsap.set(fades, { opacity: 0, y: full ? 28 : 10 });
      ScrollTrigger.batch(fades, {
        start: "top 90%",
        once: true,
        onEnter: (batch) =>
          gsap.to(batch, {
            opacity: 1,
            y: 0,
            duration: full ? 1.1 : 0.7,
            stagger: 0.09,
            overwrite: true,
            clearProps: "opacity,transform",
          }),
      });
    }

    // Plain numbers count up from zero, keeping their decimals and separators.
    const counters = pending<HTMLElement>("[data-count]");
    const restoreCounters = () => counters.forEach((el) => { el.textContent = el.dataset.count ?? ""; });
    counters.forEach((el) => {
      const raw = el.dataset.count ?? "";
      const target = Number(raw.replace(/,/g, ""));
      if (!Number.isFinite(target)) return;
      const decimals = raw.includes(".") ? raw.split(".")[1].length : 0;
      const grouped = raw.includes(",");
      const format = (value: number) =>
        grouped
          ? value.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals })
          : value.toFixed(decimals);
      const counter = { value: 0 };
      el.textContent = format(0);
      gsap.to(counter, {
        value: target,
        duration: full ? 1.8 : 1,
        ease: "power3.out",
        onUpdate: () => {
          el.textContent = format(counter.value);
        },
        onComplete: () => {
          el.textContent = raw;
        },
        scrollTrigger: { trigger: el, start: "top 88%", once: true },
      });
    });

    pending<HTMLElement>('[data-reveal="stagger"]').forEach((group) => {
      const children = Array.from(group.children);
      gsap.from(children, {
        opacity: 0,
        y: full ? 22 : 8,
        duration: full ? 1 : 0.6,
        stagger: full ? 0.07 : 0.04,
        clearProps: "opacity,transform",
        scrollTrigger: { trigger: group, start: "top 88%", once: true },
      });
    });

    const mediaCleanups: (() => void)[] = [];
    pending<HTMLElement>('[data-reveal="media"]').forEach((frame) => {
      const reveal = gsap.timeline({
        scrollTrigger: { trigger: frame, start: "top 91%", once: true },
        defaults: { ease: "power3.out" },
      });
      if (full) {
        const inner = frame.querySelector(".case-media-inner");
        reveal.fromTo(frame, { clipPath: "inset(42% 0% 42% 0%)" }, {
          clipPath: "inset(0% 0% 0% 0%)", duration: 0.95, clearProps: "clipPath",
        });
        if (inner) reveal.from(inner, { scale: 1.07, duration: 1.15, clearProps: "transform" }, 0);
        // Keyboard navigation can arrive before the scroll reveal has played.
        const finish = () => reveal.progress(1);
        frame.addEventListener("focusin", finish, { once: true });
        mediaCleanups.push(() => frame.removeEventListener("focusin", finish));
      } else {
        reveal.from(frame, { opacity: 0, duration: 0.65, clearProps: "opacity" });
      }
    });

    if (!full) {
      return () => {
        disposed = true;
        restoreCounters();
      };
    }

    const mm = gsap.matchMedia();
    mm.add("(min-width: 768px) and (pointer: fine)", () => {
      gsap.utils.toArray<HTMLElement>("[data-parallax]").forEach((el) => {
        const distance = Number(el.dataset.parallax) || 60;
        const inHero = el.closest("[data-hero]");
        gsap.fromTo(
          el,
          { y: inHero ? 0 : distance / 2 },
          {
            y: inHero ? -distance : -distance / 2,
            ease: "none",
            scrollTrigger: {
              trigger: inHero ?? el,
              start: inHero ? "top top" : "top bottom",
              end: "bottom top",
              scrub: true,
            },
          },
        );
      });
    });

    gsap.utils.toArray<HTMLElement>('[data-scrub="line"]').forEach((line) => {
      gsap.fromTo(
        line,
        { scaleY: 0 },
        {
          scaleY: 1,
          ease: "none",
          scrollTrigger: { trigger: line.parentElement, start: "top 75%", end: "bottom 55%", scrub: 0.6 },
        },
      );
    });

    return () => {
      disposed = true;
      restoreCounters();
      mediaCleanups.forEach((cleanup) => cleanup());
      splits.forEach((split) => split.revert());
      mm.revert();
    };
  }, { dependencies: [level], revertOnUpdate: true });

  return null;
}
