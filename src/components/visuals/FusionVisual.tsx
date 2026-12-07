"use client";

import { useState } from "react";

type Modality = "text" | "image" | "location";
type Tier = "critical" | "high" | "medium" | "low";

interface Scenario {
  id: string;
  label: string;
  complaint: string;
  facility: string;
  region: string;
  baseTier: Tier;
  weights: Record<Modality, number>;
}

const SCENARIOS: Scenario[] = [
  {
    id: "sidewalk",
    label: "Collapsed sidewalk",
    complaint: "“Trotoar ambles dekat stasiun, bahaya pejalan kaki”",
    facility: "Sidewalk damage",
    region: "Jakarta Pusat",
    baseTier: "critical",
    weights: { text: 38, image: 41, location: 21 },
  },
  {
    id: "streetlight",
    label: "Street light outage",
    complaint: "“Lampu jalan mati total 3 malam di Jl. Sudirman”",
    facility: "Street lighting",
    region: "Bandung",
    baseTier: "high",
    weights: { text: 46, image: 24, location: 30 },
  },
  {
    id: "drainage",
    label: "Blocked drainage",
    complaint: "“Drainase tersumbat sampah saat hujan deras”",
    facility: "Drainage & flood",
    region: "Surabaya",
    baseTier: "medium",
    weights: { text: 34, image: 39, location: 27 },
  },
];

const MODALITIES: { id: Modality; title: string; model: string; detail: string }[] = [
  { id: "text", title: "Text", model: "IndoBERT", detail: "18 classes" },
  { id: "image", title: "Image", model: "YOLOv11", detail: "INT8 · 15 ms" },
  { id: "location", title: "Location", model: "OSM geocoder", detail: "33 regions" },
];

const TIERS: Tier[] = ["critical", "high", "medium", "low"];

function computeF1(active: Record<Modality, boolean>): string {
  const { text, image, location } = active;
  if (text && image && location) return "0.973";
  if (text && location) return "0.961";
  if (text && image) return "0.928";
  if (image && location) return "0.913";
  if (text) return "0.894";
  if (image) return "0.871";
  return "0.826";
}

function predictTier(base: Tier, active: Record<Modality, boolean>): Tier {
  const count = Number(active.text) + Number(active.image) + Number(active.location);
  const idx = TIERS.indexOf(base);
  if (count === 3) return base;
  if (count === 2) return TIERS[Math.min(TIERS.length - 1, active.image ? idx : idx + 1)];
  return TIERS[Math.min(TIERS.length - 1, idx + 1)];
}

export function FusionVisual({ label }: { label: string }) {
  const [scenarioId, setScenarioId] = useState(SCENARIOS[0].id);
  const [active, setActive] = useState<Record<Modality, boolean>>({
    text: true,
    image: true,
    location: true,
  });
  const [hovered, setHovered] = useState<Modality | null>(null);

  const scenario = SCENARIOS.find((s) => s.id === scenarioId) ?? SCENARIOS[0];
  const activeCount = Number(active.text) + Number(active.image) + Number(active.location);
  const f1 = computeF1(active);
  const tier = predictTier(scenario.baseTier, active);

  const totalWeight = MODALITIES.reduce(
    (sum, m) => sum + (active[m.id] ? scenario.weights[m.id] : 0),
    0,
  );

  const toggleModality = (id: Modality) => {
    setActive((prev) => {
      const nextCount = Number(prev.text) + Number(prev.image) + Number(prev.location) + (prev[id] ? -1 : 1);
      if (nextCount < 1) return prev;
      return { ...prev, [id]: !prev[id] };
    });
  };

  return (
    <div className="viz-canvas flex h-full flex-col justify-between gap-4 p-4 sm:p-5 md:p-6" role="region" aria-label={label}>
      {/* Top status bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
        <div className="flex items-center gap-2">
          <span className="size-1.5 rounded-full bg-accent" aria-hidden="true" />
          <span className="t-data text-muted">Multimodal fusion sandbox</span>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <span className="t-data text-muted">
            {scenario.facility} · <span className="text-fg">{scenario.region}</span>
          </span>
          <span className="t-data text-fg">
            Macro F1 <span className="text-accent-text">{f1}</span>
          </span>
        </div>
      </div>

      {/* Main interactive pipeline */}
      <div className="relative grid grid-cols-1 items-center gap-4 md:grid-cols-[1.15fr_0.9fr_0.85fr] md:gap-3">
        {/* Left: toggleable input streams */}
        <div className="flex flex-col gap-2">
          {MODALITIES.map((mod) => {
            const on = active[mod.id];
            const weight = on && totalWeight > 0 ? Math.round((scenario.weights[mod.id] / totalWeight) * 100) : 0;
            return (
              <button
                key={mod.id}
                type="button"
                aria-pressed={on}
                onClick={() => toggleModality(mod.id)}
                onMouseEnter={() => setHovered(mod.id)}
                onMouseLeave={() => setHovered(null)}
                className={`viz-node flex w-full cursor-pointer items-center justify-between gap-3 rounded-[6px] border px-3 py-2.5 text-left transition-all duration-300 ${
                  on
                    ? "border-line-strong bg-bg/90 text-fg hover:border-accent/60"
                    : "border-line bg-sunken/50 text-faint opacity-60 hover:opacity-85"
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      className={`size-1.5 shrink-0 rounded-full transition-colors ${
                        on ? "bg-accent" : "bg-faint"
                      }`}
                      aria-hidden="true"
                    />
                    <span className="text-sm font-[520] tracking-[-0.01em]">{mod.title}</span>
                    <span className="t-data truncate text-muted">{mod.model}</span>
                  </div>
                  <p className="t-data mt-0.5 pl-3.5 text-[0.6875rem] text-muted">{mod.detail}</p>
                </div>
                <div className="flex shrink-0 flex-col items-end">
                  <span className={`t-data tabular-nums ${on ? "text-accent-text" : "text-faint"}`}>
                    {on ? `${weight}%` : "off"}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Center: SVG flow + Adaptive Fusion Hub */}
        <div className="relative flex items-center justify-center py-2">
          <svg
            viewBox="0 0 220 180"
            className="pointer-events-none absolute inset-0 hidden size-full md:block"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            {[30, 90, 150].map((y, idx) => {
              const mod = MODALITIES[idx].id;
              const on = active[mod];
              const isHot = hovered === mod;
              const d = `M 0 ${y} C 55 ${y}, 65 90, 110 90`;
              return (
                <g key={mod}>
                  <path d={d} fill="none" className="stroke-line-strong" strokeWidth={1.25} opacity={on ? 0.8 : 0.2} />
                  {on && (
                    <path
                      d={d}
                      fill="none"
                      className="visual-flow stroke-accent"
                      strokeWidth={isHot ? 2.6 : 1.8}
                      opacity={isHot ? 1 : 0.78}
                    />
                  )}
                </g>
              );
            })}
            <path d="M 110 90 H 220" fill="none" className="visual-flow stroke-accent" strokeWidth={2} opacity={0.85} />
          </svg>

          <div className="relative z-[1] flex size-24 flex-col items-center justify-center rounded-full border border-accent/60 bg-bg/95 text-center shadow-[0_0_32px_-8px_color-mix(in_oklab,var(--accent)_45%,transparent)] md:size-28">
            <span className="pointer-events-none absolute inset-1.5 rounded-full border border-line-strong" aria-hidden="true" />
            <span className="text-xs font-[540] tracking-[-0.01em] text-fg">Fusion</span>
            <span className="t-data mt-0.5 text-[0.6875rem] text-accent-text">{activeCount}/3 active</span>
          </div>
        </div>

        {/* Right: Priority tiers */}
        <div className="flex flex-col gap-1.5">
          <span className="t-data mb-0.5 text-[0.6875rem] text-muted">Priority tier</span>
          <div className="grid grid-cols-2 gap-1.5 md:grid-cols-1">
            {TIERS.map((item) => {
              const isSelected = item === tier;
              return (
                <div
                  key={item}
                  className={`flex items-center justify-between rounded-[5px] border px-3 py-1.5 transition-all duration-300 ${
                    isSelected
                      ? "border-accent/70 bg-accent/15 text-fg"
                      : "border-line bg-bg/45 text-faint"
                  }`}
                >
                  <span className="t-data capitalize">{item}</span>
                  {isSelected && <span className="size-1.5 rounded-full bg-accent" aria-hidden="true" />}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Bottom complaint selector */}
      <div className="flex flex-col gap-2 border-t border-line pt-3">
        <p className="t-small truncate text-fg">{scenario.complaint}</p>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Select complaint scenario">
            {SCENARIOS.map((s) => (
              <button
                key={s.id}
                type="button"
                aria-pressed={s.id === scenarioId}
                onClick={() => setScenarioId(s.id)}
                className="viz-pill chip cursor-pointer text-[0.75rem] transition-colors duration-200 hover:border-line-strong hover:text-fg aria-pressed:border-fg aria-pressed:bg-fg aria-pressed:text-bg"
              >
                {s.label}
              </button>
            ))}
          </div>
          <span className="t-data text-[0.6875rem] text-faint">Toggle streams to test ablation</span>
        </div>
      </div>
    </div>
  );
}
