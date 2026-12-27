# town.py: shared pieces for the Compact fishing town (fork C): plaster, tile, timber, doors, shutters, yard clutter.
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib2 import *


def P(col, rough=.68, wear=.7, panel=0.0):
    """Non-metal painted surface (plaster, wood, tile): chips show grey, not bare steel."""
    return surf(col, 0.0, rough, wear, panel, 2.0)


WALL = P(0xe9e4d6, .88, .6)
WALL2 = P(0xe4d9c4, .88, .6)
ROOF = P(0xa5512f, .82, .5, 1.0)
SLATE = P(0x4c5661, .8, .5, 1.0)
STONE = P(0x8d8778, .9, .6, 1.0)
TIMBER = P(0x5b4632, .8, .5)
PLANK = P(0x7a6248, .82, .7, 1.0)
DARKW = P(0x2a211a, .8, .3)
WHITE = P(0xf0ede4, .6, .4)
GREEN = P(0x4a6332, .9, .2)
TERRA = P(0xa4603c, .8, .5)
BLUE, SEA, RUST, OCHRE = 0x2d5d77, 0x356a4a, 0x8a3b2a, 0xc79a3a
iron = steel(.12, .6, wear=.8)
WARM = (1.0, .66, .3)


def gable(w, d, y, rise, axis='x', over=.45, t=.22, roof=None, wall=None, cx=0.0, cz=0.0, gutter=True):
    """Pitched roof over a w (x) by d (z) block whose walls end at height y; ridge along `axis`."""
    roof, wall = roof or ROOF, wall or WALL
    half = (d if axis == 'x' else w) / 2
    L = (w if axis == 'x' else d) / 2
    k = rise / half
    D = half + over
    y0 = y - over * k
    c, o = (cx, cz) if axis == 'x' else (cz, cx)
    prof = [(-D + o, y0), (o, y + rise), (D + o, y0), (D + o, y0 + t), (o, y + rise + t), (-D + o, y0 + t)]
    extrude(prof, c - L - over, c + L + over, axis, surf=roof)
    extrude([(-half + o, y), (half + o, y), (o, y + rise)], c - L, c + L, axis, surf=wall)
    q = (lambda a, yy, b: (a, yy, b)) if axis == 'x' else (lambda a, yy, b: (b, yy, a))
    pipe([q(c - L - over - .04, y + rise + t, o), q(c + L + over + .04, y + rise + t, o)], .14, segs=6, surf=roof)
    if gutter:
        for s in (1, -1):
            pipe([q(c - L - over, y0 + .02, o + s * (D + .06)), q(c + L + over, y0 + .02, o + s * (D + .06))], .07, segs=5, surf=iron)
            pipe([q(c + L * .96, y0, o + s * (D + .06)), q(c + L * .96, y0 - .3, o + s * (half + .08)), q(c + L * .96, .4, o + s * (half + .08))], .045, segs=5, surf=iron)


def shwin(w, h, loc, rot=None, col=BLUE, lit=False, planter=False, shut=True):
    """Window with a painted frame, sill, open shutters and (optionally) a flower box. loc on the wall face."""
    window(w, h, (loc[0], loc[1], loc[2]), rot, fr=WHITE, lit=lit, depth=.14, bars=(1, 1), sill=STONE, bv=0)
    c = P(col, .65, .9)
    with frame(loc, rot):
        if shut:
            for sx in (1, -1):
                box(w / 2, h + .1, .05, (sx * (w * .75 + .12), 0, .0), bevel=0, surf=c)
                for j in range(2):
                    box(w / 2 - .1, .04, .02, (sx * (w * .75 + .12), (j - .5) * h * .5, .035), bevel=0, surf=c)
        if planter:
            box(w + .1, .2, .26, (0, -h / 2 - .3, .2), bevel=.02, surf=TERRA)
            for i in range(4):
                sphere(.14, (-w / 2 + .15 + i * (w - .3) / 3, -h / 2 - .14, .2), segs=6, rings=4, surf=GREEN if i % 2 else P(0xb8433a, .8, .1))


def door(w, h, loc, rot=None, col=BLUE, step=True, lamp=False):
    """Plank door standing on loc (bottom centre, on the wall face)."""
    c = P(col, .62, 1.0)
    with frame(loc, rot):
        box(w + .28, h + .14, .16, (0, h / 2 + .07, -.02), bevel=.02, surf=TIMBER)
        box(w, h, .08, (0, h / 2, .06), bevel=.015, surf=c)
        for i in range(1, 4):
            box(.025, h - .1, .02, (-w / 2 + w * i / 4, h / 2, .105), bevel=0, surf=DARKW)
        for y in (.3, h - .3):
            box(w - .1, .07, .02, (0, y, .11), bevel=0, surf=iron)
        cyl(.035, .08, (w * .36, h * .47, .13), axis='z', segs=6, surf=iron)
        if step:
            box(w + .7, .18, .6, (0, -.02, .32), bevel=.03, surf=STONE)
        if lamp:
            box(.06, .06, .3, (w / 2 + .45, h - .1, .15), bevel=0, surf=iron)
            box(.2, .3, .2, (w / 2 + .45, h - .3, .3), bevel=.02, surf=iron)
            box(.14, .18, .22, (w / 2 + .45, h - .31, .3), bevel=0, layer='glow')


def chimney(x, y0, z, h, w=.9, wall=None):
    box(w, h, w * .8, (x, y0 + h / 2, z), bevel=.04, surf=wall or WALL)
    box(w + .2, .14, w * .8 + .2, (x, y0 + h, z), bevel=.03, surf=STONE)
    for dx in (-.2, .2):
        cyl(.13, .5, (x + dx, y0 + h + .3, z), segs=8, r2=.1, surf=TERRA)


def barrel(loc, r=.36, h=.95):
    revolve([(0, 0), (r * .82, 0), (r, h * .5), (r * .82, h), (r * .7, h), (r * .7, h - .04), (0, h - .04)], loc=loc, segs=10, surf=P(0x6b5237, .8, .4))
    for t in (.22, .78):
        cyl(r * .93, .05, (loc[0], loc[1] + h * t, loc[2]), segs=10, surf=iron, caps=False)


def pot_plant(loc, r=.28, h=.4, big=False):
    cyl(r * .7, h, (loc[0], loc[1] + h / 2, loc[2]), segs=8, r2=r, surf=TERRA)
    sphere(r * (1.7 if big else 1.2), (loc[0], loc[1] + h + r * (.9 if big else .5), loc[2]), scale=(1, 1.1 if big else .8, 1), segs=8, rings=5, surf=GREEN)


def bench(loc, rot=None, w=1.6):
    with frame(loc, rot):
        box(w, .06, .4, (0, .45, 0), bevel=.01, surf=TIMBER)
        box(w, .3, .05, (0, .8, -.2), rot=(-.15, 0, 0), bevel=.01, surf=TIMBER)
        for sx in (1, -1):
            box(.06, .45, .38, (sx * (w / 2 - .12), .22, 0), bevel=0, surf=TIMBER)
            box(.05, .5, .05, (sx * (w / 2 - .12), .68, -.19), rot=(-.15, 0, 0), bevel=0, surf=TIMBER)


def lobster_pot(loc, rot=None):
    with frame(loc, rot):
        fr_ = P(0x6a5a44, .85, .4)
        for sx in (1, -1):
            torus(.22, .02, (sx * .38, .22, 0), axis='x', segs=8, tsegs=3, surf=fr_)
        box(.78, .03, .46, (0, .02, 0), bevel=0, surf=fr_)
        for a in range(5):
            t = a * pi / 4
            pipe([(-.38, .22 + .22 * sin(t), .22 * cos(t)), (.38, .22 + .22 * sin(t), .22 * cos(t))], .012, segs=3, surf=fr_)
        box(.74, .3, .36, (0, .18, 0), bevel=0, surf=P(0x3a4a44, .9, .1))


def woodpile(loc, rot=None, n=6, rows=3, L=.9):
    with frame(loc, rot):
        for r in range(rows):
            for i in range(n - r):
                cyl(.11, L, ((i - (n - r - 1) / 2) * .23, .11 + r * .2, 0), axis='z', segs=6, surf=P(0x7d6347 if (i + r) % 2 else 0x67503a, .85, .3))


def net_rack(loc, rot=None, w=3.2, h=1.9):
    """Fishing nets drying on a timber rack, with floats."""
    with frame(loc, rot):
        for sx in (1, -1):
            cyl(.05, h, (sx * w / 2, h / 2, 0), segs=5, surf=TIMBER)
        pipe([(-w / 2 - .1, h - .05, 0), (w / 2 + .1, h - .05, 0)], .035, segs=4, surf=TIMBER)
        net = P(0x3f5a55, .95, .1)
        for i in range(9):
            x = -w / 2 + .2 + i * (w - .4) / 8
            pipe([(x, h - .08, 0), (x + .1, h * .45, .12), (x - .05, .25, .22)], .012, segs=3, surf=net)
        for j in range(5):
            y = h - .3 - j * .32
            pipe([(-w / 2 + .2, y, .03 + j * .04), (0, y - .08, .06 + j * .04), (w / 2 - .2, y, .03 + j * .04)], .012, segs=3, surf=net)
        for i in range(5):
            sphere(.09, (-w / 2 + .4 + i * (w - .8) / 4, .3 + (i % 2) * .12, .26), segs=6, rings=4, surf=P(0xd9622b, .5, .3))


def laundry(a, b, y=2.2, cols=(0xe8e4da, 0x9bb3c4, 0xc9a43a, 0xe8e4da, 0xb5553a)):
    """Washing line between two points (x, z)."""
    for q in (a, b):
        cyl(.045, y + .2, (q[0], (y + .2) / 2, q[1]), segs=5, surf=TIMBER)
    pipe([(a[0], y, a[1]), ((a[0] + b[0]) / 2, y - .12, (a[1] + b[1]) / 2), (b[0], y, b[1])], .01, segs=3, surf=DARKW)
    ang = atan2(b[0] - a[0], b[1] - a[1])
    for i, c in enumerate(cols):
        t = (i + 1) / (len(cols) + 1)
        hgt = .7 + (i % 3) * .25
        box(.03, hgt, .55, (a[0] + (b[0] - a[0]) * t, y - .1 - hgt / 2, a[1] + (b[1] - a[1]) * t), rot=(0, ang, 0), bevel=0, surf=P(c, .9, .1))


def stone_wall(pts, h=.8, t=.4):
    """Dry-stone wall along (x, z) points."""
    for a, b in zip(pts, pts[1:]):
        L = hypot(b[0] - a[0], b[1] - a[1])
        ang = atan2(b[0] - a[0], b[1] - a[1])
        box(t, h, L + t, ((a[0] + b[0]) / 2, h / 2, (a[1] + b[1]) / 2), rot=(0, ang, 0), bevel=.05, surf=STONE)
        box(t + .1, .1, L + t + .1, ((a[0] + b[0]) / 2, h + .04, (a[1] + b[1]) / 2), rot=(0, ang, 0), bevel=.03, surf=STONE)


def dinghy(loc, rot=None, col=0x2b5f86, upturned=False):
    with frame(loc, rot):
        st = [dict(z=-1.5, w=.5, h=.3, y=.3, e=2.5), dict(z=-.8, w=.68, h=.36, y=.3, e=2.5), dict(z=.4, w=.66, h=.36, y=.3, e=2.5), dict(z=1.3, w=.36, h=.32, y=.32, e=2.2),
              dict(z=1.7, w=.05, h=.26, y=.36, e=2)]
        if upturned:
            with frame((0, .66, 0), rot=(0, 0, pi)):
                h = fuselage(st, n=12, interp=1, surf=P(col, .6, 1.0))
        else:
            h = fuselage(st, n=12, interp=1, surf=P(col, .6, 1.0))
            box(1.0, .05, .3, (0, .5, -.3), bevel=0, surf=TIMBER)
            box(.8, .05, .3, (0, .5, .7), bevel=0, surf=TIMBER)
