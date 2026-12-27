# The Compact's fishing town, part 1: house_a, house_b, house_c, ally_hq, windturbine.
# Run: Blender -b --factory-startup -P build_town.py -- [names]
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from town import *

KW = dict(tex=1024, samples=16, rivets=0, dirt=1.25, wear=.9, detail=1.0, line_w=.028, bevel_r=.03, ao_dist=1.5, glow=WARM, glow_strength=2.2)


def house_a():
    """Single-storey fisherman's cottage, 9 x 7 m, ridge along X, door on +Z."""
    begin('house_a')
    node('body')
    box(9.3, .5, 7.3, (0, .25, 0), bevel=.05, surf=STONE)
    box(9, 3.9, 7, (0, 2.35, 0), bevel=.06, surf=WALL)
    gable(9, 7, 4.3, 3.0, 'x')
    Z = 3.53
    door(1.15, 2.1, (1.0, .42, Z), col=BLUE, lamp=True)
    shwin(1.1, 1.25, (-2.6, 2.35, Z), col=BLUE, lit=True, planter=True)
    shwin(1.1, 1.25, (2.9, 2.35, Z), col=BLUE, planter=True)
    # porch canopy
    box(2.2, .08, 1.1, (1.0, 2.95, Z + .5), rot=(.3, 0, 0), bevel=.01, surf=ROOF)
    for sx in (-.95, .95):
        pipe([(1.0 + sx, 2.3, Z), (1.0 + sx, 2.8, Z + .9)], .04, segs=4, surf=TIMBER)
    with frame((0, 0, 0), rot=(0, pi, 0)):
        shwin(1.0, 1.2, (-2.4, 2.35, Z), col=BLUE)
        shwin(1.0, 1.2, (2.6, 2.35, Z), col=BLUE, lit=True)
        door(.95, 2.0, (.2, .42, Z), col=RUST)
    for sx in (1, -1):
        with frame((0, 0, 0), rot=(0, sx * pi / 2, 0)):
            shwin(1.0, 1.2, (sx * .9, 2.35, 4.53), col=BLUE)
            shwin(.7, .8, (0, 5.3, 4.53), col=BLUE, shut=False, lit=(sx > 0))
    chimney(-2.5, 5.9, -1.0, 2.2)
    # yard
    bench((-2.6, .1, 4.25), w=1.7)
    barrel((4.0, 0, 4.2)); barrel((4.75, 0, 4.0), r=.3, h=.8)
    pot_plant((.1, .1, 4.1)); pot_plant((1.95, .1, 4.1), big=True)
    woodpile((-5.0, 0, -.6), rot=(0, pi / 2, 0), n=7, rows=4)
    box(1.1, .06, 2.0, (-5.0, 1.15, -.6), rot=(0, 0, .25), bevel=0, surf=TIMBER)
    net_rack((5.6, 0, -1.0), rot=(0, pi / 2, 0))
    lobster_pot((5.3, 0, 2.2), rot=(0, .3, 0)); lobster_pot((5.4, .46, 2.3), rot=(0, -.2, 0)); lobster_pot((5.9, 0, 3.1), rot=(0, 1.2, 0))
    stone_wall([(-6.2, 6.4), (-1.2, 6.4)]); stone_wall([(3.2, 6.4), (6.6, 6.4), (6.6, 4.2)])
    dinghy((-4.6, 0, 5.0), rot=(0, 1.4, 0), upturned=True)
    return end(panel=(.42, .3, 40), views=[(30, 14), (215, 28)], **KW)


def house_b():
    """Two-storey town house, 7 x 8 m, gable to the front, balcony over the door."""
    begin('house_b')
    node('body')
    box(7.3, .5, 8.3, (0, .25, 0), bevel=.05, surf=STONE)
    box(7, 6.5, 8, (0, 3.65, 0), bevel=.06, surf=WALL2)
    gable(7, 8, 6.9, 3.0, 'z', wall=WALL2)
    Z = 4.03
    door(1.15, 2.15, (-1.7, .42, Z), col=SEA, lamp=True)
    shwin(1.1, 1.4, (1.7, 2.3, Z), col=SEA, planter=True)
    # balcony with a french door
    box(3.4, .14, 1.3, (0, 3.75, Z + .62), bevel=.02, surf=TIMBER)
    for x in (-1.4, 0, 1.4):
        prism([(0, 0), (1.1, 0), (0, -.7)], .1, (x, 3.68, Z), rot=(0, -pi / 2, pi / 2), bevel=0, surf=TIMBER)
    rails([(-1.65, 3.82, Z + .05), (-1.65, 3.82, Z + 1.22), (1.65, 3.82, Z + 1.22), (1.65, 3.82, Z + .05)], h=.95, post=.42, r=.022, surf=iron)
    window(1.5, 2.0, (0, 4.92, Z), fr=WHITE, lit=True, depth=.14, bars=(1, 2))
    for sx in (1, -1):
        box(.75, 2.1, .05, (sx * 1.26, 4.92, Z), bevel=.01, surf=P(SEA, .65, .9))
        shwin(.9, 1.3, (sx * 2.45, 5.0, Z), col=SEA, shut=False)
    cyl(.34, .08, (0, 8.4, Z), axis='z', segs=12, surf=DARKW)
    torus(.36, .05, (0, 8.4, Z + .03), axis='z', segs=12, tsegs=4, surf=WHITE)
    pot_plant((-1.2, 3.82, Z + .95), r=.2, h=.3); pot_plant((1.25, 3.82, Z + .95), r=.2, h=.3, big=True)
    with frame((0, 0, 0), rot=(0, pi, 0)):
        for x in (-1.9, 1.9):
            shwin(1.0, 1.3, (x, 2.3, Z), col=SEA)
            shwin(1.0, 1.3, (x, 5.2, Z), col=SEA, lit=(x > 0))
    for sx in (1, -1):
        with frame((0, 0, 0), rot=(0, sx * pi / 2, 0)):
            for dx in (-2.0, 1.6):
                shwin(1.0, 1.3, (dx, 2.3, 3.53), col=SEA, lit=(dx > 0 and sx > 0))
                shwin(1.0, 1.3, (dx, 5.2, 3.53), col=SEA)
    # outside chimney stack on the starboard wall
    box(.7, 10.6, 1.1, (-3.75, 5.3, -1.2), bevel=.05, surf=WALL2)
    box(.9, .14, 1.3, (-3.75, 10.6, -1.2), bevel=.03, surf=STONE)
    for dz in (-.25, .25):
        cyl(.13, .5, (-3.75, 10.9, -1.2 + dz), segs=8, r2=.1, surf=TERRA)
    # yard
    laundry((4.6, 3.2), (4.6, -2.8))
    barrel((-2.9, 0, 4.6)); pot_plant((-.8, .1, 4.5), big=True); pot_plant((-2.6, .1, 5.2))
    bench((2.2, .1, 4.8), w=1.5)
    woodpile((-4.6, 0, 2.2), rot=(0, pi / 2, 0), n=5)
    stone_wall([(-5.6, 6.6), (-3.0, 6.6)], h=.7); stone_wall([(-.4, 6.6), (5.6, 6.6)], h=.7)
    lobster_pot((4.2, 0, 4.9)); lobster_pot((3.6, 0, 5.5), rot=(0, .7, 0))
    return end(panel=(40, .3, .42), views=[(30, 14), (215, 28)], **KW)


def house_c():
    """Long low house with a flat-roof terrace, pergola and an upper room; 13 x 8 m."""
    begin('house_c')
    node('body')
    box(13.3, .5, 8.3, (0, .25, 0), bevel=.05, surf=STONE)
    box(13, 4.2, 8, (0, 2.5, 0), bevel=.06, surf=WALL)
    for k in range(4):
        L, o = (13, 3.85) if k % 2 == 0 else (8, 6.35)
        with frame((0, 0, 0), rot=(0, k * pi / 2, 0)):
            box(L, .55, .3, (0, 4.85, o), bevel=.04, surf=WALL)
            box(L + .1, .08, .4, (0, 5.15, o), bevel=.02, surf=STONE)
    Z = 4.03
    door(1.2, 2.15, (.3, .42, Z), col=BLUE, lamp=True)
    for x, lit in ((-4.5, True), (-1.9, False), (2.4, False), (5.0, True)):
        shwin(1.1, 1.4, (x, 2.4, Z), col=BLUE, lit=lit, planter=(x in (-4.5, 5.0)))
    with frame((0, 0, 0), rot=(0, pi, 0)):
        for x in (-4.6, -1.6, 1.6, 4.6):
            shwin(1.0, 1.2, (x, 2.4, Z), col=BLUE, lit=(x == 1.6))
    with frame((0, 0, 0), rot=(0, -pi / 2, 0)):
        shwin(1.0, 1.2, (-1.6, 2.4, 6.53), col=BLUE); shwin(1.0, 1.2, (1.6, 2.4, 6.53), col=BLUE)
    # upper room with a tiled hip roof
    UX = -3.0
    box(6, 3.4, 6, (UX, 6.3, 0), bevel=.06, surf=WALL)
    box(7.0, 1.9, 7.0, (UX, 8.95, 0), bevel=.03, surf=ROOF, taper=(.06, .06))
    box(7.1, .14, 7.1, (UX, 8.05, 0), bevel=.03, surf=TIMBER)
    cyl(.1, .5, (UX, 10.1, 0), segs=6, r2=.03, surf=iron)
    shwin(1.1, 1.3, (UX - 1.3, 6.5, 3.03), col=BLUE, lit=True); shwin(1.1, 1.3, (UX + 1.3, 6.5, 3.03), col=BLUE)
    with frame((UX, 0, 0), rot=(0, pi / 2, 0)):
        door(1.0, 2.05, (-.9, 4.62, 3.03), col=BLUE, step=False)
        shwin(1.0, 1.2, (1.3, 6.4, 3.03), col=BLUE)
    with frame((UX, 0, 0), rot=(0, pi, 0)):
        shwin(1.0, 1.2, (0, 6.5, 3.03), col=BLUE)
    chimney(UX - 2.0, 8.0, -1.9, 1.9)
    # terrace: pergola, table, plants
    for (x, z) in ((1.2, 2.8), (5.6, 2.8), (1.2, -2.8), (5.6, -2.8)):
        box(.16, 2.5, .16, (x, 5.85, z), bevel=.01, surf=TIMBER)
    for z in (2.8, -2.8):
        box(5.2, .16, .12, (3.4, 7.1, z), bevel=.01, surf=TIMBER)
    for i in range(9):
        box(.08, .1, 6.4, (1.0 + i * .6, 7.22, 0), bevel=0, surf=TIMBER)
    for i in range(7):
        sphere(.4, (1.4 + i * .65, 7.32, 2.7 - (i % 3) * .5), scale=(1.2, .35, 1), segs=7, rings=4, surf=GREEN)
    pipe(fillet([(1.3, 4.7, 3.0), (1.33, 6.0, 2.95), (1.4, 7.1, 2.85)], .2), .03, segs=4, surf=P(0x4a3a2a, .9, .1))
    cyl(.5, .05, (3.4, 5.42, .2), segs=10, surf=TIMBER)
    cyl(.05, .75, (3.4, 5.0, .2), segs=5, surf=TIMBER)
    for a in range(3):
        with frame((3.4 + .95 * cos(a * 2.1 + .4), 4.62, .2 + .95 * sin(a * 2.1 + .4)), rot=(0, -a * 2.1 + 1.2, 0)):
            box(.42, .05, .42, (0, .45, 0), bevel=0, surf=TIMBER)
            box(.42, .5, .04, (0, .72, -.2), bevel=0, surf=TIMBER)
            for sx in (1, -1):
                for sz in (1, -1):
                    box(.04, .45, .04, (sx * .18, .22, sz * .18), bevel=0, surf=TIMBER)
    pot_plant((5.9, 4.62, 3.2), big=True); pot_plant((.6, 4.62, -3.2)); pot_plant((5.9, 4.62, -3.2), big=True)
    # outside stair up to the terrace on the port gable
    for i in range(11):
        box(1.1, .39 * (i + 1), .42, (7.1, .39 * (i + 1) / 2, 3.6 - i * .42), bevel=.02, surf=WALL)
        box(1.14, .05, .46, (7.1, .39 * (i + 1) + .02, 3.6 - i * .42), bevel=0, surf=STONE)
    box(1.1, 4.3, 3.0, (7.1, 2.15, -2.3), bevel=.04, surf=WALL)
    box(1.14, .06, 3.0, (7.1, 4.33, -2.3), bevel=0, surf=STONE)
    rails([(7.62, .5, 3.6), (7.62, 4.4, -.6), (7.62, 4.4, -3.7)], h=.9, post=1.2, r=.022, surf=iron)
    # yard
    net_rack((-7.4, 0, .5), rot=(0, pi / 2, 0), w=3.6)
    barrel((-5.9, 0, 4.6)); barrel((-5.2, 0, 4.75), r=.3, h=.8)
    bench((2.4, .1, 4.7), w=1.8)
    dinghy((-3.4, 0, 5.6), rot=(0, 1.5, 0), col=0xa3482a)
    lobster_pot((4.6, 0, 4.8)); lobster_pot((5.2, 0, 5.3), rot=(0, .5, 0)); lobster_pot((4.9, .46, 5.0), rot=(0, .2, 0))
    stone_wall([(-7.2, 6.8), (-5.2, 6.8)], h=.7); stone_wall([(-1.2, 6.8), (6.8, 6.8)], h=.7)
    # anchor leaning on the wall
    with frame((6.0, .1, 4.15), rot=(-.25, 0, .1)):
        box(.08, 1.4, .08, (0, .8, 0), bevel=0, surf=iron)
        box(.7, .08, .08, (0, 1.4, 0), bevel=0, surf=iron)
        torus(.1, .025, (0, 1.58, 0), axis='z', segs=8, tsegs=3, surf=iron)
        for s in (1, -1):
            box(.5, .1, .08, (s * .22, .22, 0), rot=(0, 0, s * .7), bevel=0, surf=iron)
    return end(panel=(.42, .3, .42), views=[(30, 16), (215, 30), (120, 20)], **KW)


def ally_hq():
    """Harbour command of the Meridian Compact: 30 x 24 m block, upper floor at x=-4, signal mast."""
    p = palette('ally')
    begin('ally_hq')
    node('body')
    W2 = P(0xd8d6cc, .85, .6)
    BL = P(0x1c6fb8, .55, .5)
    box(30.8, .6, 24.8, (0, .3, 0), bevel=.06, surf=STONE)
    box(30, 7.5, 24, (0, 4.25, 0), bevel=.08, surf=W2)
    box(30.3, .75, 24.3, (0, 7.55, 0), bevel=.04, surf=BL)
    box(30.6, .25, 24.6, (0, 8.1, 0), bevel=.03, surf=STONE)
    for k in range(4):
        L, o = (30, 11.8) if k % 2 == 0 else (24, 14.8)
        with frame((0, 0, 0), rot=(0, k * pi / 2, 0)):
            box(L, .7, .35, (0, 8.55, o), bevel=.04, surf=W2)
            n = 7 if k % 2 == 0 else 5
            for i in range(n):
                x = (i - (n - 1) / 2) * (3.6 if k % 2 == 0 else 3.9) + (-.2 if k % 2 == 0 else 0)
                if k == 0 and i == 3:
                    continue
                window(2.0, 2.4, (x, 2.9, o + .24), fr=WHITE, lit=((i * 3 + k) % 4 == 0), depth=.18, bars=(2, 2), sill=STONE, bv=0)
                window(2.0, 1.3, (x, 5.9, o + .24), fr=WHITE, lit=((i * 2 + k) % 3 == 1), depth=.18, bars=(2, 0), sill=STONE, bv=0)
                box(.5, 6.6, .22, (x + (1.8 if k % 2 == 0 else 1.95), 4.0, o + .28), bevel=.03, surf=W2)
            box(.5, 6.6, .22, (-(n / 2) * (3.6 if k % 2 == 0 else 3.9) + (-.2 if k % 2 == 0 else 0), 4.0, o + .28), bevel=.03, surf=W2)
    # entrance: portico, double door, steps, name board
    EX, Z = -.2, 12.05
    box(4.6, .3, 3.2, (EX, 4.6, Z + 1.5), bevel=.04, surf=W2)
    box(4.9, .5, 3.4, (EX, 4.95, Z + 1.55), bevel=.04, surf=BL)
    for sx in (1, -1):
        cyl(.26, 3.9, (EX + sx * 1.9, 2.5, Z + 2.7), segs=12, surf=W2)
        box(.7, .2, .7, (EX + sx * 1.9, .7, Z + 2.7), bevel=.03, surf=STONE)
        door(1.25, 3.0, (EX + sx * .66, .62, Z), col=0x1d3f66, step=False)
        pot_plant((EX + sx * 2.9, .6, Z + .7), r=.4, h=.6, big=True)
    for i in range(3):
        box(5.2 + i * .8, .2, 3.6 + i * .5, (EX, .5 - i * .17, Z + 1.7 + i * .25), bevel=.03, surf=STONE)
    box(8.4, .9, .1, (EX, 6.3 + .0, Z + .0), bevel=0, surf=BL) if False else None
    text('MERIDIAN COMPACT', .62, (EX, 4.95, Z + 3.27), surf=decal(0xf0ede4))
    box(.8, .3, .2, (EX, 4.2, Z + .3), bevel=0, layer='glow')
    # upper floor with a slate hip roof
    UX = -4.0
    box(18, 4.9, 14, (UX, 10.65, 0), bevel=.08, surf=W2)
    box(18.3, .5, 14.3, (UX, 12.6, 0), bevel=.04, surf=BL)
    box(19.2, 2.4, 15.2, (UX, 14.3, 0), bevel=.04, surf=SLATE, taper=(.5, .06))
    box(19.3, .16, 15.3, (UX, 13.14, 0), bevel=.03, surf=STONE)
    for k in range(4):
        L, o = (18, 7.03) if k % 2 == 0 else (14, 9.03)
        with frame((UX, 0, 0), rot=(0, k * pi / 2, 0)):
            n = 6 if k % 2 == 0 else 4
            for i in range(n):
                window(1.9, 1.6, ((i - (n - 1) / 2) * 2.8, 10.7, o), fr=WHITE, lit=((i + k) % 3 == 0), depth=.16, bars=(2, 1), sill=STONE, bv=0)
    # roof terrace: signal mast, radome, solar panels, plant, rails
    MX, MZ = 8.0, -6.0
    box(1.6, .5, 1.6, (MX, 8.45, MZ), bevel=.05, surf=STONE)
    cyl(.2, 9.4, (MX, 13.3, MZ), segs=8, r2=.1, surf=p.tdark)
    box(5.0, .1, .1, (MX, 15.6, MZ), bevel=0, surf=p.tdark)
    for dx in (-2.3, 2.3):
        pipe([(MX + dx, 15.6, MZ), (MX, 17.6, MZ)], .015, segs=3, surf=DARKW)
        pipe([(MX + dx, 15.6, MZ), (MX + dx * 1.5, 8.7, MZ)], .015, segs=3, surf=DARKW)
    for i, c in enumerate((0x1c6fb8, 0xf0b323, 0xe8e4da)):
        box(.02, .55, .8, (MX - 1.5, 14.7 - i * .7, MZ + .42), rot=(0, pi / 2, 0), bevel=0, surf=P(c, .8, .1))
    box(1.5, .9, .03, (MX + .78, 17.2, MZ), bevel=0, surf=P(0x1c6fb8, .8, .1))
    box(1.5, .2, .035, (MX + .78, 17.2, MZ), bevel=0, surf=P(0xf0b323, .8, .1))
    sphere(.12, (MX, 18.05, MZ), segs=6, rings=4, layer='glow')
    sphere(1.2, (11.5, 9.5, -8.0), segs=14, rings=8, surf=WHITE)
    cyl(.9, .5, (11.5, 8.5, -8.0), segs=12, surf=p.mid)
    dish(1.1, (12.2, 9.6, -3.2), rot=(-.6, .9, 0))
    cyl(.14, 1.2, (12.2, 8.9, -3.2), segs=6, surf=p.tdark)
    for r_ in range(2):
        for i in range(4):
            with frame((7.4 + i * 1.9, 8.75, 3.4 + r_ * 3.4), rot=(-.45, pi, 0)):
                box(1.7, .06, 2.4, (0, .25, 0), bevel=0, surf=paint(0x16233a, rough=.25, wear=.1, panel=0))
                box(1.74, .04, 2.44, (0, .21, 0), bevel=0, surf=p.steel)
            box(.08, .9, .08, (7.4 + i * 1.9, 8.7, 4.0 + r_ * 3.4), bevel=0, surf=p.steel)
    for z in (-1.5, 1.2):
        box(2.2, 1.3, 1.8, (12.8, 8.9, z), bevel=.06, surf=p.mid)
        cyl(.7, .1, (12.8, 9.6, z), segs=10, surf=p.dark)
    rails([(5.3, 8.9, -11.6), (14.6, 8.9, -11.6), (14.6, 8.9, 11.6), (5.3, 8.9, 11.6)], h=.9, post=2.4, r=.03, surf=p.steel)
    # the back and sides: garage shutters, pipes, bins
    with frame((0, 0, 0), rot=(0, pi / 2, 0)):
        pass
    for z in (-6.5, 0, 6.5):
        box(.2, 3.4, 4.2, (15.12, 2.3, z), bevel=.03, surf=p.mid) if False else None
    for (x, z) in ((-15.4, 4.5), (-15.4, 5.6)):
        box(.9, 1.1, .8, (x, .55, z), bevel=.05, surf=P(0x3c5a48, .7, .6))
    bench((-9.5, .6, 12.6), w=2.0); bench((8.6, .6, 12.6), w=2.0)
    # flagpoles by the entrance
    for sx, c in ((1, 0x1c6fb8), (-1, 0xf0b323)):
        cyl(.07, 9, (EX + sx * 6.2, 4.5, 15.2), segs=6, r2=.04, surf=WHITE)
        box(.4, .3, .4, (EX + sx * 6.2, .15, 15.2), bevel=.03, surf=STONE)
        box(1.7, 1.0, .03, (EX + sx * 6.2 + .88, 8.3, 15.2), bevel=0, surf=P(c, .8, .1))
    marker('pad', (34, 0, 0))
    kw = dict(KW); kw.update(detail=3.0, line_w=.08, ao_dist=4, glow=(.6, .82, 1.0), glow_strength=2.2, bevel_r=.06)
    return end(panel=(.42, .3, .42), views=[(30, 16), (215, 30), (10, 8, 2.2, (0, 4, 13))], **kw)


def windturbine():
    begin('windturbine')
    node('mast')
    WT = paint(0xe8e8e4, rough=.45, wear=.35)
    oct_ = [(4.2 * sin(k * pi / 4 + pi / 8), 4.2 * cos(k * pi / 4 + pi / 8)) for k in range(8)]
    prism(oct_, .7, (0, .35, 0), bevel=.08, surf=concrete())
    m = revolve([(2.1, .7), (2.1, 1.0), (1.8, 1.25), (1.35, 20), (.95, 38.6), (1.25, 38.9), (1.25, 39.5)], segs=20, surf=WT)
    bolts([(1.98 * cos(a), .7, 1.98 * sin(a)) for a in [2 * pi * k / 16 for k in range(16)]], r=.07, h=.1)
    for y in (13.5, 26.5):
        torus(1.8 - .45 * (y - 1.25) / 18.75 if y < 20 else 1.35 - .4 * (y - 20) / 18.6, .04, (0, y, 0), segs=20, tsegs=4, surf=WT)
    box(.9, 2.0, .12, (0, 1.9, 1.77), rot=(-.02, 0, 0), bevel=.04, surf=paint(0x6f8296, rough=.5, wear=.15))
    box(1.2, .1, .9, (0, .75, 2.4), bevel=.02, surf=steel(.3, .5))
    for i in range(3):
        box(1.2, .2, .35, (0, .1 + i * .2, 3.2 - i * .35), bevel=.02, surf=concrete())
    box(.7, .9, .4, (1.6, 1.2, 1.3), rot=(0, .9, 0), bevel=.04, surf=paint(0x6f8296, rough=.5, wear=.15))
    text('07', .9, (0, 6.2, 1.71), rot=(-.02, 0, 0), surf=decal(0x1d2733))
    # nacelle
    nz = fuselage([dict(z=-2.9, w=.55, h=.7, y=40.75, e=3), dict(z=-2.2, w=1.1, h=1.15, y=40.7, e=4), dict(z=1.4, w=1.15, h=1.2, y=40.65, e=4),
                   dict(z=2.6, w=.95, h=1.0, y=40.6, e=3.5), dict(z=2.95, w=.7, h=.72, y=40.6, e=2.5)], n=20, interp=1, surf=WT)
    recolor(nz, paint(0x1c6fb8, rough=.5), lambda c: -1.2 < c.z < -.5)
    slats(5, .04, .7, .12, (1.17, 40.7, -1.9), pitch=.22, along='z', tilt=0, surf=steel(.2, .5))
    slats(5, .04, .7, .12, (-1.17, 40.7, -1.9), pitch=.22, along='z', tilt=0, surf=steel(.2, .5))
    cyl(.06, .8, (.3, 42.2, -1.8), segs=5, surf=steel(.3, .5))
    for a in range(3):
        box(.5, .03, .03, (.3, 42.6, -1.8), rot=(0, a * 2.094, 0), bevel=0, surf=steel(.3, .5))
    box(.2, .25, .2, (-.3, 41.95, -1.6), bevel=.02, surf=steel(.2, .5))
    sphere(.13, (-.3, 42.18, -1.6), segs=8, rings=5, layer='glow')
    box(.9, .06, .9, (0, 41.86, .2), bevel=.01, surf=steel(.25, .5))
    RZ = 3.4
    node('rotor', (0, 40.6, RZ), 'mast')
    with frame((0, 40.6, RZ)):
        revolve([(.72, -.5), (.86, -.2), (.86, .5), (.7, 1.05), (.42, 1.5), (0, 1.72)], axis='z', segs=18, surf=WT)
        for k in range(3):
            a = pi / 2 + k * 2 * pi / 3
            b = wing([(.5, .32, -.32, 0, .6), (1.3, .42, -.5, 0, .5), (2.8, .62, -1.25, 0, .34), (6, .46, -.98, 0, .22), (11.5, .3, -.62, 0, .13), (15.4, .2, -.4, 0, .08),
                      (16.2, .17, -.34, 0, .07), (17, .1, -.2, 0, .04)], m=6, surf=paint(0xf0f0ec, rough=.4, wear=.2), loc=(0, 0, .35), rot=(pi / 2, 0, a))
            recolor(b, paint(0xb8322a, rough=.45, wear=.2), lambda c: 15.4 < hypot(c.x, c.y - 40.6) < 16.2)
            cyl(.42, .5, (.62 * cos(a), .62 * sin(a), .35), rot=(0, 0, a - pi / 2), axis='y', segs=10, surf=steel(.3, .45))
    kw = dict(KW); kw.update(detail=2.5, line_w=.05, ao_dist=3, glow=(1.0, .1, .05), glow_strength=8, bevel_r=.04, dirt=.9, wear=.8)
    return end(panel=(1.6, 1.3, 1.6), views=[(30, 8), (215, 20), (30, 12, 3.2, (0, 40, 2)), (30, 16, 5.0, (0, 1.5, 0))], poses={'spin': [('rotor', 0, 0, .5)]}, **kw)


ALL = dict(house_a=house_a, house_b=house_b, house_c=house_c, ally_hq=ally_hq, windturbine=windturbine)
for n in which(ALL):
    ALL[n]()
