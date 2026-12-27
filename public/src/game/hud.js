// The cockpit display, drawn on a 2D canvas over the 3D view.
import { TOUCH } from '../util.js';
import * as THREE from 'three';
import { clamp } from '../util.js';
import { CAST } from './campaign.js';
import { ZOOM_X } from './player.js';

const COL = ['#62d0ff', '#ff5b47', '#c79bff', '#74ffd6'];
const AMBER = '#ffd98a';      // objective markers: pale, so they do not shout over the battlefield
const NAMES = {
  tank: 'Tank', flak: 'Flak gun', bastion: 'Bastion gun', sam: 'Missile battery', strider: 'Strider', fighter: 'Fighter', gunship: 'Gunship', bomber: 'Bomber',
  frigate: 'Frigate', airship: 'Airship', carrier: 'Carrier', hq: 'Headquarters', generator: 'Generator', radar: 'Radar', factory: 'Factory', hangar: 'Hangar',
  fueltank: 'Fuel tank', tower: 'Mast', depot: 'Depot', ally_hq: 'Town hall', house: 'House', warden: 'Warden', ray: 'Skyray', matriarch: 'Matriarch',
  dreadnought: 'Dreadnought', dn_engine: 'Engine', dn_core: 'Vault clamps', dn_turret: 'Turret', hospital: 'Rig hospital',
};
const FONT = '"Rajdhani", "Segoe UI", "Helvetica Neue", Arial, sans-serif';
const _v = new THREE.Vector3();

export class Hud {
  constructor(canvas) {
    this.c = canvas; this.g = canvas.getContext('2d');
    this.w = 0; this.h = 0; this.s = 1;
    this.bannerText = ''; this.bannerT = 0;
    this.line = null; this.lineT = 0;
    this.feed = []; this.warn = ''; this.warnT = 0;
    this.t = 0; this.hitT = 0;
    this.touch = TOUCH; this.inL = this.inR = this.inB = 0;
    this.marked = new Set();
    this.resize();
    addEventListener('resize', () => this.resize());
  }

  resize() {
    const d = Math.min(window.devicePixelRatio || 1, 2);
    this.w = innerWidth; this.h = innerHeight;
    this.c.width = this.w * d; this.c.height = this.h * d;
    this.g.setTransform(d, 0, 0, d, 0, 0);
    this.s = this.touch ? clamp(this.h / 450, 0.78, 1.4) : clamp(this.h / 900, 0.7, 1.4);
    // Keep clear of a phone's rounded corners and camera cut-out.
    const safe = document.getElementById('safe'), cs = safe ? getComputedStyle(safe) : null;
    this.inL = cs ? parseFloat(cs.paddingLeft) || 0 : 0; this.inR = cs ? parseFloat(cs.paddingRight) || 0 : 0; this.inB = cs ? parseFloat(cs.paddingBottom) || 0 : 0;
  }

  banner(text) { this.bannerText = text; this.bannerT = 5; }
  radio(who, text, hold) { this.line = { who, text }; this.lineT = hold; }
  kill(u) { this.feed.unshift({ text: `${NAMES[u.type] || u.type} destroyed`, score: u.def.score || 0, t: 3.5 }); if (this.feed.length > 4) this.feed.pop(); this.hitT = 0.3; }
  message(text) { this.warn = text; this.warnT = 2.5; }

  // Screen position of a world point. Returns false when it is behind the camera.
  project(cam, x, y, z, out) {
    _v.set(x, y, z).project(cam);
    out.x = (_v.x * 0.5 + 0.5) * this.w; out.y = (-_v.y * 0.5 + 0.5) * this.h;
    out.behind = _v.z > 1;
    return !out.behind;
  }

  text(str, x, y, size, color = '#fff', align = 'left', weight = 600) {
    const g = this.g;
    g.font = `${weight} ${Math.round(size * this.s)}px ${FONT}`;
    g.textAlign = align; g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillText(str, x + 1, y + 1.5);
    g.fillStyle = color; g.fillText(str, x, y);
  }

  // A small downward caret with its tip at (x, y): hollow for a target, filled for a gun that is firing at you.
  caret(x, y, col, fill) {
    const g = this.g, a = 5.5 * this.s;
    g.beginPath(); g.moveTo(x - a, y - a * 1.5); g.lineTo(x + a, y - a * 1.5); g.lineTo(x, y); g.closePath();
    g.lineJoin = 'round'; g.strokeStyle = 'rgba(0,0,0,0.4)'; g.lineWidth = 3.5; g.stroke();
    if (fill) { g.fillStyle = col; g.fill(); }
    g.strokeStyle = col; g.lineWidth = 1.5; g.stroke();
  }

  bar(x, y, w, h, frac, color, label) {
    const g = this.g;
    g.fillStyle = 'rgba(6,14,22,0.55)'; g.fillRect(x, y, w, h);
    g.fillStyle = color; g.fillRect(x + 2, y + 2, Math.max(0, (w - 4) * clamp(frac, 0, 1)), h - 4);
    g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 1; g.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    if (label) this.text(label, x, y - 5 * this.s, 12, 'rgba(255,255,255,0.75)');
  }

  draw(dt, player, mission, world, cam, show) {
    const g = this.g, w = this.w, h = this.h, s = this.s, cx = w / 2, cy = h / 2;
    this.t += dt;
    g.clearRect(0, 0, w, h);
    if (!show) return;
    const p = { x: 0, y: 0, behind: false };
    const jet = player.mode === 'jet';

    // Objective markers: a small caret over each target. Only the one nearest the crosshair is named,
    // and a group that is entirely out of view gets a single arrow at the edge of the screen.
    const time = world.time, top = (u) => u.pos.y + u.cy + (u.def.capital ? Math.min(u.radius * 0.6, 30) : u.radius * 0.9);
    const hot = (u) => time - (u.firedAt ?? -9) < 2.5 || time - (u.hitAt ?? -9) < 4;      // shooting at the Talon right now
    const RED = '#ff3b2b', inView = (q) => !q.behind && q.x > 8 && q.x < w - 8 && q.y > 8 && q.y < h - 8;
    const groups = new Map(); let focus = null, focusD = 1e9;
    this.marked.clear();
    for (const m of mission.marks) {
      const u = m.unit;
      if (u && !u.alive) continue;
      // Units move between the mission's updates: follow the unit itself.
      const mx = u ? u.pos.x : m.x, my = u ? top(u) : m.y, mz = u ? u.pos.z : m.z;
      this.project(cam, mx, my, mz, p);
      const d = Math.hypot(mx - player.pos.x, my - player.pos.y, mz - player.pos.z);
      const friend = m.label === 'PROTECT' || m.label === 'CARRIER';
      let grp = groups.get(m.label); if (!grp) groups.set(m.label, grp = { on: false, d: 1e9, x: 0, y: 0, behind: false, friend });
      if (inView(p)) {
        grp.on = true;
        if (u) this.marked.add(u);
        const threat = u && !friend && hot(u);
        g.globalAlpha = threat ? 1 : clamp(1.15 - d / 2600, 0.5, 0.95);
        this.caret(p.x, p.y - 5 * s, threat ? RED : friend ? COL[0] : AMBER, threat);
        const cd = Math.hypot(p.x - cx, p.y - cy);
        if (cd < focusD) { focusD = cd; focus = { u, x: p.x, y: p.y, d, label: m.label, col: threat ? RED : friend ? COL[0] : AMBER }; }
      } else if (d < grp.d) { grp.d = d; grp.x = p.x; grp.y = p.y; grp.behind = p.behind; }
    }
    g.globalAlpha = 1;
    // No name beside the missile lock's own bracket, which sits near the crosshair.
    if (focus && !(player.lock && Math.hypot(focus.x - cx, focus.y - cy) < 80 * s)) this.text(`${focus.label}  ${focus.d > 1000 ? (focus.d / 1000).toFixed(1) + ' km' : Math.round(focus.d) + ' m'}`, focus.x, focus.y - 20 * s, 12, focus.col, 'center');
    for (const [label, grp] of groups) {
      if (grp.on || grp.d > 1e8) continue;
      let dx = grp.x - cx, dy = grp.y - cy; if (grp.behind) { dx = -dx; dy = -dy; }
      const k = Math.min((cx - 46 - Math.max(this.inL, this.inR)) / Math.abs(dx || 1), (cy - 46) / Math.abs(dy || 1));
      const x = cx + dx * k, y = cy + dy * k, a = Math.atan2(dy, dx), col = grp.friend ? COL[0] : AMBER;
      g.save(); g.translate(x, y); g.rotate(a);
      for (const [lw, c] of [[4.5, 'rgba(0,0,0,0.35)'], [2, col]]) { g.strokeStyle = c; g.lineWidth = lw; g.lineJoin = 'round'; g.beginPath(); g.moveTo(-5, -8); g.lineTo(6, 0); g.lineTo(-5, 8); g.stroke(); }
      g.restore();
      this.text(`${label}  ${grp.d > 1000 ? (grp.d / 1000).toFixed(1) + ' km' : Math.round(grp.d) + ' m'}`, x - Math.cos(a) * 16, y - Math.sin(a) * 16 + (Math.abs(Math.sin(a)) > 0.7 ? (Math.sin(a) > 0 ? -8 : 16) * s : 4), 12, col, Math.cos(a) > 0.5 ? 'right' : Math.cos(a) < -0.5 ? 'left' : 'center');
    }

    // Who is shooting at the Talon: a red caret over every gun that has just fired at it or hit it.
    for (const u of world.units) {
      if (!u.alive || this.marked.has(u) || !hot(u) || world.friendly(u.team, player.team)) continue;
      this.project(cam, u.pos.x, top(u), u.pos.z, p);
      if (inView(p)) this.caret(p.x, p.y - 5 * s, RED, true);
    }

    // Lock bracket.
    const lock = player.lock;
    if (lock && lock.alive && this.project(cam, lock.pos.x, lock.pos.y + lock.cy, lock.pos.z, p)) {
      const d = Math.hypot(lock.pos.x - cam.position.x, lock.pos.y - cam.position.y, lock.pos.z - cam.position.z);
      const r = clamp((lock.radius * 1.3 / d) * h * 0.9, 14, 120), on = player.lockT > 0.35;
      g.strokeStyle = on ? '#ff4433' : 'rgba(255,255,255,0.8)'; g.lineWidth = 1.5;
      const q = r * 0.3;
      g.beginPath();
      for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { g.moveTo(p.x + sx * r, p.y + sy * (r - q)); g.lineTo(p.x + sx * r, p.y + sy * r); g.lineTo(p.x + sx * (r - q), p.y + sy * r); }
      g.stroke();
      if (on) this.text('LOCK', p.x, p.y - r - 6, 12, '#ff4433', 'center');
      this.bar(p.x - 26, p.y + r + 6, 52, 6, lock.hp / lock.maxHp, COL[lock.team]);
    }

    // Lead circle: put the crosshair on it and shots fired now will meet the locked target.
    if (player.leadT && lock && lock.alive && Math.hypot(lock.vel.x, lock.vel.y, lock.vel.z) > 3 && this.project(cam, player.leadAt.x, player.leadAt.y, player.leadAt.z, p)) {
      const lx = p.x, ly = p.y;
      const d = Math.hypot(player.leadAt.x - cam.position.x, player.leadAt.y - cam.position.y, player.leadAt.z - cam.position.z) || 1;
      const r = clamp(lock.radius * 0.8 / d * h / (2 * Math.tan(cam.fov * Math.PI / 360)), 11 * s, 40 * s);
      const onIt = Math.hypot(lx - cx, ly - cy) < r;
      if (this.project(cam, lock.pos.x, lock.pos.y + lock.cy, lock.pos.z, p)) {
        // A thin line from the target to its circle shows which way it is travelling.
        const dx = lx - p.x, dy = ly - p.y, dl = Math.hypot(dx, dy);
        if (dl > r + 4) { g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 1; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(lx - dx / dl * r, ly - dy / dl * r); g.stroke(); }
      }
      for (const [lw, c] of [[4, 'rgba(0,0,0,0.35)'], [onIt ? 3 : 2, onIt ? '#ff4433' : '#ffffff']]) { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); g.arc(lx, ly, r, 0, 6.283); g.stroke(); }
      g.fillStyle = onIt ? '#ff4433' : '#ffffff'; g.fillRect(lx - 1, ly - 1, 2, 2);
    }

    // Crosshair, or the gun sight when zoomed.
    const onFoe = player.aimUnit && player.aimUnit.team !== player.team;
    const tgt = player.aimUnit || (lock && lock.alive ? lock : null);
    const scope = player.zk > 0.5;
    this.hitT -= dt;
    if (scope) this.scope(player, world, onFoe, tgt && tgt.alive ? tgt : null);
    else {
      g.strokeStyle = onFoe ? '#ff4433' : 'rgba(255,255,255,0.9)'; g.lineWidth = 2;
      const gap = 7 + (this.hitT > 0 ? 3 : 0), len = 9;
      g.beginPath();
      g.moveTo(cx - gap - len, cy); g.lineTo(cx - gap, cy); g.moveTo(cx + gap, cy); g.lineTo(cx + gap + len, cy);
      g.moveTo(cx, cy - gap - len); g.lineTo(cx, cy - gap); g.moveTo(cx, cy + gap); g.lineTo(cx, cy + gap + len);
      g.stroke();
      g.fillStyle = g.strokeStyle; g.fillRect(cx - 1, cy - 1, 2, 2);
      if (tgt && tgt.alive) {
        // On a phone the objective text runs across the top, so the target's name sits a little lower.
        const ty = (this.touch ? 108 : 70) * s, tw = (this.touch ? 60 : 90) * s;
        this.text(NAMES[tgt.type] || tgt.type, cx, ty, this.touch ? 15 : 18, COL[tgt.team], 'center', 700);
        if (!tgt.invulnerable) this.bar(cx - tw, ty + 8 * s, tw * 2, this.touch ? 7 : 9, tgt.hp / tgt.maxHp, COL[tgt.team]);
        this.text(Math.round(player.aimDist) + ' m', cx + 20, cy + 30, 12, 'rgba(255,255,255,0.7)');
      }
    }
    // Bomb sight in flight, mortar sight on foot: an outline of the blast on the ground where the bomb
    // would land, with the seconds it takes to get there.
    if (jet) this.fallSight(cam, player.bombAt, player.bombT || 0, 20, player.bombs > 0, p, true);
    else if (player.m < 0.15 && !player.mortarSky) this.fallSight(cam, player.mortarAt, player.mortarT, 18, player.hammer > 0, p, false, player.mortarFar);

    // Status, bottom left (on a phone: top left, clear of the thumbs).
    const ml = 28 * s + this.inL, mr = 28 * s + this.inR, touch = this.touch;
    const bx = ml, by = touch ? 112 * s : h - 118 * s, bw = (touch ? 120 : 250) * s;
    const bh = touch ? 10 : 14, gapY = (touch ? 27 : 36) * s, tx = bx + bw + (touch ? 12 : 16) * s;
    this.bar(bx, by, bw, bh, player.shield / 320, '#62d0ff', 'SHIELD');
    this.bar(bx, by + gapY, bw, bh, player.hp / 1000, player.hp < 300 ? '#ff5b47' : '#e8eef2', 'ARMOUR');
    this.bar(bx, by + gapY * 2, bw, bh, player.energy / 100, player.energy < 25 ? '#ff9a2e' : '#ffd34d', 'ENERGY');
    this.text(jet ? 'JET' : 'WALKER', tx, by + bh, touch ? 17 : 26, '#fff', 'left', 700);
    this.text(`${Math.round(player.speed * 3.6)} km/h`, tx, by + gapY + bh - 1, touch ? 13 : 16, 'rgba(255,255,255,0.85)');
    const alt = player.pos.y - Math.max(world.surfaceAt(player.pos.x, player.pos.z), 0) - (jet ? 0 : 5.25);
    this.text(`ALT ${Math.max(0, Math.round(alt))} m`, tx, by + gapY * 2 + bh - 1, touch ? 13 : 16, 'rgba(255,255,255,0.85)');

    // Weapons, bottom right.
    const rx = w - mr;
    const row = (label, n, max, y, active) => {
      this.text(label, rx - 70 * s, y, 15, active ? '#fff' : 'rgba(255,255,255,0.4)', 'right', 600);
      this.text(max ? String(n) : '∞', rx, y, 22, n === 0 && max ? '#ff5b47' : active ? '#ffd34d' : 'rgba(255,255,255,0.4)', 'right', 700);
    };
    if (!touch) {      // on a phone the buttons carry the counts
      row(jet ? 'PULSE GUNS' : 'AUTOCANNON', 1, 0, h - 104 * s, true);
      row('MORTAR', player.hammer, 24, h - 76 * s, !jet);
      row('BOMBS', player.bombs, 12, h - 48 * s, jet);
      row('SEEKERS', player.missiles, 16, h - 20 * s, true);
    }

    this.radar(player, world, mission);

    // Objective, top left.
    this.text('OBJECTIVE', ml, 34 * s, 12, 'rgba(255,255,255,0.6)');
    this.text(mission.objective, ml, 58 * s, 20, '#fff', 'left', 700);
    if (mission.detail) this.text(mission.detail, ml, 82 * s, 16, '#ffd34d');

    // Kill feed, top right.
    let fy = 222 * s;
    for (const f of this.feed) { f.t -= dt; if (f.t > 0) { g.globalAlpha = clamp(f.t, 0, 1); this.text(`${f.text}  +${f.score}`, w - mr, fy, 15, '#ffd34d', 'right'); fy += 22 * s; } }
    g.globalAlpha = 1;
    if (!touch) this.text(`SCORE ${player.score}`, w - mr, h - 136 * s, 14, 'rgba(255,255,255,0.6)', 'right');

    // Warnings.
    let warn = '';
    if (world.shots.threat(player)) { warn = 'MISSILE'; world.audio.ui('warn'); }
    else if (world.hazardWarn) warn = world.hazardWarn;
    else if (this.warnT > 0) warn = this.warn;
    else if (player.onPad) warn = 'REPAIRING AND REARMING';
    else if (jet && player.energy < 25) warn = 'ENERGY LOW: LAND TO RECHARGE';
    this.warnT -= dt;
    if (warn) {
      const good = warn.startsWith('REPAIR');
      g.globalAlpha = good ? 1 : 0.6 + Math.sin(this.t * 10) * 0.4;
      this.text(warn, cx, cy + 120 * s, 22, good ? '#74ffd6' : '#ff5b47', 'center', 700);
      g.globalAlpha = 1;
    }

    // Radio.
    if (this.lineT > 0 && this.line) {
      this.lineT -= dt;
      g.globalAlpha = clamp(this.lineT * 2, 0, 1);
      const who = CAST[this.line.who] || this.line.who;
      const rw = Math.min(w * (touch ? 0.36 : 0.46), 820);
      const lines = this.wrap(this.line.text, rw, 20);
      const y0 = h - 30 * s - this.inB - lines.length * 26 * s;
      g.fillStyle = 'rgba(4,10,16,0.5)';
      g.fillRect(cx - rw / 2 - 18, y0 - 44 * s, rw + 36, (lines.length * 26 + 58) * s);
      this.text(who.toUpperCase(), cx, y0 - 16 * s, 13, this.line.who === 'VARN' ? '#ff8d7e' : this.line.who === 'ASHE' ? '#c79bff' : this.line.who === 'MAREN' ? '#ffd9a0' : '#8fdcff', 'center', 700);
      lines.forEach((l, i) => this.text(l, cx, y0 + (i * 26 + 12) * s, 20, '#fff', 'center', 500));
      g.globalAlpha = 1;
    }

    // Banner for a new objective.
    if (this.bannerT > 0) {
      this.bannerT -= dt;
      g.globalAlpha = clamp(Math.min(this.bannerT, 5 - this.bannerT) * 2, 0, 1);
      this.text('NEW OBJECTIVE', cx, h * 0.25 - 30 * s, 14, '#ffd34d', 'center', 700);
      this.text(this.bannerText, cx, h * 0.25, touch ? 22 : 30, '#fff', 'center', 700);
      g.globalAlpha = 1;
    }
    this.threats(player, world, cam, p);
  }

  threats(player, world, cam, p) {
    const g = this.g, w = this.w, h = this.h, s = this.s, cx = w / 2, cy = h / 2, RED = '#ff3b2b';
    const inView = (q) => !q.behind && q.x > 8 && q.x < w - 8 && q.y > 8 && q.y < h - 8;
    // Where the fire is coming from: an arc on a ring round the crosshair points toward each gun that has
    // hit the Talon; a missile homing on it shows as a blinking arrowhead on the same ring.
    const ring = Math.min(w, h) * 0.3;
    // Bearing of a world point on the ring: straight ahead is the top, behind is the bottom.
    const bearing = (x, z) => { const rel = Math.atan2(x - player.pos.x, z - player.pos.z) - player.aimYaw; return Math.atan2(-Math.cos(rel), -Math.sin(rel)); };
    for (const hd of player.hits) {
      const a = bearing(hd.x, hd.z), k = clamp(hd.t / 1.2, 0, 1);
      g.globalAlpha = 0.25 + 0.75 * k; g.strokeStyle = RED; g.lineWidth = (3 + 4 * k) * s; g.lineCap = 'round';
      g.beginPath(); g.arc(cx, cy, ring, a - 0.2, a + 0.2); g.stroke();
    }
    g.lineCap = 'butt';
    for (const m of world.shots.missiles) {
      if (m.target !== player) continue;
      const a = bearing(m.x, m.z), d = Math.hypot(m.x - player.pos.x, m.y - player.pos.y, m.z - player.pos.z);
      g.globalAlpha = 0.55 + 0.45 * Math.sin(this.t * (d < 350 ? 26 : 12));
      g.save(); g.translate(cx + Math.cos(a) * (ring + 13 * s), cy + Math.sin(a) * (ring + 13 * s)); g.rotate(a + Math.PI);
      g.fillStyle = '#ffb02e'; g.beginPath(); g.moveTo(11 * s, 0); g.lineTo(-6 * s, -8 * s); g.lineTo(-6 * s, 8 * s); g.closePath(); g.fill();
      g.restore();
      // And a ring on the missile itself when it is in view.
      if (this.project(cam, m.x, m.y, m.z, p) && inView(p)) { g.strokeStyle = '#ffb02e'; g.lineWidth = 1.5; g.beginPath(); g.arc(p.x, p.y, 8 * s, 0, 6.283); g.stroke(); }
    }
    g.globalAlpha = 1;
  }

  // The outline of a blast on the ground at `at`, and the time a bomb takes to reach it.
  fallSight(cam, at, T, radius, armed, p, line, far = false) {
    const g = this.g, w = this.w, h = this.h, s = this.s, cx = w / 2, cy = h / 2;
    const on = this.project(cam, at.x, at.y, at.z, p) && p.y < h - 6 && p.x > 0 && p.x < w;
    const d = Math.hypot(at.x - cam.position.x, at.y - cam.position.y, at.z - cam.position.z) || 1;
    const rx = clamp(radius / d * h / (2 * Math.tan(cam.fov * Math.PI / 360)), 9 * s, 150 * s), ry = rx * clamp((cam.position.y - at.y) / d, 0.25, 1);
    const alpha = armed ? 1 : 0.4;
    g.globalAlpha = alpha;
    if (on) {
      if (far) g.setLineDash([5, 5]);
      for (const [lw, c] of [[4, 'rgba(0,0,0,0.35)'], [2, AMBER]]) { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); g.ellipse(p.x, p.y, rx, ry, 0, 0, 6.283); g.stroke(); }
      g.setLineDash([]);
      g.fillStyle = AMBER; g.fillRect(p.x - 1.5, p.y - 1.5, 3, 3);
      if (line && p.y - ry - (cy + 22) > 12) { g.globalAlpha = alpha * 0.4; g.strokeStyle = AMBER; g.lineWidth = 1; g.setLineDash([4, 5]); g.beginPath(); g.moveTo(cx, cy + 22); g.lineTo(p.x, p.y - ry); g.stroke(); g.setLineDash([]); g.globalAlpha = alpha; }
      this.text(far ? `MAX RANGE  ${T.toFixed(1)} s` : `${T.toFixed(1)} s`, p.x + rx + 6, p.y + 4, 11, AMBER);
    } else if (!p.behind && line) {
      // It would land below the bottom of the view: an arrow there says so.
      const x = clamp(p.x, 60, w - 60), y = h - 14 - this.inB;
      g.strokeStyle = AMBER; g.lineWidth = 2; g.beginPath(); g.moveTo(x - 9, y - 8); g.lineTo(x, y); g.lineTo(x + 9, y - 8); g.stroke();
    }
    g.globalAlpha = 1;
  }

  // The gun sight shown when zoomed: a ring that carries the compass, a fine reticle, and read-outs.
  scope(player, world, onFoe, tgt) {
    const g = this.g, w = this.w, h = this.h, s = this.s, cx = w / 2, cy = h / 2;
    const C = (a) => `rgba(127,233,255,${a})`, HOT = '#ff4433';
    const R = Math.min(h * 0.46, w * 0.34), k = clamp((player.zk - 0.5) * 2, 0, 1);
    g.save();
    g.globalAlpha = k;
    // Everything outside the sight goes dark.
    const shade = g.createRadialGradient(cx, cy, R, cx, cy, R * 1.6);
    shade.addColorStop(0, 'rgba(2,9,14,0)'); shade.addColorStop(0.06, 'rgba(2,9,14,0.62)'); shade.addColorStop(1, 'rgba(2,9,14,0.86)');
    g.fillStyle = shade; g.fillRect(0, 0, w, h);
    // A faint line sweeps down the glass.
    const sy = cy - R + ((this.t * 0.22) % 1) * 2 * R, sw = Math.sqrt(Math.max(0, R * R - (sy - cy) * (sy - cy)));
    g.strokeStyle = C(0.1); g.lineWidth = 2; g.beginPath(); g.moveTo(cx - sw, sy); g.lineTo(cx + sw, sy); g.stroke();

    // The ring, with the compass marked round it: the heading is at the top.
    g.strokeStyle = C(0.55); g.lineWidth = 1; g.beginPath(); g.arc(cx, cy, R, 0, 6.283); g.stroke();
    const hdg = ((-player.aimYaw * 180 / Math.PI) % 360 + 360) % 360;
    g.beginPath();
    for (let b = 0; b < 360; b += 5) {
      const a = (b - hdg) * Math.PI / 180, len = (b % 45 === 0 ? 11 : b % 15 === 0 ? 7 : 3.5) * s, sa = Math.sin(a), ca = Math.cos(a);
      g.moveTo(cx + sa * R, cy - ca * R); g.lineTo(cx + sa * (R - len), cy - ca * (R - len));
    }
    g.strokeStyle = C(0.7); g.stroke();
    for (let b = 0; b < 360; b += 45) {
      const a = (b - hdg) * Math.PI / 180;
      this.text(b % 90 === 0 ? 'NESW'[b / 90] : String(b).padStart(3, '0'), cx + Math.sin(a) * (R - 22 * s), cy - Math.cos(a) * (R - 22 * s) + 4 * s, b % 90 === 0 ? 13 : 10, C(b % 90 === 0 ? 0.95 : 0.6), 'center', 600);
    }
    // Heading in a box at the top, under a pointer.
    g.fillStyle = C(0.9); g.beginPath(); g.moveTo(cx, cy - R + 2); g.lineTo(cx - 5 * s, cy - R - 7 * s); g.lineTo(cx + 5 * s, cy - R - 7 * s); g.closePath(); g.fill();
    g.fillStyle = 'rgba(2,9,14,0.6)'; g.fillRect(cx - 22 * s, cy - R + 36 * s, 44 * s, 18 * s);
    g.strokeStyle = C(0.6); g.strokeRect(cx - 22 * s + 0.5, cy - R + 36 * s + 0.5, 44 * s, 18 * s);
    this.text(String(Math.round(hdg) % 360).padStart(3, '0'), cx, cy - R + 50 * s, 13, C(1), 'center', 700);

    // Four bright arcs turn slowly inside the ring.
    g.strokeStyle = C(0.45); g.lineWidth = 2.5 * s;
    for (let i = 0; i < 4; i++) { const a = this.t * 0.12 + i * Math.PI / 2 + Math.PI / 4; g.beginPath(); g.arc(cx, cy, R * 0.8, a - 0.2, a + 0.2); g.stroke(); }
    g.strokeStyle = C(0.22); g.lineWidth = 1; g.beginPath(); g.arc(cx, cy, R * 0.4, 0, 6.283); g.stroke();

    // Reticle: fine lines with a gap at the centre, and marks along them.
    const col = onFoe ? HOT : C(0.9), gap = (10 + (this.hitT > 0 ? 5 : 0)) * s;
    g.strokeStyle = col; g.lineWidth = 1;
    g.beginPath();
    g.moveTo(cx - R * 0.72, cy); g.lineTo(cx - gap, cy); g.moveTo(cx + gap, cy); g.lineTo(cx + R * 0.72, cy);
    g.moveTo(cx, cy - R * 0.4); g.lineTo(cx, cy - gap); g.moveTo(cx, cy + gap); g.lineTo(cx, cy + R * 0.72);
    for (let i = 1; i <= 6; i++) {
      const o = i * R * 0.1, t = (i % 2 ? 3 : 6) * s;
      g.moveTo(cx - o, cy - t); g.lineTo(cx - o, cy + t); g.moveTo(cx + o, cy - t); g.lineTo(cx + o, cy + t);
      g.moveTo(cx - t, cy + o); g.lineTo(cx + t, cy + o);
    }
    g.stroke();
    g.fillStyle = col; g.fillRect(cx - 1, cy - 1, 2, 2);
    // Corner brackets round the centre.
    const q = R * 0.2, ql = 9 * s;
    g.strokeStyle = C(0.6); g.lineWidth = 1.5; g.beginPath();
    for (const [ax, ay] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { g.moveTo(cx + ax * q, cy + ay * (q - ql)); g.lineTo(cx + ax * q, cy + ay * q); g.lineTo(cx + ax * (q - ql), cy + ay * q); }
    g.stroke();

    // Elevation scale on the left: the marks slide past a fixed pointer.
    const ex = cx - R * 0.62, eh = R * 0.34, deg = player.aimPitch * 180 / Math.PI, px = eh / 15;
    g.strokeStyle = C(0.5); g.lineWidth = 1; g.beginPath(); g.moveTo(ex, cy - eh); g.lineTo(ex, cy + eh);
    for (let e = Math.ceil((deg - 15) / 5) * 5; e <= deg + 15; e += 5) { const y = cy + (deg - e) * px; g.moveTo(ex, y); g.lineTo(ex - (e % 10 === 0 ? 9 : 5) * s, y); }
    g.stroke();
    g.fillStyle = C(0.9); g.beginPath(); g.moveTo(ex + 2, cy); g.lineTo(ex + 9 * s, cy - 4 * s); g.lineTo(ex + 9 * s, cy + 4 * s); g.closePath(); g.fill();
    this.text(`${deg >= 0 ? '+' : '−'}${Math.abs(deg).toFixed(0).padStart(2, '0')}°`, ex - 12 * s, cy + eh + 16 * s, 11, C(0.85), 'center', 600);
    this.text('ELV', ex - 12 * s, cy - eh - 8 * s, 10, C(0.55), 'center', 600);

    // Read-outs: range under the reticle, magnification beside it.
    const rng = player.aimDist >= 2590 ? '----' : String(Math.round(player.aimDist)).padStart(4, '0');
    this.text('RNG', cx - 34 * s, cy + R * 0.86, 10, C(0.55), 'right', 600);
    this.text(`${rng} M`, cx - 28 * s, cy + R * 0.86, 15, C(1), 'left', 700);
    this.text(`×${ZOOM_X[player.zoom] || 1}`, cx + R * 0.62, cy + R * 0.52, 20, C(1), 'center', 700);
    this.text('ZOOM', cx + R * 0.62, cy + R * 0.52 - 20 * s, 10, C(0.55), 'center', 600);

    // What the sight is on.
    if (tgt) {
      const tx = cx + R * 0.26, ty = cy - R * 0.5, tc = COL[tgt.team], sp = Math.hypot(tgt.vel.x, tgt.vel.y, tgt.vel.z) * 3.6;
      const td = Math.hypot(tgt.pos.x - player.pos.x, tgt.pos.y - player.pos.y, tgt.pos.z - player.pos.z);
      g.strokeStyle = tc; g.lineWidth = 1.5; g.beginPath(); g.moveTo(tx - 7 * s, ty - 12 * s); g.lineTo(tx - 7 * s, ty + 36 * s); g.stroke();
      this.text((NAMES[tgt.type] || tgt.type).toUpperCase(), tx, ty, 14, tc, 'left', 700);
      this.text(`DST ${Math.round(td)} M`, tx, ty + 15 * s, 11, C(0.9), 'left', 600);
      this.text(`SPD ${Math.round(sp)} KM/H`, tx, ty + 28 * s, 11, C(0.9), 'left', 600);
      if (!tgt.invulnerable) this.bar(tx, ty + 34 * s, 78 * s, 6, tgt.hp / tgt.maxHp, tc);
    }
    g.restore();
  }

  wrap(text, width, size) {
    const g = this.g; g.font = `500 ${Math.round(size * this.s)}px ${FONT}`;
    const out = []; let line = '';
    for (const word of text.split(' ')) {
      const t = line ? line + ' ' + word : word;
      if (g.measureText(t).width > width && line) { out.push(line); line = word; } else line = t;
    }
    if (line) out.push(line);
    return out;
  }

  radar(player, world, mission) {
    const g = this.g, s = this.s, R = (this.touch ? 66 : 84) * s, cx = this.w - R - 24 * s - this.inR, cy = R + (this.touch ? 14 : 24) * s, range = 1300;
    g.fillStyle = 'rgba(6,14,22,0.5)'; g.beginPath(); g.arc(cx, cy, R, 0, 6.283); g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.3)'; g.lineWidth = 1; g.beginPath(); g.arc(cx, cy, R, 0, 6.283); g.moveTo(cx + R * 0.5, cy); g.arc(cx, cy, R * 0.5, 0, 6.283); g.stroke();
    const sy = Math.sin(player.aimYaw), cyw = Math.cos(player.aimYaw);
    const put = (x, z, col, size, square, ring) => {
      const dx = x - player.pos.x, dz = z - player.pos.z;
      // Forward is up; +X is the machine's left.
      let px = -(dx * cyw - dz * sy), py = -(dx * sy + dz * cyw);
      const d = Math.hypot(px, py), k = d > range ? range / d : 1;
      px = cx + (px * k / range) * R; py = cy + (py * k / range) * R;
      g.fillStyle = col;
      if (ring) { g.strokeStyle = col; g.lineWidth = 1; g.beginPath(); g.arc(px, py, size, 0, 6.283); g.stroke(); }
      else if (square) g.fillRect(px - size, py - size, size * 2, size * 2);
      else { g.beginPath(); g.arc(px, py, size, 0, 6.283); g.fill(); }
    };
    for (const u of world.units) {
      if (!u.alive || u.def.part && u.type !== 'dn_engine') continue;
      const d = Math.hypot(u.pos.x - player.pos.x, u.pos.z - player.pos.z);
      if (d > range * 1.02 && !u.def.capital) continue;
      const col = world.friendly(u.team, player.team) ? COL[u.team === 0 ? 0 : u.team] : COL[u.team];
      const threat = !world.friendly(u.team, player.team) && (world.time - (u.firedAt ?? -9) < 2.5 || world.time - (u.hitAt ?? -9) < 4);
      if (threat && !u.def.capital) { put(u.pos.x, u.pos.z, '#ff3b2b', 3 + Math.sin(this.t * 9) * 0.8); continue; }
      put(u.pos.x, u.pos.z, col, u.def.capital ? 4 : u.def.structure ? 2.2 : 2, !!u.def.structure || !!u.def.capital);
    }
    g.globalAlpha = 0.75;
    for (const m of mission.marks) { const u = m.unit; if (u && !u.alive) continue; put(u ? u.pos.x : m.x, u ? u.pos.z : m.z, m.label === 'PROTECT' || m.label === 'CARRIER' ? COL[0] : AMBER, 3.6, false, true); }
    g.globalAlpha = 1;
    for (const m of world.shots.missiles) if (m.target === player) put(m.x, m.z, '#ffb02e', 2.2);
    for (const pd of world.pads) put(pd.x, pd.z, '#74ffd6', 3.5, false, true);
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(cx, cy - 6); g.lineTo(cx + 4.5, cy + 5); g.lineTo(cx - 4.5, cy + 5); g.closePath(); g.fill();
  }
}
