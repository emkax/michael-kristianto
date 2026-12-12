import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  Group,
  Line,
  LineSegments,
  NormalBlending,
  PerspectiveCamera,
  Plane,
  Points,
  Raycaster,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
  WebGLRenderer,
  type Blending,
} from "three";
import {
  EXTENT_X,
  EXTENT_Z,
  FIELD_GLSL,
  LEARNING_RATE,
  MAX_SPEED,
  MOMENTUM,
  createFieldState,
  gradientAt,
  heightAt,
  updateWells,
  type FieldState,
} from "./surface";

/*
 * Training scene: a loss landscape drawn as a field of points, with a few
 * optimisers running momentum gradient descent across it. Iso-height bands
 * light up as contour lines. The cursor raises a hill that pushes the
 * optimisers away, so visitors can perturb the "training run".
 *
 * Plain three.js, no React: the host component owns the lifecycle and calls
 * dispose() on unmount, which frees every GPU resource.
 */

export type Quality = "high" | "low";

export interface Readout {
  x: number;
  y: number;
  boundsWidth: number;
  boundsHeight: number;
  step: number;
  loss: number;
  settled: boolean;
  visible: boolean;
}

export interface LandscapeOptions {
  container: HTMLElement;
  quality: Quality;
  /** false renders a single still frame (reduced motion). */
  animate: boolean;
  interactive: boolean;
  colors: { low: string; high: string; head: string };
  /** Additive glow on dark backgrounds, normal blending on light ones. */
  additive: boolean;
  onReadout?: (readout: Readout) => void;
}

export interface LandscapeHandle {
  /** 0 → flat, 1 → fully formed. Driven by the GSAP intro timeline. */
  intro: { value: number };
  setScroll(progress: number): void;
  setPointer(clientX: number, clientY: number): void;
  pulseAt(clientX: number, clientY: number): void;
  clearPointer(): void;
  setActive(active: boolean): void;
  resize(): void;
  dispose(): void;
}

const QUALITY = {
  high: { cols: 176, rows: 118, agents: 5, trail: 96, dust: 940, contours: 24, maxDpr: 1.75, size: 2.85 },
  low: { cols: 110, rows: 74, agents: 3, trail: 72, dust: 340, contours: 14, maxDpr: 1.25, size: 3.1 },
} as const;

const TERRAIN_GLSL = /* glsl */ `
${FIELD_GLSL}
uniform float uIntro;
uniform vec2 uPulseCenter;
uniform float uPulseAge;
uniform vec2 uExtent;

float terrainRadius(vec2 p) {
  return length(p / uExtent * vec2(0.85, 1.0));
}

vec3 terrain(vec2 p) {
  float radius = terrainRadius(p);
  // The intro grows the surface outward from the centre.
  float reveal = 1.0 - smoothstep(uIntro * 1.5 - 0.3, uIntro * 1.5, radius);
  // A crest traces the leading edge as the field unfolds. A tap sends
  // another crest through the existing points, without adding geometry.
  float front = 4.0 * reveal * (1.0 - reveal) * (1.0 - smoothstep(0.8, 1.0, uIntro));
  float ring = 0.0;
  if (uPulseAge < 2.2) {
    float gap = abs(distance(p, uPulseCenter) - uPulseAge * 4.8);
    ring = (1.0 - smoothstep(0.0, 0.55, gap)) * (1.0 - smoothstep(0.4, 2.2, uPulseAge));
  }
  float wave = max(front, ring);
  return vec3(field(p) * reveal + wave * 0.22, reveal, wave);
}
`;

const POINT_VERTEX = /* glsl */ `
${TERRAIN_GLSL}
uniform float uSize;
uniform float uPixelRatio;
varying float vHeight;
varying float vAlpha;
varying float vContour;

void main() {
  vec2 p = position.xz;
  vec3 terrainSample = terrain(p);
  float h = terrainSample.x;
  float reveal = terrainSample.y;
  float wave = terrainSample.z;
  vec4 mv = modelViewMatrix * vec4(p.x, h, p.y, 1.0);
  gl_Position = projectionMatrix * mv;
  float depth = -mv.z;
  gl_PointSize = uSize * uPixelRatio * (9.0 / depth) * (1.0 + wave * 0.85);

  float edge = 1.0 - smoothstep(0.7, 1.06, terrainRadius(p));
  float fog = 1.0 - smoothstep(10.0, 19.0, depth);
  vAlpha = edge * fog * smoothstep(0.0, 0.25, reveal);
  vHeight = h;

  float band = fract(h * 3.0 + 0.5);
  vContour = max(wave, 1.0 - smoothstep(0.0, 0.16, min(band, 1.0 - band)));
}
`;

const MESH_VERTEX = /* glsl */ `
${TERRAIN_GLSL}
varying float vAlpha;

void main() {
  vec2 p = position.xz;
  vec3 terrainSample = terrain(p);
  vec4 mv = modelViewMatrix * vec4(p.x, terrainSample.x, p.y, 1.0);
  gl_Position = projectionMatrix * mv;
  float edge = 1.0 - smoothstep(0.65, 1.0, terrainRadius(p));
  float fog = 1.0 - smoothstep(9.0, 17.0, -mv.z);
  vAlpha = edge * fog * terrainSample.y * (0.13 + 0.25 * terrainSample.z);
}
`;

const MESH_FRAGMENT = /* glsl */ `
uniform vec3 uLow;
uniform float uOpacity;
varying float vAlpha;

void main() {
  gl_FragColor = vec4(uLow, vAlpha * uOpacity);
  #include <colorspace_fragment>
}
`;

const DUST_VERTEX = /* glsl */ `
${TERRAIN_GLSL}
attribute float aPhase;
uniform float uPixelRatio;
uniform float uDriftTime;
varying float vAlpha;
varying float vLight;

void main() {
  float phase = aPhase * 6.283185;
  vec2 p = position.xz + vec2(sin(uDriftTime * 0.23 + phase), cos(uDriftTime * 0.18 + phase)) * 0.35;
  vec3 terrainSample = terrain(p);
  float altitude = position.y * (0.88 + 0.12 * sin(phase + uDriftTime * 0.45));
  vec4 mv = modelViewMatrix * vec4(p.x, terrainSample.x + altitude, p.y, 1.0);
  gl_Position = projectionMatrix * mv;
  float depth = -mv.z;
  float focus = 1.0 - smoothstep(1.5, 6.0, abs(depth - 9.0));
  float nearFade = smoothstep(1.0, 4.5, depth);
  float edge = 1.0 - smoothstep(0.48, 1.02, terrainRadius(p));
  vLight = smoothstep(0.8, 1.0, aPhase);
  gl_PointSize = uPixelRatio * (1.8 + 3.5 * vLight + (1.0 - focus) * 5.5) * (9.0 / max(3.0, depth));
  vAlpha = nearFade * edge * terrainSample.y * (0.1 + focus * 0.52) *
    (0.35 + aPhase * 0.65 + terrainSample.z * 0.65);
}
`;

const DUST_FRAGMENT = /* glsl */ `
uniform vec3 uLow;
uniform vec3 uHead;
uniform float uOpacity;
varying float vAlpha;
varying float vLight;

void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  float halo = 1.0 - smoothstep(0.0, 1.0, d);
  float core = 1.0 - smoothstep(0.0, 0.44, d);
  gl_FragColor = vec4(mix(uLow, uHead, core * vLight * 0.75), (halo * 0.52 + core * 0.48) * vAlpha * uOpacity);
  #include <colorspace_fragment>
}
`;

const POINT_FRAGMENT = /* glsl */ `
uniform vec3 uLow;
uniform vec3 uHigh;
uniform vec3 uHead;
uniform float uOpacity;
varying float vHeight;
varying float vAlpha;
varying float vContour;

void main() {
  vec2 uv = gl_PointCoord - 0.5;
  float d = length(uv);
  if (d > 0.5) discard;
  float soft = smoothstep(0.5, 0.08, d);

  float t = smoothstep(-1.7, 0.7, vHeight);
  float crest = vContour * smoothstep(0.05, 0.72, vHeight);
  vec3 color = mix(mix(uLow, uHigh, t), uHead, crest * 0.58);
  float basin = 1.0 - t;
  float a = (0.34 + 0.88 * vContour + 0.42 * basin * basin) * vAlpha * soft * uOpacity;

  gl_FragColor = vec4(color, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

const TRAIL_VERTEX = /* glsl */ `
attribute float aAge;
varying float vAge;
void main() {
  vAge = aAge;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const TRAIL_FRAGMENT = /* glsl */ `
uniform vec3 uColor;
uniform float uOpacity;
varying float vAge;
void main() {
  gl_FragColor = vec4(uColor, pow(vAge, 1.45) * 0.95 * uOpacity);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

const HEAD_VERTEX = /* glsl */ `
attribute float aPulse;
uniform float uPixelRatio;
varying float vPulse;
void main() {
  vPulse = aPulse;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = (14.0 + aPulse * 46.0) * uPixelRatio * (9.0 / -mv.z);
}
`;

const HEAD_FRAGMENT = /* glsl */ `
uniform vec3 uColor;
uniform vec3 uRing;
uniform float uOpacity;
varying float vPulse;
void main() {
  vec2 uv = gl_PointCoord - 0.5;
  float d = length(uv);
  if (d > 0.5) discard;
  float scale = 1.0 + vPulse * 3.3;
  float core = smoothstep(0.16 / scale, 0.05 / scale, d);
  float halo = exp(-d * 8.5) * 0.42;
  float ringRadius = mix(0.2, 0.48, vPulse);
  float ring = smoothstep(0.03, 0.0, abs(d - ringRadius)) * (1.0 - vPulse) * step(0.001, vPulse);
  vec3 color = mix(uRing, uColor, core);
  gl_FragColor = vec4(color, max(max(core, halo), ring * 0.9) * uOpacity);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

interface Agent {
  x: number;
  z: number;
  vx: number;
  vz: number;
  step: number;
  still: number;
  settledFor: number;
  settled: boolean;
  trailDirty: boolean;
  trail: Float32Array;
  trailGeometry: BufferGeometry;
  line: Line;
}

const STEP = 1 / 60;

function random(seed: { value: number }) {
  // Deterministic for the still frame; Math.random would also do for motion.
  seed.value = (seed.value * 16807) % 2147483647;
  return (seed.value - 1) / 2147483646;
}

export function createLandscape(options: LandscapeOptions): LandscapeHandle {
  const { container, quality, animate, interactive, onReadout } = options;
  const config = QUALITY[quality];
  const blending: Blending = options.additive ? AdditiveBlending : NormalBlending;
  const seed = { value: 1337 };

  // The canvas is created here rather than in JSX: a WebGL context cannot be
  // re-acquired on a canvas after forceContextLoss(), and React may mount the
  // host twice in development.
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block;";
  container.appendChild(canvas);

  const renderer = new WebGLRenderer({
    canvas,
    alpha: true,
    antialias: false,
    powerPreference: "high-performance",
    premultipliedAlpha: true,
  });
  renderer.setClearColor(0x000000, 0);
  let resolutionScale = 1;

  const scene = new Scene();
  const camera = new PerspectiveCamera(34, 1, 0.1, 60);
  const world = new Group();
  scene.add(world);

  const field: FieldState = createFieldState();
  const intro = { value: animate ? 0 : 1 };
  const low = new Color(options.colors.low);
  const high = new Color(options.colors.high);
  const head = new Color(options.colors.head);

  // ── Surface points ────────────────────────────────────────────────────────
  const count = config.cols * config.rows;
  const positions = new Float32Array(count * 3);
  for (let r = 0; r < config.rows; r++) {
    for (let c = 0; c < config.cols; c++) {
      const i = (r * config.cols + c) * 3;
      positions[i] = (c / (config.cols - 1) - 0.5) * 2 * EXTENT_X;
      positions[i + 2] = (r / (config.rows - 1) - 0.5) * 2 * EXTENT_Z;
    }
  }
  const surfaceGeometry = new BufferGeometry();
  surfaceGeometry.setAttribute("position", new BufferAttribute(positions, 3));

  const surfaceUniforms = {
    uTime: { value: 0 },
    uAmplitude: { value: 1 },
    // vec4[4] uniform; three uploads a flat Float32Array for array uniforms as-is.
    uWells: { value: field.wells },
    uPointer: { value: new Vector3() },
    uIntro: intro,
    uPulseCenter: { value: new Vector2() },
    uPulseAge: { value: 2.2 },
    uSize: { value: config.size },
    uPixelRatio: { value: 1 },
    uExtent: { value: new Vector2(EXTENT_X, EXTENT_Z) },
    uLow: { value: low },
    uHigh: { value: high },
    uHead: { value: head },
    uOpacity: { value: 1 },
  };

  const surfaceMaterial = new ShaderMaterial({
    uniforms: surfaceUniforms,
    vertexShader: POINT_VERTEX,
    fragmentShader: POINT_FRAGMENT,
    transparent: true,
    depthWrite: false,
    blending,
  });
  const surface = new Points(surfaceGeometry, surfaceMaterial);
  surface.frustumCulled = false;
  world.add(surface);

  // Sparse cross-sections and floating particles share the terrain's GPU
  // displacement, so the layers respond together to the pointer and ripples.
  const meshPositions: number[] = [];
  const segments = 72;
  for (let row = 0; row < config.contours; row++) {
    const z = (row / (config.contours - 1) * 2 - 1) * EXTENT_Z;
    for (let col = 0; col < segments; col++) {
      const x = (col / segments * 2 - 1) * EXTENT_X;
      meshPositions.push(x, 0, z, x + 2 * EXTENT_X / segments, 0, z);
    }
  }
  const meshGeometry = new BufferGeometry();
  meshGeometry.setAttribute("position", new BufferAttribute(new Float32Array(meshPositions), 3));
  const meshMaterial = new ShaderMaterial({
    uniforms: surfaceUniforms,
    vertexShader: MESH_VERTEX,
    fragmentShader: MESH_FRAGMENT,
    transparent: true,
    depthWrite: false,
    blending,
  });
  const terrainLines = new LineSegments(meshGeometry, meshMaterial);
  terrainLines.frustumCulled = false;
  world.add(terrainLines);

  const dustPositions = new Float32Array(config.dust * 3);
  const dustPhases = new Float32Array(config.dust);
  const dustSeed = { value: 2719 };
  for (let i = 0; i < config.dust; i++) {
    dustPositions[i * 3] = (random(dustSeed) * 2 - 1) * EXTENT_X;
    dustPositions[i * 3 + 1] = 0.18 + random(dustSeed) ** 2.4 * 3.9;
    dustPositions[i * 3 + 2] = (random(dustSeed) * 2 - 1) * EXTENT_Z;
    dustPhases[i] = random(dustSeed);
  }
  const dustGeometry = new BufferGeometry();
  dustGeometry.setAttribute("position", new BufferAttribute(dustPositions, 3));
  dustGeometry.setAttribute("aPhase", new BufferAttribute(dustPhases, 1));
  const driftTime = { value: 0 };
  const dustMaterial = new ShaderMaterial({
    uniforms: { ...surfaceUniforms, uDriftTime: driftTime },
    vertexShader: DUST_VERTEX,
    fragmentShader: DUST_FRAGMENT,
    transparent: true,
    depthWrite: false,
    blending,
  });
  const dust = new Points(dustGeometry, dustMaterial);
  dust.frustumCulled = false;
  world.add(dust);

  // ── Optimisers ────────────────────────────────────────────────────────────
  const trailMaterial = new ShaderMaterial({
    uniforms: { uColor: { value: low }, uOpacity: { value: 1 } },
    vertexShader: TRAIL_VERTEX,
    fragmentShader: TRAIL_FRAGMENT,
    transparent: true,
    depthWrite: false,
    blending,
  });

  const ages = new Float32Array(config.trail);
  for (let i = 0; i < config.trail; i++) ages[i] = i / (config.trail - 1);

  const agents: Agent[] = [];
  for (let a = 0; a < config.agents; a++) {
    const trail = new Float32Array(config.trail * 3);
    const trailGeometry = new BufferGeometry();
    trailGeometry.setAttribute("position", new BufferAttribute(trail, 3));
    trailGeometry.setAttribute("aAge", new BufferAttribute(ages, 1));
    const line = new Line(trailGeometry, trailMaterial);
    line.frustumCulled = false;
    world.add(line);
    agents.push({ x: 0, z: 0, vx: 0, vz: 0, step: 0, still: 0, settledFor: 0, settled: false, trailDirty: true, trail, trailGeometry, line });
  }

  const headPositions = new Float32Array(config.agents * 3);
  const headPulse = new Float32Array(config.agents);
  const headGeometry = new BufferGeometry();
  headGeometry.setAttribute("position", new BufferAttribute(headPositions, 3));
  headGeometry.setAttribute("aPulse", new BufferAttribute(headPulse, 1));
  const headMaterial = new ShaderMaterial({
    uniforms: {
      uColor: { value: head },
      uRing: { value: low },
      uOpacity: { value: 1 },
      uPixelRatio: surfaceUniforms.uPixelRatio,
    },
    vertexShader: HEAD_VERTEX,
    fragmentShader: HEAD_FRAGMENT,
    transparent: true,
    depthWrite: false,
    blending,
  });
  const heads = new Points(headGeometry, headMaterial);
  heads.frustumCulled = false;
  world.add(heads);

  const gradient: [number, number] = [0, 0];

  function surfaceY(x: number, z: number) {
    return heightAt(x, z, field) + 0.05;
  }

  function respawn(agent: Agent, index: number) {
    // Start from the highest of a few random samples, so every run descends.
    let bestX = 0;
    let bestZ = 0;
    let best = -Infinity;
    for (let s = 0; s < 14; s++) {
      const x = (random(seed) - 0.5) * 2 * EXTENT_X * 0.78;
      const z = (random(seed) - 0.5) * 2 * EXTENT_Z * 0.72;
      const h = heightAt(x, z, field);
      if (h > best) {
        best = h;
        bestX = x;
        bestZ = z;
      }
    }
    agent.x = bestX;
    agent.z = bestZ;
    agent.vx = 0;
    agent.vz = 0;
    agent.step = 0;
    agent.still = 0;
    agent.settled = false;
    agent.settledFor = 0;
    const y = surfaceY(bestX, bestZ);
    for (let i = 0; i < config.trail; i++) {
      agent.trail[i * 3] = bestX;
      agent.trail[i * 3 + 1] = y;
      agent.trail[i * 3 + 2] = bestZ;
    }
    agent.trailDirty = true;
    headPulse[index] = 0;
  }

  function stepAgent(agent: Agent, index: number) {
    if (agent.settled) {
      agent.settledFor += STEP;
      headPulse[index] = Math.min(agent.settledFor / 1.3, 1);
      if (agent.settledFor > 1.8) respawn(agent, index);
      return;
    }

    gradientAt(agent.x, agent.z, field, gradient);
    agent.vx = MOMENTUM * agent.vx - LEARNING_RATE * gradient[0];
    agent.vz = MOMENTUM * agent.vz - LEARNING_RATE * gradient[1];
    const speed = Math.hypot(agent.vx, agent.vz);
    if (speed > MAX_SPEED) {
      agent.vx *= MAX_SPEED / speed;
      agent.vz *= MAX_SPEED / speed;
    }
    agent.x += agent.vx;
    agent.z += agent.vz;
    agent.step++;

    if (Math.abs(agent.x) > EXTENT_X * 0.9 || Math.abs(agent.z) > EXTENT_Z * 0.9) {
      respawn(agent, index);
      return;
    }

    agent.still = speed < 0.0016 ? agent.still + 1 : 0;
    if (agent.still > 50 || agent.step > 1600) {
      agent.settled = true;
      agent.settledFor = 0;
    }

    if (agent.step % 2 === 0) {
      agent.trail.copyWithin(0, 3);
      const last = (config.trail - 1) * 3;
      agent.trail[last] = agent.x;
      agent.trail[last + 1] = surfaceY(agent.x, agent.z);
      agent.trail[last + 2] = agent.z;
      agent.trailDirty = true;
    }
  }

  function syncAgents() {
    agents.forEach((agent, index) => {
      headPositions[index * 3] = agent.x;
      headPositions[index * 3 + 1] = surfaceY(agent.x, agent.z);
      headPositions[index * 3 + 2] = agent.z;
      if (agent.trailDirty) {
        (agent.trailGeometry.attributes.position as BufferAttribute).needsUpdate = true;
        agent.trailDirty = false;
      }
    });
    (headGeometry.attributes.position as BufferAttribute).needsUpdate = true;
    (headGeometry.attributes.aPulse as BufferAttribute).needsUpdate = true;
  }

  agents.forEach((agent, index) => {
    respawn(agent, index);
    // Stagger the runs so they do not all converge at the same moment.
    const warmup = animate ? index * 140 : 260 + index * 90;
    for (let s = 0; s < warmup; s++) stepAgent(agent, index);
  });
  syncAgents();

  // ── Camera, layout and input ──────────────────────────────────────────────
  const pointerTarget = new Vector3(0, 0, 0);
  const pointerNdc = new Vector2(0, 0);
  const pointerNdcSmooth = new Vector2(0, 0);
  const raycaster = new Raycaster();
  const groundPlane = new Plane(new Vector3(0, 1, 0), 0);
  const hit = new Vector3();
  const lookTarget = new Vector3();
  const projected = new Vector3();
  let lastPointerMove = 0;
  let scroll = 0;
  let narrow = false;
  let width = 1;
  let height = 1;
  let canvasRect = { left: 0, top: 0, width: 1, height: 1 };
  let rectDirty = true;

  const markRectDirty = () => {
    rectDirty = true;
  };
  window.addEventListener("scroll", markRectDirty, { passive: true });

  function layout() {
    const rect = container.getBoundingClientRect();
    width = Math.max(1, rect.width);
    height = Math.max(1, rect.height);
    canvasRect = { left: rect.left, top: rect.top, width, height };
    rectDirty = false;
    narrow = width < 768;
    const maxDprByArea = Math.sqrt(3_000_000 / (width * height));
    const dpr = Math.min(window.devicePixelRatio || 1, config.maxDpr, maxDprByArea) * resolutionScale;
    if (renderer.getPixelRatio() !== dpr) renderer.setPixelRatio(dpr);
    surfaceUniforms.uPixelRatio.value = dpr;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.fov = narrow ? 48 : 34;
    camera.updateProjectionMatrix();

    if (narrow) {
      world.position.set(0.6, 0, -0.6);
      world.rotation.set(0, -0.32, 0);
    } else {
      world.position.set(2.6, 0, 0);
      world.rotation.set(0, -0.22, 0);
    }
  }

  function placeCamera(dt: number) {
    const k = Math.min(1, dt * 3);
    pointerNdcSmooth.x += (pointerNdc.x - pointerNdcSmooth.x) * k;
    pointerNdcSmooth.y += (pointerNdc.y - pointerNdcSmooth.y) * k;

    const baseY = narrow ? 6.2 : 4.7;
    const baseZ = narrow ? 9.2 : 8.8;
    camera.position.set(
      pointerNdcSmooth.x * 0.45,
      baseY + pointerNdcSmooth.y * 0.25 + scroll * 3.2,
      baseZ - scroll * 2.6,
    );
    lookTarget.set(narrow ? 0.5 : 1.5, narrow ? -.65 : -.5, narrow ? -0.6 : 0.3);
    camera.lookAt(lookTarget);
  }

  const pickNdc = new Vector2();

  function pickGround(clientX: number, clientY: number) {
    if (rectDirty) {
      const r = canvas.getBoundingClientRect();
      canvasRect = { left: r.left, top: r.top, width: Math.max(1, r.width), height: Math.max(1, r.height) };
      rectDirty = false;
    }
    pickNdc.set(
      ((clientX - canvasRect.left) / canvasRect.width) * 2 - 1,
      -(((clientY - canvasRect.top) / canvasRect.height) * 2 - 1),
    );
    raycaster.setFromCamera(pickNdc, camera);
    if (raycaster.ray.intersectPlane(groundPlane, hit)) {
      world.worldToLocal(hit);
      return true;
    }
    return false;
  }

  function setPointer(clientX: number, clientY: number) {
    if (!interactive) return;
    const onGround = pickGround(clientX, clientY);
    pointerNdc.copy(pickNdc);
    if (onGround) {
      pointerTarget.set(hit.x, hit.z, 0);
      lastPointerMove = performance.now();
    }
  }

  function pulseAt(clientX: number, clientY: number) {
    if (!pickGround(clientX, clientY)) return;
    surfaceUniforms.uPulseCenter.value.set(hit.x, hit.z);
    surfaceUniforms.uPulseAge.value = 0;
  }

  function clearPointer() {
    pointerNdc.set(0, 0);
    lastPointerMove = 0;
  }

  // ── Loop ──────────────────────────────────────────────────────────────────
  let raf = 0;
  let running = false;
  let lastTime = 0;
  let elapsed = 6;
  let accumulator = 0;
  let frame = 0;
  let slowFrames = 0;

  function updatePointer(dt: number) {
    const active = lastPointerMove > 0 && performance.now() - lastPointerMove < 2200;
    const strengthTarget = active ? 0.9 : 0;
    const k = Math.min(1, dt * 2.2);
    field.pointer[0] += (pointerTarget.x - field.pointer[0]) * Math.min(1, dt * 6);
    field.pointer[1] += (pointerTarget.y - field.pointer[1]) * Math.min(1, dt * 6);
    field.pointer[2] += (strengthTarget - field.pointer[2]) * k;
    (surfaceUniforms.uPointer.value as Vector3).set(field.pointer[0], field.pointer[1], field.pointer[2]);
  }

  function emitReadout() {
    if (!onReadout || agents.length === 0) return;
    const lead = agents[0];
    projected.set(lead.x, surfaceY(lead.x, lead.z), lead.z);
    world.localToWorld(projected);
    projected.project(camera);
    const visible = projected.z < 1 && Math.abs(projected.x) < 0.95 && Math.abs(projected.y) < 0.95;
    onReadout({
      x: (projected.x * 0.5 + 0.5) * width,
      y: (-projected.y * 0.5 + 0.5) * height,
      boundsWidth: width,
      boundsHeight: height,
      step: lead.step,
      // Shift so the displayed loss stays positive.
      loss: heightAt(lead.x, lead.z, field) + 2.4,
      settled: lead.settled,
      visible: visible && intro.value > 0.9,
    });
  }

  function render(dt: number) {
    field.amplitude = 1.2 * (1 - scroll * 0.35);
    surfaceUniforms.uTime.value = field.time;
    surfaceUniforms.uAmplitude.value = field.amplitude;
    const opacity = 1 - scroll * 0.75;
    surfaceUniforms.uOpacity.value = opacity;
    trailMaterial.uniforms.uOpacity.value = opacity * intro.value;
    headMaterial.uniforms.uOpacity.value = opacity * Math.min(1, Math.max(0, intro.value * 1.4 - 0.4));
    placeCamera(dt);
    renderer.render(scene, camera);
  }

  function tick(now: number) {
    raf = requestAnimationFrame(tick);
    const dt = Math.min(0.1, (now - lastTime) / 1000 || STEP);
    lastTime = now;

    // Sample after initial shader compilation and lower the backing resolution
    // only if frame times stay high over most of the sample.
    if (frame >= 12 && resolutionScale === 1) {
      if (dt > 0.031) slowFrames++;
      if (frame % 72 === 0) {
        if (slowFrames > 42) {
          resolutionScale = 0.78;
          layout();
        }
        slowFrames = 0;
      }
    }
    frame++;

    elapsed += dt;
    driftTime.value += dt;
    surfaceUniforms.uPulseAge.value = Math.min(2.2, surfaceUniforms.uPulseAge.value + dt);
    updateWells(field, elapsed);
    updatePointer(dt);

    if (intro.value > 0.55) {
      accumulator += dt;
      while (accumulator >= STEP) {
        agents.forEach(stepAgent);
        accumulator -= STEP;
      }
    }
    syncAgents();
    render(dt);
    if (frame % 2 === 0) emitReadout();
  }

  function renderStill() {
    updateWells(field, elapsed);
    syncAgents();
    pointerNdcSmooth.set(0, 0);
    render(1);
    emitReadout();
  }

  function setActive(active: boolean) {
    if (!animate) return;
    if (active && !running) {
      running = true;
      lastTime = performance.now();
      raf = requestAnimationFrame(tick);
    } else if (!active && running) {
      running = false;
      cancelAnimationFrame(raf);
    }
  }

  layout();
  if (animate) setActive(true);
  else renderStill();

  return {
    intro,
    setScroll(progress) {
      scroll = Math.min(1, Math.max(0, progress));
      if (!animate) renderStill();
    },
    setPointer,
    pulseAt,
    clearPointer,
    setActive,
    resize() {
      layout();
      if (!animate) renderStill();
    },
    dispose() {
      setActive(false);
      window.removeEventListener("scroll", markRectDirty);
      surfaceGeometry.dispose();
      surfaceMaterial.dispose();
      meshGeometry.dispose();
      meshMaterial.dispose();
      dustGeometry.dispose();
      dustMaterial.dispose();
      headGeometry.dispose();
      headMaterial.dispose();
      trailMaterial.dispose();
      agents.forEach((agent) => agent.trailGeometry.dispose());
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
