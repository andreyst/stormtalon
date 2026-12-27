// What the planet itself does to machines: ash that chokes engines, vents that erupt, and
// lightning for anything that climbs out of the calm.
import { heightAt } from '../world/height.js';
import { rand } from '../util.js';

export class Hazards {
  constructor(world, view, region) {
    this.world = world; this.view = view; this.def = region.hazard || {};
    this.vents = (this.def.vents || []).map(([x, z]) => ({ x, z, y: heightAt(x, z), t: rand(4, 16), state: 0 }));
    for (const v of this.vents) world.fx.emitter({ x: v.x, y: v.y, z: v.z, size: 5, rate: 3, fire: false, grey: 0.25, alpha: 0.35, tall: 2 });
    this.charge = 0; this.bolts = []; this.ambient = rand(4, 10);
    world.drawBolts = (st) => { for (const b of this.bolts) for (let i = 1; i < b.p.length; i++) st.add(b.p[i - 1][0], b.p[i - 1][1], b.p[i - 1][2], b.p[i][0], b.p[i][1], b.p[i][2], b.w * b.t * 5, 5, 6, 9); };
  }

  bolt(x, y, z, top = 950) {
    const p = []; let px = x + rand(-120, 120), pz = z + rand(-120, 120);
    const n = 9;
    for (let i = 0; i <= n; i++) { const k = i / n; p.push([px + (x - px) * k + (i < n ? rand(-22, 22) : 0), top + (y - top) * k, pz + (z - pz) * k + (i < n ? rand(-22, 22) : 0)]); }
    this.bolts.push({ p, t: 1, w: 2.2 });
    this.view.grade.uFlash.value = Math.max(this.view.grade.uFlash.value, 0.35);
    this.world.fx.flashLight(x, y, z, 6000, 500, 0.7, 0.8, 1);
    this.world.audio.boom(x, y, z, 45);
  }

  update(dt) {
    const w = this.world, p = w.player, fx = w.fx, d = this.def;
    w.hazardWarn = ''; w.drain = 1;
    const fl = this.view.grade.uFlash;
    fl.value = Math.max(0, fl.value - dt * 2.5);
    for (let i = this.bolts.length - 1; i >= 0; i--) { this.bolts[i].t -= dt * 4; if (this.bolts[i].t <= 0) this.bolts.splice(i, 1); }
    if (!p || !p.alive) return;

    if (d.ash && p.pos.y > d.ash) {
      w.drain = 3.2; w.hazardWarn = 'ASH: ENGINES CHOKING. DESCEND';
      if (Math.random() < 0.3) fx.smoke.add({ x: p.pos.x + rand(-30, 30), y: p.pos.y + rand(-10, 20), z: p.pos.z + rand(-30, 30), vx: -p.vel.x * 0.2, vy: 0, vz: -p.vel.z * 0.2, life: 1.5, s0: 14, s1: 30, r: 0.2, g: 0.18, b: 0.17, a: 0.35, tex: 1 });
    }

    for (const v of this.vents) {
      v.t -= dt;
      if (v.state === 0 && v.t <= 0) { v.state = 1; v.t = 2.4; }                      // rumbling
      else if (v.state === 1) {
        if (Math.random() < 0.5) fx.fire.add({ x: v.x + rand(-4, 4), y: v.y + 1, z: v.z + rand(-4, 4), vx: rand(-3, 3), vy: rand(10, 30), vz: rand(-3, 3), life: rand(0.3, 0.7), s0: 2, s1: 5, r: 3.4, g: 1.2, b: 0.3, a: 0.9, grav: 12, tex: 1 });
        if (Math.hypot(p.pos.x - v.x, p.pos.z - v.z) < 110 && p.pos.y - v.y < 160) w.hazardWarn = 'VENT ABOUT TO BLOW';
        if (v.t <= 0) {
          v.state = 0; v.t = rand(16, 30);
          for (let k = 0; k < 5; k++) fx.explode(v.x + rand(-8, 8), v.y + k * 16, v.z + rand(-8, 8), 14 - k, 'ground');
          w.audio.boom(v.x, v.y, v.z, 30);
          w.blast(v.x, v.y + 20, v.z, 75, 260, -1, null);
        }
      }
    }

    if (d.lightning) {
      // Distant flashes, for the weather.
      this.ambient -= dt;
      if (this.ambient <= 0) { this.ambient = rand(5, 14); const a = rand(6.283), r = rand(1500, 3500); this.bolt(p.pos.x + Math.sin(a) * r, Math.max(0, heightAt(p.pos.x + Math.sin(a) * r, p.pos.z + Math.cos(a) * r)), p.pos.z + Math.cos(a) * r); fl.value = 0.12; }
      if (p.pos.y > d.lightning) {
        this.charge += dt; w.hazardWarn = 'STORM CEILING: LIGHTNING. DESCEND';
        if (this.charge > 2.6) { this.charge = 0.8; this.bolt(p.pos.x, p.pos.y, p.pos.z); p.hurt(230, null); fx.spark(p.pos.x, p.pos.y, p.pos.z, 20, 2, 3, 5, 40); }
      } else this.charge = Math.max(0, this.charge - dt);
      // The storm does not spare anyone else up there either.
      if (Math.random() < dt * 0.25) { const u = w.units.find((q) => q.alive && q.isAir && !q.def.capital && q.pos.y > d.lightning + 20); if (u) { this.bolt(u.pos.x, u.pos.y, u.pos.z); w.damage(u, 400, null); } }
    }
  }
}
