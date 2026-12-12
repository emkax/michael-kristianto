import {
  AdditiveBlending, BufferAttribute, BufferGeometry, Group, LineBasicMaterial, LineSegments,
  MathUtils, Mesh, PerspectiveCamera, Points, Scene, ShaderMaterial, Vector2, Vector3, WebGLRenderer,
} from "three";
import { randomStream, sampleSculptures } from "./samples";
import { shellVertex, shellFragment, sculptureFragment, sculptureVertex, starsFragment, starsVertex } from "./sculptureShaders";

/** A loose, connected shell. Its slower rotation gives the portrait depth. */
function constellations() {
  const random = randomStream(207);
  const points: number[] = [], sizes: number[] = [], edges: number[] = [];
  const nodes: Vector3[] = [];
  for (let i = 0; i < 320; i++) {
    const angle = random() * 2 * Math.PI;
    const r = .52 + random() ** 2 * 1.13;
    const node = new Vector3(r * Math.cos(angle) + .23, r * Math.sin(angle) * .82, (random() - .6) * 1.6);
    if (node.x < -.20 && r < .89) continue;
    points.push(node.x, node.y, node.z);
    sizes.push(4 + random() ** 5 * 21);
    for (const other of nodes) {
      if (other.distanceToSquared(node) < .087) edges.push(node.x, node.y, node.z, other.x, other.y, other.z);
    }
    nodes.push(node);
  }
  for (let i = 0; i < 2400; i++) {
    points.push((random() - .5) * 5.5, (random() - .5) * 3.5, (random() - .5) * 3.2);
    sizes.push(1 + random() ** 6 * 5);
  }
  const dust = new BufferGeometry(), lines = new BufferGeometry();
  dust.setAttribute("position", new BufferAttribute(new Float32Array(points), 3));
  dust.setAttribute("aSize", new BufferAttribute(new Float32Array(sizes), 1));
  lines.setAttribute("position", new BufferAttribute(new Float32Array(edges), 3));
  return { dust, lines };
}

export function mountSculpture(
  host: HTMLElement, data: ArrayBuffer,
  { low, interactive, full }: { low: boolean; interactive: boolean; full: boolean },
) {
  const count = low ? 82000 : 195000;
  const { geometry, mask } = sampleSculptures(data, count);
  const renderer = new WebGLRenderer({ alpha: true, antialias: false, powerPreference: "low-power" });
  const scene = new Scene();
  renderer.setClearColor(0x050507, 1);
  const camera = new PerspectiveCamera(30, 1, .1, 20);
  camera.position.z = 4.6;
  const canvas = renderer.domElement;
  host.appendChild(canvas);
  const time = { value: 0 }, scale = { value: 1 };
  const uniforms = {
    uTime: time, uScale: scale, uScroll: { value: 0 }, uPulse: { value: 2 },
    uFrom: { value: new Vector3(1, 0, 0) }, uTo: { value: new Vector3(1, 0, 0) },
    uMorph: { value: 1 }, uMouse: { value: new Vector2(10, 10) }, uAspect: { value: 1 },
  };
  const additive = { transparent: true, depthWrite: false, blending: AdditiveBlending };
  const material = new ShaderMaterial({ ...additive, vertexShader: sculptureVertex, fragmentShader: sculptureFragment, uniforms });
  const subject = new Points(geometry, material);
  subject.frustumCulled = false;
  scene.add(subject);
  const reveal = { value: 1 };
  const depth = new ShaderMaterial({
    vertexShader: shellVertex, fragmentShader: shellFragment, uniforms: { uTime: time, uReveal: reveal },
  });
  const occluder = new Mesh(mask, depth);
  subject.add(occluder);

  const { dust, lines } = constellations();
  const stars = new ShaderMaterial({
    ...additive, vertexShader: starsVertex, fragmentShader: starsFragment,
    uniforms: { uTime: time, uScale: scale },
  });
  const threads = new LineBasicMaterial({ ...additive, color: 0x9364fc, opacity: .22 });
  const shell = new Group();
  shell.add(new LineSegments(lines, threads), new Points(dust, stars));
  scene.add(shell);

  let width = 1, height = 1, density = 1;
  function resize() {
    width = Math.max(host.clientWidth, 1);
    height = Math.max(host.clientHeight, 1);
    const dpr = Math.min(window.devicePixelRatio, low ? 1.35 : 1.75, Math.sqrt(2400000 / (width * height)));
    renderer.setPixelRatio(dpr);
    renderer.setSize(width, height, false);
    camera.aspect = uniforms.uAspect.value = width / height;
    camera.fov = MathUtils.radToDeg(2 * Math.atan(Math.max(2.39, 1.84 / camera.aspect) / 9.2));
    camera.updateProjectionMatrix();
    scale.value = dpr * MathUtils.clamp(Math.min(height / 840, width / 660), .52, 1.4) * (low ? 1.45 : 1) / Math.sqrt(density);
  }
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  resize();

  const pointer = new Vector2();
  let offset = 0, tilt = 0, dragging = false, lastX = 0, lastY = 0;
  const events = new AbortController();
  const { signal } = events;
  if (interactive && full) {
    const track = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const x = 2 * (event.clientX - rect.left) / width - 1;
      const y = 1 - 2 * (event.clientY - rect.top) / height;
      pointer.set(MathUtils.clamp(x, -1, 1), MathUtils.clamp(y, -1, 1));
      uniforms.uMouse.value.set(x, y);
      if (dragging) {
        offset = MathUtils.clamp(offset + (event.clientX - lastX) * .009, -Math.PI, Math.PI);
        tilt = MathUtils.clamp(tilt + (event.clientY - lastY) * .005, -.8, .8);
      }
      lastX = event.clientX;
      lastY = event.clientY;
    };
    host.closest<HTMLElement>("[data-hero]")?.addEventListener("pointermove", track, { signal, passive: true });
    canvas.addEventListener("pointerdown", (event) => {
      track(event);
      dragging = true;
      canvas.setPointerCapture(event.pointerId);
      uniforms.uPulse.value = 0;
    }, { signal });
    canvas.addEventListener("lostpointercapture", () => { dragging = false; }, { signal });
    host.closest("[data-hero]")?.addEventListener("pointerleave", () => {
      pointer.set(0, 0);
      uniforms.uMouse.value.set(10, 10);
    }, { signal });
  }

  let frame = 0, last = 0, visible = false;
  let samples = 0, slow = 0;
  function render(now: number) {
    const dt = Math.min((now - last) / 1000, .06);
    last = now;
    // Reduce vertex work on software and low-power renderers. Sample after
    // shader compilation and compensate the point diameter for lost density.
    if (samples++ < 48 && dt > .033) slow++;
    if (samples === 48 && slow > 28) {
      density = .58;
      geometry.setDrawRange(0, Math.floor(count * density));
      resize();
    }
    time.value += dt * (full ? 1 : .45);
    uniforms.uMorph.value = Math.min(1, uniforms.uMorph.value + dt / 1.25);
    uniforms.uPulse.value = Math.min(2, uniforms.uPulse.value + dt * 1.45);
    const scroll = full ? MathUtils.clamp(-host.getBoundingClientRect().top / height, 0, 1) : 0;
    uniforms.uScroll.value = scroll;
    const { uFrom, uTo, uMorph } = uniforms;
    const portrait = MathUtils.lerp(uFrom.value.x, uTo.value.x, uMorph.value);
    reveal.value = MathUtils.smoothstep(portrait, .6, 1) * (1 - MathUtils.smoothstep(scroll, 0, .34));
    occluder.visible = reveal.value > 0;
    if (!dragging) {
      offset = MathUtils.damp(offset, 0, 1.35, dt);
      tilt = MathUtils.damp(tilt, 0, 1.8, dt);
    }
    const yaw = Math.sin(time.value * .48) * .075 + pointer.x * .24 + offset + scroll * 1.8;
    subject.rotation.y = MathUtils.damp(subject.rotation.y, yaw, 8, dt);
    subject.rotation.x = MathUtils.damp(subject.rotation.x, tilt - pointer.y * .14 - .06, 6, dt);
    subject.position.y = Math.sin(time.value * .72) * .023 - scroll * .46;
    subject.scale.setScalar(1 + scroll * .55);
    shell.rotation.y = subject.rotation.y * .42 + Math.sin(time.value * .21) * .22;
    shell.rotation.x = subject.rotation.x * .52;
    shell.rotation.z = time.value * .021;
    renderer.render(scene, camera);
    frame = requestAnimationFrame(render);
  }
  function sync() {
    cancelAnimationFrame(frame);
    if (visible && !document.hidden && !renderer.getContext().isContextLost()) {
      last = performance.now();
      frame = requestAnimationFrame(render);
    }
  }
  const visibility = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  });
  visibility.observe(host);
  document.addEventListener("visibilitychange", sync, { signal });
  canvas.addEventListener("webglcontextlost", sync, { signal });
  canvas.addEventListener("webglcontextrestored", sync, { signal });
  renderer.render(scene, camera);
  return {
    select(index: number) {
      const { uMorph, uFrom, uTo } = uniforms;
      uFrom.value.lerp(uTo.value, MathUtils.smoothstep(uMorph.value, 0, 1));
      uTo.value.set(0, 0, 0).setComponent(index, 1);
      uMorph.value = 0;
    },
    dispose() {
      events.abort();
      observer.disconnect();
      visibility.disconnect();
      cancelAnimationFrame(frame);
      for (const resource of [dust, mask, depth, geometry, lines, material, stars, threads, renderer]) resource.dispose();
      canvas.remove();
    },
  };
}
