import { AdditiveBlending, BufferAttribute, BufferGeometry, Points, ShaderMaterial } from "three";
import { randomStream } from "./samples";

/** End the sequence with a thin disk that unwinds as the footer approaches. */
export function orbit() {
  const seed = randomStream(720);
  const geometry = new BufferGeometry();
  const points = Float32Array.from({ length: 52000 * 3 }, seed);
  geometry.setAttribute("position", new BufferAttribute(points, 3));
  const time = { value: 0 }, scroll = { value: 0 }, size = { value: 1 };
  const material = new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending,
    uniforms: { uTime: time, uProgress: scroll, uSize: size },
    vertexShader: /* glsl */ `
      uniform float uTime, uProgress, uSize;
      varying vec3 vColor;
      void main() {
        float s = position.x;
        float angle = 6.283 * position.y + uTime * (.28 + .3 * s);
        float strand = 6.283 * floor(position.z * 36.) / 36.;
        float wave = strand + angle * 4. + uTime * .26;
        float radius = 2.05 + s * s * (.3 + .26 * sin(wave)) + .08 * sin(angle * 3. + uTime * .48);
        float debris = smoothstep(.94,1.,s);
        radius += debris * 1.35 + uProgress * s * .27;
        float y = .22 * sin(angle * 2. + .5 * uTime) + .19 * s * cos(wave) + debris * sin(angle * 9. + strand);
        vec3 p = vec3(radius * cos(angle), y, radius * sin(angle));
        vec4 mv = modelViewMatrix * vec4(p,1.);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = max(1., uSize * (1.25 + 2.25 * pow(position.z,8.)) * 6.35 / -mv.z);
        vec3 color = mix(vec3(.91,.76,1.),vec3(.42,.075,1.),smoothstep(0.,.38,s));
        vColor = color * (.11 + .12 * s + .28 * pow(position.z,4.)) * (.7 + .3 * sin(2. * angle + uTime));
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vColor;
      void main() {
        gl_FragColor = vec4(vColor * (1. - smoothstep(.0,.5,length(gl_PointCoord - .5))),1.);
      }
    `,
  });
  const cloud = new Points(geometry, material);
  cloud.frustumCulled = false;
  return {
    cloud,
    update(t: number, p: number, pixels: number) {
      time.value = t;
      scroll.value = p;
      size.value = pixels / 320;
      cloud.rotation.set(.32 + p * .11, .1, 0);
    },
  };
}
