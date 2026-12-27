# The player's Talon: a transforming battle engine, modelled in jet pose (wings spread, legs down).
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *

WHITE, ORANGE, SLATE, MID = 0xe9e6dc, 0xf2620f, 0x27303a, 0x7d8792
white = paint(WHITE, rough=0.42)
orange = paint(ORANGE, rough=0.45)
slate = paint(SLATE, rough=0.55)
mid = paint(MID, rough=0.5)
mech = steel(0.15, 0.5, wear=0.6)
gun = steel(0.08, 0.42, wear=0.5)
hot = steel(0.2, 0.36, wear=0.2)
black = paint(0x060606, rough=0.7, wear=0.0, panel=0.0)

begin('talon')
node('hull')

# ---- fuselage ----
st = [dict(z=5.10, w=.09, h=.07, y=-.20, e=2.0), dict(z=4.72, w=.29, h=.21, y=-.18, e=2.2),
      dict(z=4.0, w=.62, h=.42, y=-.12, e=2.4, eb=2.8), dict(z=3.1, w=.92, h=.62, y=-.04, e=2.6, eb=3.2),
      dict(z=2.0, w=1.12, h=.76, e=2.8, eb=3.6), dict(z=.8, w=1.25, h=.84, e=3.0, eb=4.0),
      dict(z=-.8, w=1.30, h=.86, e=3.2, eb=4.0), dict(z=-2.2, w=1.26, h=.84, e=3.2, eb=4.0),
      dict(z=-3.3, w=1.12, h=.76, y=.03, e=3.0, eb=3.6), dict(z=-4.0, w=.98, h=.66, y=.06, e=2.8),
      dict(z=-4.35, w=.9, h=.6, y=.08, e=2.8)]
body = fuselage(st, n=28, interp=2, surf=white)
recolor(body, mid, lambda c: c.y < -0.4 and c.z < 3.9)
recolor(body, paint(SLATE, rough=0.5, panel=0.0), lambda c: c.z > 4.38)
recolor(body, orange, lambda c: -2.8 < c.z < -2.3 and c.y > -0.4)
recolor(body, slate, lambda c: 3.1 < c.z < 4.38 and abs(c.x) < 0.33 and c.y > 0.1)

# canopy and its frames
sphere(1.0, (0, .56, 2.15), scale=(.58, .62, 1.75), segs=20, rings=12, layer='glass')
for z, f in ((3.05, .857), (1.55, .94)):
    torus(1.0, .035, (0, .56, z), axis='z', segs=24, tsegs=6, scale=(.58 * f + .015, .62 * f + .015, 1), surf=white)
box(.05, .05, 1.5, (0, 1.19, 2.3), bevel=.012, surf=white, rot=(0.02, 0, 0))
fuselage([dict(z=1.3, w=.5, h=.42, y=.62, e=2.2), dict(z=.2, w=.46, h=.3, y=.72), dict(z=-1.2, w=.3, h=.18, y=.8),
          dict(z=-3.6, w=.2, h=.14, y=.8), dict(z=-4.15, w=.08, h=.06, y=.78)], n=16, interp=1, surf=white)
# coaming in front of the canopy
box(.9, .1, .5, (0, .5, 3.75), bevel=.03, surf=slate, rot=(0.2, 0, 0))

# dorsal intakes
def intake():
    b = fuselage([dict(z=1.15, w=.27, h=.2, x=.84, y=.8, e=4), dict(z=.2, w=.3, h=.22, x=.84, y=.8, e=4),
                  dict(z=-1.6, w=.26, h=.16, x=.8, y=.8, e=3), dict(z=-2.6, w=.1, h=.05, x=.74, y=.8, e=2.5)], n=16, interp=1, surf=white)
    c = box(.42, .3, .9, (.84, .8, 1.12), bevel=0, surf=black)
    cut(b, c)
    recolor(b, orange, lambda c: c.z > 1.05 and abs(c.x - .84) > 0.2)
    sp = box(.03, .34, .5, (.555, .8, 1.0), bevel=.01, surf=mid)
    return [b, sp]
mirror(intake())

# leading-edge extensions
lex = prism([(0.55, 4.1), (1.5, 1.78), (1.5, 1.5), (0.9, 1.5)], .09, (0, .33, 0), bevel=.025, surf=white)
mirror(lex)

# cheek gun pods
def gunpod():
    out = [fuselage([dict(z=.55, w=.1, h=.1, e=3), dict(z=.95, w=.3, h=.3, e=4), dict(z=2.9, w=.3, h=.3, e=4),
                     dict(z=3.12, w=.22, h=.24, e=3)], n=16, interp=1, surf=white, loc=(1.5, -.45, 0))]
    for dy in (.11, -.11):
        out.append(revolve([(0.085, 0), (0.085, .35), (0.06, .36), (0.06, .62), (0.075, .63), (0.075, .76), (0.045, .76), (0.045, .6)],
                           loc=(1.5, -.45 + dy, 2.85), axis='z', segs=10, surf=gun))
    out.append(box(.5, .26, 1.3, (1.2, -.38, 1.7), bevel=.04, surf=white))
    out.append(box(.34, .04, .8, (1.5, -.145, 1.95), bevel=.012, surf=mid))
    out.append(box(.04, .3, .5, (1.815, -.45, 1.3), bevel=.012, surf=orange))
    out.append(slats(4, .03, .1, .2, (1.81, -.45, 2.3), pitch=.12, along='z', tilt=0.0, surf=slate))
    return out
mirror(gunpod())

# heavy cannon under the nose and its fairing
revolve([(0.2, 0), (0.2, 1.3), (0.15, 1.36), (0.15, 2.75), (0.2, 2.8), (0.2, 3.2), (0.11, 3.2), (0.11, 2.9)],
        loc=(0, -.85, .2), axis='z', segs=14, surf=gun)
for z in (3.1, 3.2, 3.3):
    box(.46, .05, .05, (0, -.85, z), bevel=0, surf=black)
fuselage([dict(z=1.9, w=.2, h=.18, y=-.86, e=3), dict(z=1.2, w=.4, h=.3, y=-.88, e=3.5), dict(z=-.6, w=.42, h=.3, y=-.88, e=3.5),
          dict(z=-1.5, w=.25, h=.15, y=-.8, e=3)], n=16, interp=1, surf=mid)
sphere(.2, (0, -.5, 3.95), layer='glass', segs=12, rings=8)
cyl(.22, .12, (0, -.42, 3.95), segs=12, surf=slate)
cyl(.014, .55, (0, -.2, 5.3), axis='z', segs=6, surf=steel(.3))

# engines
for sx in (1, -1):
    revolve([(0.5, .25), (0.53, 0), (0.55, -.35), (0.47, -.8), (0.42, -.8), (0.41, -.35), (0.3, -.1), (0.0, -.1)],
            loc=(sx * .52, .06, -4.3), axis='z', segs=20, surf=hot)
    cyl(.29, .02, (sx * .52, .06, -4.42), axis='z', segs=16, layer='glow')
    for k in range(12):
        a = 2 * pi * k / 12
        box(.05, .012, .42, (sx * .52 + cos(a) * .525, .06 + sin(a) * .525, -4.83), rot=(0, 0, a + pi / 2), bevel=0, surf=steel(.12, .5))
marker('engine_L', (.52, .06, -5.1), (0, 0, -1))
marker('engine_R', (-.52, .06, -5.1), (0, 0, -1))
box(.42, .5, 1.1, (0, .1, -4.6), bevel=.05, surf=slate, taper=(.6, .5))

# V tail
fin = wing([(0, -2.45, -4.2, 0, .13), (1.0, -3.1, -4.35, 0, .09), (1.6, -3.5, -4.45, 0, .065), (1.95, -3.75, -4.55, 0, .05)],
           m=6, surf=white, loc=(.6, .78, 0), rot=(0, 0, radians(64)))
recolor(fin, orange, lambda c: c.y > 2.2)
mirror(fin)

# hips
cyl(.4, 3.0, (0, -.35, -.9), axis='x', segs=16, surf=mech)
hh = cyl(.58, .3, (1.27, -.35, -.9), axis='x', segs=20, bevel=.03, surf=slate)
mirror(hh)

# belly pack, vents, aerials, lights
box(1.6, .14, 2.6, (0, -.87, -2.3), bevel=.045, surf=mid)
box(1.0, .1, .9, (0, -.9, -2.0), bevel=.03, surf=slate)
for sx in (1, -1):
    box(.4, .04, .8, (sx * .55, .845, -3.1), bevel=0, surf=black)
    slats(6, .34, .02, .1, (sx * .55, .87, -3.1), pitch=.12, along='z', tilt=.6, surf=slate)
    box(.02, .08, .6, (sx * 1.285, .3, -1.9), bevel=0, layer='glow')
    box(.02, .06, .4, (sx * 0.86, .15, 3.3), bevel=0, layer='glow', rot=(0, sx * -0.28, 0))
    prism([(-.25, 0), (.25, 0), (.12, .0), ], .02, (sx * .5, -.95, -3.6))if False else None
    box(.03, .32, .5, (sx * .55, -1.05, -3.5), bevel=.01, surf=mid, taper=(1, .5, 0, -.12), rot=(pi, 0, 0))
box(.03, .34, .3, (0, 1.2, .0), bevel=.01, surf=mid, taper=(1, .45, 0, -.1))
box(.03, .22, .2, (0, 1.05, -1.0), bevel=.01, surf=mid, taper=(1, .45, 0, -.06))
for (x, y, z) in ((.5, .3, 4.15), (-.5, .3, 4.15), (0, -.55, 4.5)):
    box(.16, .05, .16, (x, y, z), bevel=.012, surf=slate)

# missile racks on the back
def rack(sx):
    with frame((sx * .78, 1.04, -1.95), rot=(-0.32, 0, 0)):
        box(.62, .36, 1.3, (0, 0, 0), bevel=.04, surf=slate)
        box(.66, .08, .3, (0, -.12, .3), bevel=.02, surf=orange)
        for dx in (-.16, .16):
            for dy in (-.08, .08):
                cyl(.065, .04, (dx, dy, .64), axis='z', segs=10, surf=black)
        marker('rack_L' if sx > 0 else 'rack_R', (0, 0, .7), (0, 0, 1))
rack(1)
rack(-1)

# stencils
text('07', .62, (1.318, .12, -.15), rot=(0, pi / 2, 0), surf=decal(SLATE))
text('07', .62, (-1.318, .12, -.15), rot=(0, -pi / 2, 0), surf=decal(SLATE))

marker('muzzle_L', (1.5, -.45, 3.61))
marker('muzzle_R', (-1.5, -.45, 3.61))
marker('muzzle_C', (0, -.85, 3.4))

# ---- wings ----
node('wing_L', (1.15, .35, -.3), 'hull')
WS = [(1.15, 1.45, -2.0, .35, .30), (2.6, .55, -2.05, .36, .22), (4.6, -.6, -2.2, .38, .14), (6.75, -1.75, -2.6, .40, .07)]
def wsec(x):
    for a, b in zip(WS, WS[1:]):
        if a[0] <= x <= b[0]:
            t = (x - a[0]) / (b[0] - a[0])
            return tuple(a[k] + (b[k] - a[k]) * t for k in range(5))
chord_y = lambda c: .35 + (c.x - 1.15) * .0089
def wing_paint(w):
    recolor(w, mid, lambda c: c.y < chord_y(c) - .004)
    recolor(w, orange, lambda c: 5.65 < c.x < 6.2 and c.y >= chord_y(c) - .004)
    recolor(w, slate, lambda c: c.x < 1.62 and c.y >= chord_y(c) - .004)
wing_paint(wing([wsec(x) for x in (1.15, 1.62, 2.6, 3.6, 4.6, 5.65, 6.2, 6.75)], m=8, surf=white, s1=0.70))
wing_paint(wing([wsec(x) for x in (1.2, 1.62, 2.6, 3.98)], m=4, surf=white, s0=0.715))
wing_paint(wing([wsec(x) for x in (4.04, 4.6, 5.65, 6.2, 6.72)], m=4, surf=white, s0=0.715))
cyl(.19, 3.1, (1.15, .35, -.3), axis='z', segs=12, bevel=.02, surf=mech)
revolve([(0, .95), (0.05, .85), (0.09, .6), (0.09, -.8), (0.05, -.9), (0, -.9)], loc=(6.8, .40, -2.15), axis='z', segs=10, surf=mid)
sphere(.06, (6.8, .4, -1.18), layer='glow', segs=8, rings=6)
def missile(x, y, z):
    revolve([(0, 1.15), (0.05, 1.05), (0.1, .8), (0.11, .6), (0.11, -1.0), (0.085, -1.05), (0, -1.05)], loc=(x, y, z), axis='z', segs=10,
            surf=paint(0xd4d4cc, rough=.4, panel=0))
    cyl(.113, .14, (x, y, z + .45), axis='z', segs=10, surf=orange, caps=False)
    for a in (pi / 4, -pi / 4):
        box(.5, .012, .28, (x, y, z - .85), rot=(0, 0, a), bevel=0, surf=mid)
        box(.3, .012, .16, (x, y, z + .2), rot=(0, 0, a), bevel=0, surf=mid)
for x, z0 in ((2.7, -.75), (4.1, -1.2)):
    yw = wsec(x)[3] - wsec(x)[4] * .42
    box(.1, .3, .95, (x, yw - .12, z0), bevel=.02, surf=mid)
    box(.08, .06, 1.6, (x, yw - .29, z0), bevel=.012, surf=slate)
    missile(x, yw - .43, z0 + .05)
for x in (2.0, 3.4, 5.0):
    s_ = wsec(x)
    fuselage([dict(z=s_[2] + .95, w=.04, h=.03), dict(z=s_[2] + .5, w=.085, h=.08), dict(z=s_[2] - .1, w=.03, h=.025)], n=10, interp=1, surf=mid,
             loc=(x, s_[3] - .1, 0))
mirror_node('wing_L', 'wing_R')

# ---- legs ----
HX, HY, HZ = 1.75, -.35, -.9
node('hip_L', (HX, HY, HZ), 'hull')
with frame((HX, HY, HZ)):
    cyl(.5, .7, (0, 0, 0), axis='x', segs=20, bevel=.03, surf=mech)
    bolts([(.36, .34 * cos(a), .34 * sin(a)) for a in [2 * pi * k / 8 for k in range(8)]], r=.04, h=.03, normal=(1, 0, 0))
    cyl(.22, .06, (.37, 0, 0), axis='x', segs=12, surf=orange)
    # structural core, then the armoured fairing over it
    fuselage([dict(z=-.2, w=.26, h=.36, e=4), dict(z=-3.2, w=.22, h=.28, e=4)], n=12, interp=0, axis='y', surf=mech)
    th = fuselage([dict(z=-.3, w=.38, h=.5, e=3), dict(z=-.75, w=.41, h=.6, e=3.2), dict(z=-1.3, w=.41, h=.58, e=3.2), dict(z=-1.6, w=.4, h=.55, e=3.2),
                   dict(z=-2.2, w=.36, h=.46, e=3), dict(z=-2.75, w=.3, h=.36, e=2.8)], n=18, interp=1, axis='y', surf=white, loc=(.04, 0, .06))
    recolor(th, orange, lambda c: -1.95 < c.y < -1.65)
    recolor(th, slate, lambda c: c.z < -1.2 and c.y > -2.5)
    # maintenance panel with bolts on the outer face
    box(.03, .8, .5, (.455, -1.0, .06), bevel=.012, surf=mid)
    bolts([(.47, -1.0 + dy, .06 + dz) for dy in (-.34, .34) for dz in (-.2, .2)], r=.025, h=.02, normal=(1, 0, 0))
    # knee guard and rear actuator
    box(.56, .62, .14, (0, -3.05, .47), bevel=.04, surf=white, rot=(.3, 0, 0), taper=(.8, 1))
    pipe([(0, -.55, -.62), (0, -1.9, -.55)], .13, segs=10, surf=mech)
    pipe([(0, -1.9, -.55), (0, -3.0, -.4)], .06, segs=8, surf=chrome())
    cyl(.1, .3, (0, -.55, -.62), axis='x', segs=10, surf=mech)
    pipe(fillet([(-.3, -.3, -.3), (-.4, -1.2, -.25), (-.32, -2.6, -.1), (-.28, -3.0, 0)], .3), .045, segs=6, surf=rubber())
    pipe(fillet([(-.22, -.3, -.42), (-.3, -1.3, -.4), (-.24, -2.7, -.2)], .3), .03, segs=6, surf=rubber())
    cyl(.46, .8, (0, -3.2, 0), axis='x', segs=18, bevel=.03, surf=mech)
    bolts([(.41, -3.2 + .3 * cos(a), .3 * sin(a)) for a in [2 * pi * k / 6 for k in range(6)]], r=.04, h=.03, normal=(1, 0, 0))
    cyl(.18, .05, (.41, -3.2, 0), axis='x', segs=12, surf=orange)

KY = HY - 3.2
node('knee_L', (HX, KY, HZ), 'hip_L')
with frame((HX, KY, HZ)):
    fuselage([dict(z=-.1, w=.22, h=.28, e=4), dict(z=-3.3, w=.18, h=.22, e=4)], n=12, interp=0, axis='y', surf=mech)
    for dx in (-.3, .3):
        box(.08, 1.0, .64, (dx, -.3, 0), bevel=.025, surf=slate, taper=(1, .7))
    gr = fuselage([dict(z=-.55, w=.24, h=.14, e=3), dict(z=-.9, w=.3, h=.2, e=3), dict(z=-2.2, w=.27, h=.18, e=3), dict(z=-3.0, w=.2, h=.12, e=3)],
                  n=14, interp=1, axis='y', surf=white, loc=(0, 0, .2))
    recolor(gr, orange, lambda c: -2.45 < c.y - KY + KY < -2.45 + .001) if False else None
    box(.5, .2, .1, (0, -2.35, .37), bevel=.02, surf=orange)
    # calf thruster: nozzle points down the leg
    fuselage([dict(z=-.7, w=.12, h=.1, e=3), dict(z=-1.05, w=.31, h=.29, e=3.5), dict(z=-2.7, w=.31, h=.29, e=3.5), dict(z=-2.95, w=.25, h=.25, e=3)],
             n=14, interp=1, axis='y', surf=white, loc=(0, 0, -.56))
    revolve([(0.25, .05), (0.26, 0), (0.34, -.42), (0.3, -.42), (0.2, -.03), (0.0, -.03)], loc=(0, -2.92, -.56), axis='y', segs=14, surf=hot)
    cyl(.18, .02, (0, -2.97, -.56), axis='y', segs=12, layer='glow')
    box(.36, .5, .03, (0, -1.6, -.85), bevel=0, surf=black)
    slats(4, .38, .02, .08, (0, -1.6, -.86), pitch=.13, along='y', tilt=.5, surf=slate)
    box(.2, .08, .3, (0, -.98, -.72), bevel=.02, surf=orange, rot=(.5, 0, 0))
    marker('jet_L', (0, -3.34, -.56), (0, -1, 0))
    pipe([(.2, -1.2, -.02), (.2, -2.25, -.1)], .1, segs=8, surf=mech)
    pipe([(.2, -2.2, -.1), (.2, -3.3, -.3)], .055, segs=8, surf=chrome())
    pipe(fillet([(-.24, -.2, -.15), (-.3, -1.0, -.25), (-.26, -2.4, -.3)], .3), .035, segs=6, surf=rubber())

AY = KY - 3.4
node('foot_L', (HX, AY, HZ), 'knee_L')
with frame((HX, AY, HZ)):
    cyl(.3, .62, (0, 0, 0), axis='x', segs=14, bevel=.025, surf=mech)
    box(.78, .36, 1.05, (0, -.3, .1), bevel=.05, surf=slate, taper=(.75, .8))
    for a, dx in ((0, 0), (.36, .32), (-.36, -.32)):
        with frame((dx, -.38, .45), rot=(0, a, 0)):
            box(.32, .32, 1.2, (0, 0, .56), bevel=.045, surf=white, taper=(.7, .9, 0, .05))
            box(.27, .2, .52, (0, -.045, 1.25), bevel=.03, surf=mech, taper=(.45, .5, 0, .2))
            box(.26, .05, 1.25, (0, -.145, .62), bevel=.01, surf=rubber())
            pipe([(0, .24, .08), (0, .13, .8)], .04, segs=6, surf=chrome())
    with frame((0, -.36, -.35), rot=(0, pi, 0)):
        box(.32, .3, .78, (0, 0, .36), bevel=.04, surf=white, taper=(.7, .9, 0, .04))
        box(.25, .18, .32, (0, -.05, .8), bevel=.03, surf=mech, taper=(.5, .5, 0, .1))
        box(.26, .05, .82, (0, -.165, .4), bevel=.01, surf=rubber())
mirror_node('hip_L', 'hip_R')
mirror_node('knee_L', 'knee_R')
mirror_node('foot_L', 'foot_R')
marker('jet_R', (-HX, KY - 3.34, HZ - .56), (0, -1, 0), parent='knee_R')

walker = [('wing_L', 0, 0.5, 1.2), ('wing_R', 0, -0.5, -1.2),
          ('hip_L', -0.75, 0, 0), ('hip_R', -0.75, 0, 0), ('knee_L', 1.3, 0, 0), ('knee_R', 1.3, 0, 0),
          ('foot_L', -0.55, 0, 0), ('foot_R', -0.55, 0, 0)]
jet = [('hip_L', 1.45, 0, 0), ('hip_R', 1.45, 0, 0), ('knee_L', 0.12, 0, 0), ('knee_R', 0.12, 0, 0), ('foot_L', 1.57, 0, 0), ('foot_R', 1.57, 0, 0)]
soot = [(1.5, -.45, 3.45, .55), (-1.5, -.45, 3.45, .55), (0, -.85, 3.3, .5), (.52, .06, -4.95, .8), (-.52, .06, -4.95, .8),
        (HX, KY - 3.25, HZ - .56, .6), (-HX, KY - 3.25, HZ - .56, .6)]
end(tex=2048, samples=24, dirt=1.15, wear=1.3, glow_strength=5.0, poses={'walker': walker, 'jet': jet}, soot=soot,
    panel=(1.15, 1.7, 0.95), line_w=0.009, preview_size=(900, 630),
    views=[(35, 16), (215, 28), (90, 4), (0, 78), (40, 12, 2.6, (1.0, 0, 2.6)), (110, 8, 2.2, (1.75, -3.6, -.9)),
           (205, 22, 2.6, (0, .2, -4.0)), (150, 30, 2.4, (3.5, .4, -1.0))], ao_dist=1.2)
