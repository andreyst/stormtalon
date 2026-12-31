// The campaign: eight missions across four regions of Tessera.
//
// The story in one breath. Tessera is a storm world; people live only in the calm that surrounds
// each Anchor, a living tower grown by the planet. The Anchors are weakening. The Iron Concord
// means to cut the hearts out of the small ones to feed the great one over its capital and gather
// everyone there under ration. The island towns of the Meridian Compact live under those small
// Anchors and will not give them up. The Stormborn are those whose calm has already gone.
import { TEAM, markUnits, fmtTime } from './mission.js';

const { ALLY, CONCORD, RAIDER, WILD } = TEAM;
const A = 'ARLEN', D = 'DACE', V = 'VARN', H = 'HALE', M = 'MAREN', Q = 'QUINCE', S = 'ASHE', M_ = 'BRANN';

export const CAST = {
  ARLEN: 'Harbourmaster Tovah Arlen, Compact command', DACE: 'Dace, your wing', VARN: 'Marshal-Regent Ilse Varn',
  HALE: 'Captain Joss Hale, Iron Concord', BRANN: 'Sergeant Brann, Haven militia', MAREN: 'Maren', QUINCE: 'Factor Quince, Brokers\' Exchange', ASHE: 'Mother Ashe of the Stormborn',
};

const keyMarks = (g, tag, label = 'DESTROY') => markUnits(g.world.find((u) => u.tag === tag && u.def.key), label);
const tagMarks = (g, tag, label = 'DESTROY') => markUnits(g.units(tag), label);
const padMark = (g) => { const c = g.vars.carrier; return c ? [{ x: g.world.pads[0].x, y: c.spawn.y + 6, z: g.world.pads[0].z, label: 'CARRIER' }] : []; };
const townFail = (g) => (g.alive('town', (u) => u.type === 'ally_hq') === 0 ? `${g.vars.townName} has fallen.` : g.homes() < g.vars.homesMin ? `Too much of ${g.vars.townName} was destroyed.` : null);

// Things every mission needs: the carrier, and the Talon on its deck.
function common(g, o = {}) {
  const c = g.region.carrier;
  // The carrier lies bow-on to the islands; the Talon starts facing down the deck toward them.
  g.vars.carrier = g.world.carrier(c.x, c.z, c.yaw + Math.PI);
  g.player.place(g.vars.carrier.spawn.x, g.vars.carrier.spawn.z, c.yaw + Math.PI);
  g.spawn('fighter', ALLY, c.x, c.z - 500, o.wing ?? 2, { alt: 260, tag: 'wing' });
}
// What an earlier mission left behind (see Mission.outcome), or null.
const past = (g, id) => g.past[id] || null;

function town(g, id, o = {}) {
  const s = g.site(id), key = g.region.id + '/' + id, at = MISSIONS.indexOf(g.def);
  // Homes burnt out in an earlier battle stay burnt out, less the third that people have rebuilt since.
  let ruins = [];
  for (let i = at - 1; i >= 0; i--) { const r = g.past[MISSIONS[i].id]?.ruins?.[key]; if (r) { ruins = r; break; } }
  ruins = ruins.filter((n) => (n + at) % 3 !== 0).slice(0, 16);
  const hall = g.town(id, { ...o, ruins: new Set(ruins) });
  g.ruins[key] = new Set(ruins);
  // The town is lost when its hall falls or fewer than half its homes stand.
  g.vars.townName = s.name; g.vars.homes = hall.houses; g.vars.homesMin = Math.ceil(hall.houses * 0.5);
  if (o.tanks !== 0) g.spawn('tank', ALLY, s.x, s.z - s.r * 0.6, o.tanks ?? 5, { tag: 'guard', spread: 60 });
  return hall;
}

// How many crews guard Port Haven after First Light: the more that came home, the more there are.
const guards = (g) => { const f = past(g, 'first-light'); return f && f.sent ? Math.max(3, Math.min(7, 3 + Math.round(4 * f.crews / f.sent))) : 5; };
// What the briefing says about the state First Light left things in.
const afterFirstLight = (P, extra) => {
  const f = P['first-light']; if (!f) return [];
  const burnt = (f.ruins && f.ruins['shallows/town'] || []).length;
  return [`Port Haven after First Light: ${burnt ? `${burnt} homes were burnt out, and the town has rebuilt what it could` : 'not a home was lost'}. ${f.crews} of its ${f.sent} tank crews came back to guard it.`, ...extra(f)];
};

// n tanks posted round a place to hold it; they fight from there and do not chase. o.from: where they set out from.
function hold(g, team, post, n, tag, o = {}) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.28 + post.x, [x, z] = g.land(post.x + Math.sin(a) * 34, post.z + Math.cos(a) * 34);
    out.push(...g.spawn('tank', team, o.from ? o.from.x + i * 9 : x, o.from ? o.from.z : z, 1, { tag, post: { x, z, leash: o.leash ?? 60 } }));
  }
  return out;
}

export const MISSIONS = [
  // ------------------------------------------------------------------------------------------------
  {
    id: 'first-light', region: 'shallows', title: 'First Light', place: 'The Verdant Shallows',
    brief: [
      'Port Haven woke to engines. In the night the Iron Concord dug in at Outpost Sparrow across the strait, and at first light its armour took to the water. They have come for the Anchor that keeps our sky calm.',
      'Their Marshal-Regent says she is saving everyone: one great Anchor over her city, fed with the hearts of the small ones, and all of us brought in under ration. Nobody here was asked.',
      'You fly the only battle engine the Compact owns. Their tanks swim the strait in waves and will keep coming while Sparrow stands; ours are crossing the other way to assault it. You cannot be everywhere. Break Sparrow\'s headquarters to end it, and choose what you can afford to lose on the way.',
    ],
    win: 'Sparrow is burning and the town still stands. Among the Concord dead the harbour crews find ration cards, each stamped with a family size. They were promised their children would eat.',
    setup(g) {
      common(g);
      const hall = town(g, 'town', { tanks: 0 }), T = g.site('town'), S = g.site('sparrow');
      g.base('sparrow', 1, { keys: 4, flak: 3, bastion: 1, garrison: { tank: 3 } });
      const key = (type) => g.world.find((u) => u.tag === 'sparrow' && u.type === type)[0];
      const yard = key('factory'), hangar = key('hangar'), v = g.vars;
      Object.assign(v, { hall, yard, hangar, hq: key('hq'), radar: key('radar'), gen: key('generator') });
      v.hq.hp = v.hq.maxHp = 8000;      // dug in: it takes more than one pass to break
      // The places the battle is fought over. Armour swims the strait between the two beaches on the
      // Sparrow side and the two shores of Haven.
      const P = {
        town: { id: 'town', name: 'Port Haven', short: 'Haven', x: T.x, z: T.z, r: T.r + 30, fixed: true },
        east: { id: 'east', name: 'East Shore', short: 'East', x: 220, z: 1810, r: 150 },
        north: { id: 'north', name: 'North Shore', short: 'North', x: -470, z: 1630, r: 150 },
        beach: { id: 'beach', name: 'Sparrow Beach', short: 'Beach', x: 545, z: 1290, r: 140, side: CONCORD },
        sparrow: { id: 'sparrow', name: 'Sparrow', x: S.x, z: S.z, r: S.r + 20, side: CONCORD, fixed: true },
      };
      const B = g.fight(Object.values(P)), gate = { x: S.x, z: S.z + 160 }, west = { x: -140, z: 1260 };
      // The Compact: a garrison at the ends of the streets facing the shores, and a picket on each shore.
      const near = (q) => [...hall.spots].sort((a, b) => Math.hypot(a.x - q.x, a.z - q.z) - Math.hypot(b.x - q.x, b.z - q.z));
      for (const sp of [...near(P.east).slice(0, 2), ...near(P.north).slice(0, 2)]) g.spawn('tank', ALLY, sp.x, sp.z, 1, { tag: 'guard', post: { x: sp.x, z: sp.z, leash: 55 } });
      hold(g, ALLY, P.east, 2, 'picket'); hold(g, ALLY, P.north, 2, 'picket');
      hold(g, CONCORD, P.beach, 2, 'sparrow');
      // Pace: with nobody flying the Concord must win, and soon, or the pilot's part is moot. Measured over
      // seven runs (tools/front-test.js): a shore lost in the first 90 s, armour in the streets from about
      // 2 min, the first home burning at 3 to 4 min, the hall down at 4.5 to 5.5 min.
      // The Concord's armour: out of Sparrow's gate, down to the water, across, and up the road to town.
      const wave = (side, n, from = null) => g.spawn('tank', CONCORD, from ? from.x : gate.x + (side === 'east' ? 50 : -50), from ? from.z : gate.z, n,
        { tag: 'wave', swim: true, spread: 34, goal: from ? P[side] : side === 'east' ? P.beach : west, route: from ? [T] : [P[side], T] });
      wave('east', 4, { x: 420, z: 1560 }); wave('north', 3, { x: -330, z: 1400 });      // the first of them are already in the water
      B.flow({ first: 55, every: 55, when: () => yard.alive, send: (_, k) => {
        // With its radar up, Sparrow sees which shore is the weaker and lands there.
        const e = P.east.side === ALLY ? P.east.ally : -1, n = P.north.side === ALLY ? P.north.ally : -1;
        const side = v.radar.alive && e !== n ? (e < n ? 'east' : 'north') : k % 2 ? 'north' : 'east', count = Math.min(6, 4 + (k >> 1));
        wave(side, count);
        g.chat(D, `Armour leaving Sparrow for the ${side} shore. ${['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six'][count]} hulls going into the water.`);
      } });
      B.flow({ first: 90, every: 100, when: () => hangar.alive, send: () => {
        g.spawn('gunship', CONCORD, hangar.pos.x, hangar.pos.z, 2, { tag: 'wave', goal: 'town', alt: 70 });
        g.chat(D, 'Gunships lifting from Sparrow\'s hangar. They will be over the town in a minute.');
      } });
      // The Compact's assault: across from the east shore to Sparrow Beach and up to the gate.
      B.flow({ first: 45, every: 130, when: () => hall.alive && g.alive('assault') < 7, send: (_, k) => {
        g.spawn('tank', ALLY, P.east.x - 60, P.east.z + 60, k ? 3 : 5, { tag: 'assault', swim: true, spread: 30, goal: P.east, route: [P.beach, gate, S] });
        g.chat(M_, k ? 'More of ours going across to Sparrow.' : 'Assault force is in the water for Sparrow Beach. Five crews. Its guns will be waiting for them.');
      } });
      // And the town's militia, to whichever shore is thinnest.
      B.flow({ first: 130, every: 130, when: () => hall.alive && g.alive('guard') + g.alive('picket') < 7, send: () => {
        const to = [P.east, P.north].filter((p) => p.side === ALLY).sort((a, b) => a.ally - b.ally)[0];
        if (to) hold(g, ALLY, to, 2, 'picket', { from: { x: T.x, z: T.z - 60 } });
        else g.spawn('tank', ALLY, T.x, T.z - 60, 2, { tag: 'guard', post: { x: T.x, z: T.z - 60, leash: 80 } });
        g.chat(M_, to ? `Two more crews going out to the ${to.name.toLowerCase()}.` : 'Both shores are gone. Everything we have left is in the streets.');
      } });
      B.on = (ev, p) => {
        if (p.id === 'town') { if (ev === 'attack') g.say(A, 'They are in the streets. Every shell that misses one of us hits somebody\'s home. Talon, we need you here.'); else if (ev === 'held') g.chat(A, 'The streets are clear. For now.'); }
        else if (p.id === 'east' || p.id === 'north') {
          if (ev === 'attack') g.chat(M_, `${p.name}: armour coming ashore. ${p.ally} of us against ${p.foe}.`);
          else if (ev === 'lost') g.say(M_, `${p.name} is lost. They are on the road to town.`);
          else if (ev === 'held') g.chat(M_, `${p.name} holding. That wave is broken.`);
          else if (ev === 'taken') g.chat(M_, `${p.name} is ours again.`);
        } else if (p.id === 'beach') {
          if (ev === 'attack') g.chat(M_, 'Assault force is ashore at Sparrow Beach and under fire.');
          else if (ev === 'taken') g.say(M_, 'Sparrow Beach is ours. Going up to the gate.');
        } else if (p.id === 'sparrow' && ev === 'attack') g.say(M_, 'Assault force is at Sparrow\'s wire. Their bastion gun is taking us apart.');
      };
    },
    onKill(g, u) {
      const v = g.vars;
      if (u === v.yard) g.say(A, 'Their landing yard is burning. No more armour is coming across. What is already ashore is all there is.');
      else if (u === v.hangar) g.say(A, 'Hangar is down. Once these gunships are dealt with there will be no more.');
      else if (u === v.radar) { g.site('sparrow').fx = { ...g.site('sparrow').fx, blind: true }; g.say(D, 'Their radar is gone. Sparrow\'s guns are firing blind, and it can no longer see which shore is weak.'); }
      else if (u === v.gen) { g.site('sparrow').fx = { ...g.site('sparrow').fx, slow: true }; g.say(D, 'Generator is out. Their guns are being loaded by hand now.'); }
      else if (u.tag === 'assault' && g.alive('assault') === 0) g.chat(M_, 'The assault force is gone. All of them.');
      if (u.type === 'house') {
        const left = g.homes(), N = v.homes;
        for (const [f, line] of [[0.8, 'A fifth of the town is burning.'], [0.65, 'A third of Port Haven is gone. There will be nothing left to defend.']]) if (left === Math.floor(N * f)) g.say(A, line);
      }
    },
    result(g) {
      const v = g.vars, crews = g.world.count((u) => u.team === ALLY && u.def.ai === 'ground'), sent = crews + g.battle.lostU[ALLY];
      const lines = [`Port Haven: ${g.homes()} of ${v.homes} homes standing.`, `Compact armour: ${crews} of ${sent} crews came home.`];
      if (g.lost.own) lines.push(`${g.lost.own} of the lost homes fell to your own fire.`);
      if (!v.hangar.alive) lines.push('Sparrow\'s hangar burned with its aircraft: fewer fighters will fly against the evacuation.');
      if (!v.yard.alive) lines.push('Sparrow\'s landing yard burned: the Foundry will have less armour to call on.');
      return { lines, save: { crews, sent, hangar: !v.hangar.alive, yard: !v.yard.alive } };
    },
    stages: [
      {
        text: 'Destroy Sparrow\'s headquarters. Keep Port Haven standing.',
        start(g) {
          g.say(A, 'Talon, Arlen. Press E to unfold and fly, E again to come down on your feet. Guns on the left button, the mortar on the right.');
          g.say(A, 'Concord armour is in the strait, swimming for both our shores. The pickets are outnumbered. Without you they will not hold.');
          g.at(26, () => g.say(D, 'Sparrow feeds all of this. Its landing yard sends the armour and its hangar the gunships. Burn either one and that tap is shut.'));
          g.at(40, () => g.say(D, 'Or go straight for the headquarters and end it, if the town can last that long. Your call, Talon.'));
          g.at(150, () => g.say(D, 'Flak hits what flies and their tanks hit what walks. Walls stop shells: on foot, keep a building between you and their guns.'));
          g.at(200, () => g.say(V, 'Compact pilot. You are defending a tower that will be dead in ten years. I am offering your town a future. Stand down.'));
          g.at(212, () => g.say(A, 'Do not answer her. She has made this speech to every town she emptied.'));
        },
        marks: (g) => [...markUnits([g.vars.hq], 'HEADQUARTERS'), ...markUnits([g.vars.yard], 'YARD'), ...markUnits([g.vars.hangar], 'HANGAR'), ...markUnits([g.vars.radar], 'RADAR'), ...markUnits([g.vars.gen], 'GENERATOR'), ...tagMarks(g, 'wave', 'ARMOUR')],
        detail: (g) => `Homes ${g.homes()} of ${g.vars.homes}`,
        done: (g) => !g.vars.hq.alive,
        fail: townFail,
      },
    ],
  },

  // ------------------------------------------------------------------------------------------------
  {
    id: 'long-guns', region: 'shallows', title: 'The Long Guns', place: 'The Verdant Shallows',
    brief: [
      'The council has voted to send the children and the sick out to the far islets until this is over. Two airships lift from Port Haven within minutes.',
      'Their only course out runs under the guns of Ridge Battery on Westmark. Its flak and missiles will cut an airship in half.',
      'Clear the anti-aircraft guns before the airships arrive, keep the Concord fighters off them, and then finish the battery.',
    ],
    win: 'Both airships clear the strait. One of the nurses aboard radios a single word back to the harbour: "Through."',
    carry: (P) => afterFirstLight(P, (f) => (f.hangar ? ['Sparrow\'s hangar burned with its aircraft: fewer fighters will come for the airships.'] : [])),
    setup(g) {
      common(g); town(g, 'town', { tanks: guards(g) });
      g.vars.fewer = past(g, 'first-light')?.hangar ? 1 : 0;
      g.base('ridge', 2, { garrison: { fighter: 0 } });
      // The battery's own guns are the job: three flak and one missile battery.
      for (const u of g.world.find((q) => q.tag === 'ridge' && (q.type === 'flak' || q.type === 'sam'))) u.tag = 'aa';
    },
    stages: [
      {
        text: 'Destroy the anti-aircraft guns at Ridge Battery',
        start(g) {
          g.vars.lift = 150;
          g.say(A, 'The airships lift in two and a half minutes whether the sky is clear or not. The storm front will not wait for us.');
          g.say(D, 'Flak cannot track you on foot. Walk in under it.');
        },
        marks: (g) => tagMarks(g, 'aa', 'GUN'),
        detail: (g) => `${g.alive('aa')} guns   airships lift in ${fmtTime(g.vars.lift - g.stageT)}`,
        done: (g) => g.alive('aa') === 0 || g.stageT > g.vars.lift,
        fail: townFail,
      },
      {
        text: 'Protect the evacuation airships',
        start(g) {
          const t = g.site('town');
          g.vars.ships = g.spawn('airship', ALLY, t.x - 200, t.z - 100, 2, { tag: 'evac', alt: 210, hp: 3600, spread: 260, goal: { x: -3050, z: 1500 }, yaw: -1.57 });
          g.say(A, 'Airships are up. Four hundred people between them. Stay close.');
          g.at(25, () => { g.spawn('fighter', CONCORD, -1500, -900, 4 - g.vars.fewer, { tag: 'hunters', prey: 'evac', alt: 320, yaw: 0.3 }); g.say(D, 'Fighters from the north, going for the airships!'); });
          g.at(80, () => g.spawn('fighter', CONCORD, -2900, -400, 3 - g.vars.fewer, { tag: 'hunters', prey: 'evac', alt: 300, yaw: 0.5 }));
        },
        marks: (g) => [...markUnits(g.units('evac'), 'PROTECT'), ...tagMarks(g, 'hunters', 'FIGHTER'), ...tagMarks(g, 'aa', 'GUN')],
        detail: (g) => `${g.alive('evac')} of 2 airships`,
        done: (g) => g.vars.ships.every((u) => !u.alive || u.arrived) && g.alive('evac') > 0,
        fail: (g) => (g.alive('evac') === 0 ? 'Both evacuation airships were lost.' : townFail(g)),
      },
      {
        text: 'Destroy Ridge Battery',
        start(g) {
          g.say(A, 'They are clear. Now take those guns away from her for good.');
          g.at(20, () => g.say(H, 'Compact engine, this is Captain Hale, Ridge Battery. I had orders to fire on those airships. My gunners were slow to load. That is all I will say.'));
        },
        marks: (g) => keyMarks(g, 'ridge'),
        detail: (g) => `${g.keyLeft('ridge')} structures`,
        done: (g) => g.keyLeft('ridge') === 0,
        fail: townFail,
      },
    ],
  },

  // ------------------------------------------------------------------------------------------------
  {
    id: 'foundry', region: 'shallows', title: 'The Foundry', place: 'The Verdant Shallows',
    brief: [
      'The Concord is not only fighting here. At the Foundry on Verdance it is building the cutting heads for a Harvest Rig: the machine that takes an Anchor\'s heart out.',
      'Compact armour is advancing on it from the ruins of Sparrow. The Foundry is guarded by Striders, walking gun platforms heavier than anything we own.',
      'Break the Foundry. And watch the sky to the north: the Marshal-Regent answers every loss by reaching for the town.',
    ],
    carry: (P) => afterFirstLight(P, (f) => (f.yard ? ['Sparrow\'s landing yard burned: the Foundry has less armour to call on.'] : [])),
    win: 'The Foundry is slag. In its office the tank crews find the Harvest schedule. Our Anchor was not first on it. It was third.',
    setup(g) {
      common(g, { wing: 3 }); town(g, 'town', { tanks: guards(g) });
      g.base('foundry', 3, past(g, 'first-light')?.yard ? { garrison: { tank: 4 } } : {});
      const s = g.site('sparrow');
      g.spawn('flak', ALLY, s.x, s.z, 3, { tag: 'fwd', spread: 90 });
      g.world.prop('pad', s.x + 40, s.z + 20); g.world.pads.push({ x: s.x + 40, z: s.z + 20, r: 15 });
      g.spawn('tank', ALLY, s.x - 150, s.z - 180, 8, { tag: 'push', goal: 'foundry', spread: 90 });
    },
    stages: [
      {
        text: 'Destroy the Foundry\'s generators',
        start(g) {
          g.say(A, 'Our column is moving up from Sparrow. There is a repair pad there now if you need it: stand on it.');
          g.say(D, 'Striders at the Foundry. Four legs, twin guns. Hit them from the air, they cannot look up.');
        },
        marks: (g) => markUnits(g.world.find((u) => u.tag === 'foundry' && u.type === 'generator'), 'GENERATOR'),
        detail: (g) => `${g.alive('foundry', (u) => u.type === 'generator')} generators`,
        done: (g) => g.alive('foundry', (u) => u.type === 'generator') === 0,
        fail: townFail,
      },
      {
        text: 'Bombers are heading for Port Haven: shoot them down',
        start(g) {
          g.spawn('bomber', CONCORD, 600, -2600, 3, { tag: 'bombers', alt: 330, spread: 160, yaw: 0 });
          g.spawn('fighter', CONCORD, 400, -2800, 4, { tag: 'escort', alt: 380, yaw: 0 });
          g.say(V, 'You burn my foundry, pilot. Then understand the arithmetic. Every day this takes costs lives under my Anchor. I will shorten it.');
          g.say(A, 'Bombers, three of them, coming down the middle for the town. Talon, they are yours. Go!');
        },
        marks: (g) => tagMarks(g, 'bombers', 'BOMBER'),
        detail: (g) => `${g.alive('bombers')} bombers`,
        done: (g) => g.alive('bombers') === 0,
        fail: townFail,
      },
      {
        text: 'Finish the Foundry',
        start(g) { g.say(A, 'The town held. Go back and end it.'); g.at(25, () => g.say(D, 'She talks about arithmetic. My sister is in that town.')); },
        marks: (g) => keyMarks(g, 'foundry'),
        detail: (g) => `${g.keyLeft('foundry')} structures`,
        done: (g) => g.keyLeft('foundry') === 0,
        fail: townFail,
      },
    ],
  },

  // ------------------------------------------------------------------------------------------------
  {
    id: 'ash-market', region: 'cinder', title: 'Ash Market', place: 'The Cinder Reach',
    brief: [
      'The Cinder Reach had an Anchor once. It was the first one harvested, forty years ago, as a trial. The calm here is failing, the mountain has woken, and the people it sheltered became the Stormborn.',
      'The Brokers\' Exchange trades in the ash: it sold the Concord its drill heads, and it has offered to sell us the same. They are stored at Drillhead Depot under the mountain.',
      'Destroy the depot. Stay under the ash ceiling, where your engines can breathe, and keep clear of the vents. The Stormborn will come for everyone\'s salvage, ours included.',
    ],
    win: 'The drill heads are gone. Factor Quince sends an invoice for the lost stock, and under it, in another hand: "Seats on the last ship out of any Calm, priced by the day. Ask."',
    setup(g) {
      common(g);
      g.base('depot', 3); g.base('market', 2, { garrison: { tank: 3 } });
      g.world.harbour(g.site('market'), { boats: 0, lighthouse: false, freighters: 2 });   // the Exchange's ships
      const d = g.site('depot');
      g.spawn('tank', ALLY, d.x - 100, d.z + 700, 7, { tag: 'push', goal: 'depot', spread: 80 });
    },
    stages: [
      {
        text: 'Destroy Drillhead Depot',
        start(g) {
          g.say(A, 'Ash ceiling is at four hundred metres. Above it your intakes choke and you will burn energy three times as fast.');
          g.say(Q, 'Compact engine. Factor Quince, the Exchange. Everything in that depot is insured, so do as you like. I only ask that you remember who was civil.');
          g.at(50, () => { g.spawn('fighter', RAIDER, -2600, 2400, 5, { tag: 'raid', alt: 200, yaw: 0.8 }); g.spawn('gunship', RAIDER, -2300, 2600, 3, { tag: 'raid', alt: 80 }); g.say(D, 'Stormborn! They are shooting at the Concord. And at us. At everyone.'); });
          g.at(140, () => g.spawn('fighter', RAIDER, 2800, -2600, 5, { tag: 'raid', alt: 220, yaw: -2.2 }));
        },
        marks: (g) => keyMarks(g, 'depot'),
        detail: (g) => `${g.keyLeft('depot')} structures`,
        done: (g) => g.keyLeft('depot') === 0,
      },
      {
        text: 'The Stormborn are attacking the carrier: drive them off',
        start(g) {
          const c = g.region.carrier;
          g.spawn('fighter', RAIDER, c.x - 1500, c.z - 600, 6, { tag: 'raid2', alt: 180, goal: { x: c.x, z: c.z } });
          g.spawn('gunship', RAIDER, c.x + 1200, c.z - 900, 4, { tag: 'raid2', alt: 70, goal: { x: c.x, z: c.z } });
          g.say(A, 'Talon, they are on the carrier. They do not want to sink her, they want to strip her. Get back here.');
          g.at(30, () => g.say(S, 'Meridian ship. You have food for nine hundred and you are three hundred. We counted. We are only taking the difference.'));
        },
        marks: (g) => tagMarks(g, 'raid2', 'RAIDER'),
        detail: (g) => `${g.alive('raid2')} raiders`,
        done: (g) => g.alive('raid2') === 0,
        fail: (g) => (g.alive('carrier', (u) => u.type === 'carrier') === 0 ? 'The carrier is lost.' : null),
        end(g) { g.say(A, 'They are breaking off. ...Send a boat to Ashfall with the difference. Quietly.'); },
      },
    ],
  },

  // ------------------------------------------------------------------------------------------------
  {
    id: 'losing', region: 'cinder', title: 'What Losing Looks Like', place: 'The Cinder Reach',
    brief: [
      'Ashfall is the Stormborn town: houses built from wrecks, under the stump of a dead Anchor. Its people did not choose the storm. Their calm was taken from them and nobody came.',
      'The Concord has decided the raids end today. A frigate, bombers and a landing force are on their way to erase the town. The Marshal-Regent calls it mercy.',
      'Mother Ashe has asked for nothing. Harbourmaster Arlen is sending you anyway. For today the Stormborn fly with us. Hold Ashfall.',
    ],
    win: 'Ashfall stands. Mother Ashe walks out to where the Talon is cooling and puts her hand flat on its leg, the way you would thank a horse. Then she says: "The Concord took my Anchor when I was nine. Yours is next. I know where they keep the rig."',
    setup(g) {
      g.world.ally(ALLY, RAIDER);
      common(g); town(g, 'ashfall', { tanks: 3, flak: 4, max: 16 });
      const s = g.site('ashfall');
      g.spawn('fighter', RAIDER, s.x, s.z, 4, { tag: 'storm', alt: 200 });
      g.spawn('tank', RAIDER, s.x + 120, s.z - 150, 4, { tag: 'storm', spread: 60 });
      g.base('gantry', 2, { garrison: { fighter: 0 } });
    },
    stages: [
      {
        text: 'Stop the Concord landing force',
        start(g) {
          const s = g.site('ashfall');
          g.spawn('tank', CONCORD, s.x + 800, s.z + 80, 6, { tag: 'landing', goal: 'ashfall', spread: 60 });
          g.spawn('tank', CONCORD, s.x - 700, s.z + 150, 5, { tag: 'landing', goal: 'ashfall', spread: 60 });
          g.spawn('strider', CONCORD, s.x + 880, s.z - 60, 1, { tag: 'landing', goal: 'ashfall' });
          g.spawn('gunship', CONCORD, s.x, s.z - 1500, 3, { tag: 'landing', goal: 'ashfall', alt: 80 });
          g.say(S, 'So the Compact sends its engine. Why? We robbed you a week ago.');
          g.say(A, 'Because I have seen your children, Ashe. Talon: armour on both beaches. Go.');
        },
        marks: (g) => tagMarks(g, 'landing', 'ARMOUR'),
        detail: (g) => `${g.alive('landing')} left`,
        done: (g) => g.alive('landing') === 0 && g.stageT > 30,
        fail: townFail,
      },
      {
        text: 'Shoot down the bombers',
        start(g) {
          g.spawn('bomber', CONCORD, -2500, -1500, 4, { tag: 'bombers', alt: 300, spread: 170, yaw: 2.4 });
          g.spawn('fighter', CONCORD, -2700, -1300, 5, { tag: 'escort', alt: 340, yaw: 2.4 });
          g.say(D, 'Bombers from the north-west, four. Stay under the ash or you will fall out of the sky.');
          g.at(20, () => g.say(V, 'Arlen. You are defending thieves. They are what your people become if I fail. Look at them and tell me I am wrong to stop it.'));
          g.at(34, () => g.say(A, 'I am looking at them, Ilse. They are what you made.'));
        },
        marks: (g) => tagMarks(g, 'bombers', 'BOMBER'),
        detail: (g) => `${g.alive('bombers')} bombers`,
        done: (g) => g.alive('bombers') === 0,
        fail: townFail,
      },
      {
        text: 'Destroy the frigate Tithe',
        start(g) {
          const s = g.site('ashfall');
          g.spawn('frigate', CONCORD, s.x + 600, s.z - 1700, 1, { tag: 'tithe', alt: 200, goal: { x: s.x, z: s.z - 300 }, yaw: 3 });
          g.spawn('fighter', CONCORD, s.x + 700, s.z - 1900, 3, { tag: 'escort', alt: 300 });
          g.say(A, 'Frigate. That is the Tithe, she carries heavy guns for the ground and flak for you. Stormborn fighters are going in with you.');
        },
        marks: (g) => tagMarks(g, 'tithe', 'FRIGATE'),
        detail: (g) => { const f = g.units('tithe')[0]; return f ? `hull ${Math.ceil((f.hp / f.maxHp) * 100)}%` : ''; },
        done: (g) => g.alive('tithe') === 0,
        fail: townFail,
      },
    ],
  },

  // ------------------------------------------------------------------------------------------------
  {
    id: 'the-cut', region: 'fjords', title: 'The Cut', place: 'The Glass Fjords',
    brief: [
      'Ashe\'s people led us north to the Glass Fjords, where Harvest Rig One is already cutting into the Anchor the fjord folk call the Sister. When her heart comes out, the calm here ends and four thousand people join the Stormborn.',
      'You have someone inside. Maren went to the rig hospital under the last truce, because that was where the sick were. She has not answered in a month.',
      'Destroy the rig\'s generators and the cutting stops. Fly low: above the fjord walls the storm is close, and lightning finds anything that climbs.',
    ],
    win: 'The rig is dark. But the Sister has been cut, and something that slept under the ice for longer than there have been people here is awake, and it does not know one army from another.',
    setup(g) {
      common(g, { wing: 3 }); town(g, 'landing', { tanks: 4 });
      g.base('anvil', 3); g.base('rig', 4); g.base('eyrie', 1, { garrison: { tank: 1 } });
      const r = g.site('rig');
      g.vars.hosp = g.world.add('hospital', CONCORD, r.x - 215, r.z + 95, { tag: 'hospital', yaw: 0.4 });
      const a = g.site('anvil');
      g.spawn('tank', ALLY, a.x - 60, a.z + 420, 8, { tag: 'push', goal: 'anvil', spread: 70 });
    },
    stages: [
      {
        text: 'Destroy the generators of Harvest Rig One',
        start(g) {
          g.say(A, 'Lightning ceiling is four hundred and thirty metres. Stay in the fjord. Our armour will keep Anvil Station busy.');
          g.at(35, () => g.say(M, '...Talon? Is that you out there? They said a white engine. I am all right. I am in the rig hospital. There are two hundred beds and no way out by sea.', 7));
          g.at(50, () => g.say(M, 'Listen. Do not hit the long building by the water. Please. Everything else, burn it.'));
        },
        marks: (g) => markUnits(g.world.find((u) => u.tag === 'rig' && u.type === 'generator'), 'GENERATOR'),
        detail: (g) => `${g.alive('rig', (u) => u.type === 'generator')} generators`,
        done: (g) => g.alive('rig', (u) => u.type === 'generator') === 0,
        fail: (g) => (!g.vars.hosp.alive ? 'The rig hospital was destroyed.' : townFail(g)),
      },
      {
        text: 'Something is rising from the Anchor. Destroy the rig headquarters',
        start(g) {
          const an = g.region.anchor;
          const wave = (n) => g.spawn('ray', WILD, an.x, an.z + 150, n, { tag: 'wild', alt: 180, spread: 200, yaw: 0 });
          wave(8);
          g.at(40, () => wave(8)); g.at(90, () => wave(10));
          g.say(D, 'What is that? Off the Anchor. Dozens of them. They are alive!');
          g.say(H, 'All Concord units, this is Hale. They are hitting us too. Rig crews, get below. Do not fire on the Compact engine, fire on those things!');
          g.at(26, () => g.say(V, 'Hale, you will hold that rig. The cut is nearly through.'));
        },
        marks: (g) => markUnits(g.world.find((u) => u.tag === 'rig' && u.type === 'hq'), 'DESTROY'),
        detail: (g) => `${g.alive('wild')} creatures`,
        done: (g) => g.alive('rig', (u) => u.type === 'hq') === 0,
        fail: (g) => (!g.vars.hosp.alive ? 'The rig hospital was destroyed.' : townFail(g)),
      },
      {
        text: 'Return to the carrier',
        start(g) { g.say(A, 'The rig is finished. Get out of there, Talon. Whatever those are, they are not finished.'); },
        marks: padMark,
        done: (g) => g.player.onPad,
        fail: townFail,
      },
    ],
  },

  // ------------------------------------------------------------------------------------------------
  {
    id: 'wardens', region: 'fjords', title: 'Wardens', place: 'The Glass Fjords',
    brief: [
      'Captain Hale has had enough. He is loading the rig\'s workers and the hospital, Maren and her patients with them, onto the one airship left at the rig and bringing them down the fjord to us.',
      'The Marshal-Regent has answered with something we have not seen before: Wardens. The Concord has battle engines of its own, and their pilots have orders that the airship does not arrive.',
      'Bring the airship to Cold Landing. The creatures from the Anchor are still in the air and they will attack anything that moves.',
    ],
    win: 'The airship settles at Cold Landing with every bed still in it. Maren is the last one down the ramp. Neither of you says anything for a while.',
    setup(g) {
      common(g, { wing: 4 }); town(g, 'landing', { tanks: 5, flak: 4 });
      g.base('anvil', 2, { garrison: { fighter: 0, gunship: 0 } });
      g.spawn('ray', WILD, 0, -2600, 5, { tag: 'wild', alt: 200, spread: 200 });
    },
    stages: [
      {
        text: 'Escort Hale\'s airship down the fjord to Cold Landing',
        start(g) {
          const l = g.site('landing');
          g.vars.ship = g.spawn('airship', ALLY, 0, -1450, 1, { tag: 'hale', alt: 170, hp: 6500, goal: { x: l.x + 150, z: l.z - 120 }, yaw: 0 })[0];
          g.say(H, 'Compact engine, Hale. I am lifting with six hundred and eleven aboard. I have no guns. I am trusting a pilot I was shooting at last week.');
          g.say(M, 'I am on the ramp deck with the last stretchers. I can see you. Do not you dare be brave.');
          g.at(30, () => { g.spawn('fighter', CONCORD, 1900, -2400, 4, { tag: 'hunters', prey: 'hale', alt: 280, yaw: -1 }); g.say(D, 'Concord fighters behind the airship!'); });
          g.at(70, () => { const a = g.site('anvil'); g.vars.w = g.spawn('warden', CONCORD, a.x, a.z + 60, 2, { tag: 'warden', spread: 60 }); g.say(A, 'Two engines walking out of Anvil Station. Those are Wardens. They carry flak for the airship and heavy guns for you.'); });
          g.at(120, () => g.spawn('ray', WILD, -1500, 300, 8, { tag: 'wild', alt: 240, spread: 200 }));
          g.at(150, () => g.spawn('fighter', CONCORD, -2000, 1500, 4, { tag: 'hunters', prey: 'hale', alt: 300, yaw: 1.5 }));
        },
        marks: (g) => [...markUnits(g.units('hale'), 'PROTECT'), ...tagMarks(g, 'warden', 'WARDEN'), ...tagMarks(g, 'hunters', 'FIGHTER', 4)],
        detail: (g) => { const s = g.vars.ship; return s && s.alive ? `airship hull ${Math.ceil((s.hp / s.maxHp) * 100)}%` : ''; },
        done: (g) => g.vars.ship.arrived,
        fail: (g) => (!g.vars.ship.alive ? 'The airship was lost with everyone aboard.' : townFail(g)),
      },
      {
        text: 'Destroy the Wardens',
        start(g) {
          const l = g.site('landing');
          g.spawn('warden', CONCORD, l.x + 420, l.z - 60, 1, { tag: 'warden', goal: 'landing' });
          g.say(A, 'She is down. A third Warden has come ashore east of the landing. End them.');
          g.at(15, () => g.say(V, 'Hale. You have taken my surgeons and my rig crews to the people who will let them starve politely. I hope the gratitude keeps you warm.'));
          g.at(30, () => g.say(H, 'Marshal. With respect. I joined to keep people alive. I am still doing it.'));
        },
        marks: (g) => tagMarks(g, 'warden', 'WARDEN'),
        detail: (g) => `${g.alive('warden')} Wardens`,
        done: (g) => g.alive('warden') === 0,
        fail: (g) => (!g.vars.ship.alive ? 'The airship was destroyed on the ground.' : townFail(g)),
      },
    ],
  },

  // ------------------------------------------------------------------------------------------------
  {
    id: 'crown', region: 'crown', title: 'The Crown', place: 'The Crown',
    brief: [
      'Maren brought out more than patients. The rig hospital kept the Anchor surveys, and they say what the Marshal-Regent never told her own people: a harvested heart keeps a great Anchor fed for six years. Then it needs another. There are not enough hearts on Tessera to reach the end of the century.',
      'They also say something else. An Anchor that is tended, not cut, grows. Slowly. The fjord folk have been doing it for generations without knowing it was rare.',
      'Ilse Varn has put the Sister\'s cut heart aboard the dreadnought Resolve and means to carry it to her Anchor herself. Everything the Compact, the Stormborn and Hale\'s defectors have left is on the beach below her capital. Break the Step so the army can climb. Then stop that ship.',
    ],
    win: 'The Resolve comes down in the shallows with her heart-vault intact. Ilse Varn is pulled from the water by a Stormborn boat crew. She asks only whether her Anchor will fail. Maren tells her the truth: not if it is tended, and not if she helps.\n\nIt takes eleven years. The calms do not shrink that year, or the next. In the third spring the edge of the storm over Port Haven moves back by the width of one field, and the whole town walks out to stand in it.',
    setup(g) {
      g.world.ally(ALLY, RAIDER);
      common(g, { wing: 5 }); town(g, 'beach', { tanks: 6, flak: 5, max: 20 });
      g.base('step', 3); g.base('lefth', 2, { garrison: { fighter: 0 } }); g.base('righth', 2, { garrison: { fighter: 0 } });
      g.base('hold', 5, { garrison: { strider: 2, fighter: 6 } });
      const b = g.site('beach'), h = g.site('hold');
      g.spawn('tank', ALLY, b.x + 200, b.z - 500, 10, { tag: 'push', goal: 'step', spread: 110 });
      g.spawn('tank', RAIDER, b.x - 300, b.z - 420, 5, { tag: 'push', goal: 'step', spread: 70 });
      g.spawn('fighter', RAIDER, b.x, b.z, 4, { tag: 'storm', alt: 240 });
      g.spawn('airship', ALLY, b.x + 300, b.z + 200, 1, { tag: 'fleet', alt: 230 });
      g.vars.dn = g.world.dreadnought(h.x, h.z - 500, 470, 1.2);
      g.spawn('warden', CONCORD, h.x - 80, h.z + 150, 2, { tag: 'warden', spread: 70 });
      g.spawn('frigate', CONCORD, h.x + 900, h.z + 500, 1, { tag: 'frigate', alt: 260 });
    },
    stages: [
      {
        text: 'Destroy the Step so the army can advance',
        start(g) {
          g.say(A, 'This is everyone, Talon. Compact, Stormborn, Hale\'s people. If we lose here there is no second army.');
          g.say(S, 'My boats are with yours, Harbourmaster. Try not to enjoy it.');
          g.at(60, () => g.say(V, 'You have read the surveys, then. So have I, every night for twenty years. Six years is six years. I will not let my city die on the hope that a tower learns to grow.'));
        },
        marks: (g) => keyMarks(g, 'step'),
        detail: (g) => `${g.keyLeft('step')} structures`,
        done: (g) => g.keyLeft('step') === 0,
        fail: townFail,
      },
      {
        text: 'Destroy the four engines of the dreadnought Resolve',
        start(g) {
          for (const u of g.units('push')) u.goal = g.site('hold');
          const an = g.region.anchor;
          g.say(A, 'The Step is ours. The Resolve is turning for the Anchor. Take her engines, all four. Do not hit the vault under her keel until she is slow: that heart must not fall on the city.');
          g.at(45, () => { g.spawn('matriarch', WILD, an.x + 300, an.z - 900, 1, { tag: 'wild', alt: 380, goal: { x: an.x, z: an.z + 600 } }); g.spawn('ray', WILD, an.x, an.z - 700, 12, { tag: 'wild', alt: 300, spread: 260 }); g.say(D, 'The creatures are here too. One of them is the size of a frigate. It is going for the Resolve. It can smell the heart!'); });
          g.at(110, () => g.spawn('ray', WILD, an.x - 600, an.z - 500, 10, { tag: 'wild', alt: 320, spread: 240 }));
          g.at(75, () => g.say(M, 'I am at the beach hospital. Hale is here, Ashe is here. They are arguing about who is carrying stretchers. Come back and see it.'));
        },
        marks: (g) => tagMarks(g, 'dn_engine', 'ENGINE'),
        detail: (g) => `${g.alive('dn_engine')} engines`,
        done: (g) => g.alive('dn_engine') === 0,
        fail: townFail,
      },
      {
        text: 'The Resolve is dead in the air: break the vault clamps under her keel',
        start(g) {
          const d = g.vars.dn; if (d.core) d.core.invulnerable = false; d.def = { ...d.def, speed: 0.6 };
          g.say(V, 'Engines gone. So. Pilot, listen to me. If that heart is lost, my Anchor fails in my lifetime and four hundred thousand people learn what the Stormborn know. That is all I ever feared. That is the whole of it.');
          g.say(A, 'Then stop carrying it away from the people who can keep it alive, Ilse. Talon: the clamps. Now.');
        },
        marks: (g) => tagMarks(g, 'dn_core', 'VAULT'),
        detail: (g) => { const c = g.vars.dn.core; return c && c.alive ? `clamps ${Math.ceil((c.hp / c.maxHp) * 100)}%` : ''; },
        done: (g) => g.alive('dn_core') === 0,
        end(g) { g.world.destroy(g.vars.dn); },
        fail: townFail,
      },
      {
        text: 'It is over. Watch her fall',
        start(g) { g.say(D, 'She is going down. She is going down in the shallows. Talon, you did it.'); },
        done: (g) => g.stageT > 9,
      },
    ],
  },
];

export const INTRO = [
  'TESSERA',
  'A world of storm, with islands of calm.',
  'Each calm lies under an Anchor: a living tower, older than our arrival, that holds the storm away.',
  'The Anchors are weakening. Two peoples disagree about what to do, and a third has already paid for the argument.',
];
