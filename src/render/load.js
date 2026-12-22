// Loading: gzipped binaries, meshes with their baked light, flow fields.
import * as THREE from 'three';

// the data files' own version, so a browser never mixes last week's meshes with this week's code
const V = document.querySelector('meta[name=data-version]')?.content,
  get = (url) => fetch(V ? `${url}?v=${V}` : url);

export async function gunzip(url) {
  const r = await get(url);
  if (!r.ok) throw new Error(url + ' ' + r.status);
  return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}
export const json = async (url) => {
  const r = await get(url);
  if (!r.ok) throw new Error(url + ' ' + r.status);
  return r.json();
};

export async function texture(url, { srgb = false, repeat = true, aniso = 8, mip = true } = {}) {
  const b = await createImageBitmap(await (await get(url)).blob(), {
    imageOrientation: 'flipY',
    premultiplyAlpha: 'none',
    colorSpaceConversion: 'none',
  });
  const t = new THREE.Texture(b);
  t.flipY = false;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = t.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.generateMipmaps = mip;
  t.minFilter = mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
  t.anisotropy = aniso;
  t.needsUpdate = true;
  return t;
}

/** The sky as light: a small equirectangular HDR image with a blurred mip chain. */
export async function environment(url) {
  const b = await createImageBitmap(await (await get(url)).blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  const c = Object.assign(document.createElement('canvas'), { width: b.width, height: b.height }),
    x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(b, 0, 0);
  const d = x.getImageData(0, 0, b.width, b.height).data,
    w = b.width,
    h = b.height,
    o = new Uint16Array(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let i = 0; i < w; i++) {
      const s = (y * w + i) * 4,
        t = ((h - 1 - y) * w + i) * 4;
      for (let k = 0; k < 3; k++) o[t + k] = THREE.DataUtils.toHalfFloat(Math.pow(d[s + k] / 255, 4) * 60);
      o[t + 3] = 15360;
    }
  const t = new THREE.DataTexture(o, w, h, THREE.RGBAFormat, THREE.HalfFloatType);
  t.wrapS = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

/** One station's steel and ground. Returns [{name, geometry, draws, position, scale, origin}]. */
export async function station(base, kind) {
  const [buf, J] = await Promise.all([gunzip(`${base}${kind}.bin.gz`), json(`${base}${kind}.json`)]);
  return J.groups.map((g) => {
    const geo = new THREE.BufferGeometry(),
      n = g.n;
    geo.setIndex(new THREE.BufferAttribute(new Uint32Array(buf, g.index[0], g.index[1]), 1));
    geo.setAttribute('position', new THREE.BufferAttribute(new Uint16Array(buf, g.pos, n * 4), 4, true));
    geo.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(buf, g.nor, n * 4), 4, true));
    geo.setAttribute('uv', new THREE.BufferAttribute(new Uint16Array(buf, g.uv, n * 2), 2, true));
    if (g.lm !== undefined) geo.setAttribute('lm', new THREE.BufferAttribute(new Uint16Array(buf, g.lm, n * 2), 2, true));
    for (const k of ['day', 'aux'])
      if (g[k] !== undefined) geo.setAttribute(k, new THREE.BufferAttribute(new Uint8Array(buf, g[k], n * 4), 4, true));
    g.draws.forEach(([, s, c], i) => geo.addGroup(s, c, i));
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0.5, 0.5, 0.5), 1);
    return {
      name: g.name,
      geometry: geo,
      materials: g.draws.map((d) => d[0]),
      lo: g.lo,
      size: g.hi.map((v, i) => Math.max(v - g.lo[i], 1e-6)),
      origin: g.origin,
      uvw: g.uvw,
    };
  });
}

export async function field(base, kind) {
  const [buf, J] = await Promise.all([gunzip(`${base}field_${kind}.bin.gz`), json(`${base}field_${kind}.json`)]);
  const n = J.w * J.h * 4;
  const mk = (a, type, filter) => {
    const t = new THREE.DataTexture(a, J.w, J.h, THREE.RGBAFormat, type);
    t.minFilter = t.magFilter = filter;
    if (type === THREE.ByteType) t.internalFormat = 'RGBA8_SNORM';
    t.needsUpdate = true;
    return t;
  };
  const M = new Uint8Array(buf, 2 * n, n);
  return {
    ...J,
    A: mk(new Int8Array(buf, 0, n), THREE.ByteType, THREE.LinearFilter),
    B: mk(new Int8Array(buf, n, n), THREE.ByteType, THREE.LinearFilter),
    M: mk(M, THREE.UnsignedByteType, THREE.LinearFilter),
    R: mk(M, THREE.UnsignedByteType, THREE.NearestFilter),
    meta: M,
  };
}
