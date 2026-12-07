/*
 * The loss surface shared by the GPU (point displacement) and the CPU
 * (optimiser physics). Both implementations must stay identical, so the
 * constants are defined once and interpolated into the GLSL source.
 */

export const EXTENT_X = 7;
export const EXTENT_Z = 4.5;
export const WELL_COUNT = 4;
const POINTER_SIGMA = 0.85;

/** Base minima: x, z, depth, width. They drift slowly over time. */
const BASE_WELLS: readonly [number, number, number, number][] = [
  [-3.4, -0.8, 1.35, 1.15],
  [2.3, 1.5, 1.05, 0.9],
  [0.4, -2.3, 0.85, 0.8],
  [4.9, -1.6, 0.75, 1.2],
];

export interface FieldState {
  time: number;
  amplitude: number;
  /** Packed vec4 per well: x, z, depth, width. */
  wells: Float32Array;
  /** Pointer bump: x, z, strength. */
  pointer: Float32Array;
}

export function createFieldState(): FieldState {
  const state: FieldState = {
    time: 0,
    amplitude: 1,
    wells: new Float32Array(WELL_COUNT * 4),
    pointer: new Float32Array([0, 0, 0]),
  };
  updateWells(state, 0);
  return state;
}

export function updateWells(state: FieldState, time: number) {
  state.time = time;
  for (let i = 0; i < WELL_COUNT; i++) {
    const [x, z, depth, width] = BASE_WELLS[i];
    const phase = i * 1.7;
    state.wells[i * 4] = x + 0.6 * Math.sin(time * 0.05 + phase);
    state.wells[i * 4 + 1] = z + 0.4 * Math.cos(time * 0.043 + phase * 1.3);
    state.wells[i * 4 + 2] = depth * (0.88 + 0.12 * Math.sin(time * 0.08 + phase));
    state.wells[i * 4 + 3] = width;
  }
}

/** Height of the surface at (x, z). Mirrors `field()` in FIELD_GLSL. */
export function heightAt(x: number, z: number, state: FieldState): number {
  const t = state.time;
  let h =
    0.55 * Math.sin(x * 0.55 + t * 0.07) * Math.cos(z * 0.6 - t * 0.05) +
    0.22 * Math.sin(x * 1.3 - z * 0.9 + t * 0.11) +
    0.1 * Math.sin(x * 2.7 + z * 2.1 - t * 0.13);

  const w = state.wells;
  for (let i = 0; i < WELL_COUNT; i++) {
    const dx = x - w[i * 4];
    const dz = z - w[i * 4 + 1];
    const s = w[i * 4 + 3];
    h -= w[i * 4 + 2] * Math.exp(-(dx * dx + dz * dz) / (2 * s * s));
  }

  const px = x - state.pointer[0];
  const pz = z - state.pointer[1];
  h += state.pointer[2] * Math.exp(-(px * px + pz * pz) / (2 * POINTER_SIGMA * POINTER_SIGMA));

  return h * state.amplitude;
}

export function gradientAt(x: number, z: number, state: FieldState, out: [number, number]) {
  const e = 0.01;
  out[0] = (heightAt(x + e, z, state) - heightAt(x - e, z, state)) / (2 * e);
  out[1] = (heightAt(x, z + e, state) - heightAt(x, z - e, state)) / (2 * e);
  return out;
}

// Optimiser: gradient descent with momentum, one step per 1/60 s.
export const LEARNING_RATE = 0.0019;
export const MOMENTUM = 0.93;
export const MAX_SPEED = 0.06;

/**
 * Runs one optimiser from (x, z) on a frozen surface and returns the visited
 * points (x, z pairs). Used by the static hero fallback and the OG image.
 */
export function descend(x: number, z: number, state: FieldState, maxSteps = 900, every = 3): [number, number][] {
  const g: [number, number] = [0, 0];
  const path: [number, number][] = [[x, z]];
  let vx = 0;
  let vz = 0;
  let still = 0;
  for (let step = 1; step <= maxSteps; step++) {
    gradientAt(x, z, state, g);
    vx = MOMENTUM * vx - LEARNING_RATE * g[0];
    vz = MOMENTUM * vz - LEARNING_RATE * g[1];
    const speed = Math.hypot(vx, vz);
    if (speed > MAX_SPEED) {
      vx *= MAX_SPEED / speed;
      vz *= MAX_SPEED / speed;
    }
    x += vx;
    z += vz;
    if (step % every === 0) path.push([x, z]);
    still = speed < 0.0016 ? still + 1 : 0;
    if (still > 50 || Math.abs(x) > EXTENT_X * 0.9 || Math.abs(z) > EXTENT_Z * 0.9) break;
  }
  path.push([x, z]);
  return path;
}

const f = (value: number) => value.toFixed(4);

export const FIELD_GLSL = /* glsl */ `
uniform float uTime;
uniform float uAmplitude;
uniform vec4 uWells[${WELL_COUNT}];
uniform vec3 uPointer;

float field(vec2 p) {
  float t = uTime;
  float h = 0.55 * sin(p.x * 0.55 + t * 0.07) * cos(p.y * 0.6 - t * 0.05)
          + 0.22 * sin(p.x * 1.3 - p.y * 0.9 + t * 0.11)
          + 0.10 * sin(p.x * 2.7 + p.y * 2.1 - t * 0.13);
  for (int i = 0; i < ${WELL_COUNT}; i++) {
    vec2 d = p - uWells[i].xy;
    float s = uWells[i].w;
    h -= uWells[i].z * exp(-dot(d, d) / (2.0 * s * s));
  }
  vec2 q = p - uPointer.xy;
  h += uPointer.z * exp(-dot(q, q) / ${f(2 * POINTER_SIGMA * POINTER_SIGMA)});
  return h * uAmplitude;
}
`;
