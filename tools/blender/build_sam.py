# sam: the Iron Concord four-tube surface-to-air missile battery.
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from units import *

p = palette('enemy')
begin('sam')
node('base')
cyl(3.0, .35, (0, .175, 0), rot=(0, pi / 8, 0), segs=8, bevel=.05, surf=p.conc)
box(3.0, .5, 3.0, (0, .6, 0), bevel=.06, surf=p.main)
box(3.04, .12, 3.04, (0, .42, 0), bevel=0, surf=p.haz)
for k in range(4):
    with frame((0, 0, 0), rot=(0, pi / 4 + k * pi / 2, 0)):
        box(.3, .26, 1.5, (0, .62, 2.3), bevel=.03, surf=p.mid)
        cyl(.1, .6, (0, .55, 2.9), segs=8, surf=p.steel)
        cyl(.32, .08, (0, .39, 2.9), segs=10, surf=p.dark)
cyl(1.1, .2, (0, .93, 0), segs=20, surf=p.dark)
box(1.1, .8, .7, (-1.9, .75, -1.9), rot=(0, pi / 4, 0), bevel=.04, surf=p.mid)
slats(4, .8, .03, .1, (-1.9, .9, -1.9), pitch=.14, along='y', tilt=0, surf=p.dark) if False else None
cyl(.45, .5, (2.0, .6, -1.9), axis='x', segs=12, surf=p.dark)
pipe(fillet([(1.7, .4, -1.7), (1.2, .4, -1.0), (.9, .9, -.6)], .25), .05, segs=6, surf=p.rub)

TY = 1.0
node('turret', (0, TY, 0), 'base')
with frame((0, TY, 0)):
    cyl(1.0, .9, (0, .45, 0), segs=16, r2=.8, surf=p.main)
    cyl(1.05, .1, (0, .1, 0), segs=16, surf=p.acc)
    for sx in (1, -1):
        box(.3, 1.9, 1.0, (sx * 1.3, 1.3, 0), bevel=.05, surf=p.main, taper=(1, .6))
        box(.9, .3, .9, (sx * .9, .75, 0), bevel=.04, surf=p.mid)
        cyl(.34, .14, (sx * 1.5, 1.9, 0), axis='x', segs=12, surf=p.steel)
        pipe([(sx * 1.2, .8, -.5), (sx * 1.2, 1.35, -1.1)], .09, segs=8, surf=p.steel)
        pipe([(sx * 1.2, 1.35, -1.1), (sx * 1.2, 1.75, -1.55)], .05, segs=6, surf=chrome())
    # control cabinet and tracking radar on a side platform, clear of the launcher's swing
    CX = -2.1
    box(1.2, .2, 1.6, (CX + .15, .4, -.2), bevel=.03, surf=p.mid)
    box(.85, 1.1, 1.4, (CX, 1.05, -.2), bevel=.05, surf=p.main)
    box(.04, .8, .6, (CX - .44, 1.05, -.45), bevel=0, surf=p.dark)
    slats(4, .03, .5, .08, (CX - .44, 1.2, .25), pitch=.13, along='y', tilt=0, surf=p.dark)
    box(.87, .1, 1.42, (CX, 1.55, -.2), bevel=0, surf=p.haz)
    cyl(.09, 2.4, (CX, 2.8, -.5), segs=8, surf=p.steel)
    revolve([(0, -.12), (.4, -.07), (.72, .08), (.82, .28), (.77, .28), (.66, .1), (.36, -.02), (0, -.06)], loc=(CX, 4.1, -.45), rot=(-.25, 0, 0), axis='z', segs=16, surf=p.main)
    cyl(.025, .5, (CX, 4.17, -.2), rot=(-.25, 0, 0), axis='z', segs=5, surf=p.steel)
    cyl(.05, .05, (CX, 4.24, .05), rot=(-.25, 0, 0), axis='z', segs=6, layer='glow')
    box(.3, .3, .3, (CX, 3.75, -.65), bevel=.03, surf=p.dark)
    pipe(fillet([(CX + .4, .6, .3), (-1.5, .5, .5), (-1.0, .5, .3)], .2), .05, segs=6, surf=p.rub)

BY = TY + 1.9
node('barrel', (0, BY, 0), 'turret')
with frame((0, BY, 0)):
    cyl(.22, 2.7, (0, 0, 0), axis='x', segs=10, surf=p.steel)
    for x in (-.52, .52):
        for y in (-.52, .52):
            cyl(.44, 4.6, (x, y, .5), axis='z', segs=14, surf=p.main)
            cyl(.47, .16, (x, y, 2.7), axis='z', segs=14, surf=p.acc, caps=False)
            cyl(.39, .03, (x, y, 2.805), axis='z', segs=12, surf=p.black)
            revolve([(.3, 0), (.24, .2), (.12, .38), (0, .44)], loc=(x, y, 2.6), axis='z', segs=10, surf=paint(0xb9b4a6, rough=.4, panel=0))
            cyl(.36, .05, (x, y, -1.82), axis='z', segs=12, surf=p.dark)
    for z in (-1.3, .5, 2.2):
        box(2.2, .12, .16, (0, 1.02, z), bevel=0, surf=p.dark)
        box(2.2, .12, .16, (0, -1.02, z), bevel=0, surf=p.dark)
        box(.12, 2.16, .16, (1.02, 0, z), bevel=0, surf=p.dark)
        box(.12, 2.16, .16, (-1.02, 0, z), bevel=0, surf=p.dark)
        box(.3, 2.0, .14, (0, 0, z), bevel=0, surf=p.mid)
    box(.5, .5, 1.4, (0, 0, -.2), bevel=.03, surf=p.mid)
    box(2.24, .2, .2, (0, 1.02, 2.2), bevel=0, surf=p.haz)
    marker('muzzle', (0, 0, 3.1))
soot = [(x, BY + y, -1.9, .6) for x in (-.52, .52) for y in (-.52, .52)]
end(tex=1024, samples=16, detail=1.5, line_w=.02, rivets=0, panel=(1.1, .9, 1.3), dirt=1.4, wear=1.4,
    glow=p.glow, glow_strength=6, soot=soot, views=[(35, 16), (215, 30)], poses={'aim': [('turret', 0, .7, 0), ('barrel', -.7, 0, 0)]})
