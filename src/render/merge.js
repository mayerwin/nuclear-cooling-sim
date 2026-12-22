import * as THREE from 'three';
/** Merges indexed geometries that share the same attributes. */
export function mergeGeometries(list) {
  const out = new THREE.BufferGeometry(),
    idx = [];
  let base = 0;
  const keys = Object.keys(list[0].attributes).filter((k) => list.every((g) => g.attributes[k]));
  for (const g of list) {
    for (const i of g.index.array) idx.push(i + base);
    base += g.attributes.position.count;
  }
  for (const k of keys) {
    const s = list[0].attributes[k].itemSize,
      a = new Float32Array(base * s);
    let o = 0;
    for (const g of list) {
      a.set(g.attributes[k].array, o);
      o += g.attributes[k].array.length;
    }
    out.setAttribute(k, new THREE.BufferAttribute(a, s));
  }
  out.setIndex(base > 65535 ? new THREE.BufferAttribute(new Uint32Array(idx), 1) : idx);
  return out;
}
