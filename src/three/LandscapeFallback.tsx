import { EXTENT_X, EXTENT_Z, createFieldState, descend, heightAt, updateWells } from "./surface";

/*
 * Static version of the hero landscape, rendered on the server as SVG.
 * It is on screen before WebGL starts, and stays when the 3D scene is
 * disabled, unsupported or turned off on phones. It samples the same
 * surface and runs the same optimiser as the WebGL scene, projected through
 * an equivalent camera, so the two read as one image.
 */

const W = 1440;
const H = 900;
const ROWS = 30;
const COLS = 72;

type Vec3 = [number, number, number];

/**
 * Optimiser start points (surface x, z). Found by search so each path
 * descends into a different minimum inside the open right half of the hero.
 */
const TRAIL_STARTS: [number, number][] = [
  [1.5, 0.5],
  [1, 1],
  [2, -0.5],
];

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const normalize = (a: Vec3): Vec3 => {
  const length = Math.hypot(a[0], a[1], a[2]);
  return [a[0] / length, a[1] / length, a[2] / length];
};

function buildScene(starts: [number, number][] = TRAIL_STARTS) {
  // Matches the desktop camera in landscape.ts.
  const offset: Vec3 = [2.6, 0, 0];
  const rotation = -0.22;
  const eye: Vec3 = [0, 4.7, 8.8];
  const target: Vec3 = [1.5, -1.7, 0.3];
  const fov = (34 * Math.PI) / 180;
  const forward = normalize(sub(target, eye));
  const right = normalize(cross(forward, [0, 1, 0]));
  const up = cross(right, forward);
  const tan = Math.tan(fov / 2);
  const aspect = W / H;
  const cos = Math.cos(rotation);
  const sin = Math.sin(rotation);

  const field = createFieldState();
  updateWells(field, 6);
  field.amplitude = 1.2;

  const project = (x: number, z: number, lift = 0) => {
    const y = heightAt(x, z, field) + lift;
    const world: Vec3 = [x * cos + z * sin + offset[0], y, -x * sin + z * cos + offset[2]];
    const d = sub(world, eye);
    const depth = dot(d, forward);
    return {
      x: ((dot(d, right) / (depth * tan * aspect) + 1) / 2) * W,
      y: ((1 - dot(d, up) / (depth * tan)) / 2) * H,
      depth,
    };
  };

  const rows = Array.from({ length: ROWS }, (_, r) => {
    const z = (r / (ROWS - 1) - 0.5) * 2 * EXTENT_Z;
    let depth = 0;
    const points = Array.from({ length: COLS }, (_, c) => {
      const x = (c / (COLS - 1) - 0.5) * 2 * EXTENT_X;
      const p = project(x, z);
      depth = p.depth;
      return `${Math.round(p.x)} ${Math.round(p.y)}`;
    });
    // Near rows are brighter, far rows fade, like the fog in the WebGL scene.
    const opacity = Math.max(0.12, Math.min(0.75, 1.15 - depth / 16));
    return { d: `M${points.join(" L")}`, opacity };
  });

  const trails = starts.map(([x, z]) => {
    const path = descend(x, z, field);
    const points = path.map(([px, pz]) => project(px, pz, 0.05));
    const end = points[points.length - 1];
    return { d: `M${points.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" L")}`, end };
  });

  return { rows, trails };
}

// Pure function of constants: compute once per server process.
const scene = buildScene();

/** Exposed so TRAIL_STARTS can be re-tuned from a script after changing the surface. */
export const buildFallbackScene = buildScene;

export function LandscapeFallback() {
  return (
    <svg className="hero-fallback" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      <g fill="none" strokeLinecap="round" className="stroke-muted" strokeWidth={1.7} strokeDasharray="0 7">
        {scene.rows.map((row, index) => (
          <path key={index} d={row.d} opacity={row.opacity} />
        ))}
      </g>
      <g fill="none" className="stroke-accent" strokeWidth={1.3}>
        {scene.trails.map((trail, index) => (
          <g key={index}>
            <path d={trail.d} opacity={0.7} />
            <circle cx={trail.end.x} cy={trail.end.y} r={7} opacity={0.6} />
            <circle cx={trail.end.x} cy={trail.end.y} r={2.4} className="fill-fg stroke-none" />
          </g>
        ))}
      </g>
    </svg>
  );
}
