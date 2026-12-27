# strider: the Iron Concord four-legged heavy walker. Modelled with the legs straight down; origin at the body centre.
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from units import *

p = palette('enemy')
begin('strider')
node('body')
hull = fuselage([dict(z=4.6, w=.9, h=.5, y=-.15, e=5), dict(z=3.9, w=1.6, h=.95, y=-.05, e=5), dict(z=2.5, w=2.0, h=1.2, e=5), dict(z=-2.5, w=2.0, h=1.25, y=.05, e=5),
                 dict(z=-3.9, w=1.8, h=1.1, y=.1, e=5), dict(z=-4.5, w=1.4, h=.8, y=.1, e=5)], n=24, interp=1, surf=p.main)
recolor(hull, p.dark, lambda c: c.y < -.75)
recolor(hull, p.acc, lambda c: -3.3 < c.z < -2.8 and c.y > -.75)
box(2.6, .5, 6.4, (0, -1.3, 0), bevel=.08, surf=p.dark)
for sz in (1, -1):
    box(6.0, .9, 1.3, (0, -.5, sz * 3.0), bevel=.08, surf=p.dark)
    box(6.3, .16, 1.34, (0, 0, sz * 3.0), bevel=.03, surf=p.haz)
    for sx in (1, -1):
        cyl(1.05, .7, (sx * 2.5, -.6, sz * 3.0), axis='x', segs=18, bevel=.05, surf=p.main)
        box(.9, .5, 1.6, (sx * 2.45, .35, sz * 3.0), bevel=.06, surf=p.main)
for sx in (1, -1):
    # side armour with bolted blocks, ladder, deck rail
    box(.2, 1.7, 4.2, (sx * 2.2, 0, 0), rot=(0, 0, sx * .1), bevel=.04, surf=p.main)
    for k in range(4):
        box(.1, .7, .8, (sx * 2.37, .35, -1.5 + k * 1.0), rot=(0, 0, sx * .1), bevel=.02, surf=p.mid)
        box(.3, .04, .04, (sx * 2.38, -.7 + k * .28, 1.9), bevel=0, surf=p.steel)
    pipe([(sx * 1.75, 1.25, 2.4), (sx * 1.75, 1.75, 2.4), (sx * 1.75, 1.75, -1.4), (sx * 1.75, 1.25, -1.4)], .035, segs=5, surf=p.steel)
    for z in (1.1, -.2):
        pipe([(sx * 1.75, 1.25, z), (sx * 1.75, 1.75, z)], .03, segs=5, surf=p.steel)
    # eyes, exhaust stacks, engine grilles, belly lamps
    box(.5, .16, .04, (sx * .5, .12, 4.5), rot=(.1, sx * .25, 0), bevel=0, layer='glow')
    cyl(.3, 1.5, (sx * .95, 2.1, -3.7), segs=12, surf=p.hot)
    cyl(.36, .2, (sx * .95, 2.75, -3.7), segs=12, surf=p.dark)
    grille(p, .9, 1.3, (sx * .7, 1.87, -2.6), n=7)
    cyl(.16, .06, (sx * .8, -1.57, 2.2), segs=8, layer='glow')
    box(.5, .3, .9, (sx * 1.2, 1.4, 3.0), bevel=.04, surf=p.mid)
# head and chin gun
box(1.5, .3, .06, (0, .25, 4.2), rot=(-.75, 0, 0), bevel=0, layer='glass')
box(1.9, .12, .5, (0, .52, 4.0), bevel=.03, surf=p.dark)
box(.8, .5, 1.0, (0, -.85, 3.9), bevel=.06, surf=p.mid)
for k in range(6):
    a = 2 * pi * k / 6
    cyl(.05, 1.5, (.13 * cos(a), -.9 + .13 * sin(a), 4.9), axis='z', segs=5, surf=p.gun)
cyl(.2, .12, (0, -.9, 5.3), axis='z', segs=10, surf=p.gun)
cyl(.22, .5, (0, -.9, 4.4), axis='z', segs=10, surf=p.dark)
# engine house, deck fittings
box(2.9, .75, 2.6, (0, 1.5, -2.7), bevel=.08, surf=p.main)
box(.9, .25, .9, (0, 1.95, -1.9), bevel=.03, surf=p.mid)
cyl(.4, .1, (-1.0, 1.28, 2.6), segs=12, surf=p.mid)
cyl(.4, .1, (1.0, 1.28, 1.2), segs=12, surf=p.mid)
cyl(.03, 3.0, (-1.2, 3.3, -3.0), segs=5, surf=p.steel)
cyl(.025, 2.2, (1.25, 2.9, -1.6), segs=5, surf=p.steel)
box(1.6, .9, .3, (0, .1, -4.6), bevel=.04, surf=p.dark)
slats(5, 1.4, .04, .12, (0, .1, -4.77), pitch=.16, along='y', tilt=0, surf=p.mid)
text('VII', .9, (2.42, -.35, -.8), rot=(0, pi / 2, .1), surf=p.mark)
text('VII', .9, (-2.42, -.35, .8), rot=(0, -pi / 2, -.1), surf=p.mark)

# turret and guns
TY, TZ = 1.25, .5
node('turret', (0, TY, TZ), 'body')
with frame((0, TY, TZ)):
    cyl(1.5, .2, (0, .08, 0), segs=20, surf=p.dark)
    t = fuselage([dict(z=-2.0, w=1.1, h=.4, y=.62, e=5), dict(z=-1.2, w=1.55, h=.5, y=.66, e=5), dict(z=.3, w=1.65, h=.55, y=.7, e=5),
                  dict(z=1.3, w=1.3, h=.48, y=.64, e=5), dict(z=1.85, w=.85, h=.38, y=.58, e=5)], n=20, interp=1, surf=p.main)
    recolor(t, p.acc, lambda c: -1.0 < c.z < -.55)
    cyl(.4, .25, (.7, 1.3, -.5), segs=12, surf=p.mid)
    box(.5, .12, .04, (.7, 1.34, -.1), bevel=0, layer='glass')
    box(.5, .3, .4, (-.7, 1.35, .6), bevel=.03, surf=p.mid)
    box(.36, .16, .02, (-.7, 1.37, .81), bevel=0, layer='glow')
    for sx in (1, -1):
        for k in range(3):
            box(.12, .42, .5, (sx * (1.5 - k * .17), .66, .8 + k * .38), rot=(0, sx * .5, 0), bevel=0, surf=p.mid)
        box(.5, .5, 1.4, (sx * 1.75, .75, -.9), bevel=.05, surf=p.mid)
        for i in range(2):
            for j in range(2):
                cyl(.09, .04, (sx * 1.75 - .12 + i * .24, .63 + j * .24, -.19), axis='z', segs=8, surf=p.black)
    cyl(.02, 2.0, (-1.0, 2.1, -1.6), segs=5, surf=p.steel)
BY, BZ = TY + .68, TZ + 1.6
node('barrel', (0, BY, BZ), 'turret')
with frame((0, BY, BZ)):
    box(1.9, .7, .7, (0, 0, .1), bevel=.09, surf=p.mid, taper=(.85, 1))
    for sx in (1, -1):
        cyl(.3, .5, (sx * .55, 0, .6), axis='z', segs=12, r2=.2, surf=p.dark)
        gun_barrel(p, .12, 4.6, (sx * .55, 0, .7), brake=True, sleeve=True)
    marker('muzzle', (0, 0, 5.4))


def leg(tag, hip, yaw):
    hx, hy, hz = hip
    node('hip_' + tag, hip, 'body')
    with frame(hip, rot=(0, yaw, 0)):
        cyl(.82, 1.0, (.55, 0, 0), axis='x', segs=18, bevel=.05, surf=p.steel)
        cyl(.45, .1, (1.08, 0, 0), axis='x', segs=12, surf=p.acc)
        bolts([(1.07, .64 * cos(a), .64 * sin(a)) for a in [2 * pi * k / 8 for k in range(8)]], r=.06, h=.05, normal=(1, 0, 0), surf=p.steel)
        with frame((.55, 0, 0)):
            fuselage([dict(z=-.3, w=.36, h=.46, e=4), dict(z=-4.2, w=.3, h=.4, e=4)], n=12, interp=0, axis='y', surf=p.steel)
            th = fuselage([dict(z=-.5, w=.5, h=.66, e=3.5), dict(z=-1.2, w=.6, h=.82, e=3.5), dict(z=-2.6, w=.56, h=.72, e=3.5), dict(z=-3.5, w=.44, h=.52, e=3.2)],
                          n=18, interp=1, axis='y', surf=p.main, loc=(.06, 0, .08))
            recolor(th, p.acc, lambda c: -2.75 < c.y - hy < -2.4)
            box(.05, 1.2, .7, (.66, -1.7, .08), bevel=.02, surf=p.mid)
            bolts([(.69, -1.7 + dy, .08 + dz) for dy in (-.5, .5) for dz in (-.27, .27)], r=.04, h=.03, normal=(1, 0, 0), surf=p.steel)
            pipe([(0, -.6, -.75), (0, -2.4, -.7)], .17, segs=10, surf=p.steel)
            pipe([(0, -2.4, -.7), (0, -3.9, -.55)], .085, segs=8, surf=chrome())
            pipe(fillet([(-.4, -.4, -.3), (-.5, -1.6, -.3), (-.42, -3.3, -.1), (-.4, -4.0, 0)], .4), .06, segs=6, surf=p.rub)
            cyl(.66, 1.1, (0, -4.2, 0), axis='x', segs=16, bevel=.04, surf=p.steel)
            cyl(.3, .08, (.58, -4.2, 0), axis='x', segs=10, surf=p.trim)
            box(.8, .8, .2, (0, -4.0, .66), rot=(.3, 0, 0), bevel=.05, surf=p.main, taper=(.8, 1))
    knee = (hx + .55 * cos(yaw), hy - 4.2, hz - .55 * sin(yaw))
    node('knee_' + tag, (hx, hy - 4.2, hz), 'hip_' + tag)
    with frame(hip, rot=(0, yaw, 0)):
        with frame((.55, -4.2, 0)):
            fuselage([dict(z=-.2, w=.3, h=.38, e=4), dict(z=-4.6, w=.26, h=.32, e=4)], n=12, interp=0, axis='y', surf=p.steel)
            for dx in (-.42, .42):
                box(.1, 1.4, .9, (dx, -.4, 0), bevel=.03, surf=p.dark, taper=(1, .7))
            gr = fuselage([dict(z=-.8, w=.36, h=.2, e=3), dict(z=-1.4, w=.46, h=.3, e=3), dict(z=-3.2, w=.4, h=.26, e=3), dict(z=-4.1, w=.28, h=.16, e=3)],
                          n=14, interp=1, axis='y', surf=p.main, loc=(0, 0, .3))
            recolor(gr, p.haz, lambda c: -3.75 < c.y - hy + 4.2 < -3.35)
            box(.5, 2.4, .5, (0, -2.0, -.4), bevel=.06, surf=p.mid)
            slats(4, .52, .03, .1, (0, -1.6, -.66), pitch=.18, along='y', tilt=0, surf=p.dark)
            pipe([(.3, -1.4, -.05), (.3, -3.0, -.15)], .13, segs=8, surf=p.steel)
            pipe([(.3, -3.0, -.15), (.3, -4.4, -.35)], .07, segs=8, surf=chrome())
            pipe(fillet([(-.34, -.3, -.2), (-.42, -1.5, -.4), (-.36, -3.6, -.4)], .4), .05, segs=6, surf=p.rub)
    node('foot_' + tag, (hx, hy - 8.8, hz), 'knee_' + tag)
    with frame(hip, rot=(0, yaw, 0)):
        with frame((.55, -8.8, 0)):
            sphere(.48, (0, 0, 0), segs=12, rings=8, surf=p.steel)
            cyl(.75, .28, (0, -.2, 0), segs=14, r2=.5, surf=p.dark)
            cyl(.95, .14, (0, -.33, 0), segs=14, surf=p.steel)
            for k in range(4):
                with frame((0, 0, 0), rot=(0, pi / 4 + k * pi / 2, 0)):
                    box(.6, .34, 1.3, (0, -.2, .95), bevel=.05, surf=p.main, taper=(.7, .85, 0, -.1))
                    box(.5, .24, .5, (0, -.27, 1.72), bevel=.04, surf=p.steel, taper=(.5, .5, 0, .15))
                    box(.5, .05, 1.4, (0, -.375, 1.0), bevel=0, surf=p.rub)
                    pipe([(0, .1, .35), (0, -.05, 1.0)], .05, segs=6, surf=chrome())


leg('FL', (3.2, -.6, 3.0), 0)
mirror_node('hip_FL', 'hip_FR', parent='body')
mirror_node('knee_FL', 'knee_FR', parent='hip_FR')
mirror_node('foot_FL', 'foot_FR', parent='knee_FR')
leg('RR', (-3.2, -.6, -3.0), pi)
mirror_node('hip_RR', 'hip_RL', parent='body')
mirror_node('knee_RR', 'knee_RL', parent='hip_RL')
mirror_node('foot_RR', 'foot_RL', parent='knee_RL')

stand = []
for tag, s in (('FL', 1), ('FR', -1), ('RL', 1), ('RR', -1)):
    fz = 1 if tag[0] == 'F' else -1
    stand += [('hip_' + tag, -fz * .5, 0, s * .5), ('knee_' + tag, fz * .95, 0, 0), ('foot_' + tag, -fz * .45, 0, -s * .5)]
soot = [(.95, 2.9, -3.7, .8), (-.95, 2.9, -3.7, .8), (.55, BY, BZ + 5.3, .7), (-.55, BY, BZ + 5.3, .7), (0, -.9, 5.4, .5)]
end(tex=2048, samples=16, detail=1.6, line_w=.018, rivets=.6, panel=(1.4, 1.1, 1.3), dirt=1.4, wear=1.5,
    glow=p.glow, glow_strength=6, soot=soot, views=[(35, 14), (215, 26), (90, 4), (40, 14, 2.4, (0, .6, 1.5))],
    poses={'stand': stand}, preview_size=(900, 630))
