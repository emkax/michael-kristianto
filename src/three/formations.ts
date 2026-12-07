/*
 * Shapes for the ambient point cloud behind the page. Each section has one,
 * and each says something about the section rather than decorating it:
 *
 *   cloud       About        an embedding space: a few dense clusters on a sphere
 *   network     Work         a layered network, nodes joined by dotted edges
 *   clusters    Expertise    one cluster per skill category, sized by skill count
 *   helix       Experience   two strands with rungs, work done side by side
 *   trajectory  Journey      a path spiralling down into a minimum
 *   rings       Recognition  orbits around a bright core
 *   converge    Contact      everything settles into one point
 *
 * Every generator is deterministic (seeded) and returns exactly `count`
 * points, so any two shapes can be morphed point for point on the GPU.
 */

export type FormationName = "cloud" | "network" | "clusters" | "helix" | "trajectory" | "rings" | "converge";

export interface FormationOptions {
  /** Relative size of each skill category, for "clusters". */
  clusterSizes?: number[];
}

export interface Formation {
  positions: Float32Array;
  /** Cluster index per point (only meaningful for "clusters"), else -1. */
  groups: Float32Array;
}

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function gaussian(random: () => number) {
  const u = Math.max(1e-9, random());
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * random());
}

function onSphere(random: () => number, radius: number): [number, number, number] {
  const z = random() * 2 - 1;
  const t = random() * Math.PI * 2;
  const r = Math.sqrt(1 - z * z);
  return [Math.cos(t) * r * radius, z * radius, Math.sin(t) * r * radius];
}

type Writer = (i: number, x: number, y: number, z: number, group?: number) => void;

const generators: Record<FormationName, (count: number, write: Writer, random: () => number, options: FormationOptions) => void> = {
  cloud(count, write, random) {
    const centers = Array.from({ length: 7 }, () => onSphere(random, 2.5));
    for (let i = 0; i < count; i++) {
      if (random() < 0.18) {
        const [x, y, z] = onSphere(random, 2.2 + random() * 1.4);
        write(i, x, y, z);
        continue;
      }
      const c = centers[Math.floor(random() * centers.length)];
      const spread = 0.32;
      write(i, c[0] + gaussian(random) * spread, c[1] + gaussian(random) * spread, c[2] + gaussian(random) * spread);
    }
  },

  network(count, write, random) {
    const sizes = [5, 8, 8, 8, 3];
    const layers = sizes.map((size, l) =>
      Array.from({ length: size }, (_, n) => {
        const x = (l / (sizes.length - 1) - 0.5) * 6.4;
        const y = (size === 1 ? 0 : n / (size - 1) - 0.5) * (size > 4 ? 4.2 : 2.4);
        return [x, y, (random() - 0.5) * 0.8] as [number, number, number];
      }),
    );
    for (let i = 0; i < count; i++) {
      if (random() < 0.34) {
        // A node: a tight knot of points.
        const layer = layers[Math.floor(random() * layers.length)];
        const node = layer[Math.floor(random() * layer.length)];
        write(i, node[0] + gaussian(random) * 0.07, node[1] + gaussian(random) * 0.07, node[2] + gaussian(random) * 0.07);
      } else {
        // An edge between consecutive layers, drawn as a line of points.
        const l = Math.floor(random() * (layers.length - 1));
        const a = layers[l][Math.floor(random() * layers[l].length)];
        const b = layers[l + 1][Math.floor(random() * layers[l + 1].length)];
        const t = random();
        write(i, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t);
      }
    }
  },

  clusters(count, write, random, options) {
    const sizes = options.clusterSizes?.length ? options.clusterSizes : [7, 7, 8, 2, 5, 6, 7, 8, 7];
    const total = sizes.reduce((sum, s) => sum + s, 0);
    const k = sizes.length;
    const centers = sizes.map((_, c) => {
      const angle = (c / k) * Math.PI * 2;
      return [Math.cos(angle) * 2.7, Math.sin(angle * 2) * 0.45, Math.sin(angle) * 1.9] as [number, number, number];
    });
    let i = 0;
    sizes.forEach((size, c) => {
      const share = c === k - 1 ? count - i : Math.round((size / total) * count);
      const spread = 0.18 + Math.sqrt(size) * 0.07;
      for (let n = 0; n < share && i < count; n++, i++) {
        const [x, y, z] = centers[c];
        write(i, x + gaussian(random) * spread, y + gaussian(random) * spread, z + gaussian(random) * spread, c);
      }
    });
  },

  helix(count, write, random) {
    const length = 7;
    const turns = 2.6;
    const radius = 1.15;
    for (let i = 0; i < count; i++) {
      const t = random();
      const angle = t * turns * Math.PI * 2;
      const x = (t - 0.5) * length;
      if (random() < 0.22) {
        // A rung between the strands.
        const s = random() * 2 - 1;
        const rung = Math.round(t * 34) / 34;
        const a = rung * turns * Math.PI * 2;
        write(i, (rung - 0.5) * length, Math.cos(a) * radius * s, Math.sin(a) * radius * s);
      } else {
        const strand = random() < 0.5 ? 0 : Math.PI;
        const jitter = 0.05;
        write(
          i,
          x + gaussian(random) * jitter,
          Math.cos(angle + strand) * radius + gaussian(random) * jitter,
          Math.sin(angle + strand) * radius + gaussian(random) * jitter,
        );
      }
    }
  },

  trajectory(count, write, random) {
    // A path that spirals inward and down, tighter as it converges.
    for (let i = 0; i < count; i++) {
      if (random() < 0.2) {
        // Contour rings around the minimum.
        const ring = 0.35 + Math.floor(random() * 5) * 0.42;
        const a = random() * Math.PI * 2;
        write(i, 1.6 + Math.cos(a) * ring, -1.9 + gaussian(random) * 0.02, Math.sin(a) * ring * 0.8);
        continue;
      }
      const t = Math.pow(random(), 0.8);
      const radius = 2.6 * (1 - t) + 0.12;
      const angle = t * Math.PI * 5.5;
      const spread = 0.03 + 0.16 * (1 - t);
      write(
        i,
        -2.2 + t * 3.8 + Math.cos(angle) * radius * 0.5 + gaussian(random) * spread,
        2.1 - t * 4 + gaussian(random) * spread,
        Math.sin(angle) * radius * 0.6 + gaussian(random) * spread,
      );
    }
  },

  rings(count, write, random) {
    const tilts = [0.35, -0.6, 1.1];
    for (let i = 0; i < count; i++) {
      if (random() < 0.16) {
        const [x, y, z] = onSphere(random, 0.25 + random() * 0.25);
        write(i, x, y, z);
        continue;
      }
      const r = Math.floor(random() * tilts.length);
      const radius = 1.3 + r * 0.75;
      const a = random() * Math.PI * 2;
      const tilt = tilts[r];
      const x = Math.cos(a) * radius;
      const y0 = Math.sin(a) * radius * 0.35;
      const z0 = Math.sin(a) * radius;
      write(i, x + gaussian(random) * 0.03, y0 * Math.cos(tilt) - z0 * Math.sin(tilt) * 0.4, z0 * Math.cos(tilt) + gaussian(random) * 0.03);
    }
  },

  converge(count, write, random) {
    for (let i = 0; i < count; i++) {
      const [x, y, z] = onSphere(random, Math.pow(random(), 2.2) * 0.9);
      write(i, x, y, z);
    }
  },
};

export function buildFormation(name: FormationName, count: number, options: FormationOptions = {}): Formation {
  const positions = new Float32Array(count * 3);
  const groups = new Float32Array(count).fill(-1);
  const random = seeded(name.length * 7919 + count);
  generators[name](
    count,
    (i, x, y, z, group = -1) => {
      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;
      groups[i] = group;
    },
    random,
    options,
  );
  return { positions, groups };
}

/** Section id → shape. Sections without an entry keep the previous shape. */
export const SECTION_FORMATIONS: Record<string, FormationName> = {
  about: "cloud",
  work: "network",
  expertise: "clusters",
  experience: "helix",
  journey: "trajectory",
  recognition: "rings",
  contact: "converge",
};
