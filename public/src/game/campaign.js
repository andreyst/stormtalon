// The campaign: eight missions across four regions of Tessera.
//
// The story in one breath. Tessera is a storm world; people live only in the calm that surrounds
// each Anchor, a living tower grown by the planet. The Anchors are weakening. The Iron Concord
// means to cut the hearts out of the small ones to feed the great one over its capital and gather
// everyone there under ration. The island towns of the Meridian Compact live under those small
// Anchors and will not give them up. The Stormborn are those whose calm has already gone.
import { TEAM, markUnits, fmtTime } from './mission.js';

const { ALLY, CONCORD, RAIDER, WILD } = TEAM;
const A = 'ARLEN', D = 'DACE', V = 'VARN', H = 'HALE', M = 'MAREN', Q = 'QUINCE', S = 'ASHE';

export const CAST = {
  ARLEN: 'Harbourmaster Tovah Arlen, Compact command', DACE: 'Dace, your wing', VARN: 'Marshal-Regent Ilse Varn',
  HALE: 'Captain Joss Hale, Iron Concord', MAREN: 'Maren', QUINCE: 'Factor Quince, Brokers\' Exchange', ASHE: 'Mother Ashe of the Stormborn',
};

const keyMarks = (g, tag, label = 'DESTROY') => markUnits(g.world.find((u) => u.tag === tag && u.def.key), label);
const tagMarks = (g, tag, label = 'DESTROY') => markUnits(g.units(tag), label);
const padMark = (g) => { const c = g.vars.carrier; return c ? [{ x: g.world.pads[0].x, y: c.spawn.y + 6, z: g.world.pads[0].z, label: 'CARRIER' }] : []; };
const townFail = (g) => (g.alive('town', (u) => u.type === 'ally_hq') === 0 ? `${g.vars.townName} has fallen.` : g.lost.town > g.vars.townMax ? `Too much of ${g.vars.townName} was destroyed.` : null);

// Things every mission needs: the carrier, and the Talon on its deck.
function common(g, o = {}) {
  const c = g.region.carrier;
  // The carrier lies bow-on to the islands; the Talon starts facing down the deck toward them.
  g.vars.carrier = g.world.carrier(c.x, c.z, c.yaw + Math.PI);
  g.player.place(g.vars.carrier.spawn.x, g.vars.carrier.spawn.z, c.yaw + Math.PI);
  g.spawn('fighter', ALLY, c.x, c.z - 500, o.wing ?? 2, { alt: 260, tag: 'wing' });
}
function town(g, id, o = {}) {
  const s = g.site(id);
  g.town(id, o);
  g.vars.townName = s.name; g.vars.townMax = o.max ?? 16;
  g.spawn('tank', ALLY, s.x, s.z - s.r * 0.6, o.tanks ?? 5, { tag: 'guard', spread: 60 });
}

export const MISSIONS = [
  // ------------------------------------------------------------------------------------------------
  {
    id: 'first-light', region: 'shallows', title: 'First Light', place: 'The Verdant Shallows',
    brief: [
      'Port Haven woke to engines. In the night the Iron Concord put a landing force on our own beach and dug in at Outpost Sparrow across the strait. They have come for the Anchor that keeps our sky calm.',
      'Their Marshal-Regent says she is saving everyone: one great Anchor over her city, fed with the hearts of the small ones, and all of us brought in under ration. Nobody here was asked.',
      'You fly the only battle engine the Compact owns. Stop the armour marching on the town, then cross the strait and take Sparrow apart. Our tanks will go in beside you.',
    ],
    win: 'Sparrow is burning and the town still stands. Among the Concord dead the harbour crews find ration cards, each stamped with a family size. They were promised their children would eat.',
    setup(g) {
      common(g); town(g, 'town');
      g.base('sparrow', 1);
      const t = g.site('town');
      g.spawn('tank', CONCORD, t.x + 660, t.z + 40, 4, { tag: 'landing', goal: 'town', spread: 50 });
      g.spawn('tank', CONCORD, t.x - 580, t.z - 120, 3, { tag: 'landing', goal: 'town', spread: 50 });
    },
    stages: [
      {
        text: 'Stop the landing force before it reaches Port Haven',
        start(g) {
          g.say(A, 'Talon, Arlen. Press E to unfold and fly, E again to come down on your feet. Guns on the left button, the hammer on the right.');
          g.say(A, 'Concord armour is on the beach east and west of town. They are walking in on people who are still in their beds.');
          g.at(40, () => { g.spawn('gunship', CONCORD, 380, 1300, 2, { tag: 'landing', goal: 'town', alt: 70 }); g.say(D, 'Gunships off Sparrow, low over the strait. I see them.'); });
        },
        marks: (g) => tagMarks(g, 'landing', 'ARMOUR'),
        detail: (g) => `${g.alive('landing')} left`,
        done: (g) => g.alive('landing') === 0 && g.stageT > 45,
        fail: townFail,
      },
      {
        text: 'Destroy Outpost Sparrow',
        start(g) {
          const s = g.site('sparrow');
          g.say(A, 'The beach is ours again. Our tanks are landing below Sparrow now. Break its headquarters and its generator and they have nothing to hold.');
          g.spawn('tank', ALLY, s.x - 60, s.z + 330, 6, { tag: 'push', goal: 'sparrow', spread: 70 });
          g.at(30, () => g.say(D, 'Flak hits what flies and their tanks hit what walks. Pick your shape for the fight in front of you.'));
          g.at(70, () => g.say(V, 'Compact pilot. You are defending a tower that will be dead in ten years. I am offering your town a future. Stand down.'));
          g.at(82, () => g.say(A, 'Do not answer her. She has made this speech to every town she emptied.'));
        },
        marks: (g) => keyMarks(g, 'sparrow'),
        detail: (g) => `${g.keyLeft('sparrow')} structures`,
        done: (g) => g.keyLeft('sparrow') === 0,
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
    setup(g) {
      common(g); town(g, 'town');
      g.base('ridge', 2, { garrison: { fighter: 0 } });
      const s = g.site('ridge');
      g.spawn('flak', CONCORD, s.x + 150, s.z + 260, 3, { tag: 'aa', spread: 80 });
      g.spawn('sam', CONCORD, s.x + 90, s.z - 240, 2, { tag: 'aa', spread: 70 });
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
          g.at(25, () => { g.spawn('fighter', CONCORD, -1500, -900, 4, { tag: 'hunters', alt: 320, yaw: 0.3 }); g.say(D, 'Fighters from the north, going for the airships!'); });
          g.at(80, () => g.spawn('fighter', CONCORD, -2900, -400, 3, { tag: 'hunters', alt: 300, yaw: 0.5 }));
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
    win: 'The Foundry is slag. In its office the tank crews find the Harvest schedule. Our Anchor was not first on it. It was third.',
    setup(g) {
      common(g, { wing: 3 }); town(g, 'town');
      g.base('foundry', 3);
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
          g.at(30, () => { g.spawn('fighter', CONCORD, 1900, -2400, 4, { tag: 'hunters', alt: 280, yaw: -1 }); g.say(D, 'Concord fighters behind the airship!'); });
          g.at(70, () => { const a = g.site('anvil'); g.vars.w = g.spawn('warden', CONCORD, a.x, a.z + 60, 2, { tag: 'warden', spread: 60 }); g.say(A, 'Two engines walking out of Anvil Station. Those are Wardens. They carry flak for the airship and heavy guns for you.'); });
          g.at(120, () => g.spawn('ray', WILD, -1500, 300, 8, { tag: 'wild', alt: 240, spread: 200 }));
          g.at(150, () => g.spawn('fighter', CONCORD, -2000, 1500, 4, { tag: 'hunters', alt: 300, yaw: 1.5 }));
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
