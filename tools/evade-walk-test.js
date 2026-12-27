// Run in the page (shot.mjs --eval "$(cat evade-walk-test.js)"): how much damage the walker takes from
// each kind of ground fire while standing, walking, strafing, sprinting and jumping. Damage per 30 s.
(() => {
  const { world, player, input, mission } = window.__game, cam = window.__game.view.camera;
  const h = 1 / 30, out = {};
  // Stand on the flattest stretch of dry land on the map, so every gun has a clear line.
  let cx = 0, cz = 0, best = 1e9;
  for (let x = -2600; x <= 2600; x += 200) for (let z = -2600; z <= 2100; z += 200) {
    let lo = 1e9, hi = -1e9;
    for (let dx = -150; dx <= 150; dx += 75) for (let dz = -60; dz <= 560; dz += 60) { const g = world.surfaceAt(x + dx, z + dz); lo = Math.min(lo, g); hi = Math.max(hi, g); }
    if (lo > 3 && hi - lo < best && !world.units.some((u) => Math.hypot(u.pos.x - x, u.pos.z - z - 250) < 550)) { best = hi - lo; cx = x; cz = z; }
  }
  out.site = [cx, cz, +best.toFixed(1)];
  const put = (type, ang, r, o = {}) => { const [x, z] = type === 'gunship' || type === 'fighter' ? [cx + Math.sin(ang) * r, cz + Math.cos(ang) * r] : mission.land(cx + Math.sin(ang) * r, cz + Math.cos(ang) * r); return world.add(type, 1, x, z, o); };
  const setups = {
    tanks4: () => [[-0.3, 280], [0.1, 320], [0.4, 260], [0.0, 380]].map(([a, r]) => put('tank', a, r)),
    bastion2: () => [[-0.2, 420], [0.25, 460]].map(([a, r]) => put('bastion', a, r)),
    strider: () => [put('strider', 0, 400)],
    gunship2: () => [[0.3, 500], [-0.4, 550]].map(([a, r]) => put('gunship', a, r, { alt: 70 })),
    fighters3: () => [0, 1, 2].map((i) => put('fighter', 0.2 * i, 900, { alt: 300 })),
    warden: () => [put('warden', 0, 420)],
  };
  // Each pattern presses keys for time t. The walker faces the enemy (+Z from its start).
  const K = (on, ...codes) => { for (const c of codes) { if (on) input.keys.add(c); else input.keys.delete(c); } };
  const patterns = {
    stand: () => {},
    strafe: (t) => { const left = Math.floor(t / 4) % 2 === 0; K(left, 'KeyA'); K(!left, 'KeyD'); },                 // long, steady strafes
    weave: (t) => { const left = Math.floor(t / 1.3) % 2 === 0; K(left, 'KeyA'); K(!left, 'KeyD'); },                // changing direction often
    sprint: (t) => { const left = Math.floor(t / 1.6) % 2 === 0; K(left, 'KeyA'); K(!left, 'KeyD'); K(true, 'ShiftLeft'); },
    jump: (t) => { const left = Math.floor(t / 2) % 2 === 0; K(left, 'KeyA'); K(!left, 'KeyD'); K(t % 3 < 1.1, 'Space'); },
  };
  const run = (setupName, patName, secs = window.__secs || 90) => {
    for (const u of world.units) u.sleep = true;
    world.shots.n = 0; world.shots.missiles.length = 0;
    const us = setups[setupName]();
    for (const u of us) u.invulnerable = true;
    player.mode = 'walk'; player.m = 0; player.alive = true; player.place(cx, cz, 0);
    const dmg = {}; let total = 0, hits = 0;
    const orig = player.hurt;
    player.hurt = function (amount, by) { const k = by ? by.type : 'none'; dmg[k] = (dmg[k] || 0) + amount; total += amount; hits++; };
    for (let t = 0; t < secs; t += h) {
      K(false, 'KeyA', 'KeyD', 'ShiftLeft', 'Space');
      patterns[patName](t);
      player.aimYaw = 0; player.energy = Math.max(player.energy, 50); player.hp = 1000;
      player.update(h); world.update(h); world.fx.update(h, cam.position); input.endFrame();
    }
    K(false, 'KeyA', 'KeyD', 'ShiftLeft', 'Space');
    player.hurt = orig;
    for (const u of us) { u.invulnerable = false; world.destroy(u, null); }
    out[`${setupName}/${patName}`] = `${Math.round(total * 30 / secs)} (${hits} hits)`;
  };
  for (const s of (window.__evade || 'tanks4,bastion2,strider,gunship2,fighters3').split(',')) for (const p of (window.__pats || 'stand,strafe,weave,sprint,jump').split(',')) { try { run(s, p); } catch (e) { out[`${s}/${p}`] = String(e && e.stack || e).slice(0, 200); } }
  return out;
})()
