import {
  BoxGeometry, Group, InstancedMesh, MathUtils, Matrix4, Mesh, Points, MeshBasicMaterial, Object3D,
  PerspectiveCamera, Scene, ShaderMaterial, SphereGeometry, TorusGeometry, TorusKnotGeometry,
  type BufferGeometry, type Material, type WebGLRenderer,
} from "three";
import { orbit } from "./orbit";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

// Reflect a procedural studio into the bevels. No HDR fetch or post-processing pass.
function alloy(tint: number) {
  return new ShaderMaterial({
    uniforms: { uTint: { value: tint } },
    vertexShader: /* glsl */ `
      varying vec3 vN, vP;
      void main() {
        vec3 p = position;
        vec3 n = normal;
        #ifdef USE_INSTANCING
          p = (instanceMatrix * vec4(p, 1.)).xyz;
          n = mat3(instanceMatrix) * n;
        #endif
        vec4 mv = modelViewMatrix * vec4(p, 1.);
        vP = mv.xyz;
        vN = normalMatrix * n;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vN, vP;
      uniform float uTint;
      void main() {
        vec3 N = normalize(vN), V = normalize(-vP);
        vec3 r = reflect(-V,N);
        float rim = pow(1. - max(0., dot(N,V)), 3.);
        float u = r.x + r.y * .48 - .28 * r.z;
        float v = r.y - r.x * .36 + .12 * r.z;
        float panel = smoothstep(.19,.27,u) * (1.-smoothstep(.31,.8,u));
        float strip = 1. - smoothstep(.0,.043,abs(v-.66));
        float band = smoothstep(.12,.34,v) * (1.-smoothstep(.34,.48,v));
        vec3 silver = vec3(.90,.87,1.);
        vec3 purple = vec3(.45,.14,1.);
        vec3 body = mix(vec3(.038,.036,.059),vec3(.21,.065,.47),uTint);
        vec3 col = body + silver * (.07 + .13 * u + .085 * v);
        col += silver * (panel * .92 + strip * .85 + band * .31);
        col += purple * (.8 * smoothstep(.1,.92,-v) + .37 * smoothstep(.65,1.,-u));
        col += mix(purple,silver,smoothstep(-.6,.85,N.y)) * rim;
        gl_FragColor = vec4(col,1.);
      }
    `,
  });
}

type Animation = (t: number, progress: number, pixels: number) => void;

// The headers share one camera, one context and a small set of materials.
// Each assembly is built on its first approach to the viewport.
function assemble(id: string, metal: Material, violet: Material, glow: Material) {
  const group = new Group();
  const add = (geometry: BufferGeometry, material: Material = metal) => {
    const mesh = new Mesh(geometry, material);
    group.add(mesh);
    return mesh;
  };
  const instances = (geometry: BufferGeometry, material: Material, count: number, place: (i: number, o: Object3D) => void) => {
    const mesh = new InstancedMesh(geometry, material, count);
    const dummy = new Object3D();
    for (let i = 0; i < count; i++) {
      place(i, dummy);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    group.add(mesh);
    return mesh;
  };
  const ring = (radius: number, thickness: number, material = metal) =>
    add(new TorusGeometry(radius, thickness, 16, 120), material);
  const bead = (radius: number, material = violet) => add(new SphereGeometry(radius, 48, 32), material);
  const box = (x: number, y: number, z: number) => new RoundedBoxGeometry(x, y, z, 2, .055);
  let animate: Animation;
  switch (id) {
    case "work": {
      // An exploded compute module with a pin grid, interposer and processor.
      const layers = [add(box(1.76,.14,1.76)), add(box(1.58,.054,1.58), glow),
        add(box(1.68,.12,1.68), violet), add(box(1.35,.035,1.35), glow), add(box(1.44,.18,1.44))];
      const contacts = instances(new BoxGeometry(.04,.23,.04), glow, 64, (i, o) => {
        const p = (i % 16 - 7.5) * .103;
        const side = i < 32 ? .82 : -.82;
        o.position.set(i % 32 < 16 ? side : p, 0, i % 32 < 16 ? p : side);
      });
      const die = instances(box(.245,.05,.245), violet, 16, (i, o) => {
        o.position.set((i % 4 - 1.5) * .29, 0, (Math.floor(i / 4) - 1.5) * .29);
      });
      animate = (t, p) => {
        const space = .21 + .026 * Math.sin(t * 1.4) + .065 * Math.abs(p);
        layers.forEach((m, i) => { m.position.y = (i - 2) * space; });
        die.position.y = space * 2 + .12;
        contacts.position.y = -space;
        group.rotation.set(.44 + .08 * Math.sin(t * .6), .7 + t * .19 + .46 * p, -.14);
      };
      break;
    }
    case "about": {
      add(new TorusKnotGeometry(.71, .21, 240, 32, 2, 3));
      const track = ring(1.38, .009, glow);
      const satellite = bead(.092);
      animate = (t, p) => {
        group.rotation.set(t * .18, .45 + .36 * p, t * .23);
        track.rotation.x = 1.2;
        satellite.position.set(1.38 * Math.cos(t), 1.38 * Math.sin(t), 0).applyEuler(track.rotation);
      };
      break;
    }
    case "expertise": {
      const cells = instances(box(.36,.36,.36), metal, 64, (i, o) =>
        o.position.set(i % 4 - 1.5, Math.floor(i / 4) % 4 - 1.5, Math.floor(i / 16) - 1.5));
      const transform = new Matrix4();
      animate = (t, p) => {
        for (let i = 0; i < cells.count; i++) {
          const x = i % 4 - 1.5, y = Math.floor(i / 4) % 4 - 1.5, z = Math.floor(i / 16) - 1.5;
          const spacing = .44 + .07 * Math.sin(t * 1.3 + y) + .08 * Math.abs(p);
          transform.makeTranslation(x * spacing, y * spacing, z * spacing);
          cells.setMatrixAt(i, transform);
        }
        cells.instanceMatrix.needsUpdate = true;
        group.rotation.set(.54, t * .23 + .5 + p * .6, -.12);
      };
      break;
    }
    case "experience": {
      const chain = instances(box(.105,.14,1.28), metal, 24, (i, o) => {
        o.rotation.x = i * .24;
        o.position.x = (i - 11.5) * .125;
      });
      for (const sign of [-1,1]) {
        instances(new SphereGeometry(.088,12,10), violet, 24, (i,o) => {
          o.position.set((i - 11.5) * .125, -sign * .68 * Math.sin(i * .24), sign * .68 * Math.cos(i * .24));
        });
      }
      animate = (t, p) => {
        group.rotation.set(t * .53 + p, .35, .32);
        chain.scale.z = 1 + .03 * Math.sin(t * 2);
      };
      break;
    }
    case "journey": {
      const steps = instances(box(.7,.085,.2), metal, 32, (i, o) => {
        const angle = i * .25;
        o.position.set(.71 * Math.cos(angle), (i - 15.5) * .058, .71 * Math.sin(angle));
        o.rotation.y = -angle;
      });
      animate = (t, p) => {
        group.rotation.set(.31, t * .52 + p, -.28);
        steps.scale.y = 1 + .06 * Math.sin(t * 2);
      };
      break;
    }
    case "contact": {
      const { cloud, update } = orbit();
      group.add(cloud);
      animate = update;
      break;
    }
    default: {
      const rings = Array.from({ length: 6 }, (_, i) => ring(.55 + i * .155, .061, i % 2 ? metal : violet));
      bead(.33);
      animate = (t, p) => {
        rings.forEach((m, i) => m.rotation.set(t * .35 + .28 * i, i * .37 + p * .8, t * .15));
        group.rotation.z = t * .23;
      };
    }
  }
  return { group, animate };
}

export function chapterArtifacts(renderer: WebGLRenderer, animate: boolean) {
  const metal = alloy(0), violet = alloy(.88), glow = new MeshBasicMaterial({ color: 0xcab6ff });
  const camera = new PerspectiveCamera(30, 1, .1, 40);
  camera.position.z = 6.35;
  const scene = new Scene();
  const slots = Array.from(document.querySelectorAll<HTMLElement>("[data-artifact]"), (element) => ({
    element, object: null as ReturnType<typeof assemble> | null,
  }));
  const size = renderer.domElement;
  const active = new Set<HTMLElement>();
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      const slot = entry.target as HTMLElement;
      if (entry.isIntersecting) active.add(slot);
      else active.delete(slot);
    }
  }, { rootMargin: "250px" });
  for (const slot of slots) observer.observe(slot.element);

  return {
    draw(t: number, x: number, y: number) {
      if (active.size === 0 && animate) return;
      const width = size.clientWidth, height = size.clientHeight;
      renderer.autoClear = false;
      renderer.setScissorTest(true);
      for (const slot of slots) {
        if (animate && !active.has(slot.element)) continue;
        const rect = slot.element.getBoundingClientRect();
        if (rect.width < 1 || rect.bottom < 0 || rect.top > height) continue;
        slot.object ??= assemble(slot.element.dataset.artifact ?? "", metal, violet, glow);
        const { group } = slot.object;
        const p = animate ? MathUtils.clamp((rect.top + rect.height / 2) / height - .5, -.75, .75) * 2 : 0;
        const portal = slot.element.dataset.artifact === "contact";
        group.rotation.set(0, 0, 0);
        slot.object.animate(t, p, rect.height * renderer.getPixelRatio());
        group.rotation.y += x * (portal ? .06 : .35);
        group.rotation.x += y * (portal ? .07 : .22);
        group.scale.setScalar(1 - .18 * Math.abs(p));
        scene.add(group);
        camera.aspect = rect.width / rect.height;
        camera.updateProjectionMatrix();
        renderer.setScissor(rect.left, height - rect.bottom, rect.width, rect.height);
        renderer.setViewport(rect.left, height - rect.bottom, rect.width, rect.height);
        renderer.clearDepth();
        renderer.render(scene, camera);
        scene.remove(group);
      }
      renderer.setScissorTest(false);
      renderer.setViewport(0, 0, width, height);
      renderer.autoClear = true;
    },
    dispose() {
      observer.disconnect();
      for (const { object } of slots) object?.group.traverse((mesh) => {
        if (mesh instanceof Mesh) mesh.geometry.dispose();
        if (mesh instanceof Points) {
          mesh.geometry.dispose();
          mesh.material.dispose();
        }
        if (mesh instanceof InstancedMesh) mesh.dispose();
      });
      metal.dispose();
      violet.dispose();
      glow.dispose();
    },
  };
}
