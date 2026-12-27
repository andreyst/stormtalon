# gunship: the Iron Concord VTOL gunship with two ducted lift fans on stub wings.
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from units import *

p = palette('enemy')
begin('gunship')
node('body')
b = fuselage([dict(z=6.0, w=.3, h=.3, y=-.5, e=2.5), dict(z=5.1, w=.8, h=.72, y=-.3, e=2.6, eb=3.5), dict(z=3.6, w=1.1, h=1.05, e=2.8, eb=4), dict(z=.5, w=1.2, h=1.15, e=3, eb=4),
              dict(z=-1.6, w=1.05, h=1.0, y=.1, e=3, eb=3.5), dict(z=-3.4, w=.5, h=.52, y=.5, e=2.5), dict(z=-6.0, w=.2, h=.26, y=.85, e=2.2)], n=20, interp=2, surf=p.main)
recolor(b, p.dark, lambda c: c.y < -.6 and c.z > -2.6)
recolor(b, p.acc, lambda c: -4.3 < c.z < -3.9)
recolor(b, p.dark, lambda c: c.z > 5.55)
# stepped tandem cockpits
sphere(1.0, (0, .3, 4.45), scale=(.52, .55, .95), segs=14, rings=8, layer='glass')
sphere(1.0, (0, .78, 3.1), scale=(.6, .58, 1.05), segs=14, rings=8, layer='glass')
box(1.2, .1, .1, (0, .8, 3.85), bevel=0, surf=p.main)
box(.06, .06, 2.6, (0, 1.33, 3.3), bevel=0, surf=p.main, rot=(.2, 0, 0))
# chin turret
sphere(.42, (0, -1.1, 4.7), segs=12, rings=8, surf=p.dark)
box(.3, .26, .9, (0, -1.25, 5.1), bevel=.03, surf=p.mid)
for k in range(3):
    a = 2 * pi * k / 3
    cyl(.04, 1.3, (.07 * cos(a), -1.25 + .07 * sin(a), 5.9), axis='z', segs=5, surf=p.gun)
cyl(.11, .1, (0, -1.25, 6.5), axis='z', segs=8, surf=p.gun)
marker('muzzle', (0, -1.25, 6.6))
box(.34, .2, .3, (0, -.55, 5.75), bevel=.03, surf=p.mid)
box(.24, .1, .02, (0, -.55, 5.91), bevel=0, layer='glow')
# engines on the shoulders
for sx in (1, -1):
    e = fuselage([dict(z=1.9, w=.42, h=.42, e=3), dict(z=1.0, w=.5, h=.5, e=3), dict(z=-1.6, w=.46, h=.46, e=2.6), dict(z=-2.5, w=.36, h=.36, e=2.2)], n=14, interp=1, surf=p.main,
                 loc=(sx * .95, 1.2, 0))
    cut(e, box(.62, .62, .5, (sx * .95, 1.2, 2.0), bevel=0, surf=p.black))
    revolve([(.36, .1), (.38, 0), (.32, -.5), (.27, -.5), (.3, 0), (.15, .1), (0, .1)], loc=(sx * .95, 1.2, -2.5), axis='z', segs=12, surf=p.hot)
    cyl(.15, .02, (sx * .95, 1.2, -2.44), axis='z', segs=10, layer='glow')
    box(.9, .07, .14, (sx * .95, 1.52, 1.85), bevel=0, surf=p.haz)
    # tail fins, skids, door, rocket pods
    fin = wing([(0, -4.6, -6.1, 0, .12), (1.7, -5.6, -6.5, 0, .05)], m=5, surf=p.tmain, loc=(sx * .12, .95, 0), rot=(0, 0, radians(90 - sx * 38) if sx > 0 else radians(90 + 38)))
    recolor(fin, p.tacc, lambda c: c.y > 2.0)
    box(.05, 1.3, 1.4, (sx * 1.2, -.05, .3), bevel=.02, surf=p.mid)
    box(.02, .4, .5, (sx * 1.215, .3, .3), bevel=0, layer='glass')
    pipe([(sx * .9, -1.5, 3.0), (sx * .9, -1.62, 2.4), (sx * .9, -1.62, -1.2), (sx * .9, -1.45, -1.8)], .06, segs=6, surf=p.steel)
    for z in (2.0, -.6):
        pipe([(sx * .9, -1.6, z), (sx * .75, -1.05, z)], .05, segs=6, surf=p.steel)
    cyl(.34, 1.9, (sx * 1.85, -.35, .7), axis='z', segs=12, surf=p.mid)
    cyl(.345, .2, (sx * 1.85, -.35, 1.4), axis='z', segs=12, surf=p.acc, caps=False)
    for k in range(6):
        a = 2 * pi * k / 6
        cyl(.07, .03, (sx * 1.85 + .2 * cos(a), -.35 + .2 * sin(a), 1.66), axis='z', segs=6, surf=p.black)
    box(.1, .3, .7, (sx * 1.85, .02, .6), bevel=0, surf=p.mid)
    box(.02, .06, .5, (sx * 1.19, .5, -1.6), bevel=0, layer='glow')
box(.04, .5, .7, (0, 0, -5.6), bevel=0, surf=p.mid, taper=(1, .5, 0, -.2), rot=(pi, 0, 0))
cyl(.012, 1.2, (0, 1.8, -1.0), segs=5, surf=p.steel)
text('41', .6, (1.24, -.35, -1.2), rot=(0, pi / 2, 0), surf=p.mark)
text('41', .6, (-1.24, -.35, -.55), rot=(0, -pi / 2, 0), surf=p.mark)
# stub wings and lift-fan ducts
FX, FY, FZ = 4.3, .35, .3
parts = []
w = wing([(1.0, 1.9, -1.3, .3, .5), (2.6, 1.5, -.9, .35, .4)], m=6, surf=p.main)
recolor(w, p.mid, lambda c: c.y < .3)
parts.append(w)
parts.append(revolve([(1.56, -.42), (1.8, -.36), (1.87, .05), (1.78, .42), (1.6, .46), (1.56, -.42)], loc=(FX, FY, FZ), axis='y', segs=24, surf=p.main))
parts.append(cyl(1.885, .14, (FX, FY + .3, FZ), segs=24, surf=p.haz, caps=False))
parts.append(cyl(.42, .5, (FX, FY - .12, FZ), segs=12, r2=.36, surf=p.dark))
for k in range(3):
    parts.append(box(3.2, .1, .16, (FX, FY - .2, FZ), rot=(0, k * pi / 3 + .3, 0), bevel=0, surf=p.mid))
parts.append(box(.5, .3, 1.0, (FX + 1.95, FY, FZ), bevel=.05, surf=p.mid))
parts.append(sphere(.06, (FX + 2.22, FY, FZ + .3), segs=6, rings=4, layer='glow'))
mirror(parts)

node('rotor_L', (FX, FY + .22, FZ), 'body')
with frame((FX, FY + .22, FZ)):
    cyl(.3, .22, (0, 0, 0), segs=12, surf=p.steel)
    revolve([(.26, .1), (.16, .26), (0, .32)], axis='y', segs=10, surf=p.acc)
    for k in range(5):
        with frame((0, 0, 0), rot=(0, 2 * pi * k / 5, 0)):
            box(.3, .03, 1.25, (0, 0, .9), rot=(0, 0, .35), bevel=0, surf=p.tdark, taper=(1, 1))
            box(.3, .032, .12, (0, 0, 1.45), rot=(0, 0, .35), bevel=0, surf=p.trim)
mirror_node('rotor_L', 'rotor_R')
soot = [(.95, 1.2, -2.9, .8), (-.95, 1.2, -2.9, .8), (0, -1.25, 6.5, .4)]
end(tex=1024, samples=16, detail=1.7, line_w=.024, rivets=0, panel=(1.3, 1.2, 1.4), dirt=1.3, wear=1.4,
    glow=p.glow, glow_strength=6, soot=soot, views=[(35, 16), (215, 28), (0, 80), (90, 5)], ground=-3.5)
