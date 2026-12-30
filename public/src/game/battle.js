// A live battle: named places that both armies fight over, forces that keep arriving until whatever
// sends them is destroyed, and a running account of how each place is doing. The mission says what
// the places are and who is sent where; this keeps the count and reports what changes.
import { TEAM } from './units.js';

export class Battle {
  // posts: [{ id, name, x, z, r, side }]: side is the team holding it at the start (the Compact unless given).
  constructor(g, posts) {
    this.g = g; this.world = g.world; this.t = 0; this.tick = 0;
    this.posts = posts.map((p) => Object.assign(p, { side: p.side ?? TEAM.ALLY, ally: 0, foe: 0, fight: false, emptyT: 0, quietT: 0, flash: 0 }));
    this.flows = [];
    this.on = null;                 // (event, post) => void: 'attack' | 'lost' | 'taken' | 'held'
    this.sent = [0, 0, 0, 0]; this.lostU = [0, 0, 0, 0];
  }

  post(id) { return this.posts.find((p) => p.id === id); }

  // A force that keeps coming: send(k) is called every `every` seconds (first after `first`) while when() holds.
  flow(o) { this.flows.push({ k: 0, next: o.first ?? o.every, ...o }); }

  // Fighting strength of each side within r of a point: armour and gunships, and guns that can hit the ground.
  count(x, z, r, out) {
    out.ally = 0; out.foe = 0;
    for (const u of this.world.units) {
      if (!u.alive || !u.def.ai || u.def.hits === 'air' || u.def.part || (u.isAir && u.def.ai !== 'gunship')) continue;
      if (Math.hypot(u.pos.x - x, u.pos.z - z) > r) continue;
      if (u.team === TEAM.ALLY) out.ally++; else if (!this.world.friendly(u.team, TEAM.ALLY)) out.foe++;
    }
    return out;
  }

  update(dt) {
    this.t += dt;
    for (const f of this.flows) {
      if (this.t < f.next) continue;
      f.next = this.t + (typeof f.every === 'function' ? f.every(f.k) : f.every);
      if (!f.when || f.when(this.g)) f.send(this.g, f.k++);
    }
    this.tick -= dt;
    if (this.tick > 0) return;
    const step = 0.5; this.tick = step;
    for (const p of this.posts) {
      this.count(p.x, p.z, p.r, p);
      const own = p.side === TEAM.ALLY ? p.ally : p.foe, other = p.side === TEAM.ALLY ? p.foe : p.ally;
      p.flash = Math.max(0, p.flash - step);
      if (other > 0 && !p.fight) { p.fight = true; p.quietT = 0; p.flash = 6; this.on && this.on('attack', p); }
      if (p.fight && other === 0) {
        // The attackers are gone: it held.
        p.quietT += step;
        if (p.quietT > 4) { p.fight = false; this.on && this.on('held', p); }
      } else p.quietT = 0;
      // Nobody left to hold it and the other side standing on it: it changes hands.
      if (own === 0 && other > 0 && !p.fixed) {
        p.emptyT += step;
        if (p.emptyT > 5) { p.emptyT = 0; p.side = p.side === TEAM.ALLY ? TEAM.CONCORD : TEAM.ALLY; p.fight = false; p.flash = 8; this.on && this.on(p.side === TEAM.ALLY ? 'taken' : 'lost', p); }
      } else p.emptyT = 0;
    }
  }
}
