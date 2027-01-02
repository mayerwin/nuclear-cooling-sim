// The cameras. One picture when the two stations are seen whole, two halves when
// they are seen close: the halves start as the exact halves of the whole, so the
// picture parts instead of cutting.
import * as THREE from 'three';

// what each view frames, in metres on the cut: from the sea outwards, and up
export const VIEWS = {
  station: { name: 'Whole station', box: [-4, 104, -34, 64], wide: [-111, 111, -36, 64], tall: [8, 98, -19, 61], pitch: 0.055 },
  reactor: { name: 'Reactor', box: [51, 93, -7, 41], pitch: 0.05 },
  core: { name: 'Core', box: [61, 91, -5, 27], pitch: 0.04 },
  power: { name: 'Turbine hall', box: [12, 50, -17, 27], pitch: 0.07 },
  backup: { name: 'Backup power', box: [15, 48, -17, 11], pitch: 0.06 },
  roof: { name: 'Roof', box: [46, 96, 26, 66], pitch: 0.02 },
  passive: { box: [57, 97, 0, 64], pitch: 0.03 },
  drop: { box: [62, 98, 0, 33], pitch: 0.03, close: [17.5, 11] }, // goes with this.track
  needs: { box: [26, 93, -10, 15], pitch: 0.06 },
  steamline: { box: [30, 82, -4, 41], pitch: 0.05 },
  line: { box: [-7, 55, -12, 44], pitch: 0.05 }, // the wires over the bay, and the engines that start when they are gone
  engine: { box: [34, 60, 6, 28], pitch: 0.05 }, // the pump on the boiler's own steam, and the boiler it fills
  hose: { box: [79, 107, -7, 14], pitch: 0.06 },
  spend: { box: [42, 93, -7, 36], pitch: 0.05 }, // the spare water, the pump and the boiler that lives on it
  floor: { box: [60, 95, -8, 14], pitch: 0.07 }, // the drain in the floor, and the pump that drinks from it
  blast: { box: [22, 112, -18, 100], wide: [-140, 140, -34, 104], pitch: 0.03 },
  site: { name: 'From the air', box: [-6, 104, -30, 76], wide: [-120, 120, -40, 76], yaw: -0.52, pitch: 0.42 },
};
const FOV = 26,
  T = Math.tan((FOV * Math.PI) / 360),
  D = 4000;
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (s, k, to, w, dt) => {
  if (w === Infinity) {
    s[k] = to;
    s['v' + k] = 0;
    return;
  }
  const v = s['v' + k] || 0,
    x = s[k] - to,
    e = Math.exp(-w * dt),
    t = (v + w * x) * dt;
  s['v' + k] = (v - w * t) * e;
  s[k] = to + (x + t) * e;
}; // a critically damped spring

export class Rig {
  constructor() {
    this.focus = 'both';
    this.view = 'station';
    this.user = { x: 0, y: 0, zoom: 1, yaw: 0, pitch: 0 };
    this.cams = [0, 1].map(() => new THREE.PerspectiveCamera(FOV, 1, 4, 9500));
    this.s = [0, 1].map(() => ({ x: 0, y: 19, d: 2.55, yaw: 0, p: 0.055 }));
    this.k = 0;
    this.vk = 0;
    this.f = 0;
    this.vf = 0;
    this.shake = 0;
    this.since = 9; // seconds since the view changed
    this.stiff = 2.6;
    this.pad = { top: 0, bottom: 0 };
    this.words = [];
    this.foot = 1e9;
    this.snap = true;
    this.views = [
      { cam: this.cams[0], x: 0, y: 0, w: 1, h: 1, kind: 'active' },
      { cam: this.cams[1], x: 0, y: 0, w: 1, h: 1, kind: 'passive' },
    ];
    this.one = [this.views[0]];
  }
  go(view, focus = this.focus, keep = false) {
    if (view !== this.view || focus !== this.focus) {
      this.since = 0;
      this.view = view;
      this.focus = focus;
      if (!keep) this.reset();
    }
  }
  /** The view of one station: a view can name two, left|right. */
  viewOf(kind) {
    const q = this.view.split('|');
    return q[kind === 'passive' && q[1] ? 1 : 0] || 'station';
  }
  reset() {
    Object.assign(this.user, { x: 0, y: 0, zoom: 1, yaw: 0, pitch: 0 });
  }
  get moved() {
    const u = this.user;
    return Math.abs(u.x) + Math.abs(u.y) > 0.5 || Math.abs(u.zoom - 1) > 0.02 || Math.abs(u.yaw) + Math.abs(u.pitch) > 0.02;
  }
  /** W, H in css pixels. Returns the views to draw. */
  update(dt, W, H, time) {
    this.since = this.snap ? 9 : this.since + dt;
    const tall = (this.tall = H > W * 1.02),
      both = this.focus === 'both',
      Vs = [VIEWS[this.viewOf('active')], VIEWS[this.viewOf('passive')]],
      u = this.user,
      whole = both && !!Vs[0].wide && Vs[0] === Vs[1] && !tall,
      w = this.snap ? Infinity : this.stiff,
      top = this.pad.top,
      free = H - top - this.pad.bottom;
    smooth(this, 'k', whole ? 0 : 1, w, dt);
    smooth(this, 'f', both ? 0 : this.focus === 'active' ? -1 : 1, w, dt);
    const f = this.f,
      k = this.k,
      one = Math.abs(f) > 0.996 || (k < 0.002 && Math.abs(f) < 0.002),
      at = tall ? mix(top + free / 2, f < 0 ? H : 0, Math.abs(f)) : (W / 2) * (1 - f);
    this.split = !one;
    for (let i = 0; i < 2; i++) {
      const V = Vs[i],
        t = V.close && this.track,
        own = t ? [t.x - V.close[0], t.x + V.close[0], t.y - V.close[1], t.y + V.close[1]] : (tall && V.tall) || V.box,
        box = whole ? V.wide : i ? own : [-own[1], -own[0], own[2], own[3]],
        s = this.s[i],
        v = this.views[i],
        c = this.cams[i];
      const scale =
        Math.max(
          (box[1] - box[0]) / (both && !whole && !tall ? W / 2 : W),
          (box[3] - box[2]) / (both && tall ? free / 2 : free),
        ) * u.zoom; // metres a pixel
      smooth(s, 'x', (box[0] + box[1]) / 2 + u.x, w, dt);
      smooth(s, 'y', (box[2] + box[3]) / 2 + u.y, w, dt);
      smooth(s, 'd', Math.log((scale * H) / 2 / T), w, dt);
      smooth(s, 'yaw', (V.yaw || 0) + u.yaw, w, dt);
      smooth(s, 'p', Math.min(1.15, Math.max(-0.06, (V.pitch || 0) + u.pitch)), w, dt);
      const d = Math.min(Math.exp(s.d), D),
        cp = Math.cos(s.p),
        q = this.shake * Math.min(1, 90 / d + 0.3),
        n = (a) =>
          (Math.sin(time * 31.7 * a + a) + Math.sin(time * 47.3 * a + 2 * a) * 0.7 + Math.sin(time * 71.9 * a) * 0.4) * q,
        sx = n(1) * 0.55,
        sy = n(1.31) * 0.45;
      c.position.set(s.x + Math.sin(s.yaw) * cp * d + sx, s.y + Math.sin(s.p) * d + sy, Math.cos(s.yaw) * cp * d);
      c.lookAt(s.x + sx * 0.6, s.y + sy * 0.6, 0);
      c.near = Math.max(0.5, d * 0.04);
      // this station's part of the screen, and where in it the middle of its frame should fall
      const x0 = one || tall ? 0 : i ? at : 0,
        y0 = one || !tall ? 0 : i ? at : 0,
        vw = one || tall ? W : i ? W - at : at,
        vh = one || !tall ? H : i ? H - at : at;
      v.px = [x0, y0, vw, vh];
      v.x = x0 / W;
      v.w = vw / W;
      v.h = vh / H;
      v.y = 1 - (y0 + vh) / H;
      const cx = mix(W / 2, x0 + vw / 2, k),
        cy = mix(top + free / 2, (Math.max(top, y0) + Math.min(top + free, y0 + vh)) / 2, tall ? 1 : 0);
      c.aspect = W / H;
      c.setViewOffset(W, H, x0 + W / 2 - cx, y0 + H / 2 - cy, Math.max(vw, 1), Math.max(vh, 1));
      c.updateMatrixWorld();
    }
    this.snap = false;
    if (!one) return this.views;
    this.one[0] = f > 0.5 ? this.views[1] : this.views[0];
    return this.one;
  }
  /** World point to css pixels in a view; null behind the camera. */
  project(v, x, y, z, o) {
    P.set(x, y, z).applyMatrix4(v.cam.matrixWorldInverse);
    if (P.z > -0.5) return null;
    P.applyMatrix4(v.cam.projectionMatrix);
    o.x = v.px[0] + (P.x * 0.5 + 0.5) * v.px[2];
    o.y = v.px[1] + (0.5 - P.y * 0.5) * v.px[3];
    return o;
  }
  /** Css pixels to the point on the cut plane under them. */
  pick(px, py) {
    const vs = this.split ? this.views : this.one;
    const v = vs.find((q) => px >= q.px[0] && px < q.px[0] + q.px[2] && py >= q.px[1] && py < q.px[1] + q.px[3]);
    if (!v) return null;
    P.set(((px - v.px[0]) / v.px[2]) * 2 - 1, 1 - ((py - v.px[1]) / v.px[3]) * 2, 0.5).unproject(v.cam);
    const c = v.cam.position,
      t = -c.z / (P.z - c.z);
    return t > 0 ? { x: c.x + (P.x - c.x) * t, y: c.y + (P.y - c.y) * t, view: v } : null;
  }
}
const P = new THREE.Vector3();
