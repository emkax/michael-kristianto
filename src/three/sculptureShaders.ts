export const sculptureVertex = /* glsl */ `
attribute vec3 aSeed;
attribute vec3 aKnot;
attribute vec3 aTensor;
uniform float uTime, uScale, uScroll, uPulse, uMorph;
uniform vec3 uFrom, uTo;
uniform vec2 uMouse;
uniform float uAspect;
varying vec3 vColor;

mat2 turn(float a) {
  float c = cos(a), s = sin(a);
  return mat2(c, s, -s, c);
}
void main() {
  float t = uTime;
  float m = smoothstep(0., 1., uMorph * 1.42 - aSeed.z * .42);
  vec3 shape = mix(uFrom, uTo, m);
  float flight = 4. * m * (1. - m);
  vec3 p = position;
  vec3 n = normal;
  p.xz = turn(.98) * p.xz;
  n.xz = turn(.98) * n.xz;
  p.xy = turn(-.12) * p.xy;
  n.xy = turn(-.12) * n.xy;
  p.y -= .045;

  // Break up the back of the head and the neck into flowing filaments.
  float end = 1. - smoothstep(-.96, -.43, p.y);
  float rear = smoothstep(-.23, .68, p.x + .10 * sin(p.y * 9. + p.z * 4.));
  float dispersion = max(end, rear);
  float scatter = pow(aSeed.x, 5.) * (dispersion * 1.04 + .01);
  float row = floor((p.y + 1.) * 84.);
  float stream = .45 + .55 * sin(row * 48.23 + .3 * t);
  float noise = sin(9. * p.y + 2. * p.z + t * .65);
  p.x += scatter * (.45 + .95 * stream + .29 * noise);
  p.y += scatter * (.45 * sin(p.x * 4. + p.y * 6. + t * .7) + .48 * (aSeed.z - .5));
  p.z += scatter * (aSeed.y - .5);
  p += (aSeed - .5) * (.003 + .043 * dispersion * dispersion);

  vec3 knot = aKnot;
  knot.xy = turn(.45 + t * .12) * knot.xy;
  knot.yz = turn(.58 + .32 * sin(t * .45)) * knot.yz;
  vec3 cube = aTensor;
  vec3 cell = floor(cube / .185 + .5);
  float signal = pow(.5 + .5 * cos(.82 * (cell.x + cell.y + cell.z) - t * 2.), 6.);
  cube *= 1. + .11 * signal;
  cube.xz = turn(.62 + t * .25) * cube.xz;
  cube.yz = turn(.45) * cube.yz;
  vec3 q = p * shape.x + knot * shape.y + cube * shape.z;
  q += (aSeed - .5) * (flight * 1.25 + 2.7 * uScroll * uScroll);
  q.xy = turn(flight * (.6 + aSeed.y)) * q.xy;
  vec4 mv = modelViewMatrix * vec4(q, 1.);
  vec4 clip = projectionMatrix * mv;
  vec2 delta = clip.xy / clip.w - uMouse;
  delta.x *= uAspect;
  float distanceToMouse = length(delta);
  float push = exp(-distanceToMouse * distanceToMouse * 22.);
  float wave = exp(-pow(abs(distanceToMouse - uPulse) * 8., 2.)) * max(0., 1. - uPulse * .58);
  mv.xy += delta / max(.001, distanceToMouse) * (.026 * push + .11 * wave) * (.5 + aSeed.x);
  gl_Position = projectionMatrix * mv;

  vec3 N = normalize(normalMatrix * n);
  vec3 V = normalize(-mv.xyz);
  float facing = dot(N, V);
  float key = max(0., dot(N, normalize(vec3(-.68, .86, .4))));
  float rim = pow(max(0., 1. - abs(facing)), 3.);
  float highlight = pow(key, 1.55) * 1.42 + .14 + rim * .26;
  float front = smoothstep(-.12, .12, facing);
  highlight *= (.03 + .97 * front) * (.26 + .74 * max(0.,facing));
  float lavender = smoothstep(-.49, .64, p.x + .23 * noise + .26 * end);
  vec3 white = vec3(.85, .82, 1.);
  vec3 violet = vec3(.53, .22, 1.);
  vec3 color = mix(white, violet, lavender) * highlight;
  color += violet * rear * (.1 + .56 * rim + .23 * max(0., N.x)) * (.2 + .8 * front);
  color += vec3(.48, .145, .93) * scatter * (.5 + stream);
  color *= 1. - .96 * end;
  color *= 1. - smoothstep(.92, 1.84, p.x);
  vec3 material = mix(violet, white, smoothstep(-.4,.67,q.z));
  float edgeCell = step(2.5, max(abs(cell.x), max(abs(cell.y), abs(cell.z))));
  float brightness = (.03 + .36 * edgeCell + signal * .5) * smoothstep(-.35,.63,q.z);
  vec3 field = material * mix(.09 + .46 * smoothstep(-.5,.58,q.z),brightness,shape.z);
  color = color * shape.x + field * (1. - shape.x);
  color += (.13 * push + .54 * wave + .12 * flight) * violet;
  float glint = pow(aSeed.y, 10.);
  vColor = color * (.24 + aSeed.y * .8 + glint * .5) * (1. - uScroll);
  float size = 1.56 + glint * 1.14 + .33 * wave;
  gl_PointSize = max(1., size * uScale * 4.6 / -mv.z);
}
`;

export const sculptureFragment = /* glsl */ `
varying vec3 vColor;
void main() {
  vec2 p = gl_PointCoord - .5;
  float d = dot(p,p);
  gl_FragColor = vec4(vColor * (1. - smoothstep(.015, .25, d)), 1.);
}
`;

export const starsVertex = /* glsl */ `
attribute float aSize;
uniform float uTime, uScale;
varying float vLight;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = max(1., aSize * uScale * 4.6 / -mv.z);
  vLight = (.67 + .33 * sin(uTime * 1.45 + position.x * 30. + position.z * 7.)) *
    min(1., aSize * .26) * (1. - smoothstep(1.15, 2.7, abs(position.x)));
}
`;

export const starsFragment = /* glsl */ `
varying float vLight;
void main() {
  vec2 q = gl_PointCoord - .5;
  float d = length(q);
  vec3 core = vec3(1.,.91,1.) * (1. - smoothstep(.025,.125,d));
  vec3 halo = vec3(.42,.12,1.) * (1. - smoothstep(.0,.5,d));
  gl_FragColor = vec4((core + halo * halo) * vLight, 1.);
}
`;

export const shellVertex = /* glsl */ `
varying vec3 vN, vP, vView;
void main() {
  vec3 p = position;
  float a = .98, b = -.12;
  mat2 xz = mat2(cos(a), sin(a), -sin(a), cos(a));
  mat2 xy = mat2(cos(b), sin(b), -sin(b), cos(b));
  p.xz = xz * p.xz;
  p.xy = xy * p.xy;
  p.y -= .045;
  vec3 n = normal;
  n.xz = xz * n.xz;
  n.xy = xy * n.xy;
  vN = normalMatrix * n;
  vP = p;
  vec4 mv = modelViewMatrix * vec4(p, 1.);
  vView = -mv.xyz;
  mv.z -= .033;
  gl_Position = projectionMatrix * mv;
}
`;

export const shellFragment = /* glsl */ `
varying vec3 vN, vP, vView;
uniform float uTime, uReveal;
void main() {
  // Stochastic dissolve lets the depth mask release the rear particles
  // gradually when a morph or a scroll starts.
  float grain = fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(.06711,.005837))));
  if (grain > uReveal) discard;
  vec3 N = normalize(vN);
  vec3 V = normalize(vView);
  float key = max(0., dot(N, normalize(vec3(-.68, .86, .4))));
  float edge = pow(max(0., 1. - dot(N,V)), 3.);
  float shine = pow(max(0., dot(N, normalize(V + vec3(-1.,1.25,.65)))), 10.);
  float bands = .5 + .5 * cos(520. * vP.y + vP.z * 21. + uTime * 2.);
  float fade = (1. - smoothstep(-.15,.51,vP.x)) * smoothstep(-.8,-.33,vP.y);
  vec3 base = mix(vec3(.78,.77,1.), vec3(.35,.12,1.), smoothstep(-.53,.33,vP.x));
  vec3 light = base * (key * key * .52 + shine * .16 + edge * .4 + .032);
  gl_FragColor = vec4(light * (.68 + .32 * bands) * fade, 1.);
}
`;
