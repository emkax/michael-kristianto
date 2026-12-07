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
  Timer,
  WebGLRenderer,
} from "three";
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
uniform float uClusterA;
uniform float uClusterB;
varying float vAlpha;
varying float vTone;
varying float vGlow;

void main() {
  // Each point starts its move a little later than the last, by seed.
  float m = smoothstep(0.0, 1.0, clamp(uMix * 1.5 - aSeed * 0.5, 0.0, 1.0));
  vec3 p = mix(aA, aB, m);

  // Slow, small drift so the cloud never sits perfectly still.
  float t = uTime * 0.35 + aSeed * 40.0;
  p += 0.045 * vec3(sin(t + p.y * 1.7), cos(t * 0.9 + p.z * 1.3), sin(t * 1.1 + p.x * 1.5));

  // Highlight a skill cluster while its card is hovered.
  float inA = step(0.0, uHighlight) * (1.0 - step(0.5, abs(aGroupA - uHighlight))) * uClusterA;
  float inB = step(0.0, uHighlight) * (1.0 - step(0.5, abs(aGroupB - uHighlight))) * uClusterB;
  vGlow = mix(inA, inB, m);

  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float depth = -mv.z;
  gl_PointSize = uSize * uPixelRatio * (1.0 + vGlow * 0.85) * (10.0 / depth) * (0.65 + aSeed * 0.7);

  vAlpha = smoothstep(16.0, 5.5, depth);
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

void main() {
  float d = length(gl_PointCoord - 0.5);
  if (d > 0.5) discard;
  float soft = smoothstep(0.5, 0.06, d);
  vec3 base = mix(uMuted, uAccent, smoothstep(0.32, 0.92, vTone) * 0.85 + vGlow);
  vec3 color = mix(base, uHead, smoothstep(0.82, 1.0, vTone) * 0.55);
  float alpha = soft * vAlpha * uOpacity * (0.48 + 0.52 * vTone + vGlow * 0.95);
  gl_FragColor = vec4(color, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

export function createAmbient(options: AmbientOptions): AmbientHandle {
  const { container, formations, count, animate } = options;
  const shapes = formations.map((name) => buildFormation(name, count, options.formationOptions));
  const clusterIndex = formations.indexOf("clusters");

  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block;";
  container.appendChild(canvas);

  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: false, powerPreference: "high-performance" });
  renderer.setClearColor(0x000000, 0);
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 1.5);
  renderer.setPixelRatio(pixelRatio);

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
    uPixelRatio: { value: pixelRatio },
    uHighlight: { value: -1 },
    uClusterA: { value: 0 === clusterIndex ? 1 : 0 },
    uClusterB: { value: 0 === clusterIndex ? 1 : 0 },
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
      uniforms.uClusterA.value = toIndex === clusterIndex ? 1 : 0;
    } else if (mixProgress > 0.001) {
      for (let i = 0; i < count; i++) {
        const m = MathUtils.smoothstep(MathUtils.clamp(ease * 1.5 - seeds[i] * 0.5, 0, 1), 0, 1);
        const i3 = i * 3;
        aArr[i3] += (bArr[i3] - aArr[i3]) * m;
        aArr[i3 + 1] += (bArr[i3 + 1] - aArr[i3 + 1]) * m;
        aArr[i3 + 2] += (bArr[i3 + 2] - aArr[i3 + 2]) * m;
      }
      if (ease > 0.5) {
        gAArr.set(gBArr);
        uniforms.uClusterA.value = toIndex === clusterIndex ? 1 : 0;
      }
    }

    bArr.set(shapes[nextIndex].positions);
    gBArr.set(shapes[nextIndex].groups);
    a.needsUpdate = b.needsUpdate = groupA.needsUpdate = groupB.needsUpdate = true;
    uniforms.uClusterB.value = nextIndex === clusterIndex ? 1 : 0;

    fromIndex = toIndex;
    toIndex = nextIndex;
    mixProgress = 0;
  }

  function layout() {
    const rect = container.getBoundingClientRect();
    const width = Math.max(1, rect.width);
    const height = Math.max(1, rect.height);
    narrow = width < 768;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.fov = narrow ? 58 : 38;
    camera.updateProjectionMatrix();
  }

  function apply(time: number) {
    const ease = mixProgress * mixProgress * (3 - 2 * mixProgress);
    uniforms.uMix.value = ease;
    uniforms.uTime.value = time;
    uniforms.uOpacity.value = shownVisibility * (narrow ? 0.58 : 0.85);
    uniforms.uHighlight.value = highlight;

    group.position.x = narrow ? 0 : posX;
    group.position.y = Math.sin(time * 0.25) * 0.14 - pointer.sy * 0.22;
    group.rotation.y = time * 0.04 + rotProgress * 0.6 + pointer.sx * 0.25;
    group.rotation.x = 0.18 + pointer.sy * 0.12;
    const s = narrow ? 0.8 : 1;
    group.scale.setScalar(s);
    renderer.render(scene, camera);
  }

  // ── Loop ──────────────────────────────────────────────────────────────────
  const timer = new Timer();
  timer.connect(document);
  let raf = 0;
  let running = false;
  let externalActive = true;

  function tick(timestamp: number) {
    raf = requestAnimationFrame(tick);
    timer.update(timestamp);
    const dt = Math.min(timer.getDelta(), 0.1);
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
      cancelAnimationFrame(raf);
      return;
    }
    apply(timer.getElapsed());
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
        uniforms.uClusterA.value = clamped === clusterIndex ? 1 : 0;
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
      timer.dispose();
      geometry.dispose();
      material.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
