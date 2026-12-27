// Run in the page (shot.mjs --eval "$(cat evade-test.js)"): how much damage a jet takes from each
// kind of defence, flying straight and flying evasively. Prints damage per 30 s by weapon.
(() => {
  const { world, player, input } = window.__game, cam = window.__game.view.camera;
  const h = 1 / 30;
  const site = window.__game.mission.region.sites.find((s) => s.kind === 'base') || { x: 0, z: 0 };
  const cx = site.x, cz = site.z;
  const out = {};
  const setups = {
    flak3: () => [[0, 0], [60, 40], [-50, 70]].map(([x, z]) => world.add('flak', 1, cx + x, cz + z, {})),
    sam2: () => [[0, 0], [80, 0]].map(([x, z]) => world.add('sam', 1, cx + x, cz + z, {})),
    fighters3: () => [0, 1, 2].map((i) => world.add('fighter', 1, cx + 900 + i * 60, cz + 900, { alt: 300 })),
    warden: () => [world.add('warden', 1, cx, cz, {})],
    frigate: () => [world.add('frigate', 1, cx, cz, { alt: 200 })],
  };
  // Flight patterns: each returns the wanted yaw and pitch for time t and may set buttons.
  const patterns = {
    // Fly straight passes back and forth over the site at 220 m.
    straight: (t, st) => { st.alt = 220; },
    // The same passes, weaving left and right.
    weave: (t, st) => { st.alt = 220; st.weave = Math.sin(t * 1.6) * 0.9; },
    // The same passes on boost.
    boost: (t, st) => { st.alt = 220; st.boost = true; },
    // Dive straight at the first target, pull off at 250 m, extend, come round again.
    strafe: (t, st) => { st.strafe = true; },
    // Straight passes, but break hard across any missile that gets within 500 m.
    brk: (t, st) => { st.alt = 220; st.brk = true; },
  };
  const run = (setupName, patName, secs = window.__secs || 60) => {
    for (const u of world.units) u.sleep = true;
    world.shots.n = 0; world.shots.missiles.length = 0;
    const us = setups[setupName]();
    for (const u of us) { u.invulnerable = true; }
    player.mode = 'jet'; player.m = 1; player.alive = true;
    player.pos.set(cx - 1500, 320, cz); player.vel.set(130, 0, 0); player.aimYaw = Math.PI / 2; player.aimPitch = 0;
    const dmg = {}; let total = 0, hits = 0;
    const orig = player.hurt;
    player.hurt = function (amount, by) { const k = by ? by.type : 'none'; dmg[k] = (dmg[k] || 0) + amount; total += amount; hits++; };
    let heading = Math.PI / 2, phase = 'in';
    for (let t = 0; t < secs; t += h) {
      const st = {}; patterns[patName](t, st);
      const dx = cx - player.pos.x, dz = cz - player.pos.z, d = Math.hypot(dx, dz);
      const ground = Math.max(world.surfaceAt(player.pos.x, player.pos.z), 0);
      let wantYaw, wantPitch;
      if (st.strafe) {
        const tgt = us[0];
        const tx = tgt.pos.x - player.pos.x, ty = tgt.pos.y - player.pos.y, tz = tgt.pos.z - player.pos.z, td = Math.hypot(tx, ty, tz);
        if (phase === 'in' && td < 250) phase = 'out';
        if (phase === 'out' && d > 1300) phase = 'in';
        if (phase === 'in') { wantYaw = Math.atan2(tx, tz); wantPitch = Math.atan2(ty, Math.hypot(tx, tz)); }
        else { wantYaw = player.aimYaw; wantPitch = (350 - (player.pos.y - ground)) * 0.004; }
      } else {
        if (phase === 'in' && d > 1500 && (dx * Math.sin(heading) + dz * Math.cos(heading)) < 0) heading += Math.PI;   // gone past: turn back
        wantYaw = heading + (st.weave || 0);
        wantPitch = (st.alt - (player.pos.y - ground)) * 0.004;
        if (st.brk) for (const m of world.shots.missiles) {
          if (m.target !== player) continue;
          const mx = m.x - player.pos.x, mz = m.z - player.pos.z;
          if (Math.hypot(mx, mz, m.y - player.pos.y) > (window.__brk || 600)) continue;
          wantYaw = player.aimYaw + 2; break;      // keep turning hard one way until it has gone
        }
      }
      const ey = Math.atan2(Math.sin(wantYaw - player.aimYaw), Math.cos(wantYaw - player.aimYaw));
      player.aimYaw += Math.max(-2.5 * h, Math.min(2.5 * h, ey));
      player.aimPitch = Math.max(-1, Math.min(1, wantPitch));
      if (st.boost) { input.keys.add('ShiftLeft'); player.energy = 100; } else input.keys.delete('ShiftLeft');
      player.energy = Math.max(player.energy, 60); player.hp = 1000;
      player.update(h); world.update(h); world.fx.update(h, cam.position); input.endFrame();
    }
    player.hurt = orig; input.keys.delete('ShiftLeft');
    for (const u of us) { u.invulnerable = false; world.destroy(u, null); }
    const per30 = {}; for (const k in dmg) per30[k] = Math.round(dmg[k] * 30 / secs);
    out[`${setupName}/${patName}`] = { per30s: Math.round(total * 30 / secs), hits, by: per30 };
  };
  const which = (window.__evade || 'flak3,sam2,fighters3').split(',');
  for (const s of which) for (const p of (window.__pats || 'straight,weave,boost,strafe,brk').split(',')) { try { run(s, p); } catch (e) { out[`${s}/${p}`] = String(e && e.stack || e).slice(0, 300); } }
  return out;
})()
