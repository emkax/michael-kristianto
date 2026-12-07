"use client";

import { useEffect, useMemo, useState } from "react";

const W = 420;
const H = 150;
const SUB = 8;

/**
 * The large year beside the Journey list, plus a learning curve beneath it.
 * Both follow the entry in the middle of the viewport: digits roll like an
 * odometer when the year changes, and the curve draws itself up to the
 * current milestone. Decorative; the list has year headings for screen readers.
 */
export function JourneyYear({ years, count }: { years: string[]; count: number }) {
  const [year, setYear] = useState(years[0] ?? "");
  const [step, setStep] = useState(0);

  useEffect(() => {
    const entries = Array.from(document.querySelectorAll<HTMLElement>("[data-journey-entry]"));
    if (entries.length === 0) return;
    const observer = new IntersectionObserver(
      (records) => {
        for (const record of records) {
          if (!record.isIntersecting) continue;
          const el = record.target as HTMLElement;
          setYear(el.dataset.year ?? "");
          setStep(entries.indexOf(el));
          entries.forEach((entry) => (entry.dataset.current = String(entry === el)));
        }
      },
      { rootMargin: "-45% 0px -50% 0px" },
    );
    entries.forEach((entry) => observer.observe(entry));
    return () => observer.disconnect();
  }, []);

  // A learning curve: steep early, flattening as experience accumulates.
  const curve = useMemo(() => {
    const samples = Math.max(1, count - 1) * SUB + 1;
    const points = Array.from({ length: samples }, (_, i) => {
      const t = i / (samples - 1);
      const wiggle = 0.025 * Math.sin(t * 31) * (1 - t);
      return { x: 8 + t * (W - 16), y: 14 + (H - 30) * (1 - (0.92 * (1 - Math.exp(-3.2 * t)) + wiggle)) };
    });
    const lengths = [0];
    for (let i = 1; i < points.length; i++) {
      lengths.push(lengths[i - 1] + Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y));
    }
    const total = lengths[lengths.length - 1] || 1;
    const ticks = Array.from({ length: count }, (_, i) => ({ ...points[i * SUB], at: lengths[i * SUB] / total }));
    const d = points.map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ");
    return { d, ticks };
  }, [count]);

  const index = Math.max(0, years.indexOf(year));
  const current = curve.ticks[Math.min(step, curve.ticks.length - 1)];

  return (
    <div aria-hidden="true">
      <div className="journey-year t-display flex text-[clamp(3.5rem,11vw,11rem)]">
        {year.split("").map((digit, i) => (
          <span key={i} className="journey-digit">
            <span className="journey-strip" style={{ transform: `translateY(${-Number(digit) * 10}%)` }}>
              {Array.from({ length: 10 }, (_, d) => (
                <span key={d}>{d}</span>
              ))}
            </span>
          </span>
        ))}
      </div>
      <div className="mt-5 hidden items-center gap-3 md:flex">
        {years.map((y, i) => (
          <span key={y} className={`t-data transition-colors duration-500 ${i === index ? "text-fg" : "text-faint"}`}>
            {y}
          </span>
        ))}
        <span className="t-data ml-auto text-muted">{count} milestones</span>
      </div>

      {current && (
        <div className="mt-12 hidden md:block">
          <svg viewBox={`0 0 ${W} ${H}`} className="journey-curve w-full max-w-[26rem] overflow-visible">
            <path d={`M8 ${H - 16} H ${W - 8}`} className="stroke-line" strokeWidth={1} fill="none" />
            {curve.ticks.map((tick, i) => (
              <line
                key={i}
                x1={tick.x}
                x2={tick.x}
                y1={H - 16}
                y2={H - (i <= step ? 10 : 13)}
                className={i <= step ? "stroke-accent" : "stroke-line-strong"}
                strokeWidth={1}
              />
            ))}
            <path d={curve.d} className="stroke-line-strong" strokeWidth={1.2} fill="none" strokeDasharray="2 4" />
            <path
              d={curve.d}
              pathLength={1}
              className="journey-curve-progress stroke-accent"
              strokeWidth={2}
              fill="none"
              strokeLinecap="round"
              style={{ strokeDasharray: 1, strokeDashoffset: 1 - current.at }}
            />
            <g className="journey-curve-dot" style={{ transform: `translate(${current.x}px, ${current.y}px)` }}>
              <circle r={9} className="fill-accent/15 stroke-accent" strokeWidth={1} />
              <circle r={3.2} className="fill-fg" />
            </g>
          </svg>
          <p className="t-small mt-3 text-muted">Learning curve, one tick per milestone</p>
        </div>
      )}
    </div>
  );
}
