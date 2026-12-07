"use client";

import { Pause, Play, RotateCcw } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getMotionLevel } from "@/animations/motion";

// Equilateral simplex vertices inside a 420x360 SVG coordinate box.
const A = { x: 210, y: 34 }; // Willow
const B = { x: 46, y: 318 }; // Pine sawdust
const C = { x: 374, y: 318 }; // Fir mill residue

const BEST = { w: 0.58, p: 0.24, f: 0.18 };

function seeded(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function toXY(w: number, p: number, f: number) {
  return {
    x: w * A.x + p * B.x + f * C.x,
    y: w * A.y + p * B.y + f * C.y,
  };
}

function toBarycentric(x: number, y: number): { w: number; p: number; f: number } {
  const denom = (B.y - C.y) * (A.x - C.x) + (C.x - B.x) * (A.y - C.y);
  let w = ((B.y - C.y) * (x - C.x) + (C.x - B.x) * (y - C.y)) / denom;
  let p = ((C.y - A.y) * (x - C.x) + (A.x - C.x) * (y - C.y)) / denom;
  let f = 1 - w - p;

  // Project onto simplex (clamp >= 0 and re-normalize to 1).
  w = Math.max(0, w);
  p = Math.max(0, p);
  f = Math.max(0, f);
  const sum = w + p + f || 1;
  return { w: w / sum, p: p / sum, f: f / sum };
}

/**
 * Smooth surrogate response surface calibrated so the true best blend
 * (0.58, 0.24, 0.18) yields the measured GEMASTIK/XGBoost values:
 * Composite 26.32, HHV 19.94, Efficiency 47.59, Emission 8.70.
 */
function evaluateSurrogate(w: number, p: number, f: number) {
  const dw = w - BEST.w;
  const dp = p - BEST.p;
  const df = f - BEST.f;
  const d2 = dw * dw + dp * dp + df * df;
  const hhv = 19.94 - 2.35 * d2 + 0.65 * (w - 0.58) - 0.55 * (p - 0.24);
  const efficiency = 47.59 - 7.8 * d2 + 1.4 * (w - 0.58) - 1.1 * (f - 0.18);
  const emission = 8.7 + 4.9 * d2 + 1.65 * (p - 0.24) - 0.9 * (w - 0.58);
  const composite = 26.32 - 14.2 * d2 - 1.1 * Math.abs(dw);
  return {
    composite: Math.max(12, composite),
    hhv: Math.max(15, hhv),
    efficiency: Math.max(32, efficiency),
    emission: Math.max(6.8, emission),
  };
}

export function SimplexVisual({ label }: { label: string }) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [blend, setBlend] = useState(BEST);
  const [gen, setGen] = useState(100);
  const [playing, setPlaying] = useState(false);

  // Deterministic 80-candidate initial Dirichlet population + evolution targets.
  const candidates = useMemo(() => {
    const rand = seeded(42);
    const gamma = (alpha: number) => -Math.log(rand() + 1e-9) * Math.pow(rand() + 1e-9, 1 / alpha);
    return Array.from({ length: 80 }, (_, idx) => {
      const g = [gamma(0.75), gamma(0.75), gamma(0.75)];
      const sum = g[0] + g[1] + g[2];
      const init = { w: g[0] / sum, p: g[1] / sum, f: g[2] / sum };
      // Elite individuals settle closer to BEST; exploratory ones keep a tiny spread.
      const elite = idx < 16;
      const spread = elite ? 0.03 : 0.11;
      const tw = Math.max(0, BEST.w + (rand() - 0.5) * spread);
      const tp = Math.max(0, BEST.p + (rand() - 0.5) * spread);
      const tf = Math.max(0, BEST.f + (rand() - 0.5) * spread);
      const ts = tw + tp + tf || 1;
      return { init, target: { w: tw / ts, p: tp / ts, f: tf / ts }, elite };
    });
  }, []);

  // Animate GA from Gen 0 -> Gen 100 when playing.
  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let start = 0;
    const duration = 2200;
    const step = (now: number) => {
      if (!start) start = now;
      const t = Math.min(1, (now - start) / duration);
      const currentGen = Math.round(t * 100);
      setGen(currentGen);
      if (t < 1) {
        raf = requestAnimationFrame(step);
      } else {
        setPlaying(false);
      }
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [playing]);

  const pickAt = useCallback((clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * 420;
    const y = ((clientY - rect.top) / rect.height) * 360;
    setBlend(toBarycentric(x, y));
  }, []);

  const onPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    pickAt(e.clientX, e.clientY);
  };

  const onPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    pickAt(e.clientX, e.clientY);
  };

  const progress = Math.pow(gen / 100, 0.72);
  const pos = toXY(blend.w, blend.p, blend.f);
  const bestPos = toXY(BEST.w, BEST.p, BEST.f);
  const metrics = evaluateSurrogate(blend.w, blend.p, blend.f);

  const pct = (v: number) => `${Math.round(v * 100)}%`;

  return (
    <div className="viz-canvas flex h-full flex-col justify-between gap-4 p-4 sm:p-5 md:p-6" role="region" aria-label={label}>
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
        <div className="flex items-center gap-2">
          <span className="size-1.5 rounded-full bg-accent" aria-hidden="true" />
          <span className="t-data text-muted">XGBoost surrogate · GA simplex</span>
        </div>
        <span className="t-data text-fg">
          Gen <span className="text-accent-text tabular-nums">{String(gen).padStart(3, "0")}</span> / 100
        </span>
      </div>

      {/* Main split: interactive ternary triangle + live surrogate readout */}
      <div className="grid grid-cols-1 items-center gap-4 md:grid-cols-[1.2fr_0.95fr]">
        <div className="relative flex items-center justify-center">
          <svg
            ref={svgRef}
            viewBox="0 0 420 360"
            className="w-full max-w-[23rem] cursor-crosshair touch-none select-none overflow-visible"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            aria-label="Interactive ternary feedstock simplex. Click or drag inside the triangle to test a blend."
          >
            {/* Outer triangle */}
            <path d={`M${A.x} ${A.y} L${B.x} ${B.y} L${C.x} ${C.y} Z`} className="fill-bg/65 stroke-line-strong" strokeWidth={1.4} />

            {/* 25 / 50 / 75% grid lines */}
            {[0.25, 0.5, 0.75].map((t) => {
              const p1 = toXY(t, 1 - t, 0);
              const p2 = toXY(t, 0, 1 - t);
              const p3 = toXY(0, t, 1 - t);
              const p4 = toXY(1 - t, t, 0);
              const p5 = toXY(1 - t, 0, t);
              const p6 = toXY(0, 1 - t, t);
              return (
                <g key={t} className="stroke-line" strokeWidth={0.9}>
                  <path d={`M${p1.x} ${p1.y} L${p2.x} ${p2.y}`} />
                  <path d={`M${p3.x} ${p3.y} L${p4.x} ${p4.y}`} />
                  <path d={`M${p5.x} ${p5.y} L${p6.x} ${p6.y}`} />
                </g>
              );
            })}

            {/* Evolving population */}
            {candidates.map((c, idx) => {
              const w = c.init.w + (c.target.w - c.init.w) * progress;
              const p = c.init.p + (c.target.p - c.init.p) * progress;
              const f = c.init.f + (c.target.f - c.init.f) * progress;
              const pt = toXY(w, p, f);
              return (
                <circle
                  key={idx}
                  cx={pt.x}
                  cy={pt.y}
                  r={c.elite ? 3.2 : 2.2}
                  className={c.elite ? "fill-accent/70" : "fill-fg-faint/70"}
                />
              );
            })}

            {/* Optimal marker */}
            <circle cx={bestPos.x} cy={bestPos.y} r={11} className="fill-none stroke-accent/60" strokeWidth={1.2} strokeDasharray="2 3" />

            {/* User draggable crosshair */}
            <g style={{ transform: `translate(${pos.x}px, ${pos.y}px)` }}>
              <circle r={13} className="fill-accent/15 stroke-accent" strokeWidth={1.4} />
              <circle r={4} className="fill-fg" />
            </g>

            {/* Corner labels */}
            <text x={A.x} y={A.y - 12} textAnchor="middle" className="fill-fg text-[12px] [font-family:var(--font-mono)]">
              Willow ({pct(blend.w)})
            </text>
            <text x={B.x} y={B.y + 20} textAnchor="start" className="fill-muted text-[12px] [font-family:var(--font-mono)]">
              Pine ({pct(blend.p)})
            </text>
            <text x={C.x} y={C.y + 20} textAnchor="end" className="fill-muted text-[12px] [font-family:var(--font-mono)]">
              Fir ({pct(blend.f)})
            </text>
          </svg>
        </div>

        {/* Live surrogate HUD */}
        <div className="flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-[6px] border border-line bg-bg/75 px-3 py-2">
              <p className="t-data text-[0.6875rem] text-muted">Composite</p>
              <p className="t-metric mt-1 text-[1.25rem] text-accent-text tabular-nums">{metrics.composite.toFixed(2)}</p>
            </div>
            <div className="rounded-[6px] border border-line bg-bg/75 px-3 py-2">
              <p className="t-data text-[0.6875rem] text-muted">HHV</p>
              <p className="t-metric mt-1 text-[1.25rem] text-fg tabular-nums">{metrics.hhv.toFixed(2)}</p>
            </div>
            <div className="rounded-[6px] border border-line bg-bg/75 px-3 py-2">
              <p className="t-data text-[0.6875rem] text-muted">Efficiency</p>
              <p className="t-metric mt-1 text-[1.25rem] text-fg tabular-nums">{metrics.efficiency.toFixed(2)}</p>
            </div>
            <div className="rounded-[6px] border border-line bg-bg/75 px-3 py-2">
              <p className="t-data text-[0.6875rem] text-muted">Emission</p>
              <p className="t-metric mt-1 text-[1.25rem] text-fg tabular-nums">{metrics.emission.toFixed(2)}</p>
            </div>
          </div>

          {/* 3-feedstock bars */}
          <div className="flex flex-col gap-1.5 rounded-[6px] border border-line bg-bg/55 px-3 py-2.5">
            {[
              { name: "Willow", val: blend.w },
              { name: "Pine sawdust", val: blend.p },
              { name: "Fir residue", val: blend.f },
            ].map((item) => (
              <div key={item.name} className="grid grid-cols-[5.5rem_1fr_2.5rem] items-center gap-2">
                <span className="t-data text-[0.6875rem] text-muted">{item.name}</span>
                <div className="h-1.5 overflow-hidden rounded-full bg-line">
                  <div className="h-full rounded-full bg-accent/85" style={{ width: `${item.val * 100}%` }} />
                </div>
                <span className="t-data text-right text-[0.6875rem] text-fg tabular-nums">{pct(item.val)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Footer GA evolution controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
        <div className="flex flex-1 items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              if (playing) {
                setPlaying(false);
              } else if (getMotionLevel() === "off") {
                setGen(100);
                setBlend(BEST);
              } else {
                setGen(0);
                setPlaying(true);
              }
            }}
            className="viz-pill chip cursor-pointer gap-1.5 text-[0.75rem] text-fg transition-colors hover:border-line-strong"
          >
            {playing ? <Pause className="size-3" aria-hidden="true" /> : <Play className="size-3" aria-hidden="true" />}
            {playing ? "Pause" : "Run GA"}
          </button>
          <input
            type="range"
            min={0}
            max={100}
            value={gen}
            aria-label="Genetic algorithm generation"
            onChange={(e) => {
              setPlaying(false);
              setGen(Number(e.target.value));
            }}
            className="viz-slider h-1.5 flex-1 cursor-pointer accent-[var(--accent)]"
          />
        </div>
        <button
          type="button"
          onClick={() => {
            setPlaying(false);
            setGen(100);
            setBlend(BEST);
          }}
          className="viz-pill chip cursor-pointer gap-1.5 text-[0.75rem] transition-colors hover:border-line-strong hover:text-fg"
        >
          <RotateCcw className="size-3" aria-hidden="true" />
          Best blend
        </button>
      </div>
    </div>
  );
}
