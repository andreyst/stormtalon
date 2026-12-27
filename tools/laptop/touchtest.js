(async () => {
  const g = __game, P = g.player, I = g.input, out = {};
  const wait = (s) => new Promise((r) => setTimeout(r, s * 1000));
  const ev = (type, id, x, y, el) => (el || document.elementFromPoint(x, y)).dispatchEvent(new PointerEvent(type, { pointerId: id, clientX: x, clientY: y, bubbles: true, cancelable: true, pointerType: 'touch' }));
  const btn = (k) => { const r = document.querySelector(`[data-k="${k}"]`).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
  P.invulnerable = true;
  out.padShown = document.getElementById('touch').classList.contains('show');
  // 1. Left thumb: push the stick forward.
  const p0 = P.pos.clone();
  ev('pointerdown', 1, 120, 300); ev('pointermove', 1, 120, 262, window); await wait(2);
  out.walk = { moved: +P.pos.distanceTo(p0).toFixed(1), speed: +P.speed.toFixed(1), stickY: +I.stickY.toFixed(2) };
  ev('pointermove', 1, 120, 240, window); await wait(1.5);
  const lit = () => document.querySelector('[data-k="boost"]').classList.contains('on');
  out.fullStick = +P.speed.toFixed(1);
  // 1b. SPRINT: a tap switches it on and it stays on; a second tap switches it off; so does stopping.
  let [sx, sy] = btn('boost');
  ev('pointerdown', 20, sx, sy); await wait(0.1); ev('pointerup', 20, sx, sy, window); await wait(1.5);
  out.sprintTap = { speed: +P.speed.toFixed(1), lit: lit() };
  ev('pointerdown', 21, sx, sy); await wait(0.1); ev('pointerup', 21, sx, sy, window); await wait(1.5);
  out.sprintTapOff = { speed: +P.speed.toFixed(1), lit: lit() };
  ev('pointerdown', 22, sx, sy); await wait(1.5); out.sprintHold = +P.speed.toFixed(1); ev('pointerup', 22, sx, sy, window); await wait(1.5);
  out.sprintHoldReleased = { speed: +P.speed.toFixed(1), lit: lit() };
  ev('pointerdown', 23, sx, sy); await wait(0.1); ev('pointerup', 23, sx, sy, window); await wait(1);
  // 2. Right thumb: drag to aim, while the left one still holds the stick.
  const y0 = P.aimYaw;
  ev('pointerdown', 2, 500, 180); ev('pointermove', 2, 600, 180, window); await wait(0.2); ev('pointerup', 2, 600, 180, window);
  out.look = +(P.aimYaw - y0).toFixed(3);
  ev('pointerup', 1, 120, 240, window); await wait(0.3);
  out.stickReleased = [I.stickX, I.stickY];
  await wait(0.6); out.sprintAfterStop = { key: I.down('ShiftLeft'), lit: lit() };
  // 3. Hold FIRE and drag from it.
  const [fx, fy] = btn('fire'); const y1 = P.aimYaw; let shots = 0; const fire = g.world.shots.fire.bind(g.world.shots); g.world.shots.fire = (...a) => { if (a[2] === P) shots++; return fire(...a); };
  ev('pointerdown', 3, fx, fy); await wait(0.1); ev('pointermove', 3, fx - 40, fy, window); await wait(0.9); ev('pointerup', 3, fx - 40, fy, window);
  out.fire = { shots, dragYaw: +(P.aimYaw - y1).toFixed(3), buttonsAfter: I.buttons };
  // 4. Hammer and seeker.
  const h0 = P.hammer, m0 = P.missiles;
  let [x, y] = btn('alt'); ev('pointerdown', 4, x, y); await wait(0.15); ev('pointerup', 4, x, y, window);
  [x, y] = btn('msl'); ev('pointerdown', 5, x, y); await wait(0.15); ev('pointerup', 5, x, y, window);
  out.heavy = { hammer: h0 - P.hammer, seekers: m0 - P.missiles, label: document.querySelector('[data-k="alt"]').textContent };
  // 5. Jump jets.
  [x, y] = btn('jump'); const a0 = P.pos.y; ev('pointerdown', 6, x, y); await wait(1); ev('pointerup', 6, x, y, window);
  out.jump = +(P.pos.y - a0).toFixed(1);
  // 6. Transform and fly with the stick.
  P.aimPitch = 0.5; [x, y] = btn('morph'); ev('pointerdown', 7, x, y); ev('pointerup', 7, x, y, window); await wait(2.5);
  out.jet = { mode: P.mode, speed: +P.speed.toFixed(0), labels: ['alt', 'jump', 'boost', 'morph'].map((k) => document.querySelector(`[data-k="${k}"]`).textContent).join(',') };
  const y2 = P.aimYaw, pt = P.aimPitch;
  ev('pointerdown', 8, 120, 300); ev('pointermove', 8, 172, 300, window); await wait(1); ev('pointermove', 8, 120, 248, window); await wait(0.5); ev('pointerup', 8, 120, 248, window);
  out.steer = { yaw: +(P.aimYaw - y2).toFixed(2), pitch: +(P.aimPitch - pt).toFixed(2) };
  out.boostCarried = I.down('ShiftLeft');
  [x, y] = btn('boost'); ev('pointerdown', 9, x, y); await wait(0.1); ev('pointerup', 9, x, y, window); await wait(1.5); out.boost = +P.speed.toFixed(0);
  ev('pointerdown', 9, x, y); await wait(0.1); ev('pointerup', 9, x, y, window); await wait(0.1); out.boostOff = !I.down('ShiftLeft');
  // 6b. ZOOM steps to 3x, 7x and back out.
  [x, y] = btn('zoom'); out.zoom = [];
  for (let i = 0; i < 3; i++) { ev('pointerdown', 30 + i, x, y); ev('pointerup', 30 + i, x, y, window); await wait(0.5); out.zoom.push(P.zoom + ':' + document.querySelector('[data-k="zoom"]').textContent + ':' + Math.round(g.view.camera.fov)); }
  // 7. Pause and resume.
  [x, y] = btn('pause'); ev('pointerdown', 10, x, y); ev('pointerup', 10, x, y, window); await wait(0.3);
  out.pause = { screen: document.getElementById('pause').classList.contains('show'), pad: document.getElementById('touch').classList.contains('show') };
  document.getElementById('resume').click(); await wait(0.5);
  out.resume = { screen: document.getElementById('pause').classList.contains('show'), pad: document.getElementById('touch').classList.contains('show'), mode: P.mode };
  return out;
})()
