# warden: the Iron Concord's own battle engine. Same rig as the Talon (hull, wing_L/R, hip/knee/foot L/R,
# markers muzzle_L/R/C, rack_L/R, engine_L/R, jet_L/R; thigh 3.2 m, shin 3.4 m, sole 0.55 m), modelled in jet
# pose. Its own machine: faceted slab armour, slit visor, twin chin cannon, single fin, two-toed feet.
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib2 import *

p = palette('enemy')
ARM = paint(0x3b4047, rough=.55)
ARM2 = paint(0x292c32, rough=.6)
DARK = paint(0x17191d, rough=.62)
RED = paint(0xa81f17, rough=.5)
TARM = paint(0x3b4047, rough=.55, wear=.25)
TARM2 = paint(0x292c32, rough=.6, wear=.25)
TRED = paint(0xa81f17, rough=.5, wear=.25)
mech = steel(.13, .5, wear=.6)
gun = steel(.07, .42, wear=.5)
hot = steel(.2, .36, wear=.2)
MARK = decal(0xc9c4b4)


def lerp_table(T, z):
    for a, b in zip(T, T[1:]):
        if b[0] <= z <= a[0]:
            t = (z - a[0]) / (b[0] - a[0])
            return [a[i] + (b[i] - a[i]) * t for i in range(len(a))]
    return list(T[-1])


def yring(y, wx, wz, cz=0.0, ch=.6):
    """Chamfered rectangle in the XZ plane at height y (for limb armour lofted along Y)."""
    return [(wx, y, cz + wz * ch), (wx * ch, y, cz + wz), (-wx * ch, y, cz + wz), (-wx, y, cz + wz * ch),
            (-wx, y, cz - wz * ch), (-wx * ch, y, cz - wz), (wx * ch, y, cz - wz), (wx, y, cz - wz * ch)]


begin('warden')
node('hull')

# ---- hull: faceted slab-sided wedge ----
HS = [(5.3, .10, .22, .14, -.08, -.16, -.34, -.44), (4.4, .32, .72, .48, .22, .04, -.46, -.72), (3.0, .55, 1.08, .78, .62, .24, -.56, -.92),
      (1.6, .72, 1.38, 1.0, .78, .34, -.6, -1.0), (-.5, .82, 1.48, 1.05, .82, .4, -.6, -1.02), (-2.6, .78, 1.44, 1.0, .8, .4, -.56, -.96),
      (-3.8, .62, 1.24, .8, .7, .34, -.42, -.76), (-4.5, .46, 1.0, .6, .58, .3, -.3, -.56)]


def hring(z):
    _, wt, wm, wb, yt, ys, yl, yb = lerp_table(HS, z)
    return [(wt, yt, z), (wm, ys, z), (wm, yl, z), (wb, yb, z), (-wb, yb, z), (-wm, yl, z), (-wm, ys, z), (-wt, yt, z)]


zs = sorted({s[0] for s in HS} | {4.75, 3.7, 2.3, .6, -1.5, -2.2, -2.75, -3.2}, reverse=True)
body = loft([hring(z) for z in zs], surf=ARM)
recolor(body, ARM2, lambda c: c.y < -.7)
recolor(body, RED, lambda c: -2.75 < c.z < -2.2 and c.y > -.2)
recolor(body, DARK, lambda c: c.z > 4.75)
wm = lambda z: lerp_table(HS, z)[2]

# dorsal spine with vents
box(.72, .26, 4.4, (0, .93, -1.5), bevel=.05, surf=ARM2)
for z in (-.4, -1.5, -2.6):
    box(.5, .03, .7, (0, 1.07, z), bevel=0, surf=black)
    slats(5, .46, .02, .09, (0, 1.09, z), pitch=.13, along='z', tilt=.6, surf=DARK)
bolts([(sx * .3, 1.06, z) for sx in (1, -1) for z in (-3.5, -2.05, -.95, .5)], r=.03, h=.02)

# armoured cockpit: slab canopy with slit windows and a red visor
CK = [(4.05, .34, .30, .42, .2), (3.2, .58, .58, 1.2, .36), (1.9, .66, .74, 1.4, .42), (.7, .56, .78, 1.1, .34)]
ck = loft([[(w, y0, z), (wt, yt, z), (-wt, yt, z), (-w, y0, z), (-w * .9, y0 - .3, z), (w * .9, y0 - .3, z)] for z, w, y0, yt, wt in CK], surf=ARM)
recolor(ck, ARM2, lambda c: c.y > 1.25)
box(.6, .05, .82, (0, .86, 3.6), rot=(.755, 0, 0), bevel=0, layer='glass')
box(.06, .05, 1.2, (0, .88, 3.6), rot=(.755, 0, 0), bevel=0, surf=ARM2)
for sx in (1, -1):
    box(.05, .26, 1.0, (sx * .575, 1.05, 2.55), rot=(0, sx * .06, sx * .36), bevel=0, layer='glass')
    box(.07, .36, .08, (sx * .58, 1.03, 2.0), rot=(0, 0, sx * .36), bevel=0, surf=ARM2)
    box(.05, .07, .5, (sx * .46, .47, 3.72), rot=(.32, sx * .27, 0), bevel=0, layer='glow')
    # smoke dischargers
    for k in range(3):
        cyl(.07, .32, (sx * (.72 + k * .16), 1.02 - k * .09, .78), rot=(-.6, sx * .3, 0), axis='z', segs=8, surf=gun)
box(.42, .06, .05, (0, .48, 4.02), rot=(.5, 0, 0), bevel=0, layer='glow')
box(.9, .1, .5, (0, .42, 4.3), rot=(.32, 0, 0), bevel=.03, surf=ARM2)
box(.5, .34, .4, (0, 1.26, .55), bevel=.04, surf=ARM2)
cyl(.02, 1.9, (.2, 2.2, .5), segs=5, surf=steel(.3))
cyl(.016, 1.3, (-.2, 1.9, .5), segs=5, surf=steel(.3))

# intakes on the shoulders
for sx in (1, -1):
    box(.54, .44, 1.6, (sx * 1.1, .64, .5), rot=(0, 0, -sx * .2), bevel=.05, surf=ARM, taper=(.9, .7, 0, .3))
    box(.42, .32, .06, (sx * 1.1, .64, 1.31), rot=(0, 0, -sx * .2), bevel=0, surf=black)
    slats(4, .4, .02, .1, (sx * 1.1, .64, 1.35), pitch=.085, along='y', tilt=.9, surf=DARK)
    box(.58, .07, .12, (sx * 1.14, .88, 1.3), rot=(0, 0, -sx * .2), bevel=0, surf=TRED)

# sensor ball and chin plate
sphere(.2, (0, -.55, 4.55), segs=14, rings=8, layer='glass')
cyl(.24, .14, (0, -.44, 4.55), segs=14, surf=DARK)
sphere(.07, (0, -.6, 4.74), segs=8, rings=5, layer='glow')

# twin chin cannon and its ammunition drum
box(.86, .56, 2.3, (0, -1.04, 1.4), bevel=.07, surf=ARM2, taper=(.8, .9))
box(.9, .2, .5, (0, -1.0, 2.3), bevel=.03, surf=p.haz)
for dx in (-.21, .21):
    gun_barrel(p, .115, 1.95, (dx, -1.04, 1.65), brake=True, sleeve=True, segs=14, surf=gun)
box(.62, .12, .3, (0, -1.04, 2.95), bevel=.02, surf=mech)
cyl(.42, .7, (0, -1.18, .0), axis='x', segs=16, bevel=.03, surf=mech)
pipe(fillet([(.3, -1.0, .1), (.5, -.9, .6), (.42, -.95, 1.0)], .2), .07, segs=6, surf=rubber())
marker('muzzle_C', (0, -1.04, 3.62))

# cheek cannon pods
for sx in (1, -1):
    pod = box(.5, .5, 2.6, (sx * 1.66, -.4, 1.9), bevel=.07, surf=ARM2, taper=(.85, .85))
    box(.54, .12, .5, (sx * 1.66, -.4, 2.5), bevel=.02, surf=TRED)
    gun_barrel(p, .1, 1.0, (sx * 1.66, -.45, 2.95), brake=True, sleeve=False, segs=14, surf=gun)
    box(.3, .26, .5, (sx * 1.38, -.4, 1.2), bevel=.03, surf=mech)
    bolts([(sx * 1.92, -.4 + dy, 1.9 + dz) for dy in (-.17, .17) for dz in (-1.0, 0, 1.0)], r=.025, h=.02, normal=(sx, 0, 0))
    marker('muzzle_L' if sx > 0 else 'muzzle_R', (sx * 1.66, -.45, 3.97))

# engines: two box nozzles with vectoring plates
for sx in (1, -1):
    ex, ey = sx * .6, .1
    box(.98, .86, 1.2, (ex, ey, -4.5), bevel=.07, surf=ARM2)
    box(.9, .78, .7, (ex, ey, -5.0), bevel=.05, surf=hot)
    box(.7, .56, .04, (ex, ey, -5.37), bevel=0, layer='glow')
    for dy, a in ((.42, -.18), (-.42, .18)):
        box(.86, .05, .62, (ex, ey + dy, -5.5), rot=(a, 0, 0), bevel=0, surf=steel(.12, .5))
    for dx, a in ((.47, .16), (-.47, -.16)):
        box(.05, .7, .5, (ex + dx, ey, -5.45), rot=(0, a, 0), bevel=0, surf=steel(.12, .5))
    marker('engine_L' if sx > 0 else 'engine_R', (ex, ey, -5.6), (0, 0, -1))
box(.3, .7, 1.3, (0, .1, -4.75), bevel=.05, surf=DARK)

# single fin, tailplanes, ventral strakes
extrude([(-1.7, .9), (-4.55, .62), (-4.9, 2.35), (-3.6, 2.35)], -.075, .075, 'x', surf=TARM)
extrude([(-3.6, 2.35), (-4.9, 2.35), (-5.02, 2.95), (-4.1, 2.95)], -.075, .075, 'x', surf=TRED)
box(.2, .16, 1.5, (0, .98, -3.2), bevel=.03, surf=ARM2)
text('IX', .6, (.082, 1.65, -3.95), rot=(0, pi / 2, 0), surf=MARK)
text('IX', .6, (-.082, 1.65, -3.95), rot=(0, -pi / 2, 0), surf=MARK)
sphere(.05, (0, 3.0, -4.6), segs=6, rings=4, layer='glow')
for sx in (1, -1):
    prism([(sx * .95, -3.3), (sx * 2.75, -4.35), (sx * 2.75, -5.0), (sx * .95, -4.8)], .1, (0, .22, 0), bevel=.02, surf=TARM)
    prism([(sx * 2.3, -4.1), (sx * 2.75, -4.35), (sx * 2.75, -5.0), (sx * 2.3, -4.94)], .11, (0, .22, 0), bevel=0, surf=TRED)
    box(.05, .42, .9, (sx * .62, -.95, -3.7), rot=(0, 0, sx * .25), bevel=.01, surf=TARM2, taper=(1, .5, 0, -.2))

# hip crossbar and collars, belly armour
cyl(.42, 3.1, (0, -.35, -.9), axis='x', segs=16, surf=mech)
for sx in (1, -1):
    cyl(.64, .3, (sx * 1.34, -.35, -.9), axis='x', segs=18, bevel=.03, surf=DARK)
    box(.12, .9, 1.9, (sx * 1.5, .0, -.9), bevel=.03, surf=ARM2)
    bolts([(sx * 1.57, dy, -.9 + dz) for dy in (-.35, .35) for dz in (-.8, .8)], r=.03, h=.02, normal=(sx, 0, 0))
    box(.05, .22, 1.2, (sx * 1.49, .1, -2.0), bevel=0, surf=p.haz)
box(1.76, .12, 2.9, (0, -1.04, -2.3), bevel=.04, surf=ARM2)
box(1.1, .1, 1.0, (0, -1.1, -2.0), bevel=.03, surf=DARK)
bolts([(sx * .8, -1.11, z) for sx in (1, -1) for z in (-3.6, -2.7, -1.8, -1.0)], r=.03, h=.02, normal=(0, -1, 0))

# missile boxes on the back
def rack(sx):
    with frame((sx * .84, 1.02, -1.95), rot=(-.32, 0, 0)):
        box(.66, .42, 1.4, (0, 0, 0), bevel=.04, surf=DARK)
        box(.7, .46, .12, (0, 0, .62), bevel=.02, surf=TRED)
        for dx in (-.2, 0, .2):
            for dy in (-.1, .1):
                cyl(.075, .04, (dx, dy, .705), axis='z', segs=10, surf=black)
        marker('rack_L' if sx > 0 else 'rack_R', (0, 0, .75), (0, 0, 1))
rack(1)
rack(-1)

# stencils
text('03', .62, (1.468, -.1, -1.75), rot=(0, pi / 2, 0), surf=MARK)
text('03', .62, (-1.468, -.1, -1.75), rot=(0, -pi / 2, 0), surf=MARK)

# ---- wings: cropped, cranked slabs with tip rocket pods ----
node('wing_L', (1.15, .35, -.3), 'hull')
WS = [(1.15, 1.25, -2.5, .35, .36), (3.4, .35, -2.6, .36, .24), (6.3, -1.15, -2.45, .38, .10)]


def wsec(x):
    for a, b in zip(WS, WS[1:]):
        if a[0] <= x <= b[0]:
            t = (x - a[0]) / (b[0] - a[0])
            return tuple(a[k] + (b[k] - a[k]) * t for k in range(5))


cy_ = lambda c: .35 + (c.x - 1.15) * .006
wg = wing([wsec(x) for x in (1.15, 1.75, 3.4, 4.5, 5.1, 5.7, 6.3)], m=6, surf=TARM)
recolor(wg, TARM2, lambda c: c.y < cy_(c) - .004)
recolor(wg, TRED, lambda c: 4.5 < c.x < 5.1 and c.y >= cy_(c) - .004)
recolor(wg, TARM2, lambda c: c.x < 1.75 and c.y >= cy_(c) - .004)
cyl(.22, 3.5, (1.15, .35, -.6), axis='z', segs=16, bevel=.02, surf=mech)
box(.7, .1, 2.6, (1.72, .5, -.7), bevel=.02, surf=TARM2)
bolts([(1.72 + dx, .56, -.7 + dz) for dx in (-.25, .25) for dz in (-1.1, 0, 1.1)], r=.03, h=.02)
box(.5, .03, .22, (2.6, .49, -.3), rot=(0, .35, 0), bevel=0, surf=p.haz)
# tip pod
revolve([(0, 1.15), (.2, 1.05), (.3, .82), (.3, -1.1), (.26, -1.22), (0, -1.22)], loc=(6.42, .38, -1.8), axis='z', segs=16, surf=DARK)
cyl(.305, .2, (6.42, .38, -1.2), axis='z', segs=16, surf=TRED, caps=False)
for k in range(6):
    a = k * pi / 3
    cyl(.07, .03, (6.42 + .17 * cos(a), .38 + .17 * sin(a), -.86), rot=(-.33 * sin(a), .33 * cos(a), 0), axis='z', segs=8, surf=black)
sphere(.055, (6.42, .38, -3.05), segs=8, rings=5, layer='glow')


def bomb(x, y, z):
    revolve([(0, 1.0), (.07, .9), (.14, .6), (.15, .2), (.15, -.8), (.1, -.95), (0, -.95)], loc=(x, y, z), axis='z', segs=14, surf=paint(0x4a4f45, rough=.5, panel=0))
    cyl(.153, .12, (x, y, z + .45), axis='z', segs=14, surf=TRED, caps=False)
    for a in (0, pi / 2):
        box(.46, .012, .3, (x, y, z - .78), rot=(0, 0, a + pi / 4), bevel=0, surf=TARM2)


for x, z0 in ((2.55, -.7), (3.95, -1.25)):
    yw = wsec(x)[3] - wsec(x)[4] * .42
    box(.12, .3, 1.0, (x, yw - .12, z0), bevel=.02, surf=TARM2)
    box(.09, .06, 1.5, (x, yw - .29, z0), bevel=.012, surf=DARK)
    bomb(x, yw - .47, z0 + .05)
mirror_node('wing_L', 'wing_R')

# ---- legs ----
HX, HY, HZ = 1.75, -.35, -.9
node('hip_L', (HX, HY, HZ), 'hull')
with frame((HX, HY, HZ)):
    cyl(.56, .8, (0, 0, 0), axis='x', segs=18, bevel=.03, surf=mech)
    bolts([(.41, .4 * cos(a), .4 * sin(a)) for a in [2 * pi * k / 8 for k in range(8)]], r=.04, h=.03, normal=(1, 0, 0))
    cyl(.24, .06, (.42, 0, 0), axis='x', segs=14, surf=RED)
    # pauldron over the joint
    box(.26, .95, 1.5, (.56, .2, 0), bevel=.05, surf=ARM, taper=(1, .7))
    box(.28, .16, 1.3, (.57, -.1, 0), bevel=.02, surf=TRED)
    box(.9, .22, 1.3, (.12, .66, 0), rot=(0, 0, -.25), bevel=.05, surf=ARM)
    # thigh: core and slab armour
    box(.46, 2.9, .56, (0, -1.65, 0), bevel=.04, surf=mech)
    th = loft([yring(-.45, .46, .62, .05), yring(-1.5, .5, .66, .05), yring(-1.62, .5, .66, .05), yring(-1.95, .47, .62, .05), yring(-2.4, .44, .56, .05),
               yring(-2.85, .36, .44, .05)], surf=ARM)
    recolor(th, RED, lambda c: -1.95 < c.y - HY < -1.62)
    recolor(th, ARM2, lambda c: c.z - HZ < -.35)
    box(.06, .9, .72, (.52, -1.0, .05), bevel=.015, surf=ARM2)
    bolts([(.555, -1.0 + dy, .05 + dz) for dy in (-.38, .38) for dz in (-.28, .28)], r=.028, h=.02, normal=(1, 0, 0))
    box(.02, .5, .16, (.556, -1.0, .05), bevel=0, surf=TRED)
    # knee guard, rear ram, hoses
    box(.74, .7, .16, (0, -3.0, .54), rot=(.3, 0, 0), bevel=.04, surf=ARM, taper=(.8, 1))
    box(.5, .1, .18, (0, -2.78, .56), rot=(.3, 0, 0), bevel=0, surf=p.haz)
    pipe([(0, -.5, -.7), (0, -1.9, -.62)], .15, segs=14, surf=mech)
    pipe([(0, -1.9, -.62), (0, -3.0, -.42)], .07, segs=14, surf=chrome())
    cyl(.12, .34, (0, -.5, -.7), axis='x', segs=14, surf=mech)
    pipe(fillet([(-.32, -.3, -.3), (-.44, -1.2, -.25), (-.36, -2.6, -.1), (-.3, -3.0, 0)], .3), .05, segs=6, surf=rubber())
    pipe(fillet([(-.24, -.3, -.44), (-.34, -1.3, -.42), (-.26, -2.7, -.22)], .3), .035, segs=6, surf=rubber())
    cyl(.5, .9, (0, -3.2, 0), axis='x', segs=18, bevel=.03, surf=mech)
    bolts([(.46, -3.2 + .34 * cos(a), .34 * sin(a)) for a in [2 * pi * k / 6 for k in range(6)]], r=.04, h=.03, normal=(1, 0, 0))
    cyl(.2, .05, (.46, -3.2, 0), axis='x', segs=14, surf=RED)

KY = HY - 3.2
node('knee_L', (HX, KY, HZ), 'hip_L')
with frame((HX, KY, HZ)):
    box(.4, 3.1, .44, (0, -1.7, 0), bevel=.04, surf=mech)
    for dx in (-.33, .33):
        box(.09, 1.1, .7, (dx, -.35, 0), bevel=.025, surf=DARK, taper=(1, .7))
    gr = loft([yring(-.5, .3, .16, .3), yring(-.95, .46, .26, .26), yring(-2.3, .42, .24, .24), yring(-2.42, .42, .24, .24), yring(-2.7, .38, .2, .22),
               yring(-3.05, .3, .14, .2)], surf=ARM)
    recolor(gr, RED, lambda c: -2.7 < c.y - KY < -2.42)
    box(.14, 1.5, .1, (0, -1.6, .5), bevel=.02, surf=ARM2)
    # calf thruster: box housing, round nozzle pointing down the leg
    loft([yring(-.75, .14, .1, -.56), yring(-1.1, .34, .3, -.58), yring(-2.7, .34, .3, -.58), yring(-2.95, .27, .25, -.58)], surf=ARM2)
    revolve([(.25, .05), (.26, 0), (.35, -.42), (.31, -.42), (.2, -.03), (0, -.03)], loc=(0, -2.92, -.58), axis='y', segs=16, surf=hot)
    cyl(.19, .02, (0, -2.97, -.58), axis='y', segs=14, layer='glow')
    box(.38, .5, .03, (0, -1.7, -.885), bevel=0, surf=black)
    slats(4, .4, .02, .08, (0, -1.7, -.9), pitch=.13, along='y', tilt=.5, surf=DARK)
    box(.42, .1, .1, (0, -1.25, -.86), bevel=0, surf=TRED)
    marker('jet_L', (0, -3.34, -.58), (0, -1, 0))
    pipe([(.22, -1.2, -.02), (.22, -2.25, -.1)], .1, segs=14, surf=mech)
    pipe([(.22, -2.2, -.1), (.22, -3.3, -.3)], .055, segs=14, surf=chrome())
    pipe(fillet([(-.26, -.2, -.15), (-.32, -1.0, -.25), (-.28, -2.4, -.3)], .3), .035, segs=6, surf=rubber())

AY = KY - 3.4
node('foot_L', (HX, AY, HZ), 'knee_L')
with frame((HX, AY, HZ)):
    cyl(.32, .7, (0, 0, 0), axis='x', segs=16, bevel=.025, surf=mech)
    box(.96, .4, 1.1, (0, -.28, .05), bevel=.05, surf=ARM2, taper=(.8, .8))
    box(1.0, .1, .3, (0, -.12, .5), bevel=.02, surf=p.haz)
    for a, dx in ((.26, .3), (-.26, -.3)):
        with frame((dx, -.36, .4), rot=(0, a, 0)):
            box(.44, .36, 1.3, (0, 0, .6), bevel=.045, surf=ARM, taper=(.75, .9, 0, .05))
            box(.38, .22, .52, (0, -.05, 1.36), bevel=.03, surf=mech, taper=(.5, .5, 0, .2))
            box(.38, .05, 1.34, (0, -.165, .66), bevel=.01, surf=rubber())
            pipe([(0, .25, .08), (0, .14, .85)], .045, segs=6, surf=chrome())
    with frame((0, -.36, -.3), rot=(0, pi, 0)):
        box(.42, .32, .86, (0, 0, .4), bevel=.04, surf=ARM, taper=(.7, .9, 0, .04))
        box(.3, .2, .34, (0, -.05, .88), bevel=.03, surf=mech, taper=(.5, .5, 0, .1))
        box(.34, .05, .9, (0, -.165, .44), bevel=.01, surf=rubber())
mirror_node('hip_L', 'hip_R')
mirror_node('knee_L', 'knee_R')
mirror_node('foot_L', 'foot_R')
marker('jet_R', (-HX, KY - 3.34, HZ - .58), (0, -1, 0), parent='knee_R')

walker = [('wing_L', 0, -.35, 1.2), ('wing_R', 0, .35, -1.2),
          ('hip_L', -.75, 0, 0), ('hip_R', -.75, 0, 0), ('knee_L', 1.3, 0, 0), ('knee_R', 1.3, 0, 0),
          ('foot_L', -.55, 0, 0), ('foot_R', -.55, 0, 0)]
jet = [('hip_L', 1.45, 0, 0), ('hip_R', 1.45, 0, 0), ('knee_L', .12, 0, 0), ('knee_R', .12, 0, 0), ('foot_L', 1.57, 0, 0), ('foot_R', 1.57, 0, 0)]
soot = [(1.66, -.45, 3.85, .5), (-1.66, -.45, 3.85, .5), (.21, -1.04, 3.55, .45), (-.21, -1.04, 3.55, .45), (.6, .1, -5.4, .9), (-.6, .1, -5.4, .9),
        (HX, KY - 3.25, HZ - .58, .6), (-HX, KY - 3.25, HZ - .58, .6)]
end(tex=2048, samples=24, sharp=28, dirt=1.35, wear=1.5, glow=p.glow, glow_strength=6.0, poses={'walker': walker, 'jet': jet}, soot=soot,
    panel=(1.0, 1.4, .85), line_w=.01, rivets=.8, preview_size=(900, 630),
    views=[(35, 16), (215, 28), (90, 4), (0, 78), (40, 12, 2.6, (1.0, 0, 2.6)), (110, 8, 2.2, (1.75, -3.6, -.9)),
           (205, 22, 2.6, (0, .2, -4.0)), (150, 30, 2.4, (3.5, .4, -1.0))], ao_dist=1.2)
