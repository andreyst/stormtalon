# The Compact's harbour: lighthouse, pier, boat, freighter.
# Run: Blender -b --factory-startup -P build_town2.py -- [names]
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from town import *

KW = dict(tex=1024, samples=16, rivets=0, dirt=1.25, wear=.9)
REDP = P(0xb5372a, .6, .7)


def tyre(loc, axis='x', R=.36):
    torus(R, .13, loc, axis=axis, segs=12, tsegs=6, surf=rubber())


def rope_coil(loc, R=.4):
    for i in range(3):
        torus(R - i * .06, .05, (loc[0], loc[1] + .05 + i * .09, loc[2]), segs=12, tsegs=4, surf=P(0xb9a77a, .9, .2))


def fish_box(loc, rot=None, col=0x3f7a8c):
    with frame(loc, rot):
        box(.8, .3, .5, (0, .15, 0), bevel=.02, surf=P(col, .6, .8))
        box(.7, .02, .4, (0, .3, 0), bevel=0, surf=P(0xb8c2c4, .4, .1))


def lighthouse():
    begin('lighthouse')
    node('tower')
    oct_ = [(5.4 * sin(k * pi / 4 + pi / 8), 5.4 * cos(k * pi / 4 + pi / 8)) for k in range(8)]
    prism(oct_, 1.0, (0, .5, 0), bevel=.1, surf=STONE)
    R = lambda y: 4.0 - 1.4 * y / 24
    t = revolve([(4.15, 1.0), (4.15, 2.2), (R(2.3), 2.3), (R(12), 12), (R(16), 16), (R(23.4), 23.4), (2.9, 23.7), (3.5, 24.0)], segs=24, surf=WALL)
    recolor(t, REDP, lambda c: 12 < c.y < 16)
    recolor(t, STONE, lambda c: c.y < 2.3)
    # door, windows spiralling up
    with frame((0, 0, 0), rot=(0, -.9, 0)):
        door(1.1, 2.2, (0, 1.0, R(1.6) + .12), col=RUST, lamp=True)
        for i in range(3):
            box(1.5 + i * .5, .2, .45, (0, .9 - i * .2, R(1) + .9 + i * .45), bevel=.03, surf=STONE)
    for i, (a, y) in enumerate(((-.9, 6.5), (.6, 10), (2.2, 14), (3.8, 18), (-.9, 21.5))):
        with frame((0, 0, 0), rot=(0, a, 0)):
            window(.7, 1.1, (0, y, R(y) + .03), rot=(-.058, 0, 0), fr=WHITE, lit=(i % 2 == 1), depth=.2, bars=(0, 1), sill=STONE, bv=0)
            box(.95, .16, .3, (0, y + .72, R(y + .7) + .06), bevel=.02, surf=STONE)
    # gallery
    cyl(3.5, .3, (0, 24.15, 0), segs=24, surf=P(0x33373b, .6, .6))
    for k in range(12):
        with frame((0, 0, 0), rot=(0, k * pi / 6, 0)):
            prism([(0, 0), (.9, 0), (0, -1.0)], .14, (0, 24.0, 2.55), rot=(0, -pi / 2, pi / 2), bevel=0, surf=P(0x33373b, .6, .6))
    ring_rail(3.35, 24.3, surf=iron, n=24, rr=.03)
    # lantern room
    cyl(2.0, .5, (0, 24.55, 0), segs=16, surf=WHITE)
    cyl(1.86, 2.3, (0, 25.95, 0), segs=16, caps=False, layer='glass')
    for k in range(16):
        a = k * pi / 8 + pi / 16
        box(.07, 2.3, .07, (1.9 * cos(a), 25.95, 1.9 * sin(a)), bevel=0, surf=P(0x2a2d31, .5, .5))
    cyl(2.0, .22, (0, 27.2, 0), segs=16, surf=P(0x2a2d31, .5, .5))
    revolve([(2.55, 27.3), (2.4, 27.5), (.3, 29.6), (.3, 29.9), (0, 29.95)], segs=16, surf=REDP)
    sphere(.34, (0, 30.1, 0), segs=10, rings=6, surf=iron)
    cyl(.03, 1.6, (0, 31.2, 0), segs=4, surf=iron)
    box(.9, .03, .03, (0, 31.4, 0), bevel=0, surf=iron); box(.03, .03, .9, (0, 31.4, 0), bevel=0, surf=iron)
    box(.5, .3, .02, (.3, 31.75, 0), bevel=0, surf=iron)
    # keeper's house against the tower
    HX, HZ = 4.2, 2.0
    box(7.3, .5, 6.3, (HX, .25, HZ), bevel=.05, surf=STONE)
    box(7, 3.5, 6, (HX, 2.05, HZ), bevel=.06, surf=WALL)
    gable(7, 6, 3.8, 2.1, 'x', cx=HX, cz=HZ)
    door(1.05, 2.05, (HX + 1.0, .42, HZ + 3.03), col=BLUE, lamp=True)
    shwin(1.0, 1.2, (HX - 1.6, 2.2, HZ + 3.03), col=BLUE, lit=True, planter=True)
    with frame((HX, 0, HZ), rot=(0, pi / 2, 0)):
        shwin(1.0, 1.2, (-1.0, 2.2, 3.53), col=BLUE); shwin(.7, .8, (0, 4.6, 3.53), col=BLUE, shut=False)
    with frame((HX, 0, HZ), rot=(0, pi, 0)):
        shwin(1.0, 1.2, (-1.6, 2.2, 3.03), col=BLUE); shwin(1.0, 1.2, (1.6, 2.2, 3.03), col=BLUE, lit=True)
    chimney(HX + 2.0, 4.4, HZ - .6, 2.0)
    # yard: wall, oil tank, stores, flagstaff
    stone_wall([(-5.5, 7.4), (2.2, 7.4)], h=.8); stone_wall([(5.4, 7.4), (9.4, 7.4), (9.4, -2.4)], h=.8)
    cyl(.7, 2.2, (-3.6, 1.6, -4.4), axis='x', segs=12, bevel=.15, surf=P(0x6f8296, .5, 1.0))
    for dx in (-.7, .7):
        box(.2, .9, 1.2, (-3.6 + dx, .5, -4.4), bevel=.02, surf=STONE)
    barrel((7.4, 0, 5.6)); barrel((8.1, 0, 5.3), r=.3, h=.8)
    bench((2.6, .1, 5.5), w=1.6)
    woodpile((8.4, 0, 1.0), rot=(0, pi / 2, 0), n=6)
    dinghy((-2.2, 0, 6.0), rot=(0, 1.2, 0), upturned=True)
    cyl(.06, 7, (-4.6, 3.5, 5.6), segs=6, r2=.035, surf=WHITE)
    box(1.3, .8, .03, (-3.92, 6.5, 5.6), bevel=0, surf=P(0x1c6fb8, .8, .1))
    box(1.3, .18, .035, (-3.92, 6.5, 5.6), bevel=0, surf=P(0xf0b323, .8, .1))

    node('lamp', (0, 25.9, 0), 'tower')
    with frame((0, 25.9, 0)):
        brass = steel((.55, .42, .2) if False else .45, .35, wear=.3)
        cyl(.5, .5, (0, -.95, 0), segs=12, surf=iron)
        sphere(.5, (0, 0, 0), scale=(1, 1.3, 1), segs=12, rings=8, layer='glow')
        for s in (1, -1):
            with frame((0, 0, 0), rot=(0, 0 if s > 0 else pi, 0)):
                revolve([(.55, .45), (.85, 1.2), (.85, 1.42), (.78, 1.42), (.78, 1.25)], axis='z', segs=16, surf=brass)
                cyl(.78, .06, (0, 0, 1.3), axis='z', segs=16, layer='glow')
                for r_ in (.3, .55):
                    torus(r_, .035, (0, 0, 1.36), axis='z', segs=16, tsegs=4, surf=brass)
        box(.12, 1.7, .12, (.66, 0, 0), bevel=0, surf=brass); box(.12, 1.7, .12, (-.66, 0, 0), bevel=0, surf=brass)
        box(1.5, .1, .3, (0, .85, 0), bevel=0, surf=brass); box(1.5, .1, .3, (0, -.7, 0), bevel=0, surf=brass)
    return end(detail=1.6, line_w=.04, panel=(.6, .42, .6), bevel_r=.04, ao_dist=2.5, glow=(1.0, .88, .55), glow_strength=5,
               views=[(35, 10), (215, 22), (30, 4, 3.2, (0, 26.5, 0)), (25, 16, 2.6, (3, 2, 2))], poses={'turn': [('lamp', 0, 1.0, 0)]}, **KW)


def pier():
    begin('pier')
    node('body')
    Y = 2.45
    import random
    rnd = random.Random(3)
    tones = (0x8a735a, 0x7b6650, 0x96806a, 0x6f5c49, 0x847059)
    for i in range(60):
        box(8, .26 + rnd.uniform(-.012, .012), .97, (0, Y - .13, -29.5 + i), bevel=0, surf=P(tones[rnd.randrange(5)], .88, .7))
    for x in (-3.4, 0, 3.4):
        box(.34, .5, 60, (x, Y - .5, 0), bevel=.03, surf=TIMBER)
    for sx in (1, -1):
        box(.22, .22, 60, (sx * 3.9, Y + .1, 0), bevel=.02, surf=TIMBER)
    for z in range(-28, 29, 7):
        box(8.4, .4, .4, (0, Y - .95, z), bevel=.03, surf=TIMBER)
        for sx in (1, -1):
            cyl(.3, 7.6, (sx * 3.6, Y - 3.35, z), segs=8, surf=P(0x4c3c2c, .85, .5))
            cyl(.33, .14, (sx * 3.6, Y + .48, z), segs=8, surf=iron)
            cyl(.34, 1.0, (sx * 3.6, -.2, z), segs=8, surf=P(0x2f3a2e, .9, .2), caps=False)
        pipe([(-3.6, Y - 1.2, z), (3.6, -1.2, z)], .1, segs=5, surf=TIMBER)
        pipe([(3.6, Y - 1.2, z), (-3.6, -1.2, z)], .1, segs=5, surf=TIMBER)
    # fenders, ladders, bollards
    for i, z in enumerate(range(-24, 25, 6)):
        tyre((4.12 if i % 2 else -4.12, Y - .55, z + 1.5))
        pipe([((4.02 if i % 2 else -4.02), Y + .1, z + 1.5), ((4.12 if i % 2 else -4.12), Y - .2, z + 1.5)], .02, segs=3, surf=DARKW)
    ladder(4.4, (4.08, -1.8, 10), rot=(0, pi / 2, 0), surf=iron)
    ladder(4.4, (-4.08, -1.8, -12), rot=(0, -pi / 2, 0), surf=iron)
    for z in (-22, -8, 6, 20, 28):
        for sx in (1, -1):
            cyl(.16, .5, (sx * 3.3, Y + .25, z), segs=8, surf=iron)
            cyl(.24, .1, (sx * 3.3, Y + .52, z), segs=8, surf=iron)
    # rail along the starboard side, lamp posts
    rails([(-3.85, Y, -29.5), (-3.85, Y, 14)], h=1.0, post=2.5, r=.035, surf=TIMBER)
    for z in (-24, -6, 12, 28.5):
        x = 3.45 if z < 28 else 0
        cyl(.06, 3.2, (x, Y + 1.6, z), segs=6, surf=iron)
        pipe(fillet([(x, Y + 3.1, z), (x, Y + 3.45, z), (x - .5, Y + 3.45, z)], .2), .035, segs=4, surf=iron)
        box(.26, .34, .26, (x - .5, Y + 3.2, z), bevel=.02, surf=iron)
        box(.2, .24, .2, (x - .5, Y + 3.18, z), bevel=0, layer='glow')
    # bait shed at the landward end
    SZ = -26.0
    box(3.2, 2.5, 3.4, (-1.9, Y + 1.25, SZ), bevel=.04, surf=P(0x7c8a8e, .8, .8))
    gable(3.2, 3.4, Y + 2.5, .9, 'z', over=.3, t=.1, cx=-1.9, cz=SZ, roof=SLATE, wall=P(0x7c8a8e, .8, .8), gutter=False)
    door(.9, 1.9, (-2.4, Y, SZ + 1.72), col=RUST, step=False)
    with frame((-1.9, 0, SZ), rot=(0, pi / 2, 0)):
        window(1.0, .8, (0, Y + 1.5, 1.63), fr=WHITE, lit=True, depth=.12, bars=(1, 0), bv=0)
        box(1.5, .06, .5, (0, Y + 1.0, 1.85), bevel=0, surf=TIMBER)
    box(1.6, .5, .05, (-1.3, Y + 2.2, SZ + 1.73), bevel=0, surf=WHITE)
    text('BAIT', .32, (-1.3, Y + 2.2, SZ + 1.77), surf=decal(0x1d3f66))
    # working clutter
    for i, (x, z, a) in enumerate(((2.6, -20, .2), (2.7, -19.1, -.1), (2.6, -19.6, .4), (-2.4, -2, 1.5), (-2.6, -1.1, 1.7), (2.2, 17, .3))):
        fish_box((x, Y + (.32 if i == 2 else 0), z), rot=(0, a, 0), col=(0x3f7a8c, 0xc9622b, 0x3f7a8c, 0xb9a43a, 0x3f7a8c, 0xc9622b)[i])
    for (x, z, a) in ((1.6, -13, .4), (2.3, -12.4, 1.0), (1.9, -12.8, .1), (-2.2, 9, .8), (-2.7, 9.8, .2)):
        lobster_pot((x, Y + (.46 if a == .1 else 0), z), rot=(0, a, 0))
    barrel((2.9, Y, -3)); barrel((2.3, Y, -3.5), r=.3, h=.8); barrel((-2.9, Y, 22))
    rope_coil((2.6, Y, 5)); rope_coil((-2.6, Y, -15), R=.34); rope_coil((1.2, Y, 26), R=.45)
    crate(1.2, .9, 1.0, (2.5, Y, 23), rot=(0, .2, 0), surf=P(0x7d6347, .85, .5)); crate(.9, .7, .9, (2.6, Y, 24.3), rot=(0, -.3, 0), surf=P(0x7d6347, .85, .5))
    sphere(.9, (-2.3, Y + .25, 16.5), scale=(1.3, .34, 1), segs=10, rings=6, surf=P(0x3f5a55, .95, .1))
    for i in range(5):
        sphere(.1, (-2.9 + i * .3, Y + .5, 16.2 + (i % 2) * .5), segs=6, rings=4, surf=P(0xd9622b, .5, .3))
    bench((-3.2, Y, 4), rot=(0, pi / 2, 0), w=1.8)
    # life ring on a post
    cyl(.05, 1.5, (3.5, Y + .75, 0), segs=5, surf=WHITE)
    torus(.3, .08, (3.4, Y + 1.3, 0), axis='x', segs=12, tsegs=5, surf=P(0xd9622b, .5, .4))
    # hand cart
    with frame((.8, Y, -8), rot=(0, .4, 0)):
        box(1.0, .08, 1.5, (0, .5, 0), bevel=0, surf=TIMBER)
        for sx in (1, -1):
            torus(.3, .05, (sx * .56, .32, -.2), axis='x', segs=10, tsegs=4, surf=iron)
            pipe([(sx * .45, .5, .7), (sx * .45, .8, 1.6)], .03, segs=4, surf=TIMBER)
            box(.05, .3, 1.5, (sx * .5, .68, 0), bevel=0, surf=TIMBER)
    return end(detail=1.5, line_w=.04, panel=(40, 40, .3), bevel_r=.03, ao_dist=2, glow=WARM, glow_strength=3,
               views=[(40, 22), (215, 30), (30, 18, 3.0, (0, 2.5, -22)), (60, 12, 3.0, (0, 2.5, 8))], **KW)


def boat():
    begin('boat')
    node('body')
    HUL = P(0x2b5f86, .55, 1.0)
    st = [dict(z=-6.0, w=1.45, h=.78, y=.72, e=5, eb=2.6), dict(z=-5.2, w=1.7, h=.9, y=.55, e=5, eb=2.4), dict(z=-2.5, w=1.8, h=.95, y=.48, e=5, eb=2.3),
          dict(z=1.0, w=1.78, h=.95, y=.48, e=5, eb=2.2), dict(z=3.6, w=1.4, h=.95, y=.6, e=4.5, eb=2.1), dict(z=5.2, w=.72, h=.92, y=.82, e=3.5, eb=2),
          dict(z=6.15, w=.1, h=.8, y=1.08, e=2.5, eb=2)]
    h = fuselage(st, n=24, interp=2, surf=HUL)

    def at(z):
        for a, b in zip(st, st[1:]):
            if a['z'] <= z <= b['z']:
                t = (z - a['z']) / (b['z'] - a['z'])
                return a['w'] + (b['w'] - a['w']) * t, a['y'] + a['h'] + (b['y'] + b['h'] - a['y'] - a['h']) * t
        return st[-1]['w'], st[-1]['y'] + st[-1]['h']

    recolor(h, P(0x8a2f25, .6, .9), lambda c: c.y < -.02)
    recolor(h, WHITE, lambda c: -.02 <= c.y < .18)
    recolor(h, PLANK, lambda c: c.y > at(c.z)[1] - .05 and abs(c.x) < at(c.z)[0] * .93)
    zs = [-5.9, -5, -3.5, -2, -.5, 1, 2.5, 3.6, 4.4, 5.2, 5.8, 6.1]
    for sx in (1, -1):
        pipe([(sx * (at(z)[0] * .985 + .02), at(z)[1] + .16, z) for z in zs], .07, segs=5, surf=WHITE)
        pipe([(sx * (at(z)[0] * 1.0 + .03), at(z)[1] - .22, z) for z in zs], .06, segs=5, surf=P(0x1d3f66, .6, .8))
        for z in zs[1:-3]:
            box(.06, .2, .1, (sx * (at(z)[0] * .975), at(z)[1] + .06, z), bevel=0, surf=WHITE)
        for z in (-4, -1.5, 1.2):
            tyre((sx * (at(z)[0] + .16), at(z)[1] - .55, z))
            pipe([(sx * (at(z)[0] + .1), at(z)[1] + .16, z), (sx * (at(z)[0] + .16), at(z)[1] - .25, z)], .02, segs=3, surf=DARKW)
    box(2.7, .16, .1, (0, 1.6, -6.0), bevel=.02, surf=WHITE)
    text('MARA', .34, (0, 1.1, -6.035), rot=(0, pi, 0), surf=decal(0xf0ede4))
    # rudder and screw
    box(.06, .9, .6, (0, -.15, -6.0), bevel=.01, surf=iron)
    cyl(.3, .08, (0, -.25, -5.55), axis='z', segs=3, surf=steel(.5, .35))
    # wheelhouse
    DK_ = at(-2.2)[1]
    CZ = -2.3
    box(2.4, 2.0, 3.0, (0, DK_ + 1.0, CZ), bevel=.06, surf=WHITE)
    box(2.8, .12, 3.5, (0, DK_ + 2.06, CZ + .1), bevel=.03, surf=P(0x2b5f86, .55, .9))
    for dx in (-.75, 0, .75):
        window(.6, .6, (dx, DK_ + 1.45, CZ + 1.52), fr=P(0x1d3f66, .6, .5), depth=.1, bars=(0, 0), bv=0)
    for sx in (1, -1):
        with frame((0, 0, CZ), rot=(0, sx * pi / 2, 0)):
            window(.7, .6, (sx * -.6, DK_ + 1.45, 1.22), fr=P(0x1d3f66, .6, .5), depth=.1, bars=(0, 0), bv=0)
            window(.7, .6, (sx * .5, DK_ + 1.45, 1.22), fr=P(0x1d3f66, .6, .5), depth=.1, bars=(0, 0), lit=(sx > 0), bv=0)
        box(.14, .2, .2, (sx * 1.25, DK_ + 2.2, CZ + .8), bevel=.02, surf=iron)
        box(.1, .12, .12, (sx * 1.3, DK_ + 2.2, CZ + .86), bevel=0, layer='glow')
    with frame((0, 0, CZ), rot=(0, pi, 0)):
        door(.75, 1.7, (.4, DK_ + .02, 1.52), col=0x1d3f66, step=False)
    torus(.3, .08, (-.55, DK_ + 1.1, CZ - 1.56), axis='z', segs=12, tsegs=5, surf=P(0xd9622b, .5, .4))
    box(1.0, .12, .16, (0, DK_ + 2.5, CZ + .2), bevel=.02, surf=WHITE)
    cyl(.05, .4, (0, DK_ + 2.3, CZ + .2), segs=5, surf=iron)
    cyl(.09, .7, (.8, DK_ + 2.45, CZ - 1.0), segs=8, surf=P(0x1c1c1c, .7, .5))
    cyl(.02, 2.2, (-.9, DK_ + 3.2, CZ - 1.2), segs=4, surf=iron)
    # mast, derrick, winch, hold
    MZ = 1.5
    cyl(.09, 5.2, (0, DK_ + 2.6, MZ), segs=8, r2=.06, surf=TIMBER)
    pipe([(0, DK_ + 1.2, MZ), (0, DK_ + 3.4, MZ + 3.2)], .06, segs=6, surf=TIMBER)
    for q in ((0, DK_ + 2.25, CZ + 1.2), (0, DK_ + .8, 5.8), (1.5, DK_ + .2, MZ - .4), (-1.5, DK_ + .2, MZ - .4)):
        pipe([(0, DK_ + 5.0, MZ), q], .012, segs=3, surf=DARKW)
    pipe([(0, DK_ + 3.4, MZ + 3.2), (0, DK_ + 4.8, MZ)], .012, segs=3, surf=DARKW)
    pipe([(0, DK_ + 3.4, MZ + 3.2), (0, DK_ + 1.0, MZ + 3.2)], .012, segs=3, surf=DARKW)
    box(.16, .2, .12, (0, DK_ + .95, MZ + 3.2), bevel=0, surf=iron)
    sphere(.07, (0, DK_ + 5.25, MZ), segs=6, rings=4, layer='glow')
    cyl(.28, .9, (0, DK_ + .4, .4), axis='x', segs=10, surf=iron)
    for sx in (1, -1):
        box(.1, .6, .5, (sx * .55, DK_ + .3, .4), bevel=.02, surf=P(0x3c5a48, .6, .9))
    box(1.6, .3, 1.5, (0, DK_ + .15, 2.9), bevel=.04, surf=TIMBER)
    box(1.4, .06, 1.3, (0, DK_ + .33, 2.9), bevel=.01, surf=P(0x3c5a48, .6, .9))
    # nets, floats, boxes, anchor
    sphere(.8, (.3, DK_ + .2, -4.6), scale=(1.4, .4, 1), segs=10, rings=6, surf=P(0x3f5a55, .95, .1))
    for i in range(7):
        sphere(.1, (-.5 + i * .28, DK_ + .46, -4.7 + (i % 3) * .3), segs=6, rings=4, surf=P(0xd9622b, .5, .3))
    fish_box((-1.0, DK_, -.3), rot=(0, .3, 0)); fish_box((-1.05, DK_ + .32, -.25), rot=(0, .1, 0), col=0xc9622b); fish_box((1.0, DK_, 1.6), rot=(0, 1.5, 0))
    lobster_pot((.9, DK_, 4.0), rot=(0, .6, 0)); rope_coil((-.6, DK_, 4.4), R=.3)
    with frame((0, at(5.6)[1] + .12, 5.55), rot=(.5, 0, 0)):
        box(.06, .7, .06, (0, .2, 0), bevel=0, surf=iron)
        for s in (1, -1):
            box(.36, .07, .06, (s * .16, -.1, 0), rot=(0, 0, s * .7), bevel=0, surf=iron)
    cyl(.1, .4, (0, at(5.0)[1] + .2, 5.0), segs=8, surf=iron)
    return end(detail=1.0, line_w=.025, panel=(40, 40, .16), bevel_r=.02, ao_dist=1.2, glow=WARM, glow_strength=3,
               views=[(35, 16), (215, 26), (90, 3)], **KW)


def freighter():
    p = palette('ally')
    begin('freighter')
    node('body')
    HUL = P(0x6e2a22, .6, 1.2, 1.0)
    st = [dict(z=-60, w=7.4, h=5.6, y=2.4, e=6, eb=3), dict(z=-54, w=8.8, h=6, y=2, e=7, eb=3), dict(z=-30, w=9, h=6, y=2, e=7, eb=2.8), dict(z=38, w=9, h=6, y=2, e=7, eb=2.8),
          dict(z=50, w=6.6, h=6.2, y=2.2, e=5, eb=2.4), dict(z=58, w=2.2, h=6.6, y=2.8, e=3, eb=2), dict(z=62, w=.4, h=6.4, y=3.4, e=2.5, eb=2)]
    h = fuselage(st, n=28, interp=2, surf=HUL)
    recolor(h, P(0x161616, .6, .8, 1.0), lambda c: -1.4 <= c.y < -.2)
    recolor(h, P(0x8a3327, .65, .9, 1.0), lambda c: c.y < -1.4)
    recolor(h, P(0x4a5a52, .8, .8, 1.0), lambda c: c.y > 7.7)

    def hw(z):
        for a, b in zip(st, st[1:]):
            if a['z'] <= z <= b['z']:
                return a['w'] + (b['w'] - a['w']) * (z - a['z']) / (b['z'] - a['z'])
        return 9

    D = 8.0
    for sx in (1, -1):
        pipe([(sx * (hw(z) - .1), D + .5, z) for z in (-59, -54, -30, 0, 38, 44)], .12, segs=4, surf=WHITE)
        for z in range(-56, 44, 5):
            box(.12, .6, .12, (sx * (hw(z) - .12), D + .2, z), bevel=0, surf=WHITE)
        text('TESSERA STAR', 1.3, (sx * 9.02, 5.6, -40 * sx), rot=(0, sx * pi / 2, 0), surf=decal(0xe8e4da))
        # anchor in its hawse
        with frame((sx * (hw(53) + .1), 5.4, 53), rot=(0, sx * 1.15, 0)):
            cyl(.5, .3, (0, .8, 0), axis='z', segs=8, surf=P(0x161616, .6, .5))
            box(.22, 1.5, .2, (0, -.1, .14), bevel=.02, surf=iron)
            box(1.3, .26, .22, (0, -.8, .14), bevel=.04, surf=iron)
    box(.4, 5, 4, (0, -2.6, -58), bevel=.05, surf=P(0x8a3327, .65, .9))
    cyl(1.9, .4, (0, -2.6, -61), axis='z', segs=4, surf=steel(.4, .4))
    text('TESSERA STAR', .9, (0, 6.2, -60.05), rot=(0, pi, 0), surf=decal(0xe8e4da))
    text('PORT HAVEN', .5, (0, 5.2, -60.05), rot=(0, pi, 0), surf=decal(0xe8e4da))
    # forecastle
    extrude([(44, D), (60.5, D + .6), (60.5, D + 2.2), (44, D + 1.7)], -1, 1, 'x', surf=HUL) if False else None
    fuselage([dict(z=44, w=8.0, h=1.0, y=D + .9, e=7), dict(z=50, w=6.5, h=1.0, y=D + 1.0, e=6), dict(z=58, w=2.2, h=1.0, y=D + 1.3, e=3), dict(z=61.6, w=.4, h=.9, y=D + 1.5, e=2.5)],
             n=20, interp=1, surf=HUL)
    FY = D + 1.95
    for sx in (1, -1):
        cyl(.6, .7, (sx * 1.6, FY + .3, 52), axis='x', segs=10, surf=iron)
        cyl(.3, .5, (sx * 3.4, FY + .25, 48), segs=8, surf=iron)
        rails([(sx * (hw(z) - .5) * (.9 if z > 50 else 1), FY + .05 + (z - 44) * .02, z) for z in (44.5, 50, 55, 59)], h=1.0, post=2.5, r=.05, surf=WHITE)
    cyl(.14, 8, (0, FY + 4, 56), segs=6, surf=WHITE)
    box(3, .1, .1, (0, FY + 6.5, 56), bevel=0, surf=WHITE)
    sphere(.16, (0, FY + 8.1, 56), segs=6, rings=4, layer='glow')
    # cargo: hatch coamings and stacked containers
    cols = (0x2f6f8f, 0xb5522f, 0x6f8f3f, 0xc9a43a, 0x7a3b5a, 0x9aa0a6)
    for i in range(9):
        z = -30 + i * 9.4
        box(16, .7, 7.2, (0, D + .35, z), bevel=.08, surf=P(0x3c4a44, .7, .9, 1.0))
        for kx in range(6):
            tiers = 2 if (i * 7 + kx * 3) % 11 != 0 else 1
            if i == 8 and kx in (0, 5):
                tiers = 1
            for k in range(tiers + (1 if (i * 5 + kx) % 9 == 0 and tiers == 2 else 0)):
                c = cols[(i * 3 + kx * 5 + k * 2) % len(cols)]
                box(2.5, 2.8, 5.8, ((kx - 2.5) * 2.6, D + .7 + 1.45 + k * 2.9, z), bevel=.03, surf=P(c, .6, 1.0, 1.0))
    # deck cranes between the stacks
    for z in (-6.5, 21.7):
        cyl(.9, 9.5, (-6.6, D + 4.75, z), segs=10, surf=P(0xd9c23a, .55, 1.0))
        box(2.4, 2.2, 2.4, (-6.6, D + 10.4, z), bevel=.1, surf=P(0xd9c23a, .55, 1.0))
        box(1.0, .9, .06, (-6.6, D + 10.6, z + 1.22), bevel=0, layer='glass')
        truss((-6.6, D + 11.0, z + 1.0), (-4.5, D + 12.6, z + 16.5), w=1.0, r=.07, bay=2.2, surf=P(0xd9c23a, .55, .3))
        pipe([(-6.6, D + 11.8, z - .6), (-4.5, D + 12.6, z + 16.5)], .03, segs=3, surf=DARKW)
        pipe([(-4.5, D + 12.6, z + 16.5), (-4.5, D + 9.6, z + 16.5)], .03, segs=3, surf=DARKW)
        box(.5, .7, .5, (-4.5, D + 9.3, z + 16.5), bevel=.05, surf=iron)
    # superstructure aft
    BZ = -46
    box(16, 5, 14, (0, D + 2.5, BZ), bevel=.2, surf=WHITE)
    box(14.4, 4.4, 12, (0, D + 7.2, BZ - .4), bevel=.2, surf=WHITE)
    box(13, 3.6, 8.4, (0, D + 11.2, BZ + .6), bevel=.2, surf=WHITE)
    box(19.6, .3, 4.0, (0, D + 9.5, BZ + 3.0), bevel=.05, surf=P(0x4a5a52, .8, .8))
    box(13.6, .3, 9.0, (0, D + 13.1, BZ + .6), bevel=.05, surf=P(0x4a5a52, .8, .8))
    with frame((0, 0, BZ + .6)):
        box(12.4, 1.3, .1, (0, D + 11.6, 4.22), bevel=0, layer='glass')
        for i in range(11):
            box(.14, 1.4, .16, (-6.2 + i * 1.24, D + 11.6, 4.24), bevel=0, surf=WHITE)
        for sx in (1, -1):
            box(.1, 1.3, 5.0, (sx * 6.52, D + 11.6, 1.6), bevel=0, layer='glass')
    for tier, (y, w, d, zc) in enumerate(((D + 2.9, 16, 14, BZ), (D + 7.4, 14.4, 12, BZ - .4))):
        for sx in (1, -1):
            for i in range(5):
                cyl(.34, .1, (sx * (w / 2 + .01), y, zc - d / 2 + 2 + i * (d - 4) / 4), axis='x', segs=8, layer='glass' if (i + tier) % 3 else 'glow')
        for i in range(6):
            cyl(.34, .1, (-w / 2 + 1.6 + i * (w - 3.2) / 5, y, zc + d / 2 + .01), axis='z', segs=8, layer='glass' if (i + tier) % 4 else 'glow')
    for sx in (1, -1):
        rails([(sx * 9.6, D + 9.65, BZ + 1.1), (sx * 9.6, D + 9.65, BZ + 4.9), (sx * 6.7, D + 9.65, BZ + 4.9)], h=1.0, post=1.6, r=.045, surf=WHITE)
        rails([(sx * 7.9, D + 5.0, BZ - 6.8), (sx * 7.9, D + 5.0, BZ + 6.8)], h=1.0, post=2.3, r=.045, surf=WHITE, mid=False)
        # lifeboat on davits
        fuselage([dict(z=-3.2, w=.3, h=.5), dict(z=-2.2, w=1.05, h=.95, e=3), dict(z=2.2, w=1.05, h=.95, e=3), dict(z=3.2, w=.3, h=.5)], n=10, interp=1,
                 surf=P(0xe2571a, .5, .8), loc=(sx * 8.3, D + 6.6, BZ - 1.5))
        for dz in (-2, 2):
            pipe(fillet([(sx * 7.3, D + 5.0, BZ - 1.5 + dz), (sx * 7.3, D + 8.2, BZ - 1.5 + dz), (sx * 8.3, D + 8.2, BZ - 1.5 + dz), (sx * 8.3, D + 7.5, BZ - 1.5 + dz)], .4), .1,
                 segs=5, surf=WHITE)
    # funnel, mast, radar
    fn = fuselage([dict(z=D + 9.4, w=1.9, h=2.7, y=-(BZ - 4.2), e=3.5), dict(z=D + 14, w=1.7, h=2.4, y=-(BZ - 4.9), e=3.5), dict(z=D + 18, w=1.5, h=2.1, y=-(BZ - 5.6), e=3.5)],
                  n=18, interp=1, axis='y', surf=P(0x1c6fb8, .55, 1.0))
    recolor(fn, P(0x161616, .6, .6), lambda c: c.y > D + 16.6)
    recolor(fn, P(0xf0b323, .55, .8), lambda c: D + 14.6 < c.y < D + 15.6)
    for dx in (-.6, .6):
        cyl(.4, 1.2, (dx, D + 18.4, BZ - 5.7), segs=8, surf=P(0x161616, .6, .6))
    cyl(.16, 6.5, (0, D + 16.4, BZ + 1.6), segs=6, surf=WHITE)
    box(4.2, .12, .12, (0, D + 18.2, BZ + 1.6), bevel=0, surf=WHITE)
    box(2.6, .22, .3, (0, D + 15.2, BZ + 2.2), bevel=.03, surf=WHITE)
    sphere(.16, (0, D + 19.8, BZ + 1.6), segs=6, rings=4, layer='glow')
    sphere(.8, (3.6, D + 14.1, BZ - 1.2), segs=10, rings=6, surf=WHITE)
    # poop deck gear
    rails([(-hw(-57) + .4, D + .05, -57), (0, D + .05, -59.6), (hw(-57) - .4, D + .05, -57)], h=1.0, post=2.5, r=.05, surf=WHITE)
    for sx in (1, -1):
        cyl(.5, .6, (sx * 3, D + .3, -56), segs=8, surf=iron)
    return end(detail=6.0, line_w=.16, panel=(1.0, .9, 1.2), bevel_r=.1, ao_dist=6, glow=WARM, glow_strength=3,
               soot=[(0, D + 19, BZ - 5.7, 2.5)], views=[(40, 14), (215, 24), (90, 4), (30, 14, 2.6, (0, 16, -44))], **KW)


ALL = dict(lighthouse=lighthouse, pier=pier, boat=boat, freighter=freighter)
for n in which(ALL):
    ALL[n]()
