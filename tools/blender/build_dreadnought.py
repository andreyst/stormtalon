# dreadnought: the Iron Concord's flying capital ship, about 290 m over all, bow toward +Z.
# Root `hull`; nodes engine_1..4 own their nozzles (the game swaps their material when shot off);
# node `core` owns the vault and clamps under the keel; markers turret_1..8 are deck mounts.
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib2 import *

p = palette('enemy')
ARM = paint(0x4a4f57, rough=.6)
ARM2 = paint(0x30343b, rough=.62)
DARK = paint(0x1b1d22, rough=.65)
RED = p.tacc
hot = steel(.16, .42, wear=.3)
st_ = steel(.2, .5)


def lerp_table(T, z):
    for a, b in zip(T, T[1:]):
        if b[0] <= z <= a[0]:
            t = (z - a[0]) / (b[0] - a[0])
            return [a[i] + (b[i] - a[i]) * t for i in range(len(a))]
    return list(T[-1])


def hull_loft(T, zs, cx=0.0, surf=None):
    rings = []
    for z in zs:
        _, wt, wm, wb, yt, ys, yl, yb = lerp_table(T, z)
        rings.append([(cx + wt, yt, z), (cx + wm, ys, z), (cx + wm, yl, z), (cx + wb, yb, z), (cx - wb, yb, z), (cx - wm, yl, z), (cx - wm, ys, z), (cx - wt, yt, z)])
    return loft(rings, surf=surf)


begin('dreadnought')
node('hull')

# ---- main hull ----
MH = [(166, .5, 1.5, .8, 6, 3, -1, -4), (150, 4, 8, 5, 10, 5, -3, -8), (125, 10, 18, 12, 12.6, 6, -5, -11.5), (90, 15, 25, 16, 13, 6, -6, -13),
      (0, 16.5, 27, 17, 13, 6, -6, -13.5), (-90, 16, 26.5, 16, 13, 6, -6, -13), (-120, 13, 22, 13, 12.6, 6, -5, -11), (-128, 10, 18, 10, 11.6, 5.5, -4, -9)]
mz = [166, 158, 150, 137, 125, 108, 90, 60, 30, 0, -30, -60, -90, -105, -120, -128]
mh = hull_loft(MH, mz, surf=ARM)
recolor(mh, ARM2, lambda c: c.y < -8)
recolor(mh, DARK, lambda c: c.z > 150)
mw = lambda z: lerp_table(MH, z)
for sx in (1, -1):
    # red knuckle strake and upper belt plates along the shoulder
    box(1.0, 1.7, 196, (sx * 26.9, 6.0, -8), bevel=.15, surf=RED)
    for i in range(9):
        z = 78 - i * 21.5
        _, wt, wm_, wb, yt, ys, yl, yb = mw(z)
        a = atan2(wm_ - wt, yt - ys)
        box(.7, 7.6, 18, (sx * (wm_ + wt) / 2 + sx * .3, (yt + ys) / 2 + .2, z), rot=(0, 0, sx * a), bevel=.2, surf=ARM2)
        for dz in (-6, 0, 6):
            box(.3, .9, 2.2, (sx * (wm_ + wt) / 2 + sx * .75, (yt + ys) / 2 + .1, z + dz), rot=(0, 0, sx * a), bevel=0, layer='glow')
    # bow flank armour and hawse
    for i, z in enumerate((112, 134)):
        _, wt, wm_, wb, yt, ys, yl, yb = mw(z)
        box(.8, 8.5, 17, (sx * (wm_ + .25), 0, z), rot=(0, sx * -.34, 0), bevel=.2, surf=ARM2)
    box(.9, 3.2, 3.2, (sx * 9.5, 1.5, 146), rot=(0, sx * -.5, 0), bevel=.3, surf=DARK)

# prow: ram blade and sensor spike
extrude([(170, 4), (150, 11), (128, 13.4), (128, 16.5), (150, 13.5), (172, 5)], -.9, .9, 'x', surf=DARK)
extrude([(168, -3), (150, -8.5), (120, -13), (120, -17), (150, -11), (170, -3.6)], -.9, .9, 'x', surf=DARK)
cyl(.5, 14, (0, 4.5, 172), axis='z', segs=8, r2=.1, surf=st_)
sphere(.9, (0, 4.5, 166.5), segs=10, rings=6, layer='glow')

# ---- side hulls, fused to the main hull by a web ----
SH = [(96, .6, 1.2, .8, 0, -2, -5, -7), (80, 5, 8.5, 6, 2.6, -1, -7, -10), (50, 8.5, 12, 9, 3, -1, -7, -11), (-70, 8.5, 12, 9, 3, -1, -7, -11),
      (-100, 7, 10.5, 7, 3, -1, -6.5, -10), (-106, 5.5, 9, 6, 2.6, -1.2, -6, -9)]
sz_ = [96, 88, 80, 65, 50, 20, -10, -40, -70, -85, -100, -106]
for sx in (1, -1):
    sh = hull_loft(SH, sz_, cx=sx * 40, surf=ARM)
    recolor(sh, ARM2, lambda c: c.y < -8.5)
    recolor(sh, DARK, lambda c: c.z > 88)
    box(5, 7, 150, (sx * 27.5, -3.5, -12), bevel=.3, surf=DARK)
    # outer belt: bolted slabs, lit ports, red stripe, numerals
    for i in range(7):
        z = 46 - i * 19.5
        box(.8, 5.2, 17.5, (sx * 52.3, -4, z), bevel=.2, surf=ARM2)
        for dz in (-5.5, 0, 5.5):
            box(.3, .7, 2.0, (sx * 52.75, -2.6, z + dz), bevel=0, layer='glow')
    box(.5, 1.3, 150, (sx * 52.2, .0, -12), bevel=.1, surf=RED)
    text('IX', 4.4, (sx * 52.74, -4.6, 26.5), rot=(0, sx * pi / 2, 0), surf=p.mark)
    # casemate guns along the outer flank
    for z in (58, 17, -22, -61):
        with frame((sx * 51.4, -8.2, z), rot=(0, sx * pi / 2, 0)):
            box(6, 2.6, 3.4, (0, 0, .6), bevel=.3, surf=ARM2, taper=(.8, .7))
            gun_barrel(p, .32, 6.5, (0, 0, 1.6), brake=True, sleeve=True, segs=10)
    # tail fin on each side hull
    extrude([(-58, 3), (-104, 3), (-116, 21), (-99, 21)], sx * 40 - .8, sx * 40 + .8, 'x', surf=p.tmain)
    extrude([(-99, 21), (-116, 21), (-119.5, 26), (-104.5, 26)], sx * 40 - .8, sx * 40 + .8, 'x', surf=RED)
    box(2.4, 1.4, 44, (sx * 40, 3.5, -82), bevel=.3, surf=ARM2)
    sphere(.6, (sx * 40, 26.4, -112), segs=8, rings=5, layer='glow')
    extrude([(-70, -11), (-100, -10.5), (-108, -19), (-92, -19)], sx * 40 - .6, sx * 40 + .6, 'x', surf=p.tmid)
    # engine mount fairing at the side-hull stern
    cyl(9.6, 10, (sx * 40, -8, -99), axis='z', segs=24, r2=9.3, surf=ARM2)
    cyl(7.5, 9, (sx * 40, -8, -90), axis='z', segs=24, r2=9.6, surf=ARM2)

# ---- cross deck aft: flight deck over all three hulls ----
prism([(-52, -92), (52, -92), (52, -62), (34, -48), (-34, -48), (-52, -62)], 3.0, (0, 2.1, 0), bevel=.3, surf=ARM2)
for sx in (1, -1):
    Y = 3.62
    cx = sx * 40
    torus(7, .4, (cx, Y, -72), segs=32, tsegs=4, scale=(1, .05, 1), surf=yellow_line)
    box(1.0, .04, 7, (cx - 2.2, Y, -72), bevel=0, surf=white_line)
    box(1.0, .04, 7, (cx + 2.2, Y, -72), bevel=0, surf=white_line)
    box(3.4, .04, 1.0, (cx, Y, -72), bevel=0, surf=white_line)
    for k in range(8):
        a = k * pi / 4
        box(.6, .3, .6, (cx + 9 * cos(a), Y + .1, -72 + 9 * sin(a)), bevel=0, layer='glow')
    box(.6, .05, 40, (sx * 51.2, Y, -77), bevel=0, surf=p.haz)

# ---- citadel and bridge tower ----
CZ = -40
tiers = [(30, 8, 46, 17.0, 0), (24, 7, 36, 24.5, -2), (18, 7, 27, 31.5, -4)]
for (w, h, d, y, dz) in tiers:
    box(w, h, d, (0, y, CZ + dz), bevel=.4, surf=ARM2, taper=(.9, .9))
    for sx in (1, -1):
        for k in range(int(d / 6)):
            box(.3, 1.0, 2.6, (sx * (w / 2 - w * .025 + .05), y + .8, CZ + dz - d / 2 + 4.5 + k * 6), bevel=0, layer='glow')
    box(w * .5, 1.0, .3, (0, y + .8, CZ + dz + d / 2 - d * .025 + .05), bevel=0, layer='glow')
    box(w * .94, .5, d * .94, (0, y + h / 2 + .1, CZ + dz), bevel=.1, surf=DARK)
box(10, 16, 10, (0, 42, CZ - 4), bevel=.4, surf=ARM, taper=(.85, .85))
box(13, 3.2, 12, (0, 46.5, CZ - 3), bevel=.3, surf=DARK)
for k in range(4):
    with frame((0, 0, CZ - 3), rot=(0, k * pi / 2, 0)):
        box(10.5 if k % 2 == 0 else 9.6, 1.2, .2, (0, 46.8, 6.05 if k % 2 == 0 else 6.55), bevel=0, layer='glow')
box(3.0, 9, .2, (0, 39.5, CZ + .72), bevel=0, surf=RED)
text('IX', 2.2, (0, 40.5, CZ + .86), surf=p.mark)
# mast, radar bars, aerials
truss((0, 50, CZ - 5), (0, 66, CZ - 5), w=2.4, r=.14, bay=3.2)
for y, w in ((56, 12), (60, 8), (64, 5)):
    box(w, .4, .5, (0, y, CZ - 5), bevel=.05, surf=st_)
box(9, 3.2, .5, (0, 53, CZ - 2.2), rot=(-.12, 0, 0), bevel=.08, surf=DARK)
sphere(.5, (0, 66.6, CZ - 5), segs=8, rings=5, layer='glow')
for sx in (1, -1):
    sphere(2.2, (sx * 6.4, 37.2, CZ - 12), segs=14, rings=8, surf=paint(0x767b82, rough=.5, panel=0))
    cyl(.1, 9, (sx * 5.5, 52, CZ - 7.5), segs=5, surf=st_)
    # raked exhaust stacks abaft the citadel
    fuselage([dict(z=13, w=2.6, h=3.6, y=-(CZ - 30), x=sx * 6.5, e=4), dict(z=24, w=2.3, h=3.2, y=-(CZ - 33), x=sx * 6.5, e=4),
              dict(z=31, w=2.0, h=2.8, y=-(CZ - 35.5), x=sx * 6.5, e=4)], n=16, interp=1, axis='y', surf=ARM2)
    box(3.6, .7, 5.2, (sx * 6.5, 31.2, CZ - 35.6), bevel=.15, surf=DARK)
    # secondary gun houses on the citadel shoulders
    for z in (CZ + 14, CZ - 14):
        with frame((sx * 13.2, 21.6, z), rot=(0, sx * .5 if z > CZ else sx * 2.6, 0)):
            box(3.6, 2.0, 4.4, (0, 0, 0), bevel=.3, surf=ARM, taper=(.8, .8))
            for dx in (-.7, .7):
                gun_barrel(p, .22, 5.0, (dx, .1, 1.8), brake=True, sleeve=False, segs=8)

# ---- deck fittings ----
T = [(0, 13.2, 90), (0, 13.2, 40), (-14, 13.2, -5), (14, 13.2, -5), (-40, 3.2, 50), (40, 3.2, 50), (-40, 3.2, -60), (40, 3.2, -60)]
for i, (x, y, z) in enumerate(T):
    yy = y - (.25 if i < 4 else .25)
    cyl(6.2, 1.0, (x, y - .5, z), segs=24, r2=5.6, surf=paint(0x30343b, rough=.62, wear=.12))
    torus(5.0, .16, (x, y + .02, z), segs=24, tsegs=4, surf=RED)
    marker('turret_%d' % (i + 1), (x, y, z))
# missile cells on the foredeck and abaft the citadel
for sx in (1, -1):
    for i in range(6):
        box(3.2, .5, 3.2, (sx * 8.5, 13.2, 56 + i * 4.4), bevel=.1, surf=DARK)
        box(2.6, .1, 2.6, (sx * 8.5, 13.5, 56 + i * 4.4), bevel=0, surf=RED)
    for i in range(4):
        box(3.2, .5, 3.2, (sx * 9.5, 13.2, -84 - i * 4.4), bevel=.1, surf=DARK)
        box(2.6, .1, 2.6, (sx * 9.5, 13.5, -84 - i * 4.4), bevel=0, surf=RED)
    # light gun tubs along the deck edge
    for z in (112, 68, 18, -100):
        wt = mw(z)[1]
        cyl(2.2, 1.1, (sx * (wt - 1.6), 13.4, z), segs=12, surf=ARM2)
        with frame((sx * (wt - 1.6), 14.4, z), rot=(-.4, sx * .9, 0)):
            box(1.3, 1.0, 1.6, (0, 0, 0), bevel=.1, surf=DARK)
            gun_barrel(p, .12, 2.6, (0, 0, .7), brake=False, sleeve=False, segs=6)
    box(.5, .05, 150, (sx * 14.6, 13.03, 30), bevel=0, surf=p.haz) if False else None
# breakwater on the foredeck, capstans, deck house forward
extrude([(118, 12.9), (121, 12.9), (119, 15.6), (118, 15.6)], -9, 9, 'x', surf=ARM2)
for sx in (1, -1):
    cyl(1.1, 1.2, (sx * 4, 13.4, 126), segs=12, surf=DARK)
box(8, 3, 12, (0, 14.4, 18), bevel=.3, surf=ARM2)
box(6.6, .5, 10.6, (0, 16.1, 18), bevel=.1, surf=DARK)
dish(2.2, (0, 18.6, 18), rot=(-.7, .5, 0))
cyl(.5, 2.2, (0, 17.2, 18), segs=8, surf=st_)

# ---- stern: hangar mouth between the inner engines, engine fairings ----
box(11, 7, 1.0, (0, 1.5, -127.8), bevel=0, surf=black)
for (w_, h_, dx, dy) in ((12.4, .9, 0, 5.3), (12.4, .9, 0, -2.3), (.9, 8.4, 6.0, 1.5), (.9, 8.4, -6.0, 1.5)):
    box(w_, h_, 1.4, (dx, dy, -128.2), bevel=.15, surf=p.haz)
for dx in (-3.5, 0, 3.5):
    box(1.6, .3, .3, (dx, 4.6, -128.5), bevel=0, layer='glow')
for sx in (1, -1):
    cyl(9.6, 12, (sx * 16, 4, -118), axis='z', segs=24, r2=9.3, surf=ARM2)

# ---- underside: keel, bomb-bay doors, vault collar ----
box(3.0, 4.5, 100, (0, -15, -75), bevel=.4, surf=DARK)
box(3.0, 4.5, 70, (0, -15, 80), bevel=.4, surf=DARK)
for sx in (1, -1):
    for i in range(4):
        box(5.6, .5, 13, (sx * 6.2, -13.6, -32 - i * 15), bevel=.1, surf=ARM2)
        box(5.8, .52, 1.2, (sx * 6.2, -13.62, -26.2 - i * 15), bevel=0, surf=p.haz)
cyl(15, 2.2, (0, -13.6, 20), segs=24, r2=13.5, surf=ARM2)

# ---- engines: each node owns its nozzle ----
soot = []
for i, (x, y, z) in enumerate(((-40, -8, -112), (40, -8, -112), (-16, 4, -130), (16, 4, -130))):
    node('engine_%d' % (i + 1), (x, y, z), 'hull')
    with frame((x, y, z)):
        n_ = revolve([(8.6, 12), (9.0, 9), (9.0, 2), (8.5, -4), (7.7, -12), (7.0, -12), (6.7, -6), (6.3, -2), (0, -1.5)], axis='z', segs=24, surf=hot)
        recolor(n_, ARM2, lambda c: c.z > z + 2)
        cyl(6.2, .3, (0, 0, -2.4), axis='z', segs=24, layer='glow')
        for k in range(8):
            a = k * pi / 4 + pi / 8
            box(1.0, .6, 10, (9.0 * cos(a), 9.0 * sin(a), 4.5), rot=(0, 0, a + pi / 2), bevel=.1, surf=DARK)
            box(.25, 6.4, 5, (3.4 * cos(a), 3.4 * sin(a), -5), rot=(0, 0, a + pi / 2), bevel=0, surf=steel(.1, .5, wear=.2))
        for zz in (0, -8):
            torus(9.0 if zz == 0 else 8.15, .35, (0, 0, zz), axis='z', segs=24, tsegs=5, surf=DARK)
        cyl(1.6, 5, (0, 0, -3.5), axis='z', segs=12, r2=.6, surf=steel(.1, .5, wear=.2))
    soot.append((x, y, z - 12, 12))

# ---- core: vault drum, clamps, and the captive Anchor heart ----
CX, CY, CZ2 = 0, -20, 20
node('core', (CX, CY, CZ2), 'hull')
with frame((CX, CY, CZ2)):
    v = revolve([(12.6, 5.6), (12.6, 3.2), (10.4, 1.6), (9.6, -2.6), (8.2, -3.4), (7.0, -3.4), (6.6, -1.0), (0, -.6)], axis='y', segs=24, surf=ARM2)
    cyl(12.7, 1.0, (0, 4.2, 0), segs=24, surf=p.haz, caps=False)
    sphere(7.4, (0, -8.6, 0), scale=(1, .92, 1), segs=20, rings=12, layer='glow')
    torus(7.9, .55, (0, -8.6, 0), segs=24, tsegs=6, surf=DARK)
    for k in range(6):
        with frame((0, 0, 0), rot=(0, k * pi / 3, 0)):
            box(2.4, 2.6, 5.0, (0, .6, 11.4), rot=(.45, 0, 0), bevel=.25, surf=ARM)
            box(1.8, 9.5, 1.8, (0, -6.0, 11.2), rot=(-.22, 0, 0), bevel=.2, surf=ARM2)
            box(1.5, 1.6, 5.2, (0, -11.6, 8.6), rot=(-.55, 0, 0), bevel=.2, surf=DARK)
            box(1.9, .5, 1.9, (0, -1.6, 12.25), rot=(-.22, 0, 0), bevel=0, surf=RED)
            pipe([(1.4, 1.0, 9.6), (1.4, -8.0, 9.9)], .28, segs=6, surf=chrome())
    for k in range(3):
        with frame((0, -8.6, 0), rot=(0, k * pi / 3, 0)):
            torus(7.75, .22, (0, 0, 0), axis='z', segs=24, tsegs=4, surf=DARK)

end(tex=2048, samples=16, sharp=30, detail=7.0, line_w=.3, rivets=0, panel=(1.0, .85, 1.25), dirt=1.3, wear=1.2, bevel_r=.2, ao_dist=14,
    glow=p.glow, glow_strength=6, soot=soot, ground=-75,
    views=[(40, 16), (215, 24), (90, 4), (0, 75), (140, -18), (30, 14, 2.6, (0, 30, -30)), (200, 12, 2.4, (0, 0, -120)), (60, -25, 2.6, (0, -20, 20))])
