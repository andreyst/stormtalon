# Asset pipeline and contract

Machines, buildings, trees and rocks are produced offline with Blender (scripted, headless) and
shipped as static files under `public/assets/`. The game (`public/src/`) loads them by name and
drives the named nodes. This file is the contract between the two sides.

Blender runs on the laptop (`/Applications/Blender.app/Contents/MacOS/Blender`, 5.3.x), in the
work folder `~/fly-work/`. Scripts live in this repo under `tools/blender/` and are copied to the
laptop to run. Finished files come back with `tailscale file cp <files> vibecode-vps:` on the
laptop and `tailscale file get --wait=false --conflict=overwrite <dir>` on the VPS.

## Common rules

- glTF space: metres, **+Y up, +Z forward** (nose, gun barrels and doors point +Z), so **+X is
  the machine's left**. In Blender that is: model facing **-Y**, Z up.
- Every node the game moves (listed per model below) must be at **identity rotation and unit
  scale** in the rest pose, with its pivot exactly at the joint. The game sets rotations on it
  directly. Geometry hangs under the pivot nodes; a child pivot's position is in its parent's frame.
- Markers are empty nodes (no mesh) with the given names; their +Z axis is the firing or exhaust
  direction unless stated.
- One self-contained `.glb` per model in `public/assets/models/<name>.glb`, textures embedded as
  JPEG. Standard glTF metallic-roughness material: base colour, packed occlusion (R) roughness (G)
  metallic (B), tangent-space normal. One UV atlas per model wherever possible, so a model is one
  material plus at most two extra materials:
  - material named `glow`: emissive lamps, engine cores, lit windows (emissive strength > 1 so it
    blooms; KHR_materials_emissive_strength). Enemy glow is red-orange, allied and player glow cyan.
  - material named `glass`: canopy and window glass (dark, metallic 1, roughness ~0.05).
- Merge meshes: one mesh per pivot node (plus the glow/glass primitives). Draw calls matter: there
  can be 150 units alive.
- Look: **realistic**, weathered, believable military hardware and industrial buildings, as if
  photographed: bevelled edges that catch the light, panel lines, bolts, hatches, grilles, hand
  rails, cables, hazard stripes, stencilled numbers, chipped paint on edges, grime and streaks in
  recesses, exhaust soot, bare metal where parts rub. Baked ambient occlusion. No flat untextured
  surfaces, no toy proportions. Original designs: do not copy a machine from an existing game or
  film.
- Factions: **enemy** (the Iron Concord) is dark gunmetal and charcoal with dull crimson markings
  and amber hazard trim. **Allies** (the Free Isles) are pale naval grey with blue markings and
  yellow trim. The **player's Talon** is ivory white with orange markings and slate mechanicals.
- A preview render of every finished model goes to `tools/blender/preview/<name>.jpg` (two views
  side by side is ideal) so it can be reviewed without Blender.

## Models

Triangle budgets are upper limits. Texture size in brackets.

### Player

`talon` [2048, <= 50k tris]: transforming battle engine, modelled in **jet pose**: wings spread,
legs hanging straight down. Length about 10 m, wingspan about 13.5 m, hull about 2.6 m wide and
1.7 m tall. Origin at the hull centre.
- `hull`: root. Fuselage, nose, canopy (glass), intakes, dorsal spine, V tail, two rear main
  engine nozzles, gun pods on the cheeks, heavy cannon under the nose.
- `wing_L` (+X side) and `wing_R`: pivot at the wing root, about (+-1.15, 0.35, -0.3). The wing
  extends about 5.6 m outward along X and lies flat. The game folds it up and back for walker mode.
  Missile rails under each wing, navigation light at the tip (glow).
- `hip_L`, `hip_R`: pivot at (+-1.75, -0.35, -0.9). Thigh hangs straight down (-Y), **3.2 m** long.
  - child `knee_L`/`knee_R` at (0, -3.2, 0): shin straight down, **3.4 m** long. A thruster on the
    back of the lower shin with its nozzle pointing down the leg (-Y); marker `jet_L`/`jet_R` at
    the nozzle exit (child of the knee node, +Z axis pointing along the exhaust).
    - child `foot_L`/`foot_R` at (0, -3.4, 0): the ankle. Three-toed foot, toes forward (+Z), sole
      0.55 m below the ankle, about 2.4 m long overall.
  The legs bend like a bird's (knee forward of the hip line). In jet mode the game folds them back
  along the tail so the calf thrusters point aft; make that read well.
- Markers under `hull`: `muzzle_L`, `muzzle_R` (autocannon muzzles, about (+-1.55, -0.45, 3.6)),
  `muzzle_C` (heavy cannon, about (0, -0.85, 3.4)), `rack_L`, `rack_R` (missile launch points on
  the back, pointing up-forward), `engine_L`, `engine_R` (rear nozzle exits, +Z axis pointing aft).

### Combat units

| name | size | budget | nodes |
|---|---|---|---|
| `tank_enemy`, `tank_ally` | 7.5 long, 3.6 wide, 2.9 tall; origin on the ground at the centre | [1024, 8k] | `body`; `turret` (yaw, child of body); `barrel` (pitch, child of turret, gun along +Z); marker `muzzle` under barrel |
| `flak_enemy`, `flak_ally` | anti-aircraft emplacement, 6 m across, 4.5 tall | [1024, 6k] | `base`; `turret` (yaw); `barrel` (pitch, four barrels); `muzzle` |
| `bastion` | enemy heavy gun turret on a bunker, 8 m across, 6 tall, twin 6 m guns | [1024, 7k] | `base`; `turret`; `barrel`; `muzzle` |
| `sam` | enemy missile battery, 6 m across | [1024, 6k] | `base`; `turret`; `barrel` (four-tube launcher box, tubes along +Z); `muzzle` |
| `strider` | enemy heavy four-legged walker; body 9 long, 6 wide; origin at the body centre, which stands 7 m above the ground | [2048, 16k] | `body`; `turret` (yaw, on top); `barrel` (pitch, twin cannons); `muzzle`; `hip_FL`, `hip_FR`, `hip_RL`, `hip_RR` at about (+-3.2, -0.6, +-3.0) with the upper leg straight down, 4.2 m; child `knee_*` at (0, -4.2, 0) with the lower leg straight down, 4.6 m; child `foot_*` at (0, -4.6, 0), sole 0.4 m below |
| `fighter_enemy` | interceptor, 11 long, 9 span; origin at the centre | [1024, 6k] | single mesh; markers `muzzle`, `engine` (+Z aft) |
| `fighter_ally` | a clearly different silhouette from the enemy fighter, 11 long | [1024, 6k] | single mesh; markers `muzzle`, `engine` |
| `gunship` | enemy VTOL gunship, 12 long, two lift-fan pods on stub wings | [1024, 8k] | `body`; `rotor_L`, `rotor_R` (spin about Y); `muzzle` |
| `bomber` | enemy flying-wing bomber, 28 span | [1024, 10k] | single mesh; marker `bay` |

### Capital ships

| name | size | budget | nodes |
|---|---|---|---|
| `frigate` | enemy armoured airship, 110 long, 26 across; origin at the centre | [2048, 30k] | single hull mesh with gondola, fins, engine pods (glow), fixed gun blisters; markers `muzzle_1` .. `muzzle_4` |
| `airship_ally` | allied freight airship, 90 long, lighter and friendlier | [2048, 20k] | single mesh |
| `dreadnought` | enemy flying fortress, about 320 long, 110 wide, 60 tall; origin at the centre | [4096 or 2 x 2048, 120k] | `hull`; `engine_1` .. `engine_4` (each a separate node with its own mesh, so the game can remove it when destroyed; glow exhaust); `core` (reactor hanging under the belly, separate node, glow); markers `turret_1` .. `turret_8` (deck and flank mounts where the game places `bastion` turrets, +Y axis = mount normal) |
| `carrier` | allied carrier ship, 230 long, 42 beam; origin at the waterline centre, flight deck at y = 14 | [2048 + 1024 details, 60k] | `hull`; `radar` (spins about Y); markers `pad` (centre of the landing and repair pad on the deck), `flak_1` .. `flak_4` (mounts for allied flak guns), `spawn` (where the player starts on deck) |

### Base buildings (enemy; origin on the ground at the centre; door or front faces +Z)

| name | footprint x height | budget | nodes |
|---|---|---|---|
| `hq` | 40 x 40 x 26 | [2048, 15k] | command bunker with a control tower, masts, lit windows |
| `generator` | 18 x 18 x 16 | [1024, 8k] | reactor with cooling fins, glowing core band, pipework |
| `radar` | 14 x 14 x 24 | [1024, 8k] | `base`; `dish` (spins about Y) |
| `factory` | 46 x 30 x 18 | [2048, 12k] | saw-tooth roof, big door on +Z, chimneys; markers `door`, `smoke_1`, `smoke_2` |
| `hangar` | 40 x 34 x 16 | [2048, 10k] | arched hangar open on +Z; marker `door` |
| `fueltank` | 12 across x 12 | [1024, 4k] | storage tank with stairs, pipes, warning markings |
| `tower` | 6 x 6 x 40 | [1024, 5k] | lattice comms mast with a red lamp (glow) and a hut |
| `depot` | 16 x 12 x 7 | [1024, 4k] | ammunition bunker |
| `pad` | 24 across x 0.4 | [1024, 1k] | landing pad with painted markings and edge lights |
| `container` | 12 x 2.6 x 2.9 | [1024, 300] | shipping container; three paint variants in one atlas as `container_a/b/c` |
| `floodlight` | 14 tall | [512, 600] | pole with lamps (glow) |
| `barrier` | 6 x 1.2 x 1 | [512, 200] | concrete barrier |

### Port Haven (allied town)

| name | size | budget | nodes |
|---|---|---|---|
| `house_a`, `house_b`, `house_c` | island houses, 8 to 14 across, one to three storeys, whitewashed walls, tiled roofs, shutters | [1024 each, 2k] | single mesh |
| `lighthouse` | 30 tall | [1024, 4k] | `tower`; `lamp` (spins about Y, glow) |
| `windturbine` | hub at 40 | [1024, 3k] | `mast`; `rotor` (spins about Z) |
| `ally_hq` | 30 x 24 x 14 with a landing pad beside it | [2048, 10k] | marker `pad` |
| `pier` | 60 x 8 | [1024, 2k] | timber pier |
| `boat` | 12 long fishing boat | [1024, 2k] | single mesh |
| `freighter` | 120 long cargo ship | [2048, 12k] | single mesh |

## Nature

Under `public/assets/nature/`, described by `nature.json`.

### Tree impostors

Each species is captured from a grid of N x N directions on the upper hemisphere (hemi-octahedral
layout) into two atlases:
- `<name>_color.webp` (or .png): RGB = unlit albedo with baked ambient occlusion mixed in, A =
  coverage. Colour is dilated outward under transparent pixels so mipmaps do not darken the edges.
- `<name>_normal.webp`: RGB = normal in glTF world axes (x, y up, z), packed `n * 0.5 + 0.5`, for
  the tree in its unrotated pose.

Frame (i, j), with i across and j down the image, both 0..N-1, looks at the tree from direction d:

```
f = ((i + 0.5) / N * 2 - 1, (j + 0.5) / N * 2 - 1)
t = ((f.x + f.y) / 2, (f.x - f.y) / 2)
d = normalize(t.x, 1 - |t.x| - |t.y|, t.y)        // glTF axes, y up
```

The capture camera is orthographic, sits along d from the point `(0, centerY, 0)`, looks at that
point, with `right = normalize(cross((0,1,0), d))` and `up = cross(d, right)`. The frame covers a
square of side `size` metres centred on that point. In the image, `right` is +u and `up` is toward
the top of the frame.

`nature.json`:

```json
{ "trees": [ { "name": "island_tree_02", "frames": 8, "size": 14.2, "centerY": 6.1, "height": 12.0,
               "color": "island_tree_02_color.webp", "normal": "island_tree_02_normal.webp" } ],
  "rocks": [ { "name": "rock_a", "file": "rock_a.glb", "size": [4.1, 2.6, 3.8] } ] }
```

### Rocks

Photo-scanned rocks and cliff pieces, decimated to at most 3k triangles with baked 1024 colour and
normal maps, each a self-contained `.glb` with its origin at the centre of its base. The game
scatters and scales them (boulders, sea stacks, cliff outcrops).

## Sources and licences

Poly Haven assets (trees, rocks, ground textures) are CC0. Everything else is made here.
