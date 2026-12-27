# Quad anti-aircraft emplacements: flak_enemy (armoured gun-house on a steel revetment) and flak_ally (open mount with radar, concrete parapet).
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from units import *


def build(f):
    p = palette(f)
    E = f == 'enemy'
    begin('flak_' + f)
    node('base')
    cyl(3.0, .4, (0, .2, 0), rot=(0, pi / 8, 0), segs=8, bevel=.05, surf=p.conc)
    cyl(1.25, .75, (0, .75, 0), segs=16, r2=1.0, surf=p.dark)
    cyl(1.45, .14, (0, .45, 0), segs=16, surf=p.steel)
    bolts([(1.36 * cos(a), .52, 1.36 * sin(a)) for a in [2 * pi * k / 12 for k in range(12)]], r=.05, h=.04, surf=p.steel)
    # parapet: five of the eight sides, open to the rear
    for k in (-2, -1, 0, 1, 2):
        a = k * pi / 4
        with frame((0, 0, 0), rot=(0, a, 0)):
            if E:
                box(2.2, 1.0, .1, (0, .9, 2.68), bevel=.02, surf=p.main, rot=(-.12, 0, 0))
                box(2.2, .14, .12, (0, 1.42, 2.62), bevel=.02, surf=p.haz)
                for x in (-.9, .9):
                    box(.1, .9, .5, (x, .85, 2.42), bevel=0, surf=p.dark, taper=(1, .2, 0, .15))
            else:
                box(2.25, .95, .5, (0, .87, 2.55), bevel=.06, surf=p.conc, taper=(1, .7))
                box(2.25, .08, .1, (0, 1.36, 2.55), bevel=0, surf=p.trim if k % 2 == 0 else p.acc)
    # ready-use ammunition, cable, steps
    for (x, z, r) in ((-1.9, -1.5, .3), (-1.3, -2.1, .9), (1.8, -1.6, -.4)):
        box(.9, .45, .5, (x, .62, z), rot=(0, r, 0), bevel=.025, surf=p.mid)
        box(.92, .06, .1, (x, .7, z), rot=(0, r, 0), bevel=0, surf=p.trim)
    pipe(fillet([(1.0, .44, -.6), (1.6, .44, -1.0), (2.0, .44, -2.2), (2.6, .44, -2.4)], .3), .05, segs=6, surf=p.rub)
    box(.6, .3, .5, (2.5, .55, -2.3), bevel=.03, surf=p.dark)

    TY = 1.2
    node('turret', (0, TY, 0), 'base')
    with frame((0, TY, 0)):
        cyl(1.6, .14, (0, .0, 0), segs=20, surf=p.mid)
        cyl(1.62, .05, (0, -.05, 0), segs=20, surf=p.haz if E else p.dark)
        for sx in (1, -1):
            # trunnion cheeks and ammunition drums
            box(.28, 1.75, 1.3, (sx * .95, .9, 0), bevel=.05, surf=p.main, taper=(1, .55))
            cyl(.3, .12, (sx * 1.13, 1.5, 0), axis='x', segs=12, surf=p.steel)
            cyl(.48, .5, (sx * 1.38, .85, -.35), axis='x', segs=14, surf=p.mid)
            cyl(.2, .06, (sx * 1.65, .85, -.35), axis='x', segs=8, surf=p.acc)
            pipe(fillet([(sx * 1.3, 1.3, -.3), (sx * 1.2, 1.7, -.1), (sx * .8, 1.75, .1)], .2), .07, segs=6, surf=p.steel)
        if E:
            # armoured gun-house with a sloped front and a gun slot
            box(1.7, 1.2, .1, (0, 1.2, .82), rot=(-.3, 0, 0), bevel=.02, surf=p.main)
            box(1.0, .7, .12, (0, 1.45, .8), rot=(-.3, 0, 0), bevel=0, surf=p.black)
            box(1.72, .1, 1.0, (0, 2.32, -.45), bevel=.02, surf=p.main)
            box(.5, .22, .3, (.5, 2.48, .2), bevel=.03, surf=p.dark)
            box(.4, .12, .02, (.5, 2.48, .36), bevel=0, layer='glow')
            box(1.6, 1.3, .08, (0, 1.6, -.95), bevel=.02, surf=p.main)
            cyl(.3, .06, (-.4, 2.4, -.5), segs=10, surf=p.mid)
        else:
            for sx in (1, -1):
                box(.9, 1.5, .08, (sx * 1.0, 1.35, .75), rot=(-.25, sx * .35, 0), bevel=.02, surf=p.main)
                box(.9, .2, .09, (sx * 1.0, 1.75, .66), rot=(-.25, sx * .35, 0), bevel=0, surf=p.acc)
            # fire-control radar
            cyl(.07, 1.3, (.95, 2.3, -.5), segs=8, surf=p.steel)
            revolve([(0, -.1), (.3, -.06), (.55, .06), (.62, .2), (.58, .2), (.5, .08), (.28, -.02), (0, -.05)], loc=(.95, 3.0, -.45), rot=(-.5, 0, 0), axis='z', segs=14, surf=p.main)
            cyl(.02, .35, (.95, 3.08, -.3), rot=(-.5, 0, 0), axis='z', segs=5, surf=p.steel)
            box(.5, .5, .4, (-.75, .35, -1.0), bevel=.03, surf=p.mid)
        # gunner's seat and sight
        box(.45, .08, .45, (0, .55, -1.05), bevel=.02, surf=p.rub)
        box(.45, .55, .08, (0, .85, -1.28), bevel=.02, surf=p.rub, rot=(-.15, 0, 0))
        cyl(.04, .5, (0, .3, -1.05), segs=6, surf=p.steel)
        cyl(.012, 1.5, (-1.2, 2.4 if E else 2.0, -1.0), segs=5, surf=p.steel)

    BY = TY + 1.5
    node('barrel', (0, BY, 0), 'turret')
    with frame((0, BY, 0)):
        cyl(.2, 1.7, (0, 0, 0), axis='x', segs=10, surf=p.steel)
        box(1.3, .82, 1.5, (0, 0, .1), bevel=.05, surf=p.mid)
        box(1.34, .1, .5, (0, 0, .5), bevel=0, surf=p.trim)
        for x in (-.38, .38):
            for y in (-.2, .2):
                revolve([(.1, 0), (.1, .9), (.062, .95), (.062, 2.55), (.085, 2.6), (.12, 2.95), (.1, 2.95), (.05, 2.6)], loc=(x, y, .8), axis='z', segs=8, surf=p.gun)
                cyl(.035, .9, (x + (.13 if x > 0 else -.13), y, 1.2), axis='z', segs=5, surf=p.steel)
        box(1.0, .6, .08, (0, 0, 1.75), bevel=0, surf=p.dark)
        marker('muzzle', (0, 0, 3.8))
    soot = [(x, BY + y, 3.7, .35) for x in (-.38, .38) for y in (-.2, .2)]
    return end(tex=1024, samples=16, detail=1.5, line_w=.02, rivets=0, panel=(1.1, .8, 1.0), dirt=1.4, wear=1.5,
               glow=p.glow, glow_strength=6, soot=soot, views=[(35, 16), (215, 30)],
               poses={'aim': [('turret', 0, .7, 0), ('barrel', -.8, 0, 0)]})


for f in factions():
    build(f)
