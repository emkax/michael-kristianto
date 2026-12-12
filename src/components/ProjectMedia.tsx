"use client";

import { Columns2, MoveHorizontal, Search } from "lucide-react";
import Image from "next/image";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { gsap } from "@/animations/gsap";
import { useMotionLevel } from "@/animations/motion";

export interface MediaImage {
  src: string;
  alt: string;
  label?: string;
  caption?: string;
}

interface Props {
  images: MediaImage[];
  /** Generated artwork or interactive sandbox, rendered when there are no images. */
  visual?: React.ReactNode;
  /** id of the case-study panel; clicking static frames opens it. */
  panelId?: string;
}

/**
 * Project media frame:
 * - Interactive sandbox (`visual` with no `images`): stays flat and crisp so
 *   buttons/drags respond smoothly without perspective distortion.
 * - Multi-image gallery (`images.length > 1`): defaults to a draggable Split-Lens
 *   Model Comparator, with a toggle to Single Inspect + 2.2x Optical Loupe.
 * - Single image: subtle 3D tilt + click-to-open case study.
 */
export function ProjectMedia({ images, visual, panelId }: Props) {
  const hasTabs = images.length > 1;
  const isSandbox = images.length === 0 && Boolean(visual);

  const [mode, setMode] = useState<"compare" | "single">("compare");
  const [active, setActive] = useState(0);
  const [leftIdx, setLeftIdx] = useState(0);
  const [rightIdx, setRightIdx] = useState(images.length > 2 ? 2 : Math.min(1, images.length - 1));
  const [split, setSplit] = useState(50);
  const [open, setOpen] = useState(false);

  const frameRef = useRef<HTMLDivElement>(null);
  const labelRef = useRef<HTMLSpanElement>(null);
  const loupeRef = useRef<HTMLDivElement>(null);
  const splitRafRef = useRef(0);
  const pendingSplitXRef = useRef(0);
  const baseId = useId();

  const compareActive = hasTabs && mode === "compare";
  const singleActive = !isSandbox && !compareActive;
  const clickOpensPanel = Boolean(panelId && !isSandbox && !compareActive);

  const motion = useMotionLevel();
  useEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    const full = motion === "full";
    const tiltEnabled = full && !isSandbox && !compareActive;

    const rx = tiltEnabled ? gsap.quickTo(frame, "rotationX", { duration: 0.8, ease: "power3.out" }) : null;
    const ry = tiltEnabled ? gsap.quickTo(frame, "rotationY", { duration: 0.8, ease: "power3.out" }) : null;
    const label = labelRef.current;
    const lx = label && clickOpensPanel ? gsap.quickTo(label, "x", { duration: 0.45, ease: "power3.out" }) : null;
    const ly = label && clickOpensPanel ? gsap.quickTo(label, "y", { duration: 0.45, ease: "power3.out" }) : null;

    if (tiltEnabled) {
      gsap.set(frame, { transformPerspective: 1400 });
    } else {
      gsap.set(frame, { clearProps: "rotationX,rotationY,transformPerspective" });
    }

    let cachedRect = frame.getBoundingClientRect();
    let rectDirty = false;
    let moveRaf = 0;
    let lastClientX = 0;
    let lastClientY = 0;

    const refreshRect = () => {
      cachedRect = frame.getBoundingClientRect();
      rectDirty = false;
    };
    const markDirty = () => {
      rectDirty = true;
    };

    const flushMove = () => {
      moveRaf = 0;
      if (rectDirty) refreshRect();
      const width = Math.max(1, cachedRect.width);
      const height = Math.max(1, cachedRect.height);
      const px = Math.min(1, Math.max(0, (lastClientX - cachedRect.left) / width));
      const py = Math.min(1, Math.max(0, (lastClientY - cachedRect.top) / height));
      if (rx && ry) {
        rx((0.5 - py) * 5);
        ry((px - 0.5) * 7);
      }
      frame.style.setProperty("--gx", `${(px * 100).toFixed(1)}%`);
      frame.style.setProperty("--gy", `${(py * 100).toFixed(1)}%`);
      if (lx && ly) {
        lx(lastClientX - cachedRect.left);
        ly(lastClientY - cachedRect.top);
      }
      const loupeEl = loupeRef.current;
      if (loupeEl && singleActive && images.length > 0) {
        const xp = `${(px * 100).toFixed(2)}%`;
        const yp = `${(py * 100).toFixed(2)}%`;
        loupeEl.style.left = xp;
        loupeEl.style.top = yp;
        loupeEl.style.backgroundPosition = `${xp} ${yp}`;
        loupeEl.dataset.active = "true";
      }
    };

    const onMove = (event: PointerEvent) => {
      lastClientX = event.clientX;
      lastClientY = event.clientY;
      if (!moveRaf) moveRaf = requestAnimationFrame(flushMove);
    };

    const onEnter = (event: PointerEvent) => {
      refreshRect();
      if (label && clickOpensPanel) {
        gsap.set(label, { x: event.clientX - cachedRect.left, y: event.clientY - cachedRect.top });
        const toggle = panelId ? document.querySelector(`[aria-controls="${panelId}"]`) : null;
        setOpen(toggle?.getAttribute("aria-expanded") === "true");
      }
      frame.dataset.hover = "true";
    };

    const onLeave = () => {
      cancelAnimationFrame(moveRaf);
      moveRaf = 0;
      if (rx && ry) {
        rx(0);
        ry(0);
      }
      frame.dataset.hover = "false";
      if (loupeRef.current) loupeRef.current.dataset.active = "false";
    };

    window.addEventListener("scroll", markDirty, { passive: true });
    window.addEventListener("resize", markDirty, { passive: true });
    frame.addEventListener("pointermove", onMove, { passive: true });
    frame.addEventListener("pointerenter", onEnter);
    frame.addEventListener("pointerleave", onLeave);
    return () => {
      cancelAnimationFrame(moveRaf);
      window.removeEventListener("scroll", markDirty);
      window.removeEventListener("resize", markDirty);
      frame.removeEventListener("pointermove", onMove);
      frame.removeEventListener("pointerenter", onEnter);
      frame.removeEventListener("pointerleave", onLeave);
    };
  }, [motion, panelId, isSandbox, compareActive, singleActive, clickOpensPanel, images.length]);

  useEffect(() => {
    return () => {
      cancelAnimationFrame(splitRafRef.current);
    };
  }, []);

  const updateSplit = useCallback((clientX: number) => {
    const frame = frameRef.current;
    if (!frame) return;
    const rect = frame.getBoundingClientRect();
    const next = ((clientX - rect.left) / Math.max(1, rect.width)) * 100;
    setSplit(Math.min(95, Math.max(5, next)));
  }, []);

  const onComparePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!compareActive) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateSplit(e.clientX);
  };

  const onComparePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!compareActive || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
    pendingSplitXRef.current = e.clientX;
    if (!splitRafRef.current) {
      splitRafRef.current = requestAnimationFrame(() => {
        splitRafRef.current = 0;
        updateSplit(pendingSplitXRef.current);
      });
    }
  };

  const onCompareKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      setSplit((s) => Math.max(5, s - 4));
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      setSplit((s) => Math.min(95, s + 4));
    }
  };

  const onClick = () => {
    if (!clickOpensPanel || !panelId) return;
    const toggle = document.querySelector<HTMLButtonElement>(`[aria-controls="${panelId}"]`);
    if (!toggle) return;
    const willOpen = toggle.getAttribute("aria-expanded") !== "true";
    toggle.click();
    setOpen(willOpen);
  };

  const onKeyTabs = (event: React.KeyboardEvent) => {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    const next = (active + (event.key === "ArrowRight" ? 1 : -1) + images.length) % images.length;
    setActive(next);
    document.getElementById(`${baseId}-tab-${next}`)?.focus();
  };

  const current = images[active];
  const leftImg = images[leftIdx] ?? images[0];
  const rightImg = images[rightIdx] ?? images[Math.min(1, images.length - 1)];

  return (
    <figure className="flex min-w-0 flex-col gap-3">
      <div
        ref={frameRef}
        className={`case-media ${clickOpensPanel ? "cursor-pointer" : ""} ${compareActive ? "cursor-ew-resize touch-none select-none" : ""}`}
        data-interactive={isSandbox ? "true" : undefined}
        data-reveal="media"
        onClick={onClick}
        onPointerDown={onComparePointerDown}
        onPointerMove={onComparePointerMove}
        {...(hasTabs && mode === "single" ? { role: "tabpanel", id: `${baseId}-panel`, "aria-labelledby": `${baseId}-tab-${active}` } : {})}
      >
        <div className="case-media-inner">
          <div className="case-media-zoom">
            {compareActive && leftImg && rightImg ? (
              <>
                <Image
                  src={leftImg.src}
                  alt={leftImg.alt}
                  fill
                  sizes="(min-width: 1560px) 860px, (min-width: 768px) 58vw, 100vw"
                  className="pointer-events-none object-cover"
                />
                <div
                  className="pointer-events-none absolute inset-0"
                  style={{ clipPath: `inset(0 0 0 ${split}%)` }}
                >
                  <Image
                    src={rightImg.src}
                    alt={rightImg.alt}
                    fill
                    sizes="(min-width: 1560px) 860px, (min-width: 768px) 58vw, 100vw"
                    className="object-cover"
                  />
                </div>

                {/* Corner model badges */}
                <span className="t-data pointer-events-none absolute top-3 left-3 z-[2] rounded-full border border-line-strong bg-bg/80 px-2.5 py-1 text-[0.7rem] text-fg backdrop-blur-md">
                  {leftImg.label ?? "Left"}
                </span>
                <span className="t-data pointer-events-none absolute top-3 right-3 z-[2] rounded-full border border-line-strong bg-bg/80 px-2.5 py-1 text-[0.7rem] text-fg backdrop-blur-md">
                  {rightImg.label ?? "Right"}
                </span>

                {/* Draggable split divider */}
                <div
                  role="slider"
                  tabIndex={0}
                  aria-label="Compare detector outputs"
                  aria-valuemin={5}
                  aria-valuemax={95}
                  aria-valuenow={Math.round(split)}
                  onKeyDown={onCompareKeyDown}
                  className="compare-divider"
                  style={{ left: `${split}%` }}
                >
                  <span className="compare-handle" aria-hidden="true">
                    <MoveHorizontal className="size-3.5" />
                  </span>
                </div>
              </>
            ) : images.length > 0 ? (
              <>
                {images.map((image, index) => (
                  <Image
                    key={image.src}
                    src={image.src}
                    alt={index === active ? image.alt : ""}
                    aria-hidden={index === active ? undefined : true}
                    fill
                    sizes="(min-width: 1560px) 860px, (min-width: 768px) 58vw, 100vw"
                    className={`object-cover transition-opacity duration-700 ${index === active ? "opacity-100" : "opacity-0"}`}
                  />
                ))}
                {current && (
                  <div
                    ref={loupeRef}
                    data-active="false"
                    className="loupe-lens hidden md:block"
                    aria-hidden="true"
                    style={{
                      backgroundImage: `url("${current.src}")`,
                      backgroundSize: "220%",
                    }}
                  />
                )}
              </>
            ) : (
              visual
            )}
          </div>
        </div>
        {clickOpensPanel && (
          <span ref={labelRef} className="case-cursor" aria-hidden="true">
            {open ? "Close case study" : "Open case study"}
          </span>
        )}
      </div>

      {(hasTabs || current?.caption) && (
        <div className="flex flex-col gap-3">
          {hasTabs && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              {compareActive ? (
                <div className="flex flex-wrap items-center gap-2">
                  <div className="detectors flex flex-wrap items-center gap-1" role="group" aria-label="Left detector">
                    <span className="t-data mr-1 text-[0.7rem] text-muted">L:</span>
                    {images.map((image, index) => (
                      <button
                        key={`l-${image.src}`}
                        type="button"
                        aria-pressed={index === leftIdx}
                        onClick={() => setLeftIdx(index)}
                        className="chip cursor-pointer text-[0.75rem] transition-colors duration-200 hover:border-line-strong hover:text-fg aria-pressed:border-fg aria-pressed:bg-fg aria-pressed:text-bg"
                      >
                        {image.label ?? `Image ${index + 1}`}
                      </button>
                    ))}
                  </div>
                  <span className="t-data text-faint" aria-hidden="true">
                    vs
                  </span>
                  <div className="detectors flex flex-wrap items-center gap-1" role="group" aria-label="Right detector">
                    <span className="t-data mr-1 text-[0.7rem] text-muted">R:</span>
                    {images.map((image, index) => (
                      <button
                        key={`r-${image.src}`}
                        type="button"
                        aria-pressed={index === rightIdx}
                        onClick={() => setRightIdx(index)}
                        className="chip cursor-pointer text-[0.75rem] transition-colors duration-200 hover:border-line-strong hover:text-fg aria-pressed:border-fg aria-pressed:bg-fg aria-pressed:text-bg"
                      >
                        {image.label ?? `Image ${index + 1}`}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div role="tablist" aria-label="Compare model outputs" className="flex flex-wrap gap-1.5" onKeyDown={onKeyTabs}>
                  {images.map((image, index) => (
                    <button
                      key={image.src}
                      id={`${baseId}-tab-${index}`}
                      type="button"
                      role="tab"
                      aria-selected={index === active}
                      aria-controls={`${baseId}-panel`}
                      tabIndex={index === active ? 0 : -1}
                      onClick={() => setActive(index)}
                      className="chip cursor-pointer transition-colors duration-300 hover:border-line-strong hover:text-fg aria-selected:border-fg aria-selected:bg-fg aria-selected:text-bg"
                    >
                      {image.label ?? `Image ${index + 1}`}
                    </button>
                  ))}
                </div>
              )}

              <div className="flex items-center gap-1 rounded-full border border-line bg-raised p-0.5" role="group" aria-label="Inspection mode">
                <button
                  type="button"
                  aria-pressed={mode === "compare"}
                  onClick={() => setMode("compare")}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-1 text-[0.75rem] text-muted transition-colors hover:text-fg aria-pressed:bg-fg aria-pressed:text-bg"
                >
                  <Columns2 className="size-3" aria-hidden="true" />
                  Compare
                </button>
                <button
                  type="button"
                  aria-pressed={mode === "single"}
                  onClick={() => setMode("single")}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-1 text-[0.75rem] text-muted transition-colors hover:text-fg aria-pressed:bg-fg aria-pressed:text-bg"
                >
                  <Search className="size-3" aria-hidden="true" />
                  Loupe
                </button>
              </div>
            </div>
          )}

          {compareActive ? (
            <figcaption className="t-small text-muted">
              Drag the divider to compare <span className="text-fg">{leftImg?.label}</span> against{" "}
              <span className="text-fg">{rightImg?.label}</span> on the same Jakarta CCTV frame.
            </figcaption>
          ) : (
            current?.caption && (
              <figcaption key={current.src} className="t-small evidence-swap max-w-[52ch] text-muted">
                {current.caption}
              </figcaption>
            )
          )}
        </div>
      )}
    </figure>
  );
}
