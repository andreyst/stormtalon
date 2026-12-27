# Rigid airships: frigate (Iron Concord, 110 m, armed) and airship_ally (Meridian Compact, 90 m).
# Root node `body`, nose toward +Z. Frigate carries markers muzzle_1..4 at its gun blisters.
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib2 import *

SHAPE = [(.5, .02), (.47, .3), (.42, .55), (.34, .8), (.22, .95), (.08, 1.0), (-.08, .99), (-.24, .9), (-.36, .7), (-.44, .42), (-.485, .2), (-.5, .04)]


def airship(name, f, LEN):
    enemy = f == 'enemy'
    p = palette(f)
    r = LEN * .118
    begin(name)
    node('body')
    R = lambda z: r * max(.02, [a[1] + (b[1] - a[1]) * (z / LEN - a[0]) / (b[0] - a[0]) for a, b in zip(SHAPE, SHAPE[1:]) if b[0] <= z / LEN <= a[0]][0])
    skin = p.main if enemy else paint(0xd9dde0, rough=.55, wear=.5)
    belly = p.mid if enemy else paint(0x9aa7b3, rough=.55, wear=.5)
    env = fuselage([dict(z=LEN * a, w=r * b, h=r * b, e=2) for a, b in SHAPE], n=32, interp=2, surf=skin)
    recolor(env, belly, lambda c: c.y < -r * .55)
    recolor(env, p.acc, lambda c: LEN * .355 < c.z < LEN * .40 and c.y >= -r * .55)
    if not enemy:
        recolor(env, p.trim, lambda c: LEN * .335 < c.z < LEN * .355 and c.y >= -r * .55)
        pass
    else:
        recolor(env, p.dark, lambda c: c.z > LEN * .455)
    for i in range(-2, 3):
        z = i * LEN * .095
        torus(R(z) * 1.004, .3 if enemy else .22, (0, 0, z), axis='z', segs=32, tsegs=5, surf=p.dark if enemy else p.mid)
    # nose cone and mooring ring, tail light
    cyl(.9, 2.2, (0, 0, LEN * .5 + .6), axis='z', segs=10, r2=.25, surf=p.steel)
    torus(.9, .16, (0, 0, LEN * .5 + 1.2), axis='x', segs=10, tsegs=4, surf=p.steel)
    sphere(.4, (0, 0, -LEN * .5 - .2), segs=8, rings=5, layer='glow')
    # spine walkway
    zs = [LEN * t for t in (-.3, -.2, -.1, 0, .1, .2, .3)]
    for sx in (1, -1):
        rails([(sx * 1.0, R(z) * .997 + .05, z) for z in zs], h=1.0, post=6, r=.06, surf=p.steel, mid=False)
    pipe([(0, R(z) + .05, z) for z in zs], .28, segs=4, surf=p.dark if enemy else p.mid)
    for z in zs[1:-1:2]:
        cyl(.7, .5, (0, R(z) + .2, z), segs=8, surf=p.dark if enemy else p.mid)
        cyl(.05, 3.5, (.5, R(z) + 1.8, z), segs=4, surf=p.steel)

    # tail fins, set as an X
    for k, a in enumerate((45, 135, 225, 315)):
        a = radians(a)
        fin = wing([(0, LEN * .09, -LEN * .09, 0, 1.5), (r * .45, LEN * .06, -LEN * .1, 0, 1.1), (r * .9, -LEN * .02, -LEN * .12, 0, .5)], m=5,
                   surf=p.tmid if enemy else paint(0xd9dde0, rough=.55, wear=.2), loc=(cos(a) * r * .46, sin(a) * r * .46, -LEN * .4), rot=(0, 0, a))
        recolor(fin, p.tacc, lambda c: c.z < -LEN * .47)
        with frame((cos(a) * r * .46, sin(a) * r * .46, -LEN * .4), rot=(0, 0, a)):
            for s in (1, -1):
                pipe([(r * .15, s * .9, LEN * .04), (r * .8, s * .32, -LEN * .05)], .1, segs=4, surf=p.steel)
            if k < 2:
                text('IX' if enemy else 'MC-4', r * .2, (r * .5, .62, -LEN * .035), rot=(-pi / 2, 0, 0), surf=p.mark)

    # gondola under the keel
    gy = -r * 1.1
    gw, gh, gl = r * .35, r * .22, LEN * .3
    gz = LEN * .05
    gcol = p.dark if enemy else paint(0xc9ced2, rough=.5)
    g = fuselage([dict(z=gz + gl * .56, w=gw * .3, h=gh * .5, y=gy + gh * .25, e=3), dict(z=gz + gl * .46, w=gw * .85, h=gh * .92, y=gy, e=5),
                  dict(z=gz + gl * .1, w=gw, h=gh, y=gy, e=6), dict(z=gz - gl * .35, w=gw * .95, h=gh * .96, y=gy, e=6),
                  dict(z=gz - gl * .5, w=gw * .5, h=gh * .6, y=gy + gh * .3, e=4)], n=24, interp=1, surf=gcol)
    recolor(g, p.acc, lambda c: gy - gh * .1 < c.y < gy + gh * .12 and abs(c.x) > gw * .8)
    # fairing between gondola and hull
    fuselage([dict(z=gz + gl * .4, w=gw * .3, h=gh * .9, y=gy + gh * 1.1, e=3), dict(z=gz, w=gw * .55, h=gh, y=gy + gh * 1.1, e=3),
              dict(z=gz - gl * .4, w=gw * .3, h=gh * .9, y=gy + gh * 1.1, e=3)], n=12, interp=1, surf=belly)
    nwin = 9 if enemy else 12
    for sx in (1, -1):
        for i in range(nwin):
            z = gz - gl * .3 + i * gl * .72 / (nwin - 1)
            box(.12, gh * (.34 if enemy else .5), gl * .72 / nwin * (.55 if enemy else .7), (sx * (gw + .01), gy + gh * .42, z), bevel=0, layer='glass')
        box(.2, .16, gl * .78, (sx * (gw + .02), gy + gh * .72, gz + gl * .06), bevel=0, surf=p.steel)
        box(.2, .16, gl * .78, (sx * (gw + .02), gy + gh * .12, gz + gl * .06), bevel=0, surf=p.steel)
        # windscreen
        box(gw * .62, gh * .5, .12, (sx * gw * .36, gy + gh * .45, gz + gl * .505), rot=(-.25, sx * .62, 0), bevel=0, layer='glass')
        # landing skid
        pipe(fillet([(sx * gw * .6, gy - gh * .9, gz + gl * .3), (sx * gw * .7, gy - gh * 1.45, gz + gl * .25), (sx * gw * .7, gy - gh * 1.45, gz - gl * .25),
                     (sx * gw * .6, gy - gh * .9, gz - gl * .3)], 1.0), .14, segs=5, surf=p.steel)
    box(gw * .5, gh * .5, .12, (0, gy + gh * .47, gz + gl * .545), rot=(-.25, 0, 0), bevel=0, layer='glass')
    sphere(.55, (0, gy - gh * .9, gz + gl * .42), segs=10, rings=6, layer='glow')
    cyl(.75, .5, (0, gy - gh * .82, gz + gl * .42), segs=10, surf=p.steel)
    text('F-12' if enemy else 'MC-4', gh * .5, (gw + .08, gy - gh * .4, gz - gl * .05), rot=(0, pi / 2, 0), surf=p.mark)
    text('F-12' if enemy else 'MC-4', gh * .5, (-gw - .08, gy - gh * .4, gz - gl * .05), rot=(0, -pi / 2, 0), surf=p.mark)
    if enemy:
        for sx in (1, -1):
            box(gw * .5, .12, gl * .36, (sx * gw * .36, gy - gh - .02, gz), bevel=0, surf=p.mid)
            box(gw * .5, .14, .5, (sx * gw * .36, gy - gh - .03, gz + gl * .19), bevel=0, surf=p.haz)
            box(gw * .5, .14, .5, (sx * gw * .36, gy - gh - .03, gz - gl * .19), bevel=0, surf=p.haz)
        cyl(.05, 4.5, (0, gy - gh - 2.2, gz - gl * .4), segs=4, surf=p.steel)
    else:
        # slung cargo pod and mooring lines
        box(gw * 1.1, gh * .7, gl * .28, (0, gy - gh * 1.75, gz - gl * .05), bevel=.2, surf=paint(0x6f8296, rough=.55))
        for sx in (1, -1):
            for dz in (-.12, .1):
                pipe([(sx * gw * .5, gy - gh * 1.4, gz + gl * dz), (sx * gw * .6, gy - gh * .9, gz + gl * dz)], .06, segs=4, surf=p.steel)
        box(gw * 1.12, .3, .5, (0, gy - gh * 1.75, gz - gl * .05), bevel=0, surf=p.trim)

    # four engine pods
    pr, pl = r * .16, LEN * .085
    soot = []
    for sx in (1, -1):
        for zf in (-.18, .12):
            px, py, pz = sx * r * 1.07, -r * .35, LEN * zf
            with frame((px, py, pz)):
                n_ = revolve([(0, pl * .62), (pr * .45, pl * .52), (pr * .92, pl * .3), (pr, 0), (pr * .95, -pl * .3), (pr * .8, -pl * .5), (pr * .68, -pl * .5),
                              (pr * .62, -pl * .36), (0, -pl * .34)], axis='z', segs=16, surf=p.mid if enemy else paint(0xd9dde0, rough=.5))
                recolor(n_, p.acc if enemy else p.trim, lambda c: pz + pl * .2 < c.z < pz + pl * .32)
                recolor(n_, p.hot, lambda c: c.z < pz - pl * .3)
                cyl(pr * .6, .12, (0, 0, -pl * .4), axis='z', segs=14, layer='glow')
                box(abs(px) - R(pz) * .86, pr * .5, pl * .5, (-sx * (abs(px) - R(pz) * .86) / 2 - sx * pr * .3, pr * .2, 0), bevel=.1, surf=belly)
                slats(5, .08, pr * .9, .4, (sx * pr * .98, 0, pl * .05), pitch=pl * .07, along='z', tilt=0, surf=p.steel)
                for a in range(4):
                    box(.1, pr * .62, pl * .16, (0, 0, -pl * .46), rot=(0, 0, a * pi / 4), bevel=0, surf=p.steel)
            soot.append((px, py, pz - pl * .5, pr * 1.6))

    # gun blisters (frigate): two on the back, two low on the bow
    if enemy:
        spots = [(0, r * .98, LEN * .2, 0.0), (0, r * .98, -LEN * .2, 0.0), (r * .7, -r * .7, LEN * .25, -3 * pi / 4), (-r * .7, -r * .7, LEN * .25, 3 * pi / 4)]
        for i, (x, y, z, a) in enumerate(spots):
            rr = R(z) / r
            with frame((x * rr, y * rr, z), rot=(0, 0, a)):
                cyl(3.5, .7, (0, -.3, 0), segs=16, surf=p.mid)
                sphere(3.0, (0, 0, 0), scale=(1, .8, 1), segs=16, rings=8, surf=p.dark)
                torus(3.05, .14, (0, .1, 0), segs=16, tsegs=4, surf=p.acc)
                with frame((0, 1.2, .9), rot=(-.3, 0, 0)):
                    box(2.2, 1.0, 1.6, (0, 0, .3), bevel=.12, surf=p.mid)
                    for dx in (-.55, .55):
                        gun_barrel(p, .17, 3.6, (dx, 0, .9), brake=True, sleeve=True, segs=8)
                box(.9, .3, .9, (0, 2.3, -1.0), bevel=.05, surf=p.mid)
            marker('muzzle_%d' % (i + 1), (x * 1.15, y * 1.15, z))
            soot.append((x * rr, y * rr + (1.5 if a == 0 else -1.5), z + 4.5, 2.0))
    return end(tex=1024, samples=16, detail=8.0 if enemy else 7.0, line_w=.22, rivets=0, panel=(1.0, 1.0, .8), dirt=1.3 if enemy else 1.0,
               wear=1.2 if enemy else .8, bevel_r=.12, ao_dist=8, glow=p.glow, glow_strength=6, soot=soot,
               ground=-r * 6, views=[(35, 8), (215, 18), (90, -12), (20, -20, 2.6, (0, -r, LEN * .1))])


ALL = dict(frigate=lambda: airship('frigate', 'enemy', 110), airship_ally=lambda: airship('airship_ally', 'ally', 90))
for n in which(ALL):
    ALL[n]()
