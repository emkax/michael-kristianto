import { BufferAttribute, BufferGeometry, Vector3 } from "three";

// Stable sampling keeps the sculpture identical across hydration, resize and reload.
export function randomStream(seed: number) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

/**
 * portrait.bin is a texture-free, quantized triangle mesh. Each particle
 * samples a triangle by area, then interpolates its position and normal.
 * One mesh serves both density levels without downloading a point cache.
 */
export function sampleSculptures(buffer: ArrayBuffer, count: number) {
  const vertices = new DataView(buffer).getUint32(0, true);
  const positions = new Int16Array(buffer, 4, vertices * 3);
  const normals = new Int8Array(buffer, 4 + vertices * 6, vertices * 3);
  const faces = new DataView(buffer, 4 + vertices * 9);
  const index = (i: number) => faces.getUint16(i * 2, true) * 3;
  const areas = new Float64Array(faces.byteLength / 6);
  const a = new Vector3(), b = new Vector3(), c = new Vector3();
  let area = 0;
  for (let i = 0; i < areas.length; i++) {
    a.fromArray(positions, index(3 * i));
    b.fromArray(positions, index(3 * i + 1));
    c.fromArray(positions, index(3 * i + 2));
    area += b.sub(a).cross(c.sub(a)).length();
    areas[i] = area;
  }

  const random = randomStream(4407);
  const geometry = new BufferGeometry();
  const points = new Float32Array(count * 3);
  const directions = new Float32Array(count * 3);
  const seed = new Float32Array(count * 3);
  const knot = new Float32Array(count * 3);
  const tensor = new Float32Array(count * 3);
  const tau = 2 * Math.PI;
  for (let i = 0; i < count; i++) {
    const target = random() * area;
    let low = 0, high = areas.length - 1;
    while (low < high) {
      const mid = (low + high) >>> 1;
      if (areas[mid] < target) low = mid + 1;
      else high = mid;
    }
    const ia = index(low * 3), ib = index(low * 3 + 1), ic = index(low * 3 + 2);
    const s = Math.sqrt(random());
    const wa = 1 - s, wb = s * random(), wc = s - wb;
    const offset = i * 3;
    for (let d = 0; d < 3; d++) {
      points[offset + d] = (positions[ia + d] * wa + positions[ib + d] * wb + positions[ic + d] * wc) / 32767;
      directions[offset + d] = (normals[ia + d] * wa + normals[ib + d] * wb + normals[ic + d] * wc) / 127;
      seed[offset + d] = random();
    }

    // Interlaced strands wrapped around a trefoil.
    const t = random() * tau;
    const strand = Math.floor(random() * 96) / 96 * tau + t * 3;
    const radius = 0.17 + random() * 0.035 + 0.028 * Math.cos(8 * strand);
    const width = 0.55 + 0.237 * Math.cos(3 * t) + radius * Math.cos(strand);
    knot[offset] = width * Math.cos(2 * t);
    knot[offset + 1] = width * Math.sin(2 * t);
    knot[offset + 2] = 0.322 * Math.sin(3 * t) + radius * Math.sin(strand);

    // A tensor represented as a 7³ array of wireframe cells.
    const side = Math.floor(random() * 3);
    for (let d = 0; d < 3; d++) {
      const face = side === d ? 2 * random() - 1 : (random() < 0.5 ? -1 : 1);
      tensor[offset + d] = (Math.floor(random() * 7) - 3) * 0.185 + face * 0.055;
    }
  }
  geometry.setAttribute("position", new BufferAttribute(points, 3));
  geometry.setAttribute("normal", new BufferAttribute(directions, 3));
  geometry.setAttribute("aSeed", new BufferAttribute(seed, 3));
  geometry.setAttribute("aKnot", new BufferAttribute(knot, 3));
  geometry.setAttribute("aTensor", new BufferAttribute(tensor, 3));
  const mask = new BufferGeometry();
  mask.setAttribute("position", new BufferAttribute(positions, 3, true));
  mask.setAttribute("normal", new BufferAttribute(normals, 3, true));
  const indices = new Uint16Array(areas.length * 3);
  for (let i = 0; i < indices.length; i++) indices[i] = index(i) / 3;
  mask.setIndex(new BufferAttribute(indices, 1));
  return { geometry, mask };
}
