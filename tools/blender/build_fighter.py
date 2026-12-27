# Fighters: fighter_enemy (tailless delta interceptor, single engine) and fighter_ally (twin-boom, straight wing, twin engines).
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from units import *


def missile(p, x, y, z, L=2.0):
    revolve([(0, L * .5), (.05, L * .44), (.09, L * .32), (.09, -L * .5), (0, -L * .5)], loc=(x, y, z), axis='z', segs=8, surf=paint(0xbdb8aa, rough=.45, panel=0))
    for a in (pi / 4, -pi / 4):
        box(.4, .012, .24, (x, y, z - L * .4), rot=(0, 0, a), bevel=0, surf=p.acc)


def enemy():
    p = palette('enemy')
    begin('fighter_enemy')
    node('body')
    b = fuselage([dict(z=5.5, w=.04, h=.04, y=-.1), dict(z=4.7, w=.26, h=.24, y=-.06, e=2.2), dict(z=3.3, w=.56, h=.5, e=2.4, eb=3), dict(z=1.5, w=.78, h=.64, e=2.6, eb=3.5),
                  dict(z=-1.0, w=.88, h=.7, e=2.8, eb=3.5), dict(z=-3.4, w=.8, h=.66, e=2.6), dict(z=-4.6, w=.66, h=.6, e=2.2)], n=18, interp=2, surf=p.main)
    recolor(b, p.dark, lambda c: c.z > 4.75)
    recolor(b, p.acc, lambda c: -3.6 < c.z < -3.1)
    recolor(b, p.mid, lambda c: c.y < -.35 and c.z < 4.7)
    sphere(1.0, (0, .42, 2.75), scale=(.4, .42, 1.35), segs=14, rings=8, layer='glass')
    box(.04, .04, 1.2, (0, .84, 2.8), bevel=0, surf=p.main)
    fuselage([dict(z=1.6, w=.36, h=.3, y=.52, e=2.2), dict(z=-1.0, w=.3, h=.2, y=.66), dict(z=-3.8, w=.12, h=.08, y=.62)], n=12, interp=1, surf=p.main)
    # chin intake
    ink = fuselage([dict(z=3.25, w=.5, h=.3, y=-.62, e=4), dict(z=2.0, w=.56, h=.36, y=-.66, e=4), dict(z=-.5, w=.5, h=.3, y=-.62, e=3), dict(z=-2.2, w=.2, h=.1, y=-.55, e=3)],
                   n=14, interp=1, surf=p.main)
    cut(ink, box(.86, .46, .7, (0, -.62, 3.3), bevel=0, surf=p.black))
    box(1.06, .06, .12, (0, -.33, 3.2), bevel=0, surf=p.haz)
    box(.03, .5, .7, (0, -.62, 3.1), bevel=0, surf=p.mid)
    # delta wings with drooped tips, elevons as separate pieces
    W = [(.7, 2.3, -4.2, -.1, .26), (2.4, -.3, -4.25, -.16, .17), (4.5, -3.0, -4.4, -.24, .06)]
    for sec, kw in ((W, dict(s1=.8)), ([W[0], W[1]], dict(s0=.815)), ([W[1], W[2]], dict(s0=.815))):
        w = wing(sec, m=6, surf=p.tmain, **kw)
        recolor(w, p.tacc, lambda c: 3.3 < c.x < 3.9)
        recolor(w, p.tmid, lambda c: c.y < -.1 - (c.x - .7) * .037 - .004)
        mirror(w)
    tip = wing([(0, -2.7, -4.6, 0, .06), (.9, -3.6, -4.9, 0, .03)], m=4, surf=p.tacc, loc=(4.5, -.24, 0), rot=(0, 0, radians(-70)))
    mirror(tip)
    fin = wing([(0, -1.6, -4.4, 0, .12), (1.9, -3.9, -5.0, 0, .04)], m=5, surf=p.tmain, loc=(.55, .5, 0), rot=(0, 0, radians(62)))
    recolor(fin, p.tacc, lambda c: c.y > 1.75)
    mirror(fin)
    # engine
    revolve([(.62, .3), (.66, 0), (.66, -.4), (.52, -.9), (.47, -.9), (.5, -.4), (.34, -.1), (0, -.1)], loc=(0, 0, -4.5), axis='z', segs=16, surf=p.hot)
    cyl(.33, .02, (0, 0, -4.62), axis='z', segs=14, layer='glow')
    marker('engine', (0, 0, -5.5), (0, 0, -1))
    # guns either side of the nose, pylons and missiles, aerials
    for sx in (1, -1):
        fuselage([dict(z=4.2, w=.1, h=.1), dict(z=3.6, w=.16, h=.15), dict(z=2.2, w=.14, h=.12)], n=8, interp=1, surf=p.mid, loc=(sx * .5, -.2, 0))
        cyl(.045, .7, (sx * .5, -.2, 4.3), axis='z', segs=6, surf=p.gun)
        for x, z in ((1.7, -1.8), (2.9, -2.9)):
            box(.07, .22, .8, (sx * x, -.3 - (x - .7) * .037, z), bevel=0, surf=p.mid)
            missile(p, sx * x, -.5 - (x - .7) * .037, z + .1)
        box(.02, .06, .5, (sx * .9, .2, -1.0), bevel=0, layer='glow')
    box(.03, .3, .4, (0, -.95, .6), bevel=0, surf=p.mid, taper=(1, .5, 0, -.1), rot=(pi, 0, 0))
    cyl(.012, .6, (0, -.1, 5.75), axis='z', segs=5, surf=p.steel)
    text('66', .5, (.84, .05, .3), rot=(0, pi / 2, 0), surf=p.mark)
    text('66', .5, (-.84, .05, .8), rot=(0, -pi / 2, 0), surf=p.mark)
    marker('muzzle', (0, -.2, 4.7))
    soot = [(0, 0, -5.3, 1.0), (.5, -.2, 4.5, .35), (-.5, -.2, 4.5, .35)]
    return end(tex=1024, samples=16, detail=1.6, line_w=.022, rivets=0, panel=(1.3, 1.6, 1.1), dirt=1.2, wear=1.3,
               glow=p.glow, glow_strength=6, soot=soot, views=[(35, 18), (215, 30), (0, 80), (90, 5)], ground=-3.0)


def ally():
    p = palette('ally')
    begin('fighter_ally')
    node('body')
    b = fuselage([dict(z=5.5, w=.1, h=.1, y=-.05), dict(z=5.0, w=.36, h=.34, e=2.2), dict(z=3.6, w=.62, h=.6, e=2.4, eb=3), dict(z=1.8, w=.72, h=.7, e=2.5, eb=3),
                  dict(z=-.2, w=.66, h=.62, e=2.4), dict(z=-1.6, w=.4, h=.4, y=.05), dict(z=-2.3, w=.1, h=.12, y=.1)], n=18, interp=2, surf=p.main)
    recolor(b, p.trim, lambda c: 4.75 < c.z < 5.0)
    recolor(b, p.dark, lambda c: c.z >= 5.0)
    recolor(b, p.mid, lambda c: c.y < -.4 and c.z < 4.75)
    recolor(b, p.dark, lambda c: 3.3 < c.z < 4.6 and abs(c.x) < .25 and c.y > .2)
    sphere(1.0, (0, .5, 2.6), scale=(.46, .5, 1.25), segs=14, rings=8, layer='glass')
    torus(1.0, .03, (0, .5, 2.6), axis='z', segs=16, tsegs=5, scale=(.47, .51, 1), surf=p.main)
    for a in range(4):
        cyl(.04, .5, ((-.18 + .12 * a), -.12 - .05 * (a % 2), 5.35), axis='z', segs=6, surf=p.gun)
    marker('muzzle', (0, -.15, 5.65))
    # straight wing through the pod, booms, tip pods
    W0 = [(0, 1.5, -1.7, -.05, .34), (1.9, 1.2, -1.55, 0, .3), (5.0, .4, -1.1, .14, .12)]

    def ws(x):
        a, b = (W0[0], W0[1]) if x <= 1.9 else (W0[1], W0[2])
        t = (x - a[0]) / (b[0] - a[0])
        return tuple(a[k] + (b[k] - a[k]) * t for k in range(5))
    for xs, kw in (((0, 1.9, 3.5, 4.2, 5.0), dict(s1=.74)), ((.75, 1.9), dict(s0=.755)), ((2.4, 3.5, 4.2, 5.0), dict(s0=.755))):
        w = wing([ws(x) for x in xs], m=6, surf=p.tmain, caps=(kw.get('s0') is not None, True), **kw)
        recolor(w, p.tacc, lambda c: 3.5 < c.x < 4.2)
        recolor(w, p.tmid, lambda c: c.y < ws(abs(c.x))[3] - .004)
        mirror(w)
    for sx in (1,):
        bm = fuselage([dict(z=2.5, w=.4, h=.42, e=2.6), dict(z=1.4, w=.48, h=.5, e=2.6), dict(z=-1.5, w=.44, h=.46, e=2.4), dict(z=-3.8, w=.3, h=.32), dict(z=-5.3, w=.24, h=.26)],
                      n=14, interp=1, surf=p.main, loc=(1.9, .0, 0))
        cut(bm, cyl(.31, .5, (1.9, 0, 2.5), axis='z', segs=12, surf=p.black))
        recolor(bm, p.trim, lambda c: 2.25 < c.z < 2.5 and (c.x - 1.9) ** 2 + c.y ** 2 > .33 ** 2)
        recolor(bm, p.acc, lambda c: -3.8 < c.z < -2.65)
        noz = revolve([(.25, .1), (.27, 0), (.24, -.35), (.2, -.35), (.21, 0), (.12, .1), (0, .1)], loc=(1.9, 0, -5.3), axis='z', segs=12, surf=p.hot)
        gl = cyl(.12, .02, (1.9, 0, -5.24), axis='z', segs=10, layer='glow')
        cone = revolve([(0, .35), (.12, .1), (.16, -.2)], loc=(1.9, 0, 2.3), axis='z', segs=10, surf=p.mid)
        fin = wing([(0, -3.6, -5.2, 0, .1), (1.5, -4.5, -5.5, 0, .05)], m=5, surf=p.tmain, loc=(1.9, .25, 0), rot=(0, 0, pi / 2))
        recolor(fin, p.tacc, lambda c: c.y > 1.0)
        pod = revolve([(0, .9), (.07, .75), (.13, .4), (.13, -.6), (.06, -.9), (0, -.95)], loc=(5.05, .14, -.3), axis='z', segs=10, surf=p.mid)
        nav = sphere(.05, (5.05, .14, .62), segs=6, rings=4, layer='glow')
        pyl = box(.07, .2, .8, (3.2, -.15, 0), bevel=0, surf=p.mid)
        mirror([bm, noz, gl, cone, fin, pod, nav, pyl])
        for s in (1, -1):
            missile(p, s * 3.2, -.34, .1)
    tp = wing([(-1.9, -4.35, -5.3, 1.68, .08), (-.6, -4.35, -5.3, 1.68, .08), (.6, -4.35, -5.3, 1.68, .08), (1.9, -4.35, -5.3, 1.68, .08)], m=5, surf=p.tmain)
    recolor(tp, p.tacc, lambda c: abs(c.x) < .6)
    marker('engine', (0, 0, -5.7), (0, 0, -1))
    box(.03, .3, .3, (0, -.75, 1.0), bevel=0, surf=p.mid, taper=(1, .5, 0, -.1), rot=(pi, 0, 0))
    cyl(.01, .5, (.2, -.05, 5.6), axis='z', segs=5, surf=p.steel)
    text('12', .5, (.71, -.1, .2), rot=(0, pi / 2, 0), surf=p.mark)
    text('12', .5, (-.71, -.1, .7), rot=(0, -pi / 2, 0), surf=p.mark)
    soot = [(1.9, 0, -5.6, .6), (-1.9, 0, -5.6, .6), (0, -.15, 5.5, .35)]
    return end(tex=1024, samples=16, detail=1.6, line_w=.022, rivets=0, panel=(1.3, 1.6, 1.1), dirt=1.3, wear=1.3,
               glow=p.glow, glow_strength=6, soot=soot, views=[(35, 18), (215, 30), (0, 80), (90, 5)], ground=-3.0)


for f in factions():
    (enemy if f == 'enemy' else ally)()
