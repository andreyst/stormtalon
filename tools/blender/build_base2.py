# Iron Concord base, part 2: radar, tower, depot, pad, container_a/b/c, floodlight, barrier.
# Run: Blender -b --factory-startup -P build_base2.py -- [names]
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib2 import *

p = palette('enemy')
AMBER = (1.0, .55, .18)
CD = concrete(.28)
PLATE = paint(0x3a3f46, rough=.6)
st_ = steel(.2, .5)
KW = dict(samples=16, rivets=0, dirt=1.4, wear=1.3)


def radar():
    begin('radar')
    node('base')
    box(14, 2.4, 14, (0, 1.2, 0), bevel=.2, surf=p.conc, taper=(.96, .96))
    for k in range(4):
        with frame((0, 0, 0), rot=(0, k * pi / 2, 0)):
            box(12.6, .05, .45, (0, 2.42, 6.3), bevel=0, surf=p.haz)
    for i in range(5):
        box(2.2, (i + 1) * .48, .5, (3.5, (i + 1) * .24, 7.0 + (4 - i) * .5 + .25), bevel=.03, surf=p.conc)
    R = lambda y: 3.7 - 1.4 * (y - 2.4) / 12.6
    cyl(3.7, 12.6, (0, 8.7, 0), rot=(0, pi / 8, 0), segs=8, r2=2.3, bevel=.08, surf=p.main)
    cyl(R(12.1) + .04, .8, (0, 12.5, 0), rot=(0, pi / 8, 0), segs=8, r2=R(12.9) + .04, surf=p.tacc, caps=False)
    cyl(R(3.0) + .12, 1.2, (0, 3.0, 0), rot=(0, pi / 8, 0), segs=8, r2=R(3.6) + .12, surf=p.dark, caps=False)
    for k in range(8):
        with frame((0, 0, 0), rot=(0, k * pi / 4, 0)):
            pipe([(0, 2.4, R(2.4) * .924 + .12), (0, 15.0, R(15.0) * .924 + .12)], .1, segs=4, surf=p.mid) if k % 2 else None
            prism([(0, 0), (1.3, 0), (0, -1.6)], .2, (0, 15.0, 2.2), rot=(0, -pi / 2, pi / 2), bevel=0, surf=p.mid)
    box(1.3, 2.3, .3, (0, 3.6, R(3.6) * .924 + .02), rot=(-.1, 0, 0), bevel=.04, surf=PLATE)
    box(1.7, .25, .5, (0, 4.95, R(4.9) * .924 + .08), bevel=.03, surf=p.haz)
    text('R-1', 1.3, (0, 9.2, R(9.2) * .924 + .05), rot=(-.103, 0, 0), surf=p.mark)
    for y in (6.5, 10.5):
        window(.9, .5, (0, y, R(y) * .924 + .02), rot=(-.103, pi / 2, 0), fr=p.dark, depth=.14, bars=(0, 0)) if False else None
    cyl(3.7, .3, (0, 15.2, 0), segs=16, surf=p.dark)
    ring_rail(3.55, 15.35, surf=st_, n=16)
    cyl(2.0, .75, (0, 15.72, 0), segs=16, surf=p.mid)
    ladder(12.7, (-R(2.4) * .924 - .12, 2.4, 0), rot=(-.103, -pi / 2, 0), surf=st_)
    # cabin, generator, cable run
    box(3.6, 2.4, 2.8, (-4.5, 3.6, -4.6), bevel=.1, surf=p.mid)
    box(3.9, .2, 3.1, (-4.5, 4.9, -4.6), bevel=.04, surf=p.dark)
    box(1.0, 1.9, .1, (-4.9, 3.4, -3.17), bevel=.02, surf=PLATE)
    box(.9, .5, .06, (-3.6, 3.9, -3.18), bevel=0, layer='glow')
    vent(1.6, 1.0, .3, (-6.32, 3.8, -4.6), rot=(0, -pi / 2, 0), surf=p.dark)
    box(2.6, 1.6, 1.8, (4.6, 3.2, -4.8), bevel=.08, surf=p.dark)
    pipe(fillet([(5.4, 4.0, -4.8), (5.4, 5.6, -4.8), (5.9, 5.9, -4.8)], .3), .14, segs=6, surf=st_)
    slats(5, 1.8, .04, .3, (4.6, 3.2, -3.88), pitch=.25, along='y', tilt=.5, surf=p.mid)
    pipe(fillet([(-2.8, 3.0, -4.2), (-1.2, 3.0, -3.6), (-1.0, 3.0, -3.2), (-1.0, 14.6, -2.2)], .4), .12, segs=5, surf=rubber())
    pipe(fillet([(3.3, 2.7, -4.6), (1.4, 2.7, -3.8), (1.2, 2.7, -3.3)], .3), .1, segs=5, surf=rubber())
    drum((5.2, 2.4, 4.8)); drum((5.9, 2.4, 5.2), surf=paint(0x3d4a5a, rough=.6))
    crate(1.4, 1.0, 1.2, (-5.0, 2.4, 4.9), rot=(0, .3, 0))

    DY0 = 16.2
    node('dish', (0, DY0, 0), 'base')
    with frame((0, DY0, 0)):
        cyl(1.75, .5, (0, .2, 0), segs=16, surf=p.dark)
        box(2.3, 1.7, 2.8, (0, 1.3, -.5), bevel=.1, surf=p.mid)
        vent(1.4, .8, .2, (0, 1.3, -2.0), rot=(0, pi, 0), surf=p.dark)
        for sx in (1, -1):
            box(.55, 4.6, 1.5, (sx * 1.65, 2.8, -.2), bevel=.08, surf=p.main, taper=(1, .6))
            cyl(.55, .6, (sx * 1.65, 4.9, -.2), axis='x', segs=12, surf=p.dark)
            cyl(.3, .08, (sx * 1.99, 4.9, -.2), axis='x', segs=10, surf=p.tacc)
        with frame((0, 4.9, -.2), rot=(-.55, 0, 0)):
            dish(6.5, (0, 0, .6), surf=paint(0x7f858c, rough=.55, wear=.5))
            cyl(1.3, 1.5, (0, 0, .1), axis='z', segs=12, surf=p.dark)
            cyl(.5, 3.3, (0, 0, .0), axis='x', segs=10, surf=p.mid)
            for k in range(12):
                with frame((0, 0, .6), rot=(0, 0, k * pi / 6)):
                    pipe([(1.0, 0, -.3), (6.3, 0, 1.62)], .09, segs=4, surf=p.mid)
                    pipe([(1.2, 0, .12), (3.6, 0, -.2), (6.3, 0, 1.62)], .06, segs=3, surf=p.mid)
            torus(3.6, .09, (0, 0, .42), axis='z', segs=24, tsegs=4, surf=p.mid)
            torus(6.5, .12, (0, 0, 2.44), axis='z', segs=32, tsegs=4, surf=p.dark)
            box(3.2, 1.3, 1.0, (0, -1.5, -1.0), bevel=.08, surf=p.dark)
            sphere(.2, (0, 0, 5.75), segs=8, rings=6, layer='glow')
    return end(tex=1024, detail=3.0, line_w=.08, panel=(1.2, 1.0, 1.2), ao_dist=3, glow=p.glow, glow_strength=6, bevel_r=.06,
               views=[(35, 14), (215, 26)], poses={'turn': [('dish', 0, 1.2, 0)]}, **KW)


def tower():
    begin('tower')
    node('body')
    H = 38.0
    hw = lambda y: 1.25 - .8 * y / H
    C = [(1, 1), (-1, 1), (-1, -1), (1, -1)]
    box(4.4, .3, 4.4, (0, .15, 0), bevel=.05, surf=CD)
    n = 11
    ys = [.5 + i * (H - .5) / n for i in range(n + 1)]
    for (sx, sz) in C:
        box(.8, .5, .8, (sx * 1.25, .45, sz * 1.25), bevel=.05, surf=p.conc)
    for i in range(n):
        y0, y1 = ys[i], ys[i + 1]
        col = p.tacc if (i // 2) % 2 == 0 else paint(0xb9b7ad, rough=.55, wear=.2, panel=0)
        seg = []
        for k in range(4):
            a, b = C[k], C[(k + 1) % 4]
            seg.append(pipe([(a[0] * hw(y0), y0, a[1] * hw(y0)), (a[0] * hw(y1), y1, a[1] * hw(y1))], .11, segs=4, surf=col, caps=False))
            u, v = (a, b) if i % 2 else (b, a)
            seg.append(pipe([(u[0] * hw(y0), y0, u[1] * hw(y0)), (v[0] * hw(y1), y1, v[1] * hw(y1))], .055, segs=3, surf=col, caps=False))
            seg.append(pipe([(a[0] * hw(y1), y1, a[1] * hw(y1)), (b[0] * hw(y1), y1, b[1] * hw(y1))], .06, segs=3, surf=col, caps=False))
        join(seg)
    for y in (19.9, 33.6):
        w = hw(y) + .9
        box(2 * w, .1, 2 * w, (0, y, 0), bevel=.02, surf=p.tdark)
        rails([(w, y, w), (-w, y, w), (-w, y, -w), (w, y, -w), (w, y, w)], h=1.0, post=1.6, r=.03, surf=st_)
    ladder(H - 1.2, (0, .5, 1.27 + .08), rot=(-.021, 0, 0), w=.45, surf=st_)
    # antennas
    dish(1.1, (hw(23) + .35, 23, 0), rot=(0, pi / 2, 0))
    dish(.9, (0, 26, -hw(26) - .35), rot=(0, pi, 0))
    dish(.7, (-hw(29) - .3, 29, 0), rot=(0, -pi / 2, 0))
    for k in range(3):
        a = k * 2 * pi / 3 + .5
        with frame((0, 35.6, 0), rot=(0, a, 0)):
            box(.32, 2.0, .14, (0, 0, .95), bevel=.03, surf=paint(0xc9c7bd, rough=.5, panel=0, wear=.3))
            pipe([(0, .6, .1), (0, .6, .9)], .03, segs=4, surf=st_)
            pipe([(0, -.6, .1), (0, -.6, .9)], .03, segs=4, surf=st_)
    cyl(.2, .5, (0, H + .1, 0), segs=8, surf=p.tdark)
    sphere(.34, (0, H + .5, 0), segs=10, rings=6, layer='glow')
    cyl(.035, 3.6, (.3, H + 1.9, .3), segs=4, surf=st_)
    for (sx, sz) in C:
        sphere(.14, (sx * (hw(19.9) + .9), 21.05, sz * (hw(19.9) + .9)), segs=6, rings=4, layer='glow')
    # equipment hut
    HX, HZ = 4.0, 4.0
    box(5, 3, 4, (HX, 1.5, HZ), bevel=.1, surf=p.conc)
    box(5.5, .3, 4.5, (HX, 3.1, HZ), bevel=.05, surf=CD)
    box(1.0, 2.0, .1, (HX + 1.2, 1.2, HZ + 2.02), bevel=.02, surf=PLATE)
    box(.5, .12, .06, (HX + 1.2, 2.5, HZ + 2.05), bevel=0, layer='glow')
    vent(1.4, 1.0, .3, (HX - 1.2, 1.9, HZ + 2.1), surf=p.mid)
    box(1.2, .8, 1.2, (HX + 1.4, 3.65, HZ - .9), bevel=.05, surf=p.mid)
    cyl(.45, .08, (HX + 1.4, 4.08, HZ - .9), segs=10, surf=p.dark)
    text('IX', .9, (HX + 2.53, 1.8, HZ), rot=(0, pi / 2, 0), surf=p.mark)
    pipe(fillet([(HX - 1.6, 3.2, HZ - 1.6), (HX - 1.6, 4.2, HZ - 1.6), (1.35, 4.2, 1.35), (1.3, 14, 1.3)], .4), .07, segs=5, surf=rubber())
    for (x, z) in ((6.9, 2.9), (7.0, 3.8)):
        drum((x, 0, z))
    return end(tex=1024, detail=2.0, line_w=.05, panel=(1.2, 1.0, 1.2), ao_dist=2, glow=(1.0, .08, .03), glow_strength=8, bevel_r=.03,
               views=[(35, 10), (215, 24), (35, 20, 3.0, (2, 2.5, 2)), (40, -8, 3.2, (0, 34, 0))], **KW)


def depot():
    begin('depot')
    node('body')
    box(19, .3, 16, (0, .15, 1), bevel=.05, surf=CD)
    box(16, 5.8, 12, (0, 3.2, 0), bevel=.3, surf=p.conc, taper=(.8, .75))
    SL = atan2(1.5, 5.8)
    fz = lambda y: 6 - 1.5 * (y - .3) / 5.8
    box(13.0, .6, .3, (0, 5.2, fz(5.2) + .04), rot=(-SL, 0, 0), bevel=.03, surf=p.tacc)
    box(6.6, 4.9, 2.6, (0, 2.75, 5.3), bevel=.14, surf=p.conc)
    box(5.2, 4.1, .2, (0, 2.35, 6.56), bevel=0, surf=black)
    for sx in (1, -1):
        box(2.5, 3.9, .2, (sx * 1.28, 2.3, 6.64), bevel=.04, surf=PLATE)
        box(.4, 4.2, .4, (sx * 2.8, 2.4, 6.68), bevel=.03, surf=p.haz)
        for dy in (1.0, 3.4):
            box(.5, .22, .1, (sx * 2.2, dy, 6.76), bevel=0, surf=st_)
        cyl(.06, 3.4, (sx * .35, 2.3, 6.78), segs=5, surf=st_)
        box(2.0, 4.2, .9, (sx * 6.2, 2.4, fz(2.4) - .1), rot=(-SL, sx * .0, 0), bevel=.1, surf=p.conc)
    box(6.0, .45, .4, (0, 4.6, 6.68), bevel=.03, surf=p.haz)
    box(.8, .25, .2, (0, 5.05, 6.6), bevel=0, layer='glow')
    text('03', 1.0, (-4.25, 3.9, fz(3.9) + .06), rot=(-SL, 0, 0), surf=p.mark)
    text('03', 1.0, (4.25, 3.9, fz(3.9) + .06), rot=(-SL, 0, 0), surf=p.mark)
    box(7, .25, 4, (0, .42, 8.2), bevel=.04, surf=CD)
    # roof: vents, hatch, lightning rods
    for x in (-3.6, 3.6):
        cyl(.45, 1.2, (x, 6.6, -1), segs=10, surf=p.mid)
        cyl(.8, .3, (x, 7.3, -1), segs=10, r2=.3, surf=p.dark)
    box(1.6, .3, 1.6, (0, 6.2, -2.4), bevel=.05, surf=PLATE)
    torus(.3, .05, (0, 6.42, -2.4), segs=10, tsegs=4, surf=st_)
    for x in (-5.6, 5.6):
        cyl(.04, 3.0, (x, 7.5, 3.6), segs=4, surf=st_)
    pipe(fillet([(6.55, 4.6, -2), (7.4, 5.0, -2), (7.4, 6.4, -2), (7.9, 6.4, -2)], .3), .2, segs=6, surf=p.mid)
    # stores outside: crates, drums, sandbags
    crate(2.2, 1.0, 1.2, (5.6, .3, 8.2), rot=(0, .15, 0))
    crate(2.2, 1.0, 1.2, (5.7, 1.3, 8.2), rot=(0, -.1, 0))
    crate(1.4, .9, 1.2, (7.6, .3, 7.4), rot=(0, .5, 0))
    for (x, z) in ((4.2, 7.3), (4.9, 7.0)):
        drum((x, .3, z), surf=paint(0x4d5340, rough=.7))
    bag = paint(0x8f8468, rough=.9, wear=.3, panel=0)
    for row in range(3):
        for i in range(7 - row):
            sphere(.36, (-8.6 + i * .68 + row * .34, .48 + row * .3, 7.9), scale=(1, .5, .62), segs=8, rings=5, surf=bag)
        for i in range(3 - min(row, 2)):
            sphere(.36, (-8.75, .48 + row * .3, 7.2 - i * .68 - row * .34), scale=(.62, .5, 1), segs=8, rings=5, surf=bag)
    return end(tex=1024, detail=3.0, line_w=.08, panel=(1.2, 1.0, 1.2), ao_dist=3, glow=(1.0, .08, .03), glow_strength=6, bevel_r=.06,
               views=[(30, 16), (215, 30)], **KW)


def pad():
    begin('pad')
    node('body')
    oct_ = [(12 * sin(k * pi / 4), 12 * cos(k * pi / 4)) for k in range(8)]
    prism([(x * 1.05, z * 1.05) for x, z in oct_], .2, (0, .1, 0), bevel=.03, surf=CD)
    prism(oct_, .4, (0, .2, 0), bevel=.06, surf=paint(0x4a4d50, rough=.88, wear=.6))
    Y = .416
    torus(8.5, .3, (0, Y - .01, 0), segs=40, tsegs=4, scale=(1, .04, 1), surf=yellow_line)
    for sx in (1, -1):
        box(1.0, .03, 7.0, (sx * 2.5, Y, 0), bevel=0, surf=white_line)
    box(4.0, .03, 1.0, (0, Y, 0), bevel=0, surf=white_line)
    for k in range(8):
        with frame((0, 0, 0), rot=(0, (k + .5) * pi / 4, 0)):
            box(8.2, .03, .5, (0, Y, 10.6), bevel=0, surf=decal(0xa81f17))
            box(.6, .2, .6, (0, .5, 11.0 - .25), bevel=.03, surf=p.dark)
            box(.36, .1, .36, (0, .63, 10.75), bevel=0, layer='glow')
            box(.5, .08, .5, (3.2, .44, 9.6), bevel=.01, surf=st_)
            torus(.14, .03, (3.2, .5, 9.6), axis='x', segs=8, tsegs=3, surf=st_)
    text('2', 2.6, (0, Y, -5.6), rot=(-pi / 2, pi, 0), surf=white_line)
    for s in (1, -1):
        box(.4, .03, 2.2, (s * .58, Y, 5.4), rot=(0, -s * .55, 0), bevel=0, surf=white_line)
    # hose reel, fire point and marshal box at the edge (low, clear of the landing circle)
    with frame((0, 0, 0), rot=(0, pi * .75, 0)):
        box(1.6, .5, .9, (0, .65, 11.6), bevel=.04, surf=p.mid)
        cyl(.24, 1.0, (0, .68, 11.6), axis='x', segs=10, surf=p.tacc)
        pipe(fillet([(.6, .5, 11.0), (1.6, .46, 10.2), (.9, .46, 9.4), (1.7, .46, 8.9)], .3), .05, segs=5, surf=rubber())
    return end(tex=1024, detail=3.0, line_w=.08, panel=(1.6, 1.0, 1.6), ao_dist=2, glow=p.glow, glow_strength=7, bevel_r=.04,
               views=[(30, 30), (215, 55)], **KW)


def container(name, col, code):
    begin(name)
    node('body')
    c = paint(col, rough=.6, wear=.9)
    cr = paint(col, rough=.6, wear=.12)
    dk = paint(0x1c1c1c, rough=.7, wear=.6, panel=0)
    box(2.44, 2.6, 11.9, (0, 1.45, 0), bevel=.02, surf=c)
    ribs = []
    for i in range(38):
        z = -5.55 + i * .3
        for sx in (1, -1):
            ribs.append(box(.07, 2.34, .15, (sx * 1.235, 1.45, z), bevel=0, surf=cr))
    for i in range(20):
        ribs.append(box(2.3, .05, .14, (0, 2.765, -5.7 + i * .6), bevel=0, surf=cr))
    for i in range(7):
        ribs.append(box(.15, 2.34, .07, (-.96 + i * .32, 1.45, -5.97), bevel=0, surf=cr))
    join(ribs)
    for sx in (1, -1):
        for sz in (1, -1):
            box(.17, 2.9, .17, (sx * 1.215, 1.45, sz * 5.915), bevel=.02, surf=c)
            for y in (.09, 2.81):
                box(.2, .18, .22, (sx * 1.21, y, sz * 5.9), bevel=.01, surf=dk)
        box(.13, .17, 11.7, (sx * 1.235, 2.81, 0), bevel=.01, surf=c)
        box(.13, .17, 11.7, (sx * 1.235, .09, 0), bevel=.01, surf=c)
        for z in (-1.1, 1.1):
            box(.3, .12, .36, (sx * 1.2, .08, z), bevel=0, surf=black)
    for sz in (1, -1):
        box(2.3, .17, .14, (0, 2.81, sz * 5.93), bevel=.01, surf=c)
        box(2.3, .17, .14, (0, .09, sz * 5.93), bevel=.01, surf=c)
    # doors
    for sx in (1, -1):
        box(1.12, 2.5, .06, (sx * .575, 1.45, 5.97), bevel=.015, surf=c)
        for dx in (.3, .86):
            cyl(.025, 2.56, (sx * dx, 1.45, 6.03), segs=5, surf=st_)
            box(.12, .05, .06, (sx * dx, .4, 6.03), bevel=0, surf=st_)
            box(.12, .05, .06, (sx * dx, 2.5, 6.03), bevel=0, surf=st_)
            box(.3, .04, .05, (sx * (dx - .08), 1.25, 6.06), bevel=0, surf=st_)
        for y in (.5, 1.45, 2.4):
            box(.1, .16, .05, (sx * 1.12, y, 6.01), bevel=0, surf=st_)
    wt = decal(0xe6e6de)
    for sx in (1, -1):
        text(code, .34, (sx * 1.276, 2.3, sx * 3.6), rot=(0, sx * pi / 2, 0), surf=wt)
        text('22G1', .2, (sx * 1.276, 1.9, sx * 4.4), rot=(0, sx * pi / 2, 0), surf=wt)
    text(code, .22, (.57, 2.3, 6.005), surf=wt)
    return end(tex=512, detail=1.5, line_w=.03, panel=(1.4, 3.0, 1.2), ao_dist=1, bevel_r=.02, views=[(35, 18), (215, 28)], **KW)


def floodlight():
    begin('floodlight')
    node('body')
    grey = paint(0x555a60, rough=.55, wear=.4, panel=0)
    box(1.7, .5, 1.7, (0, .25, 0), bevel=.06, surf=p.conc)
    cyl(.42, .12, (0, .56, 0), segs=10, surf=grey)
    bolts([(.33 * cos(a), .62, .33 * sin(a)) for a in [2 * pi * k / 6 for k in range(6)]], r=.035, h=.04)
    cyl(.2, 13.2, (0, 7.2, 0), segs=10, r2=.13, surf=grey)
    for i in range(22):
        box(.5, .03, .03, (0, 1.6 + i * .5, 0), rot=(0, pi / 2, 0), bevel=0, surf=st_)
    box(.5, .7, .3, (0, 1.5, .3), bevel=.03, surf=p.mid)
    pipe(fillet([(0, 1.2, .46), (0, .7, .6), (0, .5, .9)], .15), .04, segs=5, surf=rubber())
    # platform and head
    box(1.3, .08, 1.3, (0, 12.6, 0), bevel=.02, surf=p.tdark)
    rails([(.65, 12.64, .65), (-.65, 12.64, .65), (-.65, 12.64, -.65), (.65, 12.64, -.65), (.65, 12.64, .65)], h=.9, post=1.3, r=.025, surf=st_)
    box(2.9, .16, .16, (0, 13.6, .1), bevel=.02, surf=grey)
    box(2.9, .16, .16, (0, 14.45, .1), bevel=.02, surf=grey)
    for sx in (1, -1):
        box(.12, 1.0, .12, (sx * 1.4, 14.02, .1), bevel=0, surf=grey)
    for row, y in enumerate((13.75, 14.3)):
        for i in range(3):
            with frame(((i - 1) * .92, y, .3), rot=(.32, 0, 0)):
                box(.8, .46, .34, (0, 0, 0), bevel=.03, surf=paint(0x33373b, rough=.6, panel=0))
                box(.7, .36, .04, (0, 0, .18), bevel=0, layer='glow')
                slats(4, .7, .012, .1, (0, 0, -.2), pitch=.1, along='y', tilt=0, surf=st_)
    cyl(.02, 1.3, (0, 15.1, .1), segs=4, surf=st_)
    return end(tex=512, detail=1.0, line_w=.02, ao_dist=1, glow=(1.0, .93, .75), glow_strength=7, bevel_r=.015,
               views=[(35, 8), (25, 0, 4.0, (0, 13.8, 0)), (30, 20, 5.0, (0, .8, 0))], **KW)


def barrier():
    begin('barrier')
    node('body')
    prof = [(-.6, 0), (.6, 0), (.6, .2), (.28, .5), (.17, 1.0), (-.17, 1.0), (-.28, .5), (-.6, .2)]
    extrude(prof, -2.3, 2.3, 'x', surf=p.conc, caps=(False, False))
    extrude(prof, -3, -2.3, 'x', surf=p.haz, caps=(True, False))
    extrude(prof, 2.3, 3, 'x', surf=p.haz, caps=(False, True))
    for x in (-1.6, 1.6):
        torus(.11, .025, (x, 1.02, 0), axis='z', segs=8, tsegs=4, surf=st_)
        box(.5, .13, 1.24, (x, .065, 0), bevel=0, surf=black)
    for sz in (1, -1):
        text('IX-7', .26, (-.2 * sz, .76, sz * .245), rot=(-.217, 0 if sz > 0 else pi, 0), surf=decal(0x2a2a2a))
    return end(tex=512, detail=1.0, line_w=.02, panel=(2.0, 3.0, 3.0), ao_dist=1, bevel_r=.03, dirt=1.6, wear=1.5, samples=16, rivets=0,
               views=[(35, 16), (215, 28)])


ALL = dict(radar=radar, tower=tower, depot=depot, pad=pad, floodlight=floodlight, barrier=barrier,
           container_a=lambda: container('container_a', 0x2f6f8f, 'MCLU 204417'),
           container_b=lambda: container('container_b', 0xa3482a, 'IRCO 771302'),
           container_c=lambda: container('container_c', 0x5d7a3a, 'TSRA 058861'))
for n in which(ALL):
    ALL[n]()
