// Stormtalon: loading, menus and the main loop.
import * as THREE from 'three';
import { createView } from './render.js';
import { buildHeights, bakeSunShade, heightAt } from './world/height.js';
import { createTerrain, loadGroundTextures } from './world/terrain.js';
import { createWater } from './world/water.js';
import { createAnchor } from './world/anchor.js';
import { AnchorSolid } from './world/anchor-shape.js';
import { createForest } from './world/forest.js';
import { createStormWall } from './world/stormwall.js';
import { SUN_DIR } from './world/sky.js';
import { REGIONS } from './game/worlds.js';
import { MISSIONS } from './game/campaign.js';
import { loadModels, warmModels, uploadModels, usedModels, missingModels } from './models/registry.js';
import { TOUCH, store } from './util.js';
import { FX } from './game/fx.js';
import { Audio } from './game/audio.js';
import { Input } from './game/input.js';
import { World } from './game/world.js';
import { Player, ZOOM_X } from './game/player.js';
import { Mission } from './game/mission.js';
import { Hazards } from './game/hazards.js';
import { Hud } from './game/hud.js';

const P = new URLSearchParams(location.search);
const $ = (id) => document.getElementById(id);
const show = (id) => { for (const s of document.querySelectorAll('.screen')) s.classList.toggle('show', s.id === id); };
const progress = () => Math.min(MISSIONS.length, Number(store.get('st.progress')) || 0);
// What each mission won so far left behind (homes burnt, crews lost, what was destroyed): later missions read it.
const past = () => { try { return JSON.parse(store.get('st.out') || '{}'); } catch { return {}; } };
const go = (id, launch = true) => { const q = new URLSearchParams(); q.set('m', id); if (launch) q.set('go', '1'); if (P.get('quality')) q.set('quality', P.get('quality')); location.search = q.toString(); };

async function main() {
  document.body.classList.toggle('touch', TOUCH);
  const mi = Math.max(0, MISSIONS.findIndex((m) => m.id === P.get('m')));
  const def = P.get('m') ? MISSIONS[mi] : MISSIONS[Math.min(progress(), MISSIONS.length - 1)];
  const region = REGIONS[def.region];
  const quality = P.get('quality') || store.get('st.quality') || (TOUCH ? 'phone' : 'high');
  const auto = P.get('auto') === '1';
  const step = (f, text) => { $('loadbar').style.width = f * 100 + '%'; $('loadtext').textContent = text; return new Promise((r) => setTimeout(r, 30)); };

  await step(0.1, 'Reading the weather');
  const view = createView($('view'), quality, region);
  await step(0.3, 'Raising the islands');
  // Only the places this mission builds on are cleared and paved; the rest stay wild.
  { const src = String(def.setup) + def.stages.map((st) => String(st.start || '')).join(''), used = new Set([...src.matchAll(/(?:g\.base|town|g\.town)\(\s*(?:g,\s*)?'([\w-]+)'/g)].map((m) => m[1]));
    for (const st of region.sites) st.idle = !used.has(st.id); }
  buildHeights(region);
  bakeSunShade(SUN_DIR.x, SUN_DIR.y, SUN_DIR.z);
  const tex = await loadGroundTextures(view.quality.tex);
  view.scene.add(createTerrain(tex, region), createWater(region));
  await step(0.45, 'Growing the forests');
  // lite: stand-in models and no forest, for headless test runs that have little memory.
  const lite = P.has('lite');
  const forest = lite ? new THREE.Group() : await createForest(region, view.quality, region.sunPower ?? 3.4);
  view.scene.add(forest);
  await step(0.6, 'Arming the fleets');
  // Only the machines and buildings this mission uses are loaded (tools/mission-models.mjs lists them).
  let only = null;
  try { const all = await (await fetch('assets/models/missions.json', { cache: 'no-cache' })).json(); if (all[def.id] && !P.has('allmodels')) only = ['talon', ...all[def.id]]; } catch {}
  await loadModels((f) => { $('loadbar').style.width = 60 + f * 35 + '%'; }, { proxiesOnly: lite, small: !!view.quality.small, only });
  uploadModels(view.renderer);      // on to the graphics card now, so the decoded pictures can be dropped
  window.__models = { used: usedModels, missing: missingModels };
  // If the browser takes the graphics context away (phones do, under memory pressure), start again cleanly.
  $('view').addEventListener('webglcontextlost', (e) => { e.preventDefault(); state = 'lost'; show('loading'); $('loadtext').textContent = 'Graphics were reset. Tap to reload'; $('loading').onclick = () => location.reload(); });
  view.scene.add(createAnchor(region.anchor));
  view.scene.add(createStormWall(region));
  await step(1, 'Ready');

  const audio = new Audio(), input = new Input($('view')), hud = new Hud($('hud'));
  const fx = new FX(view.scene, view.quality);
  const world = new World(view, fx, audio);
  world.anchor = region.anchor; world.anchorSolid = region.anchor ? new AnchorSolid(region.anchor) : null;
  let player = null, mission = null, hazards = null;
  let state = 'menu', time = 0, frames = 0;

  // ---- Screens -----------------------------------------------------------------------------------

  function menu() {
    state = 'menu'; show('menu');
    const done = progress(), box = $('missions');
    box.innerHTML = '';
    MISSIONS.forEach((m, i) => {
      const b = document.createElement('button');
      // Missions unlock in order (the owner's choice, 2026-12-27). `?all` opens every one, for testing.
      b.className = 'mission' + (i === done ? ' next' : ''); b.disabled = i > done && !P.has('all');
      b.innerHTML = `<span class="n">${i + 1}</span><span><div class="t"></div><div class="p"></div></span><span class="s">${i < done ? 'DONE' : i === done ? 'NEXT' : ''}</span>`;
      b.querySelector('.t').textContent = m.title; b.querySelector('.p').textContent = m.place;
      b.onclick = () => { audio.start(); audio.ui('click'); if (m === def) brief(); else go(m.id); };
      box.appendChild(b);
    });
  }

  function brief() {
    state = 'brief'; show('brief');
    $('briefPlace').textContent = `Mission ${MISSIONS.indexOf(def) + 1} · ${def.place}`;
    $('briefTitle').textContent = def.title;
    $('briefText').innerHTML = '';
    for (const t of def.brief) { const p = document.createElement('p'); p.textContent = t; $('briefText').appendChild(p); }
    // What earlier missions left behind that changes this one.
    for (const t of def.carry ? def.carry(past()) : []) { const p = document.createElement('p'); p.className = 'carry'; p.textContent = t; $('briefText').appendChild(p); }
    $('launch').focus();
  }

  async function launch() {
    audio.start();
    $('launch').textContent = 'Preparing'; $('launch').disabled = true;
    await new Promise((r) => setTimeout(r, 30));
    player = new Player(world, view, input);
    world.player = player;
    player.msg = (t) => hud.message(t);
    world.onHit = () => { hud.hitT = 0.12; };
    mission = new Mission(def, region, world, player, hud, past());
    hazards = new Hazards(world, view, region);
    mission.start();
    // Build every shader now, so the first minute of the fight does not stutter.
    const extra = warmModels(view.scene);
    try { await view.renderer.compileAsync(view.scene, view.camera); } catch (e) { console.warn(e); }
    for (const o of extra) view.scene.remove(o);
    uploadModels(view.renderer);
    show(null);
    state = 'play';
    if (!auto) input.lock();
    window.__game = { world, player, mission, view, input };
  }

  // With a mouse, play only continues once the browser has given the mouse back: resuming asks
  // for it and onLockChange does the rest. The browser refuses for about a second after Esc and
  // when no click preceded the request, so a refusal is retried briefly and then asks for a click.
  let lockTries = 0, lockTimer = 0;
  const hint = (s) => { $('pauseHint').textContent = s; };
  function resume() { clearTimeout(lockTimer); state = 'play'; show(null); hint(''); audio.suspend(false); }
  function pause(on) {
    if (on && state === 'play') { state = 'pause'; show('pause'); hint(''); $('pauseObj').textContent = mission.objective; audio.suspend(true); }
    else if (!on && state === 'pause') {
      if (input.touch || auto) resume();
      else { lockTries = 0; clearTimeout(lockTimer); input.lock(); }
    }
  }

  function finish(won) {
    state = 'end'; input.unlock();
    const i = MISSIONS.indexOf(def), last = i === MISSIONS.length - 1;
    // Saved the moment it is won: closing the game before the end screen must not lose it.
    const out = won ? mission.outcome() : null;
    if (won) { store.set('st.progress', Math.max(progress(), i + 1)); const all = past(); all[def.id] = out.save; store.set('st.out', JSON.stringify(all)); }
    setTimeout(() => {
      show('end');
      $('endKind').textContent = won ? (last ? 'The campaign is over' : 'Mission complete') : 'Mission failed';
      $('endTitle').textContent = def.title;
      $('endText').innerHTML = '';
      const p = document.createElement('p'); p.textContent = won ? def.win : mission.reason; $('endText').appendChild(p);
      // What it cost, and what carries into the missions after it.
      if (out && out.lines.length) { const ul = document.createElement('ul'); ul.className = 'tally'; for (const t of out.lines) { const li = document.createElement('li'); li.textContent = t; ul.appendChild(li); } $('endText').appendChild(ul); }
      $('endStats').textContent = `Destroyed ${player.kills}  ·  Score ${player.score}  ·  Time ${Math.floor(mission.time / 60)}:${String(Math.floor(mission.time % 60)).padStart(2, '0')}`;
      $('endNext').style.display = won && !last ? '' : 'none';
      $('endRetry').className = won ? '' : 'primary';
      (won && !last ? $('endNext') : $('endRetry')).focus();
    }, won ? 2500 : 3500);
  }

  $('launch').onclick = launch;
  $('briefBack').onclick = menu;
  $('resume').onclick = () => pause(false);
  $('restart').onclick = $('endRetry').onclick = () => go(def.id);
  $('toMenu').onclick = $('endMenu').onclick = () => { location.search = ''; };
  $('endNext').onclick = () => go(MISSIONS[MISSIONS.indexOf(def) + 1].id);
  input.onPause = () => pause(true);
  input.onLockChange = (locked) => {
    if (locked) { if (state === 'pause') resume(); } else if (state === 'play' && !auto) pause(true);
  };
  input.onLockFail = () => {
    if (state === 'play' && !auto) pause(true);              // refused at launch: wait, do not fly blind
    if (state !== 'pause') return;
    clearTimeout(lockTimer);
    if (++lockTries <= 5) { hint('Taking the mouse back…'); lockTimer = setTimeout(() => { if (state === 'pause') input.lock(); }, 300); }
    else hint('Click anywhere to take the mouse back');
  };
  $('pause').addEventListener('click', (e) => { if (!e.target.closest('button')) pause(false); });
  addEventListener('keydown', (e) => { if (e.code === 'Escape' && state === 'pause' && !e.repeat) pause(false); });

  // Settings.
  $('quality').value = quality; $('sens').value = input.sens; $('vol').value = audio.volume; $('invert').checked = input.invert;
  $('quality').onchange = (e) => { store.set('st.quality', e.target.value); location.reload(); };
  $('sens').oninput = (e) => { input.sens = Number(e.target.value); store.set('st.sens', input.sens); };
  $('vol').oninput = (e) => audio.setVolume(Number(e.target.value));
  $('music').checked = audio.musicOn; $('music').onchange = (e) => audio.setMusic(e.target.checked);
  $('invert').onchange = (e) => { input.invert = e.target.checked; store.set('st.invert', input.invert ? '1' : '0'); };

  // ---- Loop --------------------------------------------------------------------------------------

  const orbit = { x: region.carrier.x, z: region.carrier.z - 900 };
  const cam = view.camera, focus = new THREE.Vector3();
  const debugCam = P.get('cam') ? P.get('cam').split(',').map(Number) : null;
  const perf = { sim: 0, render: 0, hud: 0 };
  window.__stats = () => ({ ms: { sim: +perf.sim.toFixed(2), render: +perf.render.toFixed(2), hud: +perf.hud.toFixed(2) }, calls: view.renderer.info.render.calls, tris: view.renderer.info.render.triangles, programs: view.renderer.info.programs.length, units: world.units.length, trees: forest.userData.count, scale: +view.scale.toFixed(2) });
  let last = performance.now();
  function sim(dt) {
    player.update(dt);
    world.update(dt);
    hazards.update(dt);
    mission.update(dt);
    if (state === 'play' && mission.state !== 'play') finish(mission.state === 'won');
  }
  // Test hook: run the battle forward without drawing it.
  window.__ff = (sec, h = 1 / 30) => { for (let t = 0; t < sec; t += h) { sim(h); fx.update(h, cam.position); input.endFrame(); } return { t: +mission.time.toFixed(1), stage: mission.stage, state: mission.state, reason: mission.reason, units: world.units.length, hp: Math.round(player.hp), losses: world.kills }; };
  const dynRes = !P.has('auto') || P.has('dyn'), dyn = { t: 0, n: 0, last: performance.now(), hold: 0, rest: 0, tried: null };
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    input.show(state === 'play' && !P.has('nohud'));
    if (input.touch && player && state === 'play') {
      const jet = player.mode === 'jet';
      input.label('alt', jet ? 'BOMB' : 'MORTAR', jet ? player.bombs : player.hammer); input.label('zoom', player.zoom ? ZOOM_X[player.zoom] + '×' : 'ZOOM'); input.label('msl', 'SEEKER', player.missiles);
      input.label('jump', jet ? 'BRAKE' : 'JUMP'); input.label('boost', jet ? 'BOOST' : 'SPRINT'); input.label('morph', jet ? 'WALK' : 'FLY');
    }
    if (state === 'pause' || state === 'lost') return;
    time += dt; frames++;
    // Keep it smooth: if frames are slow for a second, render at a lower resolution; creep back up when there is room.
    if (dynRes && state === 'play') {
      dyn.t += Math.min(0.25, (now - dyn.last) / 1000); dyn.n++;
      if (dyn.t >= 1) {
        const avg = dyn.t / dyn.n;
        if (dyn.tried && avg > dyn.tried.avg * 0.9) {
          // The last step down bought nothing: the browser is capping frames (a phone saving power), so put it back.
          view.setScale(dyn.tried.scale); dyn.rest = time + 30; dyn.tried = null;
        } else {
          dyn.tried = null;
          if (avg > 1 / 42 && time > dyn.rest) { dyn.tried = { avg, scale: view.scale }; view.setScale(Math.max(0.5, view.scale * (avg > 1 / 25 ? 0.75 : 0.87))); dyn.hold = time + 12; }
          else if (avg < 1 / 55 && view.scale < 1 && time > dyn.hold) { view.setScale(Math.min(1, view.scale * 1.07)); dyn.hold = time + 4; }
        }
        dyn.t = 0; dyn.n = 0;
      }
    }
    dyn.last = now;
    const t0 = performance.now();
    if (state === 'play' || state === 'end') {
      sim(dt);
      audio.listen(cam.position, player.heading);
      audio.engine(player.mode === 'jet', player.speed, player.boosting, player.jumping, player.alive);
      audio.frame(dt, world, player);
      view.focusShadow(player.pos, player.mode === 'jet' ? 380 : 150);
    } else {
      // Behind the menus: a slow turn around the sea in front of the carrier.
      const a = time * 0.03 + 0.6, r = 1500;
      cam.position.set(orbit.x + Math.sin(a) * r, 260, orbit.z + Math.cos(a) * r);
      cam.position.y = Math.max(cam.position.y, heightAt(cam.position.x, cam.position.z) + 120);
      cam.lookAt(orbit.x, 60, orbit.z);
      view.focusShadow(focus.set(orbit.x, 0, orbit.z), 600);
    }
    if (P.has('side') && player && !P.has('watch')) { const q = player.pos, a = Number(P.get('side')) || 0.9, r = Number(P.get('dist')) || 24; cam.position.set(q.x + Math.sin(player.yaw + a) * r, q.y + 1.5, q.z + Math.cos(player.yaw + a) * r); cam.up.set(0, 1, 0); cam.lookAt(q.x, q.y - 2, q.z); }
    if (debugCam) { cam.position.set(debugCam[0], debugCam[1], debugCam[2]); cam.lookAt(debugCam[3], debugCam[4], debugCam[5]); }
    // watch=<unit type>[:n]: the camera sits beside the n-th living unit of that type (for checking models).
    if (P.has('watch') && world) {
      const [ty, nth] = P.get('watch').split(':'); const us = world.units.filter((u) => u.alive && (u.type === ty || u.modelName === ty)); const u = us[Number(nth) || 0];
      if (u) { const r = Number(P.get('dist')) || u.radius * 3 + 10, a = u.yaw + (Number(P.get('side')) || 0.9); cam.position.set(u.pos.x + Math.sin(a) * r, u.pos.y + u.cy + r * 0.28, u.pos.z + Math.cos(a) * r); cam.up.set(0, 1, 0); cam.lookAt(u.pos.x, u.pos.y + u.cy, u.pos.z); }
    }
    fx.update(dt, cam.position);
    const t1 = performance.now();
    view.render(time);
    const t2 = performance.now();
    hud.draw(dt, player, mission, world, cam, state === 'play' && !P.has('nohud'));
    const t3 = performance.now();
    perf.sim += (t1 - t0 - perf.sim) * 0.05; perf.render += (t2 - t1 - perf.render) * 0.05; perf.hud += (t3 - t2 - perf.hud) * 0.05;
    input.endFrame();
    if (frames > 40) window.__ready = true;
  }

  if (auto) launch(); else if (P.get('go') === '1') brief(); else menu();
  requestAnimationFrame(frame);
}

main().catch((e) => { console.error(e); window.__failed = String(e && e.stack || e); $('loadtext').textContent = 'Could not start: ' + e.message; });
