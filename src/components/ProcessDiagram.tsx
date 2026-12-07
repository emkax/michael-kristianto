"use client";

import { useEffect, useState } from "react";

/*
 * The "How I work" diagram: four stages of a model's life, from data to
 * outputs. It follows the principle in the middle of the viewport, so the
 * reader always sees where in the process each principle sits.
 */

const NODE_Y = [44, 154, 264, 374];

function Glyph({ index }: { index: number }) {
  const common = { fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round" as const };
  if (index === 0)
    // Data: a sample grid.
    return (
      <g fill="currentColor">
        {[0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => <circle key={`${r}${c}`} cx={-10 + c * 10} cy={-10 + r * 10} r={2.2} />))}
      </g>
    );
  if (index === 1)
    // Models: stacked layers.
    return (
      <g {...common}>
        <path d="M-14 -9 H14 M-10 0 H10 M-14 9 H14" />
        <path d="M-6 -9 L-4 0 L-6 9 M6 -9 L4 0 L6 9" strokeWidth={1} opacity={0.6} />
      </g>
    );
  if (index === 2)
    // Deployment: a chip.
    return (
      <g {...common}>
        <rect x={-9} y={-9} width={18} height={18} rx={2} />
        <path d="M-4 -9 V-14 M4 -9 V-14 M-4 9 V14 M4 9 V14 M-9 -4 H-14 M-9 4 H-14 M9 -4 H14 M9 4 H14" />
      </g>
    );
  // Outputs: a structured response.
  return (
    <g {...common}>
      <path d="M-6 -12 C-11 -12 -9 -3 -13 0 C-9 3 -11 12 -6 12 M6 -12 C11 -12 9 -3 13 0 C9 3 11 12 6 12" />
      <path d="M-4 0 L-1 3 L5 -4" />
    </g>
  );
}

export function ProcessDiagram({ stages }: { stages: string[] }) {
  const [active, setActive] = useState(0);

  useEffect(() => {
    const steps = Array.from(document.querySelectorAll<HTMLElement>("[data-process-step]"));
    if (steps.length === 0) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const index = Number((entry.target as HTMLElement).dataset.processStep);
          setActive(index);
          steps.forEach((step, i) => (step.dataset.active = String(i === index)));
        }
      },
      { rootMargin: "-42% 0px -48% 0px" },
    );
    steps.forEach((step) => observer.observe(step));
    steps[0].dataset.active = "true";
    return () => observer.disconnect();
  }, []);

  const count = Math.min(stages.length, NODE_Y.length);
  const lastY = NODE_Y[count - 1];

  return (
    <svg viewBox="0 0 300 420" className="process-diagram w-full max-w-[22rem]" aria-hidden="true" focusable="false">
      <path d={`M48 ${NODE_Y[0]} V ${lastY}`} className="stroke-line-strong" strokeWidth={1.5} fill="none" />
      <path d={`M48 ${NODE_Y[0]} V ${lastY}`} className="visual-flow stroke-accent" strokeWidth={2} fill="none" opacity={0.7} />
      {/* The packet travels to the active stage. */}
      <g className="process-packet" style={{ transform: `translateY(${NODE_Y[active] - NODE_Y[0]}px)` }}>
        <circle cx={48} cy={NODE_Y[0]} r={36} className="fill-accent/10 stroke-accent" strokeWidth={1.2} />
      </g>
      {stages.slice(0, count).map((stage, index) => {
        const on = index === active;
        const y = NODE_Y[index];
        return (
          <g key={stage} className={`process-node ${on ? "text-fg" : "text-faint"}`} data-on={on}>
            <circle cx={48} cy={y} r={26} className={on ? "fill-raised stroke-accent" : "fill-bg stroke-line-strong"} strokeWidth={1.5} />
            <g transform={`translate(48 ${y})`}>
              <Glyph index={index} />
            </g>
            <text x={96} y={y - 4} className="fill-muted text-[12px] [font-family:var(--font-mono)]">
              {String(index + 1).padStart(2, "0")}
            </text>
            <text x={96} y={y + 18} className={`text-[20px] tracking-[-0.01em] ${on ? "fill-fg" : "fill-muted"}`}>
              {stage}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
