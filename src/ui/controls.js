// Hands on the picture: turn, move, zoom, keys, and everything that can be clicked.
import { thingAt } from './things.js';
import { tr } from '../i18n.js';
const TYPED = 'input,select,textarea,[contenteditable]';
export class Controls {
  constructor(app, el) {
    this.app = app;
    this.el = el;
    this.p = new Map();
    this.keys = new Set();
    this.moved = 0;
    const u = app.rig.user,
      own = () => app.auto && app.own();
    const mpp = () => {
      const c = app.rig.cams[app.rig.f > 0.5 ? 1 : 0];
      return (2 * c.position.length() * Math.tan((c.fov * Math.PI) / 360)) / innerHeight;
    };
    const turn = (dx, dy) => {
        u.yaw = Math.max(-0.8, Math.min(0.8, u.yaw - dx * 0.0042));
        u.pitch = Math.max(-0.12, Math.min(1.05, u.pitch + dy * 0.0036));
        own();
      },
      pan = (dx, dy) => {
        const m = mpp();
        u.x = Math.max(-130, Math.min(130, u.x - dx * m));
        u.y = Math.max(-40, Math.min(60, u.y + dy * m));
        own();
      },
      zoom = (k, x, y) => {
        const z = Math.max(0.12, Math.min(1.7, u.zoom * k)),
          r = z / u.zoom;
        if (r === 1) return;
        const h = x === undefined ? null : app.rig.pick(x, y);
        if (h) {
          const v = h.view.kind === 'active' ? app.rig.s[0] : app.rig.s[1];
          u.x += (h.x - v.x) * (1 - r);
          u.y += (h.y - v.y) * (1 - r);
        }
        u.zoom = z;
        own();
      };
    this.pan = pan;
    this.zoom = zoom;
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    el.addEventListener('pointerdown', (e) => {
      el.setPointerCapture(e.pointerId);
      this.p.set(e.pointerId, { x: e.clientX, y: e.clientY, b: e.button });
      if (this.p.size === 1) this.moved = 0;
      app.panels.drop();
      app.panels.el.tip.hidden = true;
      if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
    });
    el.addEventListener('pointermove', (e) => {
      const q = this.p.get(e.pointerId);
      if (!q) {
        this.hover(e);
        return;
      }
      const dx = e.clientX - q.x,
        dy = e.clientY - q.y;
      this.moved += Math.abs(dx) + Math.abs(dy);
      if (this.p.size === 2) {
        const [a, b] = [...this.p.values()],
          d0 = Math.hypot(a.x - b.x, a.y - b.y),
          mx = (a.x + b.x) / 2,
          my = (a.y + b.y) / 2;
        q.x = e.clientX;
        q.y = e.clientY;
        const d1 = Math.hypot(a.x - b.x, a.y - b.y);
        if (d0 > 8 && d1 > 8) zoom(d0 / d1, mx, my);
        pan((a.x + b.x) / 2 - mx, (a.y + b.y) / 2 - my);
        return;
      }
      q.x = e.clientX;
      q.y = e.clientY;
      if (this.moved < 5) return;
      el.classList.add('drag');
      if (q.b === 2 || q.b === 1 || e.shiftKey || (e.pointerType === 'touch' && u.zoom < 0.8)) pan(dx, dy);
      else turn(dx, dy);
    });
    const up = (e) => {
      const q = this.p.get(e.pointerId);
      this.p.delete(e.pointerId);
      el.classList.remove('drag');
      if (q && e.type === 'pointerup' && this.moved < 6 && this.p.size === 0 && q.b === 0) {
        const h = this.find(e.clientX, e.clientY, e.pointerType === 'touch' ? 14 : 5);
        if (h && app.started) app.panels.ask(h, e.clientX, e.clientY);
      }
    };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('pointerleave', () => {
      app.panels.el.tip.hidden = true;
    });
    el.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        zoom(Math.exp(Math.max(-60, Math.min(60, e.deltaY * (e.deltaMode ? 30 : 1))) * 0.0022), e.clientX, e.clientY);
      },
      { passive: false },
    );
    addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        app.panels.close();
        return;
      }
      if (!app.started || app.panels.open || e.ctrlKey || e.metaKey || e.altKey || e.target.closest(TYPED)) return;
      const k = e.key.toLowerCase();
      if (k === ' ' || k === 'enter') {
        if (e.target.closest('button,a,[role=slider]') && !(k === ' ' && e.target.id === 'time')) return;
        if (k === ' ') {
          e.preventDefault();
          app.panels.act('play');
        }
        return;
      }
      if (e.target.closest('#time') && k.startsWith('arrow')) return;
      const views = ['station', 'reactor', 'core', 'power', 'backup', 'roof', 'site'];
      if (k === 'arrowright' || k === 'arrowleft') {
        app.player.chapter(k === 'arrowright' ? 1 : -1);
        e.preventDefault();
      } else if (/^[1-7]$/.test(k)) app.go(views[k - 1]);
      else if (k === 'r') app.follow();
      else if (k === 'g') app.lead(!app.player.guided);
      else if (k === 'l') app.panels.act('labels');
      else if (k === 'm') app.panels.act('mute');
      else if ('wasd'.includes(k) && k.length === 1) {
        if (!this.keys.size)
          requestAnimationFrame((t) => {
            this.kt = t;
            this.fly(t);
          });
        this.keys.add(k);
      }
    });
    addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    addEventListener('blur', () => this.keys.clear());
  }
  fly(t) {
    if (!this.keys.size) return;
    const d = Math.min(50, t - this.kt) * 0.7;
    this.kt = t;
    const K = this.keys;
    this.pan((K.has('a') ? d : 0) - (K.has('d') ? d : 0), (K.has('w') ? d : 0) - (K.has('s') ? d : 0));
    requestAnimationFrame((n) => this.fly(n));
  }
  hover(e) {
    if (!this.app.started || e.pointerType === 'touch') return;
    const h = this.find(e.clientX, e.clientY, 4),
      tip = this.app.panels.el.tip;
    this.tipAt = performance.now();
    this.el.classList.toggle('pipe', !!h);
    tip.hidden = !h || !this.app.panels.el.pop.hidden;
    if (h) {
      tip.textContent = tr(h.name);
      tip.style.left = e.clientX + 14 + 'px';
      tip.style.top = e.clientY + 16 + 'px';
    }
  }
  /** The pipe or the machine under a pixel, if any. */
  find(x, y, slack) {
    const { rig, world } = this.app;
    if (!world.D) return null;
    const h = rig.pick(x, y);
    if (!h) return null;
    const m = (slack * 2 * h.view.cam.position.z * Math.tan((rig.cams[0].fov * Math.PI) / 360)) / innerHeight;
    const p = world.pipeAt(h.x, h.y, m, rig.focus === 'both' ? null : rig.focus);
    if (p) return p;
    const unit = h.x < 0 ? 'active' : 'passive',
      t = (rig.focus === 'both' || rig.focus === unit) && thingAt(unit, Math.abs(h.x), h.y);
    return t ? { unit, thing: t, name: t[0] } : null;
  }
}
