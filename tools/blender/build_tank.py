# Main battle tanks: tank_enemy (low cast-turret wedge with reactive armour) and tank_ally (angular welded turret).
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from units import *


def build(f):
    p = palette(f)
    E = f == 'enemy'
    begin('tank_' + f)
    node('body')
    mirror(track_side(p))
    prism([(1.1, 3.72), (.45, 3.15), (.3, -3.2), (1.1, -3.72)], 2.36, rot=(0, 0, pi / 2), bevel=.03, surf=p.dark)
    hull = prism([(1.1, 3.72), (1.3, 3.68), (1.76, 1.7), (1.8, -3.3), (1.62, -3.72), (1.1, -3.72)], 3.56, rot=(0, 0, pi / 2), bevel=.04, surf=p.main)
    recolor(hull, p.dark, lambda c: c.z < -3.6)
    # side skirts in separate plates
    sk = []
    for i, z in enumerate((-2.25, -.75, .75, 2.25)):
        h = .62 if E else .36
        sk.append(box(.05, h, 1.44, (1.8, 1.12 - h / 2, z), bevel=.012, surf=p.haz if (i == 0 and E) else p.main))
    sk.append(box(.66, .04, .7, (1.48, 1.0, 3.5), rot=(-.6, 0, 0), bevel=.01, surf=p.main))
    sk.append(box(.66, .04, .6, (1.48, 1.0, -3.55), rot=(.6, 0, 0), bevel=.01, surf=p.main))
    mirror(sk)
    # glacis: reactive armour bricks or spare track links
    if E:
        for i in range(4):
            for j in range(3):
                box(.62, .1, .4, (-1.08 + .72 * i, 1.33 + j * .155, 3.3 - j * .5), rot=(.31, 0, 0), bevel=0, surf=p.mid)
    else:
        for i in range(5):
            box(.5, .07, .16, (-.9 + .45 * i, 1.5, 2.7), rot=(.31, 0, 0), bevel=0, surf=p.track)
        box(3.3, .1, .14, (0, 1.36, 3.42), bevel=.02, surf=p.trim)
    for sx in (1, -1):
        cyl(.1, .14, (sx * 1.45, 1.42, 3.5), axis='z', segs=8, surf=p.dark)
        cyl(.075, .02, (sx * 1.45, 1.42, 3.58), axis='z', segs=8, layer='glow')
        box(.12, .2, .1, (sx * .7, .9, 3.6), bevel=0, surf=p.steel)
    cyl(.34, .07, (.75, 1.8, 2.0), segs=12, surf=p.mid)
    box(.3, .08, .1, (.75, 1.84, 2.4), bevel=0, surf=p.black)
    # engine deck
    grille(p, 1.1, 1.0, (-.75, 1.81, -2.6))
    grille(p, 1.1, 1.0, (.75, 1.81, -2.6))
    cyl(.3, .06, (0, 1.82, -1.75), segs=10, surf=p.mid)
    for sx in (1, -1):
        cyl(.1, .5, (sx * 1.3, 1.45, -3.85), axis='z', segs=8, surf=p.hot)
        box(.9, .3, .45, (sx * 1.2, 1.97, -1.4), bevel=.02, surf=p.mid)
        pipe([(sx * 1.6, 1.84, 1.3), (sx * 1.62, 1.84, -.9), (sx * 1.45, 1.84, -1.0)], .03, segs=5, surf=p.steel)
    if E:
        for sx in (1, -1):
            cyl(.29, 1.25, (sx * .78, 1.52, -3.98), axis='x', segs=12, surf=p.mid)
            box(.06, .5, .12, (sx * .78, 1.5, -3.8), bevel=0, surf=p.steel)
    else:
        box(2.2, .5, .4, (0, 1.42, -3.9), bevel=.03, surf=p.mid)
        for x in (-.8, 0, .8):
            box(.05, .52, .42, (x, 1.42, -3.91), bevel=0, surf=p.steel)
    box(.5, .12, .3, (0, .75, 3.6), bevel=.02, surf=p.steel)

    # turret
    TY, TZ = 1.8, -.2
    node('turret', (0, TY, TZ), 'body')
    with frame((0, TY, TZ)):
        cyl(1.25, .12, (0, .04, 0), segs=20, surf=p.dark)
        if E:
            t = fuselage([dict(z=-1.95, w=.95, h=.26, y=.42, e=5), dict(z=-1.2, w=1.4, h=.34, y=.44, e=5), dict(z=.2, w=1.5, h=.37, y=.46, e=5),
                          dict(z=1.2, w=1.1, h=.31, y=.42, e=5), dict(z=1.75, w=.62, h=.24, y=.38, e=5)], n=18, interp=1, surf=p.main)
            recolor(t, p.acc, lambda c: -1.25 < c.z - TZ < -.85)
            for sx in (1, -1):
                for k in range(3):
                    box(.1, .3, .42, (sx * (1.33 - k * .17), .42, .85 + k * .34), rot=(0, sx * .55, 0), bevel=0, surf=p.mid)
            top = .8
        else:
            t = prism([(-1.2, -2.2), (1.2, -2.2), (1.5, -.5), (1.3, 1.0), (.55, 1.8), (-.55, 1.8), (-1.3, 1.0), (-1.5, -.5)], .74, (0, .47, 0), bevel=.05, surf=p.main)
            recolor(t, p.acc, lambda c: -1.5 < c.z - TZ < -1.1 and abs(c.x) > 1.2)
            # bustle rack
            for y in (.3, .62):
                pipe([(-1.15, y, -2.2), (-1.15, y, -2.75), (1.15, y, -2.75), (1.15, y, -2.2)], .025, segs=5, surf=p.steel)
            for x in (-1.15, -.4, .4, 1.15):
                pipe([(x, .3, -2.75), (x, .62, -2.75)], .02, segs=5, surf=p.steel)
            box(1.9, .3, .4, (0, .36, -2.45), bevel=.04, surf=paint(0x4d5a3e, rough=.8, panel=0))
            box(.5, .32, .5, (-.75, 1.0, .7), bevel=.03, surf=p.mid)
            box(.4, .2, .02, (-.75, 1.0, .96), bevel=0, layer='glass')
            top = .84
        # cupola, hatch, sight, machine gun, aerials, smoke dischargers
        cyl(.36, .2, (.6, top + .08, -.5), segs=12, surf=p.mid)
        cyl(.3, .06, (.6, top + .2, -.5), segs=12, surf=p.dark)
        box(.5, .1, .04, (.6, top + .12, -.13), bevel=0, layer='glass')
        cyl(.3, .06, (-.6, top + .02, -.6), segs=12, surf=p.mid)
        box(.1, .12, .9, (.6, top + .34, -.1), bevel=0, surf=p.gun)
        cyl(.03, .7, (.6, top + .35, .65), axis='z', segs=6, surf=p.gun)
        box(.24, .2, .3, (.82, top + .3, -.3), bevel=0, surf=p.mid)
        cyl(.012, 2.2, (-1.0, top + 1.1, -1.5), segs=5, surf=p.steel)
        cyl(.012, 1.6, (1.0, top + .8, -1.6), segs=5, surf=p.steel)
        for sx in (1, -1):
            for k in range(3):
                cyl(.06, .3, (sx * (1.5 - (0 if E else .12)), .52 + k * .0, -.3 - k * .22), rot=(-.5, sx * .9, 0), axis='z', segs=6, surf=p.dark)
        box(.34, .16, .24, (-.15, top + .08, 1.0), bevel=.02, surf=p.mid)
        box(.26, .1, .02, (-.15, top + .08, 1.13), bevel=0, layer='glow')
        text('313' if E else '24', .42, (1.53 if E else 1.47, .28, -.75 if E else -.1), rot=(0, pi / 2 + (0 if E else -.17), 0), surf=p.mark)
        text('313' if E else '24', .42, (-1.53 if E else -1.47, .28, -.15 if E else -.9), rot=(0, -pi / 2 + (0 if E else .17), 0), surf=p.mark)

    BY, BZ = TY + .44, TZ + 1.45
    node('barrel', (0, BY, BZ), 'turret')
    with frame((0, BY, BZ)):
        box(.95, .56, .6, (0, 0, .05), bevel=.08, surf=p.mid, taper=(.8, 1))
        cyl(.3, .5, (0, 0, .5), axis='z', segs=12, r2=.2, surf=p.rub if not E else p.dark)
        gun_barrel(p, .105, 4.6, (0, 0, .6), brake=E, sleeve=True)
        cyl(.035, .5, (.34, .05, .45), axis='z', segs=6, surf=p.gun)
        marker('muzzle', (0, 0, 5.25))
    soot = [(0, BY, BZ + 5.1, .7), (1.3, 1.45, -4.1, .7), (-1.3, 1.45, -4.1, .7)]
    return end(tex=1024, samples=16, detail=1.5, line_w=.02, rivets=0, panel=(1.2, .9, 1.1), dirt=1.35, wear=1.5,
               glow=p.glow, glow_strength=6, soot=soot, views=[(35, 16), (215, 30)],
               poses={'aim': [('turret', 0, .7, 0), ('barrel', -.3, 0, 0)]})


for f in factions():
    build(f)
