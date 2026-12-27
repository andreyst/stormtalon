# bastion: the Iron Concord heavy twin-gun turret on a concrete bunker.
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from units import *

p = palette('enemy')
begin('bastion')
node('base')
cyl(4.3, .3, (0, .15, 0), rot=(0, pi / 8, 0), segs=8, surf=p.conc)
bunker = cyl(4.0, 2.4, (0, 1.45, 0), rot=(0, pi / 8, 0), segs=8, r2=3.3, bevel=.1, surf=p.conc)
cyl(2.75, .45, (0, 2.8, 0), segs=20, surf=p.dark)
cyl(2.85, .1, (0, 2.66, 0), segs=20, surf=p.haz)
for k in range(8):
    a = k * pi / 4
    with frame((0, 0, 0), rot=(0, a, 0)):
        if k == 4:
            # armoured door at the back, with steps
            box(1.2, 1.7, .16, (0, 1.2, 3.72), rot=(-.28, 0, 0), bevel=.03, surf=p.main)
            box(1.5, .12, .2, (0, 2.1, 3.5), rot=(-.28, 0, 0), bevel=0, surf=p.haz)
            cyl(.14, .1, (.35, 1.3, 3.85), rot=(-.28, 0, 0), axis='z', segs=8, surf=p.steel)
            box(1.6, .3, .7, (0, .45, 4.3), bevel=.02, surf=p.conc)
        else:
            # firing slit with a steel frame, and buttress
            box(1.5, .34, .3, (0, 1.75, 3.5), rot=(-.28, 0, 0), bevel=.02, surf=p.dark)
            box(1.2, .14, .34, (0, 1.75, 3.52), rot=(-.28, 0, 0), bevel=0, surf=p.black)
        box(.3, 2.2, .7, (1.62, 1.35, 3.55), rot=(-.28, 0, 0), bevel=.04, surf=p.conc)
for (x, z) in ((2.2, -1.6), (-2.2, -1.6)):
    cyl(.22, 1.0, (x, 3.0, z), segs=10, surf=p.mid)
    cyl(.3, .12, (x, 3.5, z), segs=10, surf=p.dark)
pipe(fillet([(2.9, 2.5, 1.0), (3.3, 1.6, 1.2), (3.75, .4, 1.4), (4.4, .3, 1.5)], .3), .07, segs=6, surf=p.steel)

TY = 3.0
node('turret', (0, TY, 0), 'base')
with frame((0, TY, 0)):
    cyl(2.5, .25, (0, .12, 0), segs=20, surf=p.mid)
    t = fuselage([dict(z=-2.7, w=1.7, h=.75, y=1.05, e=6), dict(z=-2.0, w=2.25, h=.9, y=1.12, e=6), dict(z=.2, w=2.35, h=.95, y=1.17, e=6),
                  dict(z=1.6, w=2.0, h=.86, y=1.1, e=6), dict(z=2.35, w=1.5, h=.7, y=1.0, e=6)], n=20, interp=1, surf=p.main)
    recolor(t, p.acc, lambda c: -2.0 < c.z < -1.45)
    # bolted applique armour on the cheeks
    for sx in (1, -1):
        for k in range(3):
            box(.12, 1.0, .62, (sx * (2.3 - k * .13), 1.1, .75 + k * .66), rot=(0, sx * .22, 0), bevel=.02, surf=p.mid)
        cyl(.3, .9, (sx * 2.55, 1.75, -.8), axis='x', segs=12, surf=p.dark)
        cyl(.2, .03, (sx * 3.01, 1.75, -.8), axis='x', segs=10, layer='glow')
        box(.5, .6, .6, (sx * 2.2, 1.65, -.8), bevel=.05, surf=p.main)
        for k in range(4):
            box(.3, .04, .04, (sx * 1.0, .5 + k * .32, -2.82 + .0), bevel=0, surf=p.steel)
        slats(5, .7, .03, .12, (sx * 1.2, 2.14, -1.9), pitch=.16, along='z', tilt=.5, surf=p.dark)
        box(.74, .03, .9, (sx * 1.2, 2.1, -1.9), bevel=0, surf=p.black)
    cyl(.45, .22, (.9, 2.2, .2), segs=12, surf=p.mid)
    cyl(.38, .07, (.9, 2.34, .2), segs=12, surf=p.dark)
    box(.5, .16, .04, (.9, 2.24, .66), bevel=0, layer='glass')
    cyl(.36, .07, (-.9, 2.14, .3), segs=12, surf=p.mid)
    box(.7, .4, .5, (0, 2.3, -1.0), bevel=.04, surf=p.dark)
    cyl(.025, 2.4, (-.25, 3.4, -1.1), segs=5, surf=p.steel)
    cyl(.02, 1.6, (.25, 3.0, -1.1), segs=5, surf=p.steel)
    box(1.4, .1, .12, (0, 1.95, 2.25), bevel=0, surf=p.haz)
    text('IX', .7, (2.38, .75, -1.25), rot=(0, pi / 2, 0), surf=p.mark)
    text('IX', .7, (-2.38, .75, -.35), rot=(0, -pi / 2, 0), surf=p.mark)

BY, BZ = TY + 1.05, 2.0
node('barrel', (0, BY, BZ), 'turret')
with frame((0, BY, BZ)):
    cyl(.4, 3.4, (0, 0, 0), axis='x', segs=12, surf=p.steel)
    for sx in (1, -1):
        box(1.0, 1.0, .8, (sx * .78, 0, .25), bevel=.1, surf=p.mid, taper=(.8, 1))
        cyl(.42, .7, (sx * .78, 0, .8), axis='z', segs=12, r2=.3, surf=p.dark)
        gun_barrel(p, .19, 6.0, (sx * .78, 0, .9), brake=True, sleeve=True, segs=12)
        cyl(.07, 1.2, (sx * .78, .4, .9), axis='z', segs=6, surf=p.steel)
    marker('muzzle', (0, 0, 7.0))
soot = [(.78, BY, BZ + 6.9, .9), (-.78, BY, BZ + 6.9, .9)]
end(tex=1024, samples=16, detail=2.0, line_w=.03, rivets=0, panel=(1.6, 1.2, 1.5), dirt=1.5, wear=1.5,
    glow=p.glow, glow_strength=6, soot=soot, views=[(35, 16), (215, 30)], poses={'aim': [('turret', 0, .7, 0), ('barrel', -.35, 0, 0)]})
