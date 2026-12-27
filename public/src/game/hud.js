// The cockpit display, drawn on a 2D canvas over the 3D view.
import { TOUCH } from '../util.js';
import * as THREE from 'three';
import { clamp } from '../util.js';
import { CAST } from './campaign.js';

const COL = ['#62d0ff', '#ff5b47', '#c79bff', '#74ffd6'];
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

    // Objective markers.
    for (const m of mission.marks) {
      const ok = this.project(cam, m.x, m.y, m.z, p);
      const d = Math.hypot(m.x - player.pos.x, m.y - player.pos.y, m.z - player.pos.z);
      const col = m.label === 'PROTECT' || m.label === 'CARRIER' ? COL[0] : '#ffd34d';
      let x = p.x, y = p.y;
      const off = !ok || x < 40 || x > w - 40 || y < 40 || y > h - 40;
      if (off) {
        // Clamp to the edge of the screen and point the way.
        let dx = x - cx, dy = y - cy; if (!ok) { dx = -dx; dy = -dy; }
        const k = Math.min((cx - 46) / Math.abs(dx || 1), (cy - 46) / Math.abs(dy || 1));
        x = cx + dx * k; y = cy + dy * k;
        const a = Math.atan2(dy, dx);
        g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = col; g.beginPath(); g.moveTo(12, 0); g.lineTo(-7, -8); g.lineTo(-7, 8); g.closePath(); g.fill(); g.restore();
      } else {
        g.strokeStyle = col; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y - 11); g.lineTo(x + 9, y); g.lineTo(x, y + 11); g.lineTo(x - 9, y); g.closePath(); g.stroke();
        this.text(m.label, x, y - 17, 12, col, 'center');
        this.text(d > 1000 ? (d / 1000).toFixed(1) + ' km' : Math.round(d) + ' m', x, y + 26, 12, col, 'center');
      }
    }

    // Lock bracket.
    const lock = player.lock;
    if (lock && lock.alive && this.project(cam, lock.pos.x, lock.pos.y + lock.cy, lock.pos.z, p)) {
      const d = Math.hypot(lock.pos.x - cam.position.x, lock.pos.y - cam.position.y, lock.pos.z - cam.position.z);
      const r = clamp((lock.radius * 1.3 / d) * h * 0.9, 14, 120), on = player.lockT > 0.35;
      g.strokeStyle = on ? '#ff4433' : 'rgba(255,255,255,0.8)'; g.lineWidth = 2;
      const q = r * 0.4;
      g.beginPath();
      for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { g.moveTo(p.x + sx * r, p.y + sy * (r - q)); g.lineTo(p.x + sx * r, p.y + sy * r); g.lineTo(p.x + sx * (r - q), p.y + sy * r); }
      g.stroke();
      if (on) this.text('LOCK', p.x, p.y - r - 6, 12, '#ff4433', 'center');
      this.bar(p.x - 26, p.y + r + 6, 52, 6, lock.hp / lock.maxHp, COL[lock.team]);
    }

    // Crosshair.
    const hot = player.aimUnit && player.aimUnit.team !== player.team;
    g.strokeStyle = hot ? '#ff4433' : 'rgba(255,255,255,0.9)'; g.lineWidth = 2;
    const gap = 7 + (this.hitT > 0 ? 3 : 0), len = 9;
    g.beginPath();
    g.moveTo(cx - gap - len, cy); g.lineTo(cx - gap, cy); g.moveTo(cx + gap, cy); g.lineTo(cx + gap + len, cy);
    g.moveTo(cx, cy - gap - len); g.lineTo(cx, cy - gap); g.moveTo(cx, cy + gap); g.lineTo(cx, cy + gap + len);
    g.stroke();
    g.fillStyle = g.strokeStyle; g.fillRect(cx - 1, cy - 1, 2, 2);
    this.hitT -= dt;
    const tgt = player.aimUnit || (lock && lock.alive ? lock : null);
    if (tgt && tgt.alive) {
      this.text(NAMES[tgt.type] || tgt.type, cx, 70 * s, 18, COL[tgt.team], 'center', 700);
      if (!tgt.invulnerable) this.bar(cx - 90 * s, 78 * s, 180 * s, 9, tgt.hp / tgt.maxHp, COL[tgt.team]);
      this.text(Math.round(player.aimDist) + ' m', cx + 20, cy + 30, 12, 'rgba(255,255,255,0.7)');
    }
    // Where bombs would fall.
    if (jet && this.project(cam, player.bombAt.x, player.bombAt.y, player.bombAt.z, p)) {
      g.strokeStyle = '#ffd34d'; g.lineWidth = 1.5; g.beginPath(); g.arc(p.x, p.y, 9, 0, 6.283); g.moveTo(p.x - 14, p.y); g.lineTo(p.x + 14, p.y); g.stroke();
    }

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
      row('HAMMER', player.hammer, 24, h - 76 * s, !jet);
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
      this.text(this.bannerText, cx, h * 0.25, 30, '#fff', 'center', 700);
      g.globalAlpha = 1;
    }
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
      if (ring) { g.strokeStyle = col; g.lineWidth = 1.5; g.beginPath(); g.arc(px, py, size, 0, 6.283); g.stroke(); }
      else if (square) g.fillRect(px - size, py - size, size * 2, size * 2);
      else { g.beginPath(); g.arc(px, py, size, 0, 6.283); g.fill(); }
    };
    for (const u of world.units) {
      if (!u.alive || u.def.part && u.type !== 'dn_engine') continue;
      const d = Math.hypot(u.pos.x - player.pos.x, u.pos.z - player.pos.z);
      if (d > range * 1.02 && !u.def.capital) continue;
      const col = world.friendly(u.team, player.team) ? COL[u.team === 0 ? 0 : u.team] : COL[u.team];
      put(u.pos.x, u.pos.z, col, u.def.capital ? 4 : u.def.structure ? 2.2 : 2, !!u.def.structure || !!u.def.capital);
    }
    for (const m of mission.marks) put(m.x, m.z, '#ffd34d', 4.5, false, true);
    for (const pd of world.pads) put(pd.x, pd.z, '#74ffd6', 3.5, false, true);
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(cx, cy - 6); g.lineTo(cx + 4.5, cy + 5); g.lineTo(cx - 4.5, cy + 5); g.closePath(); g.fill();
  }
}
