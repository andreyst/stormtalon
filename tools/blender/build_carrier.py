# carrier: the Compact's carrier Meridian. Origin at the waterline amidships, bow toward +Z,
# flight deck 14 m up, walkable from x=-20..20 and z=-106..106. Island on the starboard (-X) side.
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib2 import *

p = palette('ally')
GREY = paint(0x8f9aa2, rough=.62)
LIGHT = paint(0xb9c1c6, rough=.6)
DECK = paint(0x34393e, rough=.9, wear=.5)
RED = paint(0x5c211b, rough=.7, wear=.6)
BOOT = paint(0x0d0f11, rough=.7, panel=0)
BLUE = paint(0x1c6fb8, rough=.5)
ORANGE = paint(0xe2571a, rough=.5, panel=0)
st_ = steel(.2, .5)
DY = 14.0

begin('carrier')
node('hull')

# ---- hull ----
st = [dict(z=-113, w=12.0, h=7.2, y=5.8, e=5, eb=3.2), dict(z=-108, w=15.5, h=9.4, y=3.6, e=6, eb=3.2), dict(z=-100, w=17.6, h=10, y=3, e=7, eb=3), dict(z=-70, w=18.5, h=10, y=3, e=7, eb=2.8),
      dict(z=30, w=18.5, h=10, y=3, e=7, eb=2.8), dict(z=70, w=16.0, h=10, y=3, e=6, eb=2.6), dict(z=96, w=9.5, h=9.6, y=3.4, e=4, eb=2.2),
      dict(z=108, w=4.0, h=9.0, y=4.0, e=3, eb=2.0), dict(z=114, w=.7, h=8.2, y=4.8, e=2.5, eb=2.0)]
hull = fuselage(st, n=32, interp=2, surf=GREY)
recolor(hull, RED, lambda c: c.y < .25)
recolor(hull, BOOT, lambda c: .25 <= c.y < 1.3)
recolor(hull, BLUE, lambda c: 10.9 < c.y < 12.0 and c.z < 92)
def hw(z):
    for a, b in zip(st, st[1:]):
        if a['z'] <= z <= b['z']:
            t = (z - a['z']) / (b['z'] - a['z'])
            return a['w'] + (b['w'] - a['w']) * t
    return 18.5

# rubbing strakes and a knuckle line along each side
for sx in (1, -1):
    for y_, r_ in ((6.3, .28), (2.6, .2)):
        pipe([(sx * (hw(z) + .02), y_, z) for z in range(-100, 97, 14)], r_, segs=5, surf=GREY)
# foul line beside the island, parking bays forward
dashes(-9.6, -62, -9.6, 4, DY + .016, w=.5, on=3, off=3, surf=decal(0xb8322a))
for k in range(5):
    box(.4, .03, 9, (-17.5 + k * 0, DY + .016, 0), bevel=0, surf=white_line) if False else None
    box(7.5, .03, .4, (-15.5, DY + .016, 8 + k * 9), bevel=0, surf=white_line)
# bilge keels, stern gear
for sx in (1, -1):
    box(.3, 1.2, 90, (sx * 16.6, -5.2, -20), rot=(0, 0, sx * -.7), bevel=.05, surf=RED)
    cyl(.6, 14, (sx * 6, -6.2, -100), axis='z', segs=8, surf=RED)
    cyl(2.6, .5, (sx * 6, -6.2, -107.4), axis='z', segs=5, surf=steel(.35, .4))
box(.6, 8, 6, (0, -5, -104), bevel=.1, surf=RED)

# ---- flight deck ----
deck = [(-21, -110), (21, -110), (21, 70), (12, 108), (0, 116), (-12, 108), (-21, 70)]
prism(deck, 1.0, (0, DY - .5, 0), bevel=.12, surf=DECK)
# deck-edge coaming and scuppers
for sx in (1, -1):
    box(.5, .5, 180, (sx * 20.9, DY - .9, -20), bevel=.08, surf=GREY)
Y = DY + .016
# landing strip: edge lines, dashed centreline, threshold bars
for x in (-4.5, 14.5):
    box(.6, .03, 146, (x, Y, -32), bevel=0, surf=white_line)
dashes(5, -104, 5, 40, Y, w=.7, on=9, off=7, surf=yellow_line)
for i in range(8):
    box(1.2, .03, 9, (-2.6 + i * 2.2, Y, -100), bevel=0, surf=white_line)
box(20, .03, .6, (5, Y, 41), bevel=0, surf=white_line)
# landing circle on the bow pad
torus(10, .45, (4, Y, 60), axis='y', segs=40, tsegs=4, scale=(1, .04, 1), surf=yellow_line)
torus(5.5, .3, (4, Y, 60), axis='y', segs=32, tsegs=4, scale=(1, .04, 1), surf=white_line)
box(1.0, .03, 8.4, (4, Y, 60), bevel=0, surf=white_line)
box(6.4, .03, 1.0, (4, Y, 60), bevel=0, surf=white_line)
text('01', 13, (0, Y, 92), rot=(-pi / 2, pi, 0), surf=white_line)
text('MERIDIAN', 3.2, (-9, Y, -84), rot=(-pi / 2, pi / 2, 0), surf=white_line)
# catapult tracks, arrestor wires, blast deflector
for x in (-2, 10):
    box(.5, .04, 74, (x, Y, 78 - 37 - 3), bevel=0, surf=black)
    box(1.6, .1, 2.4, (x, DY + .05, 3), bevel=.03, surf=st_)
for z in (-84, -76, -68, -60):
    pipe([(-4.2, DY + .08, z), (14.2, DY + .08, z)], .05, segs=4, surf=steel(.3, .35))
    for x in (-4.6, 14.6):
        box(.7, .14, .9, (x, DY + .06, z), bevel=.03, surf=p.haz)
box(11, .12, 5, (4, DY + .06, 30.5), bevel=.03, surf=paint(0x23272b, rough=.8))
slats(6, 10.4, .05, .5, (4, DY + .14, 30.5), pitch=.75, along='z', tilt=0, surf=st_)
# aircraft lifts (port side) with hazard borders
for z in (-66, 12):
    box(8.4, .03, 15, (16.2, Y, z), bevel=0, surf=paint(0x2b3035, rough=.9, wear=.4))
    for (sx_, sz_, dx, dz) in ((8.6, .5, 0, 7.6), (8.6, .5, 0, -7.6), (.5, 15.6, -4.3, 0)):
        box(sx_, .035, sz_, (16.2 + dx, Y + .004, z + dz), bevel=0, surf=p.haz)
# tie-down plates and deck-edge lights
for z in range(-100, 101, 14):
    for sx in (1, -1):
        if z < 66:
            box(.45, .22, .7, (sx * 20.45, DY + .11, z), bevel=.04, surf=st_)
            box(.3, .12, .5, (sx * 20.45, DY + .26, z), bevel=0, layer='glow')

# ---- gun tubs at the four corners (the game stands a flak gun in each) ----
for i, (x, z) in enumerate(((17, 95), (-17, 95), (17, -95), (-17, -95))):
    if abs(z) == 95 and z > 0:
        x = x * .82
    cyl(3.5, .05, (x, DY + .03, z), segs=20, surf=paint(0x23272b, rough=.9, wear=.4))
    torus(3.5, .3, (x, DY + .3, z), axis='y', segs=20, tsegs=6, surf=GREY)
    torus(3.5, .12, (x, DY + .62, z), axis='y', segs=20, tsegs=4, surf=p.haz)
    for a in range(6):
        aa = a * pi / 3 + .4
        box(.5, .5, .9, (x + 3.0 * cos(aa), DY + .27, z + 3.0 * sin(aa)), rot=(0, -aa, 0), bevel=.05, surf=paint(0x5c6a4a, rough=.7))
    marker('flak_%d' % (i + 1), (x, DY, z), (0, 0, 1 if z > 0 else -1))
marker('pad', (4, DY + .05, 60))
marker('spawn', (4, DY + .05, 20))

# ---- catwalks along both sides ----
for sx in (1, -1):
    box(1.5, .2, 150, (sx * 22.0, DY - 1.7, -28), bevel=.04, surf=GREY)
    rails([(sx * 22.7, DY - 1.6, -103), (sx * 22.7, DY - 1.6, 47)], h=1.0, post=5, r=.045, surf=LIGHT)
    for z in range(-100, 47, 10):
        prism([(0, 0), (1.9, 0), (0, -2.2)], .25, (sx * 21.0 if sx > 0 else sx * 21.0, DY - 1.8, z), rot=(pi / 2, 0, 0) if sx > 0 else (pi / 2, pi, 0), bevel=.03, surf=GREY)
    # life-raft canisters and whip aerials
    for z in (-90, -50, -10, 34):
        for k in range(4):
            cyl(.42, 1.5, (sx * 22.2, DY - 1.15, z + k * 1.05), axis='x', segs=8, surf=paint(0xe9e6dc, rough=.5, panel=0))
    for z in (-98, 44, 60):
        pipe([(sx * 21.2, DY - .4, z), (sx * 23.5, DY + 5.5, z)], .05, segs=4, surf=st_)

# ---- hull sides: boat bays, ports, anchors, name ----
for sx in (1, -1):
    for z in (-40, 48):
        if sx > 0 and z == -40:
            continue
        with frame((sx * 18.42, 7.6, z), rot=(0, sx * pi / 2, 0)):
            box(15, 5.2, .5, (0, 0, -.1), bevel=0, surf=black)
            for (w_, h_, dx, dy) in ((15.6, .4, 0, 2.8), (15.6, .4, 0, -2.8), (.4, 5.6, 7.6, 0), (.4, 5.6, -7.6, 0)):
                box(w_, h_, .5, (dx, dy, .05), bevel=.05, surf=LIGHT)
            for dx in (-3.6, 3.6):
                fuselage([dict(z=-2.9, w=.2, h=.3), dict(z=-2.2, w=.95, h=.85, e=3), dict(z=2.2, w=.95, h=.85, e=3), dict(z=2.9, w=.2, h=.3)], n=10, interp=1,
                         axis='x', surf=ORANGE, loc=(dx, -.9, .9))
                for ddx in (-1.8, 1.8):
                    pipe(fillet([(dx + ddx, 2.4, .1), (dx + ddx, 1.6, 1.0), (dx + ddx, .0, .95)], .5), .09, segs=5, surf=st_)
            rails([(-7.2, -2.6, .35), (7.2, -2.6, .35)], h=1.0, post=2.4, r=.04, surf=LIGHT)
    for z in range(-96, 62, 4):
        if abs(z + 40) < 9 or abs(z - 48) < 9:
            continue
        cyl(.28, .2, (sx * (hw(z) - .04), 9.3, z), axis='x', segs=8, surf=black)
        if z % 8 == 0:
            cyl(.24, .2, (sx * (hw(z) - .04), 5.6, z), axis='x', segs=8, surf=black)
    # anchor and hawse
    zz = 99
    with frame((sx * (hw(zz) + .25), 8.4, zz), rot=(0, sx * 1.02, 0)):
        cyl(.9, .5, (0, 1.2, 0), axis='z', segs=10, surf=GREY)
        cyl(.45, .6, (0, 1.2, .1), axis='z', segs=8, surf=black)
        box(.4, 2.6, .35, (0, -.3, .25), bevel=.05, surf=BOOT)
        box(2.4, .45, .4, (0, -1.5, .25), bevel=.08, surf=BOOT)
        for s2 in (1, -1):
            box(.4, 1.0, .4, (s2 * 1.1, -1.1, .25), rot=(0, 0, s2 * .5), bevel=.06, surf=BOOT)
# sponsons under the deck overhang, fore and aft
for sx in (1, -1):
    for z, L in ((-88, 26), (72, 22)):
        w0 = hw(z)
        box(21.2 - w0 + 1.2, 3.2, L, (sx * (w0 + 21.2) / 2 - sx * .6, DY - 2.6, z), bevel=.2, surf=GREY, taper=(1.0, 1.0))
# stern: boat dock, name, gallery
with frame((0, 0, -113.2), rot=(0, pi, 0)):
    box(12, 3.4, .6, (0, 5.6, -.3), bevel=0, surf=black)
    for (w_, h_, dx, dy) in ((13, .5, 0, 7.5), (13, .5, 0, 3.7), (.5, 4.2, 6.3, 5.6), (.5, 4.2, -6.3, 5.6)):
        box(w_, h_, .6, (dx, dy, -.05), bevel=.06, surf=LIGHT)
    text('MERIDIAN', 1.7, (0, 10.2, .1), surf=decal(0x101418))
    text('PORT HAVEN', .8, (0, 8.8, .1), surf=decal(0x101418))
    rails([(-11, 12.0, .5), (11, 12.0, .5)], h=1.0, post=3, r=.045, surf=LIGHT)
    box(23, .25, 1.6, (0, 11.9, .3), bevel=.04, surf=GREY)

# ---- island ----
IX, IZ = -15.0, -30.0
box(8, 8.2, 34, (IX, DY + 4.0, IZ), bevel=.25, surf=GREY, taper=(.96, .97))
box(8.8, 3.2, 21, (IX, DY + 9.7, IZ + 6), bevel=.18, surf=LIGHT)
box(6.4, 3.0, 13, (IX - .4, DY + 12.7, IZ + 5), bevel=.15, surf=LIGHT)
box(4.0, 2.6, 6, (IX + 3.6, DY + 12.4, IZ - 8), bevel=.12, surf=LIGHT)      # flying control, overhanging the deck
# bridge windows
def strip(w, h, loc, rot, n):
    with frame(loc, rot):
        box(w, h, .12, (0, 0, 0), bevel=0, layer='glass')
        for i in range(n + 1):
            box(.14, h + .1, .2, (-w / 2 + w * i / n, 0, .02), bevel=0, surf=GREY)
        box(w + .2, .14, .26, (0, h / 2 + .05, .03), bevel=0, surf=GREY)
        box(w + .2, .14, .26, (0, -h / 2 - .05, .03), bevel=0, surf=GREY)
strip(8.0, 1.25, (IX, DY + 10.1, IZ + 16.5), None, 7)
strip(20.2, 1.25, (IX + 4.4, DY + 10.1, IZ + 6), (0, pi / 2, 0), 16)
strip(20.2, 1.25, (IX - 4.4, DY + 10.1, IZ + 6), (0, -pi / 2, 0), 16)
strip(5.6, 1.1, (IX - .4, DY + 13.0, IZ + 11.5), None, 5)
strip(12.2, 1.1, (IX + 2.8, DY + 13.0, IZ + 5), (0, pi / 2, 0), 10)
strip(5.2, 1.2, (IX + 5.6, DY + 12.6, IZ - 8), (0, pi / 2, 0), 5)
strip(3.4, 1.2, (IX + 3.6, DY + 12.6, IZ - 5.0), None, 3)
strip(3.4, 1.2, (IX + 3.6, DY + 12.6, IZ - 11.0), (0, pi, 0), 3)
# walkways and rails round the tiers
box(9.8, .16, 23, (IX, DY + 8.15, IZ + 6), bevel=.03, surf=GREY)
rails([(IX + 4.85, DY + 8.2, IZ - 5.4), (IX + 4.85, DY + 8.2, IZ + 17.4), (IX - 4.85, DY + 8.2, IZ + 17.4), (IX - 4.85, DY + 8.2, IZ - 5.4)], h=1.0, post=2.5, r=.04, surf=LIGHT)
rails([(IX + 2.7, DY + 14.25, IZ - 1.4), (IX + 2.7, DY + 14.25, IZ + 11.4), (IX - 3.5, DY + 14.25, IZ + 11.4), (IX - 3.5, DY + 14.25, IZ - 1.4)], h=.9, post=2.5, r=.035, surf=LIGHT)
# doors, vents, ladders, pipes on the deck-side face
for z in (-12, -2, 10):
    with frame((IX + 4.0, DY + 1.1, IZ + z), rot=(0, pi / 2, 0)):
        box(1.0, 2.0, .12, (0, 0, .02), bevel=.03, surf=LIGHT)
        cyl(.16, .06, (.25, .1, .1), axis='z', segs=8, surf=st_)
        box(1.3, .12, .3, (0, 1.15, .08), bevel=.02, surf=GREY)
vent(2.2, 1.4, .5, (IX + 4.0, DY + 5.6, IZ - 7), rot=(0, pi / 2, 0), surf=GREY)
vent(2.2, 1.4, .5, (IX + 4.0, DY + 5.6, IZ + 4), rot=(0, pi / 2, 0), surf=GREY)
ladder(8.0, (IX + 4.05, DY + .1, IZ + 14.5), rot=(0, pi / 2, 0), surf=LIGHT)
for k in range(3):
    pipe(fillet([(IX + 4.15, DY + .2, IZ - 15 + k * .35), (IX + 4.15, DY + 7.0, IZ - 15 + k * .35), (IX + 4.15, DY + 7.4, IZ - 13)], .3), .09, segs=5, surf=st_)
text('01', 4.6, (IX + 4.03, DY + 4.3, IZ + 9), rot=(0, pi / 2, 0), surf=decal(0xe9e6dc))
text('01', 4.6, (IX - 4.03, DY + 4.3, IZ - 1), rot=(0, -pi / 2, 0), surf=decal(0xe9e6dc))
# floodlights over the deck
for z in (-10, 0, 12):
    box(.5, .35, .9, (IX + 4.7, DY + 7.4, IZ + z), rot=(0, 0, -.5), bevel=.03, surf=st_)
    box(.06, .26, .7, (IX + 4.98, DY + 7.28, IZ + z), rot=(0, 0, -.5), bevel=0, layer='glow')
# funnel, raked aft
fn = fuselage([dict(z=DY + 8.0, w=2.6, h=4.0, y=-(IZ - 10.0), x=IX, e=3.5), dict(z=DY + 13, w=2.3, h=3.4, y=-(IZ - 11.2), x=IX, e=3.5),
               dict(z=DY + 17.5, w=2.0, h=2.9, y=-(IZ - 12.6), x=IX, e=3.5)], n=20, interp=1, axis='y', surf=LIGHT)
recolor(fn, BOOT, lambda c: c.y > DY + 15.6)
recolor(fn, BLUE, lambda c: DY + 14.2 < c.y < DY + 15.2)
for dx in (-.8, .8):
    cyl(.55, 1.2, (IX + dx, DY + 17.9, IZ - 12.8), segs=10, surf=steel(.1, .6))
# mast: tripod, platforms, yard, domes, aerials
MX, MZ = IX - .4, IZ + 4
cyl(.42, 10.2, (MX, DY + 19.3, MZ), segs=10, r2=.3, surf=LIGHT)
for (dx, dz) in ((2.4, -3.5), (-2.4, -3.5)):
    pipe([(MX + dx, DY + 14.3, MZ + dz), (MX, DY + 22.5, MZ)], .16, segs=6, surf=LIGHT)
cyl(1.6, .16, (MX, DY + 20.2, MZ), segs=12, surf=GREY)
rails([(MX + 1.5 * cos(a), DY + 20.28, MZ + 1.5 * sin(a)) for a in [2 * pi * k / 8 for k in range(9)]], h=.9, post=9, r=.03, surf=LIGHT, mid=False)
box(9.5, .2, .3, (MX, DY + 22.0, MZ), bevel=.03, surf=LIGHT)
for dx in (-4.4, -2.2, 2.2, 4.4):
    cyl(.03, 2.6, (MX + dx, DY + 23.3, MZ), segs=4, surf=st_)
    sphere(.12, (MX + dx, DY + 22.25, MZ + .25), layer='glow', segs=6, rings=4)
cyl(1.3, .2, (MX, DY + 24.3, MZ), segs=12, surf=GREY)
sphere(1.25, (IX - .4, DY + 15.3, IZ + 9.3), scale=(1, .9, 1), segs=14, rings=8, surf=paint(0xe9e6dc, rough=.45, panel=0))
sphere(.9, (IX - 2.2, DY + 15.0, IZ + .2), segs=12, rings=8, surf=paint(0xe9e6dc, rough=.45, panel=0))
dish(1.1, (IX + 1.2, DY + 15.2, IZ + .6), rot=(-.5, .9, 0))
box(1.2, .9, 1.2, (IX + 1.2, DY + 14.6, IZ + .6), bevel=.05, surf=GREY)
# crane abaft the island
cyl(1.1, 3.0, (IX, DY + 1.5, IZ - 22), segs=12, surf=GREY)
box(1.8, 1.6, 2.6, (IX, DY + 3.8, IZ - 22), bevel=.1, surf=p.trim)
truss((IX, DY + 4.4, IZ - 21.2), (IX + 3.0, DY + 9.5, IZ - 31), w=.8, r=.06, surf=paint(0xf0b323, rough=.5, panel=0))
pipe([(IX + 3.0, DY + 9.5, IZ - 31), (IX + 3.0, DY + 5.2, IZ - 31)], .04, segs=4, surf=st_)
box(.4, .5, .4, (IX + 3.0, DY + 5.0, IZ - 31), bevel=.05, surf=st_)
# deck tractors and crates beside the island
for (x, z, a) in ((IX + 7.5, IZ + 22, .3), (IX + 8.0, IZ - 26, 1.9)):
    with frame((x, DY, z), rot=(0, a, 0)):
        box(1.7, .7, 3.0, (0, .75, 0), bevel=.08, surf=paint(0xe2b616, rough=.5))
        box(1.5, .6, 1.0, (0, 1.35, -.7), bevel=.06, surf=paint(0xe2b616, rough=.5))
        box(1.3, .4, .06, (0, 1.4, -.18), bevel=0, layer='glass')
        for sx in (1, -1):
            for sz in (1, -1):
                cyl(.42, .4, (sx * .85, .42, sz * .95), axis='x', segs=10, surf=rubber())
for (x, z) in ((IX + 6.2, IZ - 16), (IX + 6.4, IZ - 14.2), (IX + 6.3, IZ - 15.1)):
    box(1.4, 1.2 if z != IZ - 15.1 else .9, 1.4, (x, DY + (.6 if z != IZ - 15.1 else 1.65), z), bevel=.04, surf=paint(0x5c6a4a, rough=.7))

# ---- radar (spins) ----
RX, RY, RZ = MX, DY + 25.0, MZ
node('radar', (RX, RY, RZ), 'hull')
with frame((RX, RY, RZ)):
    cyl(.45, .9, (0, .1, 0), segs=10, surf=GREY)
    box(7.6, .25, .5, (0, .75, 0), bevel=.04, surf=LIGHT)
    for i in range(9):
        box(.12, 2.4, .12, (-3.6 + i * .9, 2.0, .18), bevel=0, surf=LIGHT)
    for k in range(4):
        box(7.6, .1, .1, (0, 1.1 + k * .62, .22), bevel=0, surf=LIGHT)
    box(7.6, 2.5, .05, (0, 2.0, .3), bevel=0, surf=paint(0x3a4650, rough=.6, panel=0, wear=.2))
    box(1.4, .5, .9, (0, 1.9, -.5), bevel=.05, surf=GREY)

end(tex=2048, samples=16, detail=7.0, line_w=.1, rivets=0, panel=(1.3, 1.7, .95), dirt=1.2, wear=1.0, bevel_r=.1, ao_dist=7.0,
    glow=(.35, .8, 1.0), glow_strength=6,
    views=[(40, 20), (215, 28), (90, 5), (0, 72), (60, 14, 3.0, (-15, 26, -28)), (160, 20, 2.6, (0, 12, -92)), (25, 22, 2.8, (4, 14, 72)), (300, 10, 2.6, (-19, 8, 20))])
