import type { VisualPattern } from "@/content/schema";
import { FusionVisual } from "@/components/visuals/FusionVisual";
import { SequenceVisual } from "@/components/visuals/SequenceVisual";
import { SimplexVisual } from "@/components/visuals/SimplexVisual";

/*
 * Generated artwork for projects without a screenshot. Each pattern draws
 * the method behind the project rather than a decorative abstraction, and
 * uses only facts from the project (labels, classes, real class counts).
 * Everything is deterministic, so server and client output always match.
 */

const W = 1600;
const H = 1000;

function rng(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function hash(value: string) {
  let h = 2166136261;
  for (let i = 0; i < value.length; i++) h = Math.imul(h ^ value.charCodeAt(i), 16777619);
  return Math.abs(h);
}

const label = "fill-muted text-[26px] [font-family:var(--font-mono)] [font-variation-settings:'wdth'_87.5]";

/** Concept nodes and typed relations, the output format of the notebook. */
function Graph({ seed }: { seed: number }) {
  const random = rng(seed);
  const nodes = Array.from({ length: 16 }, (_, i) => ({
    x: 260 + random() * 1080,
    y: 160 + random() * 660,
    r: i < 3 ? 16 : 9,
  }));
  const edges: [number, number][] = [];
  nodes.forEach((_, i) => {
    const hubs = i < 3 ? [] : [Math.floor(random() * 3)];
    hubs.forEach((h) => edges.push([i, h]));
    if (i > 3 && random() > 0.55) edges.push([i, 3 + Math.floor(random() * (i - 3))]);
  });
  const relations = ["USES", "SUBSET_OF", "USES"];

  return (
    <>
      {edges.map(([a, b], i) => (
        <path
          key={i}
          d={`M${nodes[a].x} ${nodes[a].y} L${nodes[b].x} ${nodes[b].y}`}
          className={i % 4 === 0 ? "visual-flow fill-none stroke-accent" : "fill-none stroke-line-strong"}
          strokeWidth={2}
        />
      ))}
      {nodes.map((node, i) => (
        <circle key={i} cx={node.x} cy={node.y} r={node.r} className={i < 3 ? "fill-accent" : "fill-bg stroke-muted"} strokeWidth={2} />
      ))}
      {edges.slice(0, 3).map(([a, b], i) => (
        <text key={i} x={(nodes[a].x + nodes[b].x) / 2 + 12} y={(nodes[a].y + nodes[b].y) / 2 - 12} className={label}>
          {relations[i]}
        </text>
      ))}
    </>
  );
}

/** Bounding boxes over an abstract scene. */
function Detection({ seed }: { seed: number }) {
  const random = rng(seed);
  const boxes = Array.from({ length: 5 }, (_, i) => ({
    x: 180 + i * 250 + random() * 60,
    y: 260 + random() * 360,
    w: 120 + random() * 60,
    h: 150 + random() * 90,
  }));
  return (
    <>
      {Array.from({ length: 9 }, (_, i) => (
        <path key={i} d={`M0 ${560 + i * 40} L${W} ${380 + i * 80}`} className="fill-none stroke-line" strokeWidth={2} />
      ))}
      {boxes.map((box, i) => (
        <g key={i}>
          <rect x={box.x} y={box.y} width={box.w} height={box.h} className={i % 2 ? "fill-none stroke-muted" : "fill-none stroke-accent"} strokeWidth={3} />
          <rect x={box.x} y={box.y - 38} width={box.w} height={38} className={i % 2 ? "fill-muted" : "fill-accent"} />
        </g>
      ))}
    </>
  );
}

/** Default: contour lines of a smooth field, seeded by the project id. */
function Field({ seed }: { seed: number }) {
  const random = rng(seed);
  const cx = 600 + random() * 400;
  const cy = 420 + random() * 200;
  const phase = random() * Math.PI * 2;
  const rings = Array.from({ length: 11 }, (_, ring) => {
    const base = 60 + ring * 62;
    const points = Array.from({ length: 73 }, (_, i) => {
      const t = (i / 72) * Math.PI * 2;
      const wobble = 1 + 0.12 * Math.sin(t * 3 + phase + ring * 0.4) + 0.06 * Math.sin(t * 5 - phase);
      return `${(cx + Math.cos(t) * base * 1.45 * wobble).toFixed(1)} ${(cy + Math.sin(t) * base * wobble).toFixed(1)}`;
    });
    return `M${points.join(" L")} Z`;
  });
  return (
    <>
      {rings.map((d, i) => (
        <path key={i} d={d} className={i === 0 ? "fill-accent/20 stroke-accent" : "fill-none stroke-line-strong"} strokeWidth={2} />
      ))}
      <circle cx={cx} cy={cy} r={9} className="fill-fg" />
    </>
  );
}

export function ProjectVisual({ pattern, id, label: ariaLabel }: { pattern: VisualPattern; id: string; label: string }) {
  if (pattern === "fusion") return <FusionVisual label={ariaLabel} />;
  if (pattern === "sequence") return <SequenceVisual label={ariaLabel} />;
  if (pattern === "simplex") return <SimplexVisual label={ariaLabel} />;

  const seed = hash(id);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="size-full" role="img" aria-label={ariaLabel} preserveAspectRatio="xMidYMid slice">
      {pattern === "graph" && <Graph seed={seed} />}
      {pattern === "detection" && <Detection seed={seed} />}
      {pattern === "field" && <Field seed={seed} />}
    </svg>
  );
}

export const visualDescriptions: Record<VisualPattern, string> = {
  fusion: "Diagram: text, image and location models feeding an adaptive fusion step that assigns a priority tier.",
  sequence:
    "Diagram: review tokens passing through forward and backward recurrent cells, above a bar chart of the test-set class balance.",
  simplex: "Illustration: candidate blends on a three-feedstock simplex, with the genetic algorithm converging on the best blend.",
  graph: "Illustration: a knowledge graph of concept nodes joined by typed relations.",
  detection: "Illustration: bounding boxes drawn over a scene.",
  field: "Illustration: contour lines of a smooth surface.",
};
