# Iron Concord base buildings, part 1: hq, generator, fueltank, factory, hangar.
# Run: Blender -b --factory-startup -P build_base.py -- [names]
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib2 import *

p = palette('enemy')
AMBER = (1.0, .55, .18)
CD = concrete(.28)
PLATE = paint(0x3a3f46, rough=.6)
TANK = paint(0xb9b7ad, rough=.55, wear=1.2)
st_ = steel(.2, .5)
KW = dict(tex=1024, samples=16, rivets=0, dirt=1.4, wear=1.3, bevel_r=.08)


def hq():
    begin('hq')
    node('body')
    box(46, .4, 46, (0, .2, 0), bevel=.06, surf=CD)
    box(40, 8.6, 40, (0, 4.7, 0), bevel=.35, surf=p.conc, taper=(.93, .93))
    SL = atan2(1.4, 8.6)
    wz = lambda y: 20 - 1.4 * (y - .4) / 8.6
    for k in range(4):
        with frame((0, 0, 0), rot=(0, k * pi / 2, 0)):
            for x in ((-16.5, -6.4, 6.4, 16.5) if k == 0 else (-16.5, -8.3, 0, 8.3, 16.5)):
                box(1.5, 8.3, 1.3, (x, 4.6, wz(4.6) + .35), rot=(-SL, 0, 0), bevel=.1, surf=p.conc)
            box(37.4, .9, .3, (0, 8.3, wz(8.3) + .08), rot=(-SL, 0, 0), bevel=.03, surf=p.tacc)
            for x in ((-11.4, 11.4) if k == 0 else (-12.4, -4.15, 4.15, 12.4)):
                box(3.4, 1.0, .5, (x, 5.6, wz(5.6) - .05), rot=(-SL, 0, 0), bevel=.04, surf=p.dark)
                box(2.7, .45, .1, (x, 5.6, wz(5.6) + .2), rot=(-SL, 0, 0), bevel=0, layer='glow')
            box(37.6, .9, .5, (0, 9.4, 18.3), bevel=.06, surf=p.conc)                       # parapet
            # second tier face
            for i in range(-2, 3):
                window(3.0, .85, (i * 4.6, 13.5, 13.03), lit=True, depth=.22, bars=(2, 0), fr=p.dark)
            for x in (-12.6, 12.6):
                box(.8, 7, .5, (x, 12.5, 13.05), bevel=.05, surf=p.dark)
            box(24.6, .5, .3, (0, 10.2, 13.1), bevel=.03, surf=p.tacc)
            # searchlight on each corner of the terrace
            cyl(.12, 1.3, (17.3, 9.65, 17.3), segs=6, surf=st_)
            with frame((17.3, 10.6, 17.3), rot=(.35, pi / 4, 0)):
                cyl(.55, .8, (0, 0, 0), axis='z', segs=12, surf=p.dark)
                cyl(.46, .04, (0, 0, .41), axis='z', segs=12, layer='glow')
    box(26, 7, 26, (0, 12.5, 0), bevel=.25, surf=PLATE)
    box(27, .5, 27, (0, 16.15, 0), bevel=.08, surf=p.dark)
    # entrance portal with blast doors
    box(11.4, 6.8, 3.4, (0, 3.8, 19.6), bevel=.2, surf=p.conc)
    box(8.6, 5.3, .3, (0, 3.05, 21.2), bevel=0, surf=black)
    for sx in (1, -1):
        box(4.1, 5.0, .25, (sx * 2.1, 2.95, 21.3), bevel=.04, surf=PLATE)
        box(.5, 5.4, .5, (sx * 4.55, 3.1, 21.35), bevel=.04, surf=p.haz)
        cyl(.3, .12, (sx * .7, 2.9, 21.46), axis='z', segs=10, surf=st_)
        cyl(.28, 1.1, (sx * 6.3, .95, 25.2), segs=8, surf=p.haz)
    box(9.6, .6, .5, (0, 5.95, 21.35), bevel=.04, surf=p.haz)
    box(1.2, .3, .25, (0, 6.75, 21.32), bevel=0, layer='glow')
    box(10, .3, 5, (0, .45, 23.6), bevel=.05, surf=CD)
    text('IX', 3.2, (11.5, 2.5, wz(2.5) + .06), rot=(-SL, 0, 0), surf=p.mark)
    # terrace equipment
    for z in (-9, -5.2):
        box(2.4, 1.5, 2.8, (15.8, 9.75, z), bevel=.06, surf=p.mid)
        cyl(.9, .12, (15.8, 10.55, z), segs=12, surf=p.dark)
        slats(5, .04, 1.0, 2.2, (17.02, 9.8, z), pitch=.4, along='z', tilt=0, surf=p.dark)
    crate(1.6, 1.0, 1.2, (-15.6, 9.0, 6), rot=(0, .3, 0))
    crate(1.2, .8, 1.2, (-15.9, 9.0, 8.2))
    cyl(.5, 1.2, (-15.6, 9.6, -14.5), segs=8, surf=p.mid)
    dish(1.7, (-15.6, 11.2, -14.5), rot=(-.7, -2.3, 0))
    pipe(fillet([(13.1, 15.5, -9), (13.6, 15.5, -9), (13.6, 9.6, -9), (15.0, 9.6, -9)], .4), .22, segs=6, surf=st_)
    ladder(7.2, (-13.08, 9.0, 4), rot=(0, -pi / 2, 0), surf=st_)
    # command tower
    TX, TZ = 6, -6
    box(9, 10, 9, (TX, 21, TZ), bevel=.2, surf=PLATE)
    box(11, 2.4, 11, (TX, 25.2, TZ), bevel=.15, surf=p.dark)
    box(11.6, .3, 11.6, (TX, 26.55, TZ), bevel=.05, surf=p.mid)
    for k in range(4):
        with frame((TX, 0, TZ), rot=(0, k * pi / 2, 0)):
            box(9.8, .8, .1, (0, 25.3, 5.52), bevel=0, layer='glow')
            for i in range(8):
                box(.16, 1.0, .18, (-4.9 + i * 1.4, 25.3, 5.54), bevel=0, surf=p.dark)
            box(.7, 8, .3, (-3.9, 20.2, 4.55), bevel=.03, surf=p.dark)
            box(.7, 8, .3, (3.9, 20.2, 4.55), bevel=.03, surf=p.dark)
    box(2.6, 6.4, .1, (TX, 20.4, TZ + 4.55), bevel=0, surf=p.acc)
    text('IX', 1.7, (TX, 21.2, TZ + 4.63), surf=p.mark)
    box(2.6, 6.4, .1, (TX + 4.55, 20.4, TZ), rot=(0, pi / 2, 0), bevel=0, surf=p.acc)
    ladder(7.6, (TX - 4.56, 16.4, TZ + 2), rot=(0, -pi / 2, 0), surf=st_)
    sphere(1.3, (TX - 2.6, 27.5, TZ - 2.4), segs=14, rings=8, surf=paint(0x8f949a, rough=.5, panel=0))
    cyl(.14, 6.4, (TX + 3, 29.9, TZ - 3), segs=6, surf=st_)
    for dy in (29.2, 30.6, 32):
        box(2.2, .08, .08, (TX + 3, dy, TZ - 3), bevel=0, surf=st_)
    sphere(.22, (TX + 3, 33.2, TZ - 3), segs=8, rings=6, layer='glow')
    cyl(.5, .9, (TX + 2.8, 27.1, TZ + 2.6), segs=8, surf=p.mid)
    dish(1.3, (TX + 2.8, 28.3, TZ + 2.6), rot=(-.5, .7, 0))
    # lattice mast on the tier roof
    truss((-8, 16.4, 8), (-8, 27.5, 8), w=1.0, r=.06)
    cyl(.04, 4, (-8, 29.5, 8), segs=4, surf=st_)
    dish(.8, (-8, 24, 8.6), rot=(-.2, .4, 0))
    dish(.7, (-8.6, 22, 8), rot=(-.2, -1.6, 0))
    box(3, 1.6, 2.2, (-2, 17.2, 8.5), bevel=.08, surf=p.mid)
    vent(2.2, 1.0, .3, (-2, 17.2, 9.65), surf=p.dark)
    box(4.4, 1.2, 3, (-7, 17.0, -8), bevel=.08, surf=p.mid)
    cyl(1.0, .14, (-8, 17.65, -8), segs=12, surf=p.dark)
    cyl(1.0, .14, (-5.9, 17.65, -8), segs=12, surf=p.dark)
    return end(detail=5.0, line_w=.16, panel=(1.1, .9, 1.1), ao_dist=5, glow=AMBER, glow_strength=5,
               views=[(35, 18), (215, 30), (10, 8, 2.0, (0, 5, 20))], **KW)


def generator():
    begin('generator')
    node('body')
    box(18, 3, 18, (0, 1.5, 0), bevel=.2, surf=p.conc, taper=(.97, .97))
    for k in range(4):
        with frame((0, 0, 0), rot=(0, k * pi / 2, 0)):
            box(16.6, .05, .5, (0, 3.02, 8.2), bevel=0, surf=p.haz)
    for i in range(6):
        box(2.6, (i + 1) * .5, .5, (0, (i + 1) * .25, 9.0 + (5 - i) * .5 + .25), bevel=.03, surf=p.conc)
    rails([(-1.3, 3, 8.9), (-1.3, 3, 8.4)], h=1.0, post=9, surf=st_)
    dome = [(6.1 * cos(pi / 2 * i / 6), 14.1 + 2.6 * sin(pi / 2 * i / 6)) for i in range(7)]
    dome[-1] = (0, 16.7)
    v = revolve([(6.9, 3.0), (6.9, 3.7), (6.4, 4.1), (6.2, 13.0), (6.6, 13.2), (6.6, 13.9), (6.1, 14.1)] + dome[1:], segs=28, surf=p.main)
    recolor(v, p.dark, lambda c: c.y > 13.1)
    recolor(v, p.acc, lambda c: c.y < 3.75)
    for y, r in ((7.0, 6.33), (11.0, 6.25)):
        torus(r, .2, (0, y, 0), segs=28, tsegs=6, layer='glow')
        torus(r + .02, .3, (0, y - .5, 0), segs=28, tsegs=6, surf=p.dark)
        torus(r + .02, .3, (0, y + .5, 0), segs=28, tsegs=6, surf=p.dark)
    for k in range(8):
        with frame((0, 0, 0), rot=(0, (k + .5) * pi / 4, 0)):
            box(.5, 9.2, 2.5, (0, 8.0, 7.5), bevel=.06, surf=p.dark)
            box(.7, .3, 2.7, (0, 12.75, 7.5), bevel=.04, surf=p.acc)
            for dy in range(5):
                box(.9, .1, 2.3, (0, 4.6 + dy * 1.7, 7.55), bevel=0, surf=p.mid)
            pipe([(.5, 3.2, 8.4), (.5, 12.2, 8.4)], .12, segs=5, surf=st_)
    # top: vent stack, rail, hatch
    cyl(1.3, 1.5, (0, 17.2, 0), segs=14, surf=p.dark)
    cyl(1.6, .25, (0, 18.05, 0), segs=14, surf=p.mid)
    torus(1.0, .12, (0, 18.2, 0), segs=14, tsegs=5, layer='glow')
    ring_rail(6.0, 14.1, surf=st_, n=20)
    ladder(11.2, (0, 3.0, 6.72), surf=st_)
    for y in (6.5, 8.2, 9.9, 11.6, 13.3):
        torus(.48, .03, (0, y, 7.15), segs=10, tsegs=3, surf=st_)
    # transformer
    with frame((6.9, 3.0, 6.9), rot=(0, pi / 4, 0)):
        box(2.4, 2.4, 2.0, (0, 1.2, 0), bevel=.08, surf=p.mid)
        slats(6, .05, 1.8, .5, (1.3, 1.2, 0), pitch=.3, along='z', tilt=0, surf=p.dark)
        slats(6, .05, 1.8, .5, (-1.3, 1.2, 0), pitch=.3, along='z', tilt=0, surf=p.dark)
        for dx in (-.7, 0, .7):
            for j in range(4):
                cyl(.16 - .02 * (j % 2) * 3, .16, (dx, 2.5 + j * .16, 0), segs=8, surf=paint(0x7b3a22, rough=.3, panel=0))
            pipe(fillet([(dx, 3.1, 0), (dx, 4.0, -1.0), (dx * .5, 5.5, -2.8)], .5), .04, segs=4, surf=rubber())
        box(.9, .5, .06, (0, 1.5, 1.02), bevel=0, surf=p.haz)
    # control cabinet with lit panel
    with frame((-7.0, 3.0, 7.0), rot=(0, -pi / 4, 0)):
        box(2.2, 2.2, 1.0, (0, 1.1, 0), bevel=.05, surf=p.mid)
        box(1.2, .6, .05, (0, 1.5, .51), bevel=0, layer='glow')
        box(2.4, .12, 1.3, (0, 2.3, .1), bevel=.02, surf=p.dark)
        for dx in (-.7, .7):
            box(.5, .8, .04, (dx, .6, .52), bevel=0, surf=p.dark)
    # coolant tank and pipework
    with frame((-7.0, 3.0, -7.0), rot=(0, pi / 4, 0)):
        cyl(1.0, 3.2, (0, 1.3, 0), axis='x', segs=14, bevel=.2, surf=TANK)
        for dx in (-1, 1):
            box(.3, .6, 1.6, (dx, .3, 0), bevel=.03, surf=p.mid)
        cyl(1.02, .5, (0, 1.3, 0), axis='x', segs=14, surf=p.acc, caps=False)
        pipe(fillet([(.8, 2.2, 0), (.8, 3.2, 0), (.8, 3.2, 2.6)], .4), .2, segs=6, surf=st_)
        pipe(fillet([(-.8, 2.2, 0), (-.8, 2.8, 0), (-.8, 2.8, 2.6)], .4), .2, segs=6, surf=st_)
    pipe(fillet([(4.3, 5.2, -4.3), (7.4, 5.2, -7.4), (7.4, 3.0, -7.4)], .9), .7, segs=10, surf=p.mid)
    for q in ((5.2, 5.2, -5.2), (7.4, 3.6, -7.4)):
        torus(.72, .14, q, axis='y' if q[1] < 4 else 'x', rot=None if q[1] < 4 else (0, pi / 4, 0), segs=10, tsegs=4, surf=st_)
    return end(detail=3.0, line_w=.08, panel=(1.2, 1.0, 1.2), ao_dist=3, glow=p.glow, glow_strength=6,
               views=[(35, 18), (215, 30)], **KW)


def fueltank():
    begin('fueltank')
    node('body')
    box(14, .6, 14, (0, .3, 0), bevel=.08, surf=CD)
    for k in range(4):
        with frame((0, 0, 0), rot=(0, k * pi / 2, 0)):
            box(14, .9, .4, (0, 1.0, 6.8), bevel=.06, surf=p.conc)
            box(4, .06, .42, (0, 1.2, 6.82), bevel=0, surf=p.haz)
    roof = [(6.0 * cos(pi / 2 * i / 5), 10.75 + 1.5 * sin(pi / 2 * i / 5)) for i in range(6)]
    roof[-1] = (0, 12.25)
    t = revolve([(6.0, .6), (6.0, 10.6), (6.08, 10.62), (6.08, 10.75)] + roof, segs=32, surf=TANK)
    cyl(6.03, 1.1, (0, 7.2, 0), segs=32, surf=p.tacc, caps=False)
    recolor(t, paint(0x77756d, rough=.6), lambda c: c.y < 1.2)
    for y in (3.1, 5.6, 8.1):
        torus(6.0, .07, (0, y, 0), segs=32, tsegs=4, surf=TANK)
    # spiral stair with handrail
    n = 30
    P = []
    for i in range(n + 1):
        a = -1.2 + i * 1.75 / n * 1.0
        y = .7 + i * (10.0 / n)
        P.append((6.6 * sin(a), y, 6.6 * cos(a)))
        box(.95, .05, .34, (6.55 * sin(a), y, 6.55 * cos(a)), rot=(0, a, 0), bevel=0, surf=st_)
    pipe([(7.05 * sin(-1.2 + i * 1.75 / n), .7 + i * 10.0 / n + 1.0, 7.05 * cos(-1.2 + i * 1.75 / n)) for i in range(0, n + 1, 2)], .035, segs=4, surf=st_)
    pipe([(7.05 * sin(-1.2 + i * 1.75 / n), .7 + i * 10.0 / n - .1, 7.05 * cos(-1.2 + i * 1.75 / n)) for i in range(0, n + 1, 2)], .06, segs=4, surf=st_)
    for i in range(0, n + 1, 5):
        a = -1.2 + i * 1.75 / n
        pipe([(7.05 * sin(a), .7 + i * 10.0 / n - .1, 7.05 * cos(a)), (7.05 * sin(a), .7 + i * 10.0 / n + 1.0, 7.05 * cos(a))], .03, segs=4, surf=st_)
    ring_rail(5.9, 10.75, surf=st_, n=24)
    cyl(.7, .5, (0, 12.4, 0), segs=12, surf=p.mid)
    cyl(.8, .08, (0, 12.68, 0), segs=12, surf=p.dark)
    pipe(fillet([(2.5, 11.7, 0), (2.5, 12.8, 0), (3.2, 12.8, 0), (3.2, 12.3, 0)], .25), .12, segs=6, surf=st_)
    box(1.0, .1, 3.0, (4.4, 11.25, 1.6), rot=(0, .5, .25), bevel=0, surf=st_)
    # level gauge and sign plate
    box(.3, 9.0, .12, (-3.0, 5.6, 5.3), rot=(0, -.52, 0), bevel=.02, surf=p.dark)
    box(.08, 5.0, .1, (-3.02, 4.0, 5.37), rot=(0, -.52, 0), bevel=0, surf=p.haz)
    with frame((0, 0, 0), rot=(0, .9, 0)):
        box(3.4, 1.8, .1, (0, 5.0, 6.2), bevel=.03, surf=paint(0xd8d6cc, rough=.5, panel=0))
        text('F-04', 1.1, (0, 5.25, 6.27), surf=decal(0x8a1a14))
        box(3.0, .28, .02, (0, 4.4, 6.26), bevel=0, surf=p.haz)
        for dx in (-1.4, 1.4):
            box(.1, 1.8, .3, (dx, 5.0, 6.05), bevel=0, surf=st_)
    # outlet pipes, valves, pump skid
    for dz, yy in ((1.4, 1.5), (-.2, 1.5)):
        pipe(fillet([(-5.9, yy, dz), (-8.6, yy, dz), (-8.6, yy, dz - 3.2), (-8.6, .3, dz - 3.2)], .45), .32, segs=8, surf=p.mid)
        torus(.34, .1, (-7.0, yy, dz), axis='x', segs=10, tsegs=4, surf=st_)
        cyl(.06, .7, (-7.6, yy + .45, dz), segs=5, surf=st_)
        torus(.32, .05, (-7.6, yy + .82, dz), axis='y', segs=10, tsegs=4, surf=p.acc)
    box(1.6, 1.0, 2.2, (-8.6, 1.1, 3.6), bevel=.06, surf=p.mid)
    cyl(.45, 1.2, (-8.6, 1.9, 3.6), axis='z', segs=10, surf=p.dark)
    for i, (x, z) in enumerate(((5.2, 5.8), (5.9, 5.3), (5.5, 5.0 - .6))):
        drum((x, .6, z), surf=paint(0x7a2a1e if i != 1 else 0x3d4a5a, rough=.6))
    return end(detail=2.5, line_w=.07, panel=(1.4, .9, 1.4), ao_dist=3, glow=p.glow,
               views=[(35, 18), (215, 30)], **KW)


def factory():
    begin('factory')
    node('body')
    box(49, .4, 34, (0, .2, 1), bevel=.05, surf=CD)
    box(46, 10.6, 30, (0, 5.7, 0), bevel=.15, surf=p.conc)
    box(46.3, 1.2, 30.3, (0, 1.0, 0), bevel=.08, surf=CD)
    for i in range(6):
        x = -23 + i * 9.2
        for sz in (1, -1):
            box(1.0, 10.6, .5, (min(max(x, -22.6), 22.6), 5.7, sz * 15.1), bevel=.06, surf=p.conc)
    for i in range(5):
        x0 = -23 + i * 9.2
        extrude([(x0, 11), (x0 + 9.2, 11), (x0 + 9.2, 11.5), (x0 + .5, 15.0), (x0, 15.0)], -15, 15, 'z', surf=p.dark)
        box(.08, 2.7, 28.6, (x0 - .03, 13.2, 0), bevel=0, layer='glass')
        for z in range(-14, 15, 4):
            box(.16, 3.0, .22, (x0 - .08, 13.2, z), bevel=0, surf=p.mid)
        for y in (11.75, 14.7):
            box(.2, .22, 28.8, (x0 - .08, y, 0), bevel=0, surf=p.mid)
    # main door: roller shutter half raised
    DX = -6
    box(12, 8, .5, (DX, 4.4, 14.9), bevel=0, surf=black)
    box(11.8, 4.4, .25, (DX, 6.2, 15.2), bevel=.02, surf=PLATE)
    for j in range(8):
        box(11.8, .1, .08, (DX, 4.3 + j * .52, 15.36), bevel=0, surf=p.dark)
    box(11.8, .4, .32, (DX, 4.1, 15.24), bevel=.02, surf=p.haz)
    for sx in (1, -1):
        box(.8, 8.6, .7, (DX + sx * 6.4, 4.7, 15.25), bevel=.05, surf=p.haz)
    box(14.2, 1.0, .8, (DX, 9.0, 15.3), bevel=.06, surf=p.acc)
    for dx in (-4, 0, 4):
        box(.8, .2, .4, (DX + dx, 8.4, 15.55), bevel=0, layer='glow')
    text('WORKS 2', 1.5, (-17, 6.4, 15.06), surf=p.mark)
    box(13, .3, 5, (DX, .45, 17.5), bevel=.04, surf=CD)
    # office windows and loading dock
    for i in range(6):
        window(2.4, 1.3, (4 + i * 3.4, 7.4, 15.03), lit=(i != 3), depth=.2, bars=(1, 0), fr=p.dark)
    box(15, 1.1, 3.0, (11.5, .95, 16.5), bevel=.06, surf=p.conc)
    box(15.2, .12, .34, (11.5, 1.46, 17.9), bevel=0, surf=p.haz)
    for x in (6.5, 11.5, 16.5):
        box(3.2, 3.2, .2, (x, 3.1, 15.08), bevel=.03, surf=PLATE)
        for j in range(5):
            box(3.2, .08, .06, (x, 1.9 + j * .6, 15.2), bevel=0, surf=p.dark)
        box(3.6, .3, .3, (x, 4.85, 15.15), bevel=.03, surf=p.mid)
    box(15.6, .18, 3.6, (11.5, 5.6, 16.7), rot=(.1, 0, 0), bevel=.03, surf=p.mid)
    for x in (4.2, 11.5, 18.8):
        pipe([(x, 5.45, 18.3), (x, 7.0, 15.1)], .05, segs=4, surf=st_)
    for i in range(4):
        box(1.6, .3 + i * 0, .5, (3.2, .25 + i * .22, 18.2 - i * .45), bevel=.02, surf=p.conc)
    crate(1.4, 1.1, 1.2, (8.6, 1.5, 17.2), rot=(0, .2, 0))
    crate(1.2, .9, 1.2, (14.0, 1.5, 17.1), rot=(0, -.3, 0))
    crate(1.2, .9, 1.2, (14.1, 2.4, 17.1), rot=(0, .1, 0))
    for (x, z) in ((17.8, 17.2), (18.5, 17.0), (18.1, 16.5)):
        drum((x, 1.5, z))
    # chimneys
    for x in (12, 18):
        box(4, 2.8, 4, (x, 12.4, -8), bevel=.12, surf=p.conc)
        c = revolve([(1.7, 13.6), (1.42, 16.5), (1.6, 16.6), (1.6, 17.4), (1.2, 17.4), (1.2, 15.5)], loc=(x, 0, -8), segs=16, surf=CD)
        recolor(c, p.acc, lambda q: 15.2 < q.y < 16.0)
        ladder(5.4, (x, 11.9, -6.0 + .0), surf=st_) if False else None
    # dust duct along the front into a cyclone
    pipe(fillet([(1.5, 9.9, 15.0), (1.5, 9.9, 16.1), (21, 9.9, 16.1), (21, 5.6, 16.1)], 1.0), .65, segs=10, surf=p.mid)
    for x in (5, 10, 15):
        box(.2, .9, 1.2, (x, 9.3, 15.5), bevel=0, surf=st_)
        torus(.67, .1, (x + 1.2, 9.9, 16.1), axis='x', segs=10, tsegs=4, surf=st_)
    revolve([(0.3, 1.5), (1.5, 4.0), (1.5, 6.2), (.7, 6.6)], loc=(21, 0, 16.1), segs=14, surf=p.mid)
    for (dx, dz) in ((1.1, 1.1), (-1.1, 1.1), (1.1, -1.1), (-1.1, -1.1)):
        pipe([(21 + dx, .4, 16.1 + dz), (21 + dx * .9, 4.2, 16.1 + dz * .9)], .08, segs=4, surf=st_)
    # sides and back
    for sx in (1, -1):
        for z in (-10, -5, 0, 5, 10):
            window(2.8, 1.4, (sx * 23.03, 7.4, z), rot=(0, sx * pi / 2, 0), lit=(z in (-5, 10)), depth=.2, bars=(2, 1), fr=p.dark)
        vent(2.4, 1.6, .5, (sx * 23.2, 3.2, -8), rot=(0, sx * pi / 2, 0), surf=p.mid)
        box(.3, .9, 30.3, (sx * 23.05, 9.9, 0), bevel=.03, surf=p.acc)
    with frame((0, 0, 0), rot=(0, pi, 0)):
        for x in (-16, -8, 8, 16):
            vent(3.0, 2.0, .6, (x, 6.5, 15.3), surf=p.mid)
        for x in (-12, 12):
            cyl(1.6, 7.0, (x, 4.0, 17.0), segs=14, surf=TANK)
            cyl(1.62, .6, (x, 6.2, 17.0), segs=14, surf=p.acc, caps=False)
            sphere(1.6, (x, 7.5, 17.0), scale=(1, .4, 1), segs=14, rings=6, surf=TANK)
            pipe(fillet([(x, 8.1, 17.0), (x, 9.0, 17.0), (x, 9.0, 15.0)], .4), .2, segs=6, surf=st_)
        pipe([(-20, 2.2, 15.5), (20, 2.2, 15.5)], .3, segs=6, surf=st_)
        pipe([(-20, 2.9, 15.5), (20, 2.9, 15.5)], .2, segs=6, surf=p.acc)
        for x in range(-18, 19, 6):
            box(.25, 3.0, .7, (x, 1.7, 15.5), bevel=0, surf=p.mid)
    marker('door', (-6, 0, 20))
    marker('smoke_1', (12, 17.4, -8), (0, 1, 0))
    marker('smoke_2', (18, 17.4, -8), (0, 1, 0))
    return end(detail=5.0, line_w=.16, panel=(1.1, .9, 1.1), ao_dist=5, glow=AMBER, glow_strength=5,
               soot=[(12, 17.2, -8, 2.6), (18, 17.2, -8, 2.6)], views=[(35, 18), (215, 30)], **KW)


def hangar():
    begin('hangar')
    node('body')
    box(40, .5, 48, (0, .25, 2), bevel=.06, surf=CD)
    W, H = 17.0, 15.7
    ring = lambda z, k=1.0, n=24: [(W * k * cos(pi * i / n), .3 + H * k * sin(pi * i / n), z) for i in range(n + 1)]
    sh = loft([ring(-20), ring(20)], surf=p.main)
    recolor(sh, p.mid, lambda c: abs(c.z) > 19.9)
    for z in range(-18, 19, 4):
        pipe(ring(z, 1.0, 16), .2, segs=4, surf=p.mid)
    pipe(ring(20.0, 1.005, 20), .45, segs=6, surf=p.acc)
    pipe(ring(-20.0, 1.005, 20), .4, segs=6, surf=p.dark)
    for sx in (1, -1):
        box(1.0, 1.4, 40.4, (sx * 17.0, .9, 0), bevel=.1, surf=p.conc)
    # door: vertical lift shutter, part raised
    box(24.4, 10.6, .7, (0, 5.6, 20.05), bevel=.08, surf=p.dark)
    box(22, 5.4, .3, (0, 3.2, 20.36), bevel=0, surf=black)
    box(22, 4.4, .3, (0, 8.1, 20.45), bevel=.02, surf=PLATE)
    for j in range(7):
        box(22, .12, .1, (0, 6.5 + j * .56, 20.62), bevel=0, surf=p.dark)
    box(22, .5, .36, (0, 5.95, 20.5), bevel=.02, surf=p.haz)
    for sx in (1, -1):
        box(1.0, 10.6, 1.0, (sx * 11.6, 5.6, 20.4), bevel=.06, surf=p.mid)
        box(1.04, 2.2, 1.04, (sx * 11.6, 1.5, 20.4), bevel=.04, surf=p.haz)
        box(1.4, .5, .5, (sx * 6, 10.5, 20.9), rot=(.5, 0, 0), bevel=.04, surf=p.dark)
        box(1.2, .06, .4, (sx * 6, 10.33, 20.99), rot=(.5, 0, 0), bevel=0, layer='glow')
    box(25.4, 1.1, .9, (0, 11.4, 20.35), bevel=.06, surf=p.acc)
    text('H-2', 2.4, (0, 13.4, 20.08), surf=p.mark)
    box(1.1, 2.2, .12, (-14.4, 1.6, 20.06), bevel=.03, surf=PLATE)
    box(1.5, .14, .4, (-14.4, 2.85, 20.2), bevel=0, surf=p.dark)
    # ridge vents
    for z in (-12, 0, 12):
        cyl(1.0, 1.2, (0, 16.3, z), segs=12, surf=p.mid)
        cyl(1.35, .25, (0, 17.05, z), segs=12, r2=.5, surf=p.dark)
    # workshop lean-to on the starboard side
    extrude([(-21.0, .5), (-16.2, .5), (-15.2, 6.0), (-21.0, 4.4)], -11, 3, 'z', surf=p.conc)
    box(6.4, .2, 14.6, (-18.2, 5.35, -4), rot=(0, 0, -.27), bevel=.03, surf=p.dark)
    for z in (-8.5, -5.5, -2.5):
        window(1.8, 1.1, (-21.03, 2.9, z), rot=(0, -pi / 2, 0), lit=(z != -5.5), depth=.18, bars=(1, 0), fr=p.dark)
    box(.12, 2.1, 1.0, (-21.04, 1.55, 1.3), bevel=.03, surf=PLATE)
    box(1.6, 1.0, 1.2, (-21.6, 1.0, -10), bevel=.05, surf=p.mid)
    cyl(.14, 3.5, (-20, 6.3, -9.5), segs=6, surf=st_)
    # fuel bowsers and stores on the port side
    for z in (-10, -4.2):
        cyl(1.25, 4.6, (19.4, 2.0, z), axis='z', segs=14, bevel=.25, surf=TANK)
        cyl(1.27, .6, (19.4, 2.0, z), axis='z', segs=14, surf=p.acc, caps=False)
        for dz in (-1.4, 1.4):
            box(2.0, .9, .4, (19.4, .85, z + dz), bevel=.03, surf=p.mid)
        cyl(.3, .3, (19.4, 3.35, z), segs=8, surf=p.dark)
    pipe(fillet([(19.4, 3.3, -7.1), (19.4, 3.9, -7.1), (16.6, 3.9, -7.1)], .3), .12, segs=6, surf=st_)
    crate(1.6, 1.2, 2.0, (19.0, .5, 3), rot=(0, .1, 0))
    crate(1.4, 1.0, 1.4, (19.2, .5, 5.4), rot=(0, -.2, 0))
    crate(1.2, .9, 1.2, (19.0, 1.7, 3.2), rot=(0, .4, 0))
    for (x, z) in ((18.6, 8), (19.3, 8.3), (19.0, 8.9), (18.4, 9.0)):
        drum((x, .5, z))
    # back wall: fans and pipes
    with frame((0, 0, 0), rot=(0, pi, 0)):
        for x in (-6, 6):
            box(3.6, 3.6, .5, (x, 8, 20.1), bevel=.06, surf=p.mid)
            cyl(1.5, .3, (x, 8, 20.3), axis='z', segs=14, surf=p.dark)
            for a in range(4):
                box(2.9, .12, .1, (x, 8, 20.5), rot=(0, 0, a * pi / 4), bevel=0, surf=st_)
        box(1.1, 2.2, .12, (0, 1.6, 20.06), bevel=.03, surf=PLATE)
        box(8, .8, .1, (0, 12.6, 20.04), bevel=0, surf=p.acc)
    # apron markings
    for sx in (1, -1):
        box(.4, .03, 5.4, (sx * 11, .52, 23.2), bevel=0, surf=yellow_line)
    box(22.4, .03, .4, (0, .52, 25.8), bevel=0, surf=yellow_line)
    marker('door', (0, 0, 26))
    return end(detail=5.0, line_w=.16, panel=(1.1, .9, 1.1), ao_dist=5, glow=AMBER, glow_strength=5,
               views=[(30, 16), (215, 30)], **KW)


ALL = dict(hq=hq, generator=generator, fueltank=fueltank, factory=factory, hangar=hangar)
for n in which(ALL):
    ALL[n]()
