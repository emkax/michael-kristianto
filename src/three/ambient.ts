import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  Group,
  MathUtils,
  NormalBlending,
  PerspectiveCamera,
  Points,
  Scene,
  ShaderMaterial,
  Vector3,
  WebGLRenderer,
} from "three";
import { chapterArtifacts } from "./artifacts";
import { buildFormation, type FormationName, type FormationOptions } from "./formations";

/*
 * The ambient point cloud behind every section after the hero. One draw
 * call: each point carries its position in two shapes (aA, aB) and the
 * vertex shader blends between them, with a per-point delay so a change
 * of shape ripples through the cloud instead of snapping.
 *
 * Plain three.js; the host component owns the lifecycle and calls dispose().
 */

export interface AmbientOptions {
  container: HTMLElement;
  formations: FormationName[];
  formationOptions: FormationOptions;
  count: number;
  maxDpr: number;
  animate: boolean;
  additive: boolean;
  colors: { accent: string; muted: string; head?: string };
  /** Horizontal offset per shape, in world units (content sits left, shapes right). */
  offsets: number[];
}

export interface AmbientHandle {
  /** Target shape index into `formations`. */
  setTarget(index: number): void;
  /** 0 hides the cloud (e.g. over the hero, which has its own scene). */
  setVisibility(value: number): void;
  setPointer(x: number, y: number): void;
  /** Brighten one cluster in the "clusters" shape; -1 for none. */
  setHighlight(group: number): void;
  setActive(active: boolean): void;
  resize(): void;
  dispose(): void;
}

const VERTEX = /* glsl */ `
attribute vec3 aA;
attribute vec3 aB;
attribute float aSeed;
attribute float aGroupA;
attribute float aGroupB;
uniform float uMix;
uniform float uTime;
uniform float uSize;
uniform float uPixelRatio;
uniform float uHighlight;
uniform vec3 uShapeA;
uniform vec3 uShapeB;
varying float vAlpha;
varying float vTone;
varying float vGlow;
varying float vSignal;
varying float vClusterTone;

float clusterTone(float group) {
  return step(0.0, group) * mix(0.35, 1.0, fract(group * 0.618 + 0.45));
}

void main() {
  // Each point starts its move a little later than the last, by seed.
  float m = smoothstep(0.0, 1.0, clamp(uMix * 1.5 - aSeed * 0.5, 0.0, 1.0));
  vec3 travel = aB - aA;
  // Bend the flight across its direction of travel; both endpoints stay exact.
  float bend = m * (1.0 - m) * (aSeed - 0.5) * 2.4;
  vec3 p = mix(aA, aB, m) + vec3(-travel.y, travel.x, 0.0) * bend;

  // Slow, small drift so the cloud never sits perfectly still.
  float t = uTime * 0.35 + aSeed * 40.0;
  p += 0.045 * vec3(sin(t + p.y * 1.7), cos(t * 0.9 + p.z * 1.3), sin(t * 1.1 + p.x * 1.5));

  // Highlight a skill cluster while its card is hovered.
  float inA = step(0.0, uHighlight) * (1.0 - step(0.5, abs(aGroupA - uHighlight))) * uShapeA.x;
  float inB = step(0.0, uHighlight) * (1.0 - step(0.5, abs(aGroupB - uHighlight))) * uShapeB.x;
  vGlow = mix(inA, inB, m);
  vClusterTone = mix(clusterTone(aGroupA) * uShapeA.y, clusterTone(aGroupB) * uShapeB.y, m);

  // Moving activation spans adjacent layers with a soft tail behind it.
  float network = mix(uShapeA.z, uShapeB.z, m);
  float signalX = mix(-4.6, 5.0, fract(uTime * 0.22 + 0.42));
  float distanceToSignal = signalX - p.x;
  vSignal = smoothstep(-0.27, 0.0, distanceToSignal) *
    (1.0 - smoothstep(0.05, 1.38, distanceToSignal)) * network;

  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float depth = -mv.z;
  gl_PointSize = uSize * uPixelRatio * (1.0 + vGlow * 0.85 + vSignal * 0.32) * (10.0 / depth) * (0.65 + aSeed * 0.7);

  vAlpha = (1.0 - smoothstep(6.0, 15.5, depth)) * mix(1.0, 0.72, network);
  vTone = aSeed;
}
`;

const FRAGMENT = /* glsl */ `
uniform vec3 uAccent;
uniform vec3 uMuted;
uniform vec3 uHead;
uniform float uOpacity;
varying float vAlpha;
varying float vTone;
varying float vGlow;
varying float vSignal;
varying float vClusterTone;

void main() {
  float d = length(gl_PointCoord - 0.5);
  if (d > 0.5) discard;
  float soft = 1.0 - smoothstep(0.06, 0.5, d);
  float accent = clamp(smoothstep(0.32, 0.92, vTone) * 0.72 + vGlow + vClusterTone * 0.65 + vSignal, 0.0, 1.0);
  vec3 base = mix(uMuted, uAccent, accent);
  float glint = smoothstep(0.88, 1.0, vTone) * 0.46 + vSignal * 0.36;
  vec3 color = mix(base, uHead, min(glint, 1.0));
  float alpha = soft * vAlpha * uOpacity * (0.42 + 0.48 * vTone + vGlow * 0.9 + vSignal * 0.6);
  gl_FragColor = vec4(color, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

export function createAmbient(options: AmbientOptions): AmbientHandle {
  const { container, formations, count, animate } = options;
  const shapes = formations.map((name) => buildFormation(name, count, options.formationOptions));
  const shapeTypes = formations.map((name) => new Vector3(
    Number(name === "clusters"),
    Number(name === "cloud"),
    Number(name === "network"),
  ));

  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block;";
  container.appendChild(canvas);

  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: options.maxDpr > 1.2, powerPreference: "high-performance" });
  renderer.setClearColor(0x000000, 0);
  const art = chapterArtifacts(renderer, animate);
  const scene = new Scene();
  const camera = new PerspectiveCamera(38, 1, 0.1, 40);
  camera.position.set(0, 0, 9.5);
  const group = new Group();
  scene.add(group);

  const geometry = new BufferGeometry();
  const a = new BufferAttribute(new Float32Array(shapes[0].positions), 3);
  const b = new BufferAttribute(new Float32Array(shapes[0].positions), 3);
  const groupA = new BufferAttribute(new Float32Array(shapes[0].groups), 1);
  const groupB = new BufferAttribute(new Float32Array(shapes[0].groups), 1);
  const seeds = new Float32Array(count);
  for (let i = 0; i < count; i++) seeds[i] = ((i * 2654435761) % 4294967296) / 4294967296;
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(shapes[0].positions), 3));
  geometry.setAttribute("aA", a);
  geometry.setAttribute("aB", b);
  geometry.setAttribute("aGroupA", groupA);
  geometry.setAttribute("aGroupB", groupB);
  geometry.setAttribute("aSeed", new BufferAttribute(seeds, 1));

  const uniforms = {
    uMix: { value: 0 },
    uTime: { value: 0 },
    uSize: { value: 3.35 },
    uPixelRatio: { value: 1 },
    uHighlight: { value: -1 },
    uShapeA: { value: shapeTypes[0].clone() },
    uShapeB: { value: shapeTypes[0].clone() },
    uAccent: { value: new Color(options.colors.accent) },
    uMuted: { value: new Color(options.colors.muted) },
    uHead: { value: new Color(options.colors.head ?? "#efece6") },
    uOpacity: { value: 0 },
  };
  const material = new ShaderMaterial({
    uniforms,
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    transparent: true,
    depthWrite: false,
    blending: options.additive ? AdditiveBlending : NormalBlending,
  });
  const points = new Points(geometry, material);
  points.frustumCulled = false;
  group.add(points);

  // ── State: single GPU upload per transition so morphing never stutters mid-scroll.
  let fromIndex = 0;
  let toIndex = 0;
  let mixProgress = 1;
  let visibility = 0;
  let shownVisibility = 0;
  let highlight = -1;
  let posX = options.offsets[0] ?? 0;
  let rotProgress = 0;
  const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
  let narrow = false;

  function beginTransition(nextIndex: number) {
    if (nextIndex === toIndex) return;
    const ease = mixProgress * mixProgress * (3 - 2 * mixProgress);
    const aArr = a.array as Float32Array;
    const bArr = b.array as Float32Array;
    const gAArr = groupA.array as Float32Array;
    const gBArr = groupB.array as Float32Array;

    // Bake the current interpolated state into aA once, then upload nextIndex into aB.
    if (mixProgress >= 0.999) {
      aArr.set(bArr);
      gAArr.set(gBArr);
      uniforms.uShapeA.value.copy(uniforms.uShapeB.value);
    } else if (mixProgress > 0.001) {
      for (let i = 0; i < count; i++) {
        const m = MathUtils.smoothstep(MathUtils.clamp(ease * 1.5 - seeds[i] * 0.5, 0, 1), 0, 1);
        const i3 = i * 3;
        // Match the shader arc when a fast scroll interrupts this transition.
        const dx = bArr[i3] - aArr[i3];
        const dy = bArr[i3 + 1] - aArr[i3 + 1];
        const bend = m * (1 - m) * (seeds[i] - 0.5) * 2.4;
        aArr[i3] += dx * m - dy * bend;
        aArr[i3 + 1] += dy * m + dx * bend;
        aArr[i3 + 2] += (bArr[i3 + 2] - aArr[i3 + 2]) * m;
      }
      if (ease > 0.5) {
        gAArr.set(gBArr);
      }
      uniforms.uShapeA.value.lerp(uniforms.uShapeB.value, ease);
    }

    bArr.set(shapes[nextIndex].positions);
    gBArr.set(shapes[nextIndex].groups);
    a.needsUpdate = b.needsUpdate = groupA.needsUpdate = groupB.needsUpdate = true;
    uniforms.uShapeB.value.copy(shapeTypes[nextIndex]);

    fromIndex = toIndex;
    toIndex = nextIndex;
    mixProgress = 0;
  }

  function layout() {
    const rect = container.getBoundingClientRect();
    const width = Math.max(1, rect.width);
    const height = Math.max(1, rect.height);
    narrow = width < 768;
    const dpr = Math.min(window.devicePixelRatio || 1, options.maxDpr, Math.sqrt(3_000_000 / (width * height)));
    renderer.setPixelRatio(dpr);
    uniforms.uPixelRatio.value = dpr;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.fov = narrow ? 58 : 38;
    camera.updateProjectionMatrix();
  }

  function apply(time: number) {
    const ease = mixProgress * mixProgress * (3 - 2 * mixProgress);
    uniforms.uMix.value = ease;
    uniforms.uTime.value = time;
    const fieldStrength = formations[toIndex] === "converge" ? 1 - ease : 1;
    uniforms.uOpacity.value = shownVisibility * (narrow ? 0.12 : 0.21) * fieldStrength;
    uniforms.uHighlight.value = highlight;

    group.position.x = narrow ? 0 : posX;
    group.position.y = Math.sin(time * 0.25) * 0.14 - pointer.sy * 0.22;
    group.rotation.y = 0.35 + Math.sin(time * 0.21 + rotProgress * 0.65) * 0.32 + pointer.sx * 0.28;
    group.rotation.x = 0.18 + pointer.sy * 0.12;
    const s = narrow ? 0.8 : 1;
    group.scale.setScalar(s);
    renderer.render(scene, camera);
    art.draw(time, pointer.sx, pointer.sy);
  }

  // ── Loop ──────────────────────────────────────────────────────────────────
  let raf = 0;
  let running = false;
  let externalActive = true;
  let lastFrame = 0;
  let elapsed = 0;

  function tick(timestamp: number) {
    const dt = Math.min((timestamp - lastFrame) / 1000, 0.05);
    lastFrame = timestamp;
    elapsed += dt;
    if (mixProgress < 1) {
      mixProgress = Math.min(1, mixProgress + dt * 0.95);
    }
    const targetX = options.offsets[toIndex] ?? 0;
    posX = MathUtils.damp(posX, targetX, 3.2, dt);
    const targetRot = MathUtils.lerp(fromIndex, toIndex, mixProgress);
    rotProgress = MathUtils.damp(rotProgress, targetRot, 2.8, dt);
    shownVisibility = MathUtils.damp(shownVisibility, visibility, 3.5, dt);
    pointer.sx = MathUtils.damp(pointer.sx, pointer.x, 2.5, dt);
    pointer.sy = MathUtils.damp(pointer.sy, pointer.y, 2.5, dt);
    // Fully hidden over the Hero: pause the loop completely until visibility > 0.
    if (shownVisibility < 0.002 && visibility === 0) {
      running = false;
      shownVisibility = 0;
      renderer.clear();
      return;
    }
    apply(elapsed);
    raf = requestAnimationFrame(tick);
  }

  function renderStill() {
    mixProgress = 1;
    posX = options.offsets[toIndex] ?? 0;
    rotProgress = toIndex;
    shownVisibility = visibility;
    apply(0);
  }

  function syncLoop() {
    if (!animate) return;
    const shouldRun = externalActive && (visibility > 0 || shownVisibility >= 0.002);
    if (shouldRun && !running) {
      running = true;
      lastFrame = performance.now();
      raf = requestAnimationFrame(tick);
    } else if (!shouldRun && running) {
      running = false;
      cancelAnimationFrame(raf);
    }
  }

  function setActive(active: boolean) {
    externalActive = active;
    syncLoop();
  }

  layout();
  if (animate) syncLoop();
  else renderStill();

  return {
    setTarget(index) {
      const clamped = MathUtils.clamp(Math.round(index), 0, shapes.length - 1);
      beginTransition(clamped);
      if (!animate) {
        (a.array as Float32Array).set(shapes[clamped].positions);
        (groupA.array as Float32Array).set(shapes[clamped].groups);
        a.needsUpdate = groupA.needsUpdate = true;
        uniforms.uShapeA.value.copy(shapeTypes[clamped]);
        renderStill();
      }
    },
    setVisibility(value) {
      visibility = MathUtils.clamp(value, 0, 1);
      if (animate) syncLoop();
      else renderStill();
    },
    setPointer(x, y) {
      pointer.x = x;
      pointer.y = y;
    },
    setHighlight(value) {
      highlight = value;
      if (!animate) renderStill();
    },
    setActive,
    resize() {
      layout();
      if (!animate) renderStill();
    },
    dispose() {
      setActive(false);
      art.dispose();
      geometry.dispose();
      material.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
