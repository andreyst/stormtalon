// Enemy behaviour and cover:   shot.mjs --q "quality=low&auto=1&lite&m=first-light" --eval "$(cat tactics-test.js)"
//  1. a building between a tank and the Talon stops the tank's shells (and the tank holds fire or moves);
//  2. a home between a Concord tank and its target is shot through and wrecked;
//  3. tanks drive out from under mortar bombs lobbed from far away, and are caught by ones from close in;
//  4. a fighter with the Talon on its tail breaks away;
//  5. tanks drive round buildings, not through them.
(async () => {
  const { heightAt, clearLine } = await import('/src/world/height.js');
  const g = __game, p = g.player, w = g.world, I = g.input, out = [], h = 1 / 30;
  p.invulnerable = false; p.hurt0 = p.hurt;
  for (const u of w.units) u.sleep = true;
  g.mission.battle.flows.length = 0; g.mission.def = { ...g.mission.def, stages: [{ text: '', done: () => false }] };
  const step = (sec, fn) => { for (let t = 0; t < sec; t += h) { fn && fn(t); p.update(h); w.update(h); I.endFrame(); } };
  const heal = () => { p.hp = 1000; p.shield = 320; p.alive = true; };
  const T = g.mission.site('town'), S = g.mission.site('sparrow');

  // 1. Cover behind Sparrow's headquarters: the tank is held in place first, then let loose.
  {
    const hq = g.mission.vars.hq, tx = hq.pos.x, tz = hq.pos.z + 150, tank = w.add('tank', 1, tx, tz, {});
    let dmg = 0, shots = 0, first = -1, clock = 0; const hurt = p.hurt.bind(p), fire = w.shots.fire.bind(w.shots);
    p.hurt = (a, by) => { dmg += a; if (first < 0) first = clock; hurt(a, by); };
    w.shots.fire = (...a) => { if (a[2] === tank) shots++; return fire(...a); };
    const hold = (pin) => (t) => { clock = t; tank.target = p; heal(); if (pin) { tank.pos.x = tx; tank.pos.z = tz; } };
    const line = () => (w.blocker(tank.pos.x, tank.pos.y + 2, tank.pos.z, p.pos.x, p.pos.y + 3, p.pos.z, p) ? 'blocked' : clearLine(tank.pos.x, tank.pos.y + 2, tank.pos.z, p.pos.x, p.pos.y + 3, p.pos.z) ? 'clear' : 'hill');
    p.place(hq.pos.x, hq.pos.z - 45, 0); heal(); step(0.2, hold(true)); const l1 = line(); dmg = 0; shots = 0;
    step(15, hold(true)); const r1 = `${shots} shots, ${Math.round(dmg)} damage (line ${l1})`;
    // The same distance from the tank, somewhere it can see.
    let l2 = 'none found';
    for (let a = 1.2; a < 5.1; a += 0.15) {
      const x = tx + Math.sin(a) * 195, z = tz + Math.cos(a) * 195;
      if (Math.abs(heightAt(x, z) - heightAt(tx, tz)) > 3 || w.inBlock(x, z, 6)) continue;
      p.place(x, z, 0); if (line() === 'clear') { l2 = 'clear'; break; }
    }
    heal(); dmg = 0; shots = 0; step(15, hold(true)); const r2 = `${shots} shots, ${Math.round(dmg)} damage (line ${l2})`;
    p.place(hq.pos.x, hq.pos.z - 45, 0); heal(); dmg = 0; first = -1; step(30, hold(false));
    out.push(`cover, tank held in place 195 m away, 15 s each: behind the headquarters ${r1}; in the open ${r2}`);
    out.push(`cover, tank free to move: ${first < 0 ? 'no hit in 30 s' : `first hit after ${first.toFixed(1)} s`}, having driven ${Math.round(Math.hypot(tank.pos.x - tx, tank.pos.z - tz))} m for a line`);
    w.destroy(tank); p.hurt = hurt; w.shots.fire = fire;
  }
  // 2. A home in the line of fire.
  {
    const house = w.units.filter((u) => u.type === 'house').sort((a, b) => a.pos.z - b.pos.z)[3];
    const dx = 0, dz = -1, foe = w.add('tank', 1, house.pos.x + dx * 90, house.pos.z + dz * 90, {}), ours = w.add('tank', 0, house.pos.x - dx * 14, house.pos.z - dz * 14, {});
    ours.sleep = true; ours.hp = ours.maxHp = 5000; const hp0 = house.hp, n0 = g.mission.homes();
    p.place(T.x + 34, T.z, 0); p.invulnerable = true;
    step(40, () => { foe.target = ours; });
    out.push(`home in the way: it went from ${hp0} to ${Math.round(house.hp)} hp in 40 s${house.alive ? '' : ' (destroyed)'}; homes standing ${n0} -> ${g.mission.homes()}; the tank behind it lost ${Math.round(5000 - ours.hp)}`);
    w.destroy(foe); w.destroy(ours);
  }
  // 3. Mortar bombs against tanks that can see them coming. The tank stands on open, level ground with
  //    the Talon near it (and hidden, so the tank has nothing to chase); the bomb comes from `dist` away.
  {
    let spot = null;
    for (let r = 250; r < 700 && !spot; r += 50) for (let a = 0; a < 6.2 && !spot; a += 0.3) {
      const x = T.x + Math.sin(a) * r, z = T.z + Math.cos(a) * r; let ok = !w.inBlock(x, z, 45);
      for (let k = 0; k < 8 && ok; k++) { const h = heightAt(x + Math.sin(k * 0.785) * 55, z + Math.cos(k * 0.785) * 55); if (h < 3 || Math.abs(h - heightAt(x, z)) > 6) ok = false; }
      if (ok) spot = { x, z };
    }
    if (!spot) out.push('mortar on a tank: no open ground found');
    else {
      p.hidden = true;
      const run = (dist) => {
        let hit = 0, moved = 0; const n = 12;
        for (let i = 0; i < n; i++) {
          p.place(spot.x + 70, spot.z, 0);
          const tk = w.add('tank', 1, spot.x, spot.z, {}); tk.id = 1000 + i * 3;              // ids out of step with the bombs', as they are in play: about four crews in five see a bomb coming
          step(0.5);
          const Tm = Math.max(1.3, Math.min(6.5, 1.1 + dist / 150)), a = i * 0.52, x0 = tk.pos.x + Math.sin(a) * dist, z0 = tk.pos.z + Math.cos(a) * dist, y0 = tk.pos.y + 4, sx = tk.pos.x, sz = tk.pos.z;
          w.shots.fire({ kind: 'shell', speed: 1, dmg: 300, splash: 22, life: 9, grav: 28, width: 0.9, trail: 0.05, sound: 'cannon', name: 'hammer' }, 0, p, x0, y0, z0, (tk.pos.x - x0) / Tm, 14 * Tm, (tk.pos.z - z0) / Tm);
          const hp0 = tk.hp; step(Tm + 0.6);
          moved += Math.hypot(tk.pos.x - sx, tk.pos.z - sz);
          if (!tk.alive || tk.hp < hp0 - 60) hit++;
          if (tk.alive) w.destroy(tk);
        }
        return `${hit} of ${n} (moved ${Math.round(moved / n)} m)`;
      };
      out.push(`mortar on a tank, badly hit: from 90 m ${run(90)}; from 300 m ${run(300)}; from 600 m ${run(600)}`);
      p.hidden = false;
    }
  }
  // 4. A fighter with the Talon behind it.
  {
    const f = w.add('fighter', 1, 0, 2600, { alt: 300, yaw: 0 }); f.sleep = false;
    p.pos.set(0, 300 + Math.max(0, 0), 2600 - 260); p.mode = 'jet'; p.m = 1; p.vel.set(0, 0, 118); p.aimYaw = 0; p.aimPitch = 0; p.attY = 0; p.attP = 0; p.grounded = false; p.energy = 100; p.invulnerable = true;
    const yaw0 = f.yaw; let evadeAt = -1, turned = 0;
    step(6, (t) => { p.aimYaw = Math.atan2(f.pos.x - p.pos.x, f.pos.z - p.pos.z); p.aimPitch = Math.atan2(f.pos.y - p.pos.y, Math.hypot(f.pos.x - p.pos.x, f.pos.z - p.pos.z)); p.energy = 100; if (f.state === 'evade' && evadeAt < 0) evadeAt = t; turned = Math.max(turned, Math.abs(Math.atan2(Math.sin(f.yaw - yaw0), Math.cos(f.yaw - yaw0)))); });
    out.push(`fighter chased from 260 m: ${evadeAt < 0 ? 'never broke away' : `broke away after ${evadeAt.toFixed(1)} s`}, turned ${Math.round(turned * 57.3)} degrees in 6 s, then targets ${f.target === p ? 'the Talon' : f.target ? f.target.type : 'nothing'}`);
    w.destroy(f); p.mode = 'walk';
  }
  // 5. A tank sent through the middle of the town.
  {
    p.place(T.x + 34, T.z, 0);
    const tk = w.add('tank', 0, T.x - 180, T.z + 60, { goal: { x: T.x + 190, z: T.z - 40 } }); tk.sleep = false;
    let inside = 0, n = 0; step(60, () => { n++; if (w.inBlock(tk.pos.x, tk.pos.z, 0)) inside++; tk.target = null; });
    out.push(`tank through the town: ${Math.round(Math.hypot(tk.pos.x - (T.x + 190), tk.pos.z - (T.z - 40)))} m from its goal after 60 s, inside a building for ${inside} of ${n} frames`);
  }
  return out.join('\n');
})()
