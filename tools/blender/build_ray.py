# Tessera's wildlife: `ray` (13 m span glider) and `matriarch` (the same animal 5.5 times larger, old and scarred).
# Root `body`; wing_L (+X) / wing_R pivot at the wing roots (+-1.1 k, 0, 0) and flap about Z; marker `muzzle` at the mouth.
import sys, os, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib2 import *


def skin(col, rough=.3):
    return surf(col, 0.0, rough, 0.0, 0.0, 0.0)


def ray(name, k, big):
    rnd = random.Random(7)
    SK, SK2, BELLY, DK = skin(0x1b2a35, .38), skin(0x0f181f, .4), skin(0xa3b3b4, .42), skin(0x080b0e, .45)
    SPOT = skin(0x7d98a3, .42)
    PALE = skin(0x9b9a8c, .8)
    SCAR = skin(0x7d7f80, .55)
    begin(name)
    node('body')
    B = [(3.75, .9, .16, -.06), (3.3, 1.3, .36, 0), (2.4, 1.72, .55, .04), (1.0, 1.95, .62, .05), (-.8, 1.8, .56, .03), (-2.4, 1.2, .4, 0), (-3.4, .55, .22, 0),
         (-4.2, .26, .15, 0)]

    def bt(z):
        for a, b in zip(B, B[1:]):
            if b[0] <= z <= a[0]:
                t = (z - a[0]) / (b[0] - a[0])
                return [a[i] + (b[i] - a[i]) * t for i in range(4)]
        return list(B[-1])

    def top(x, z):
        _, w, h, y = bt(z)
        return (y + h * max(0.0, 1 - min(1.0, abs(x) / w) ** 2.2) ** (1 / 2.2)) * k

    def bot(x, z):
        _, w, h, y = bt(z)
        return (y - h * max(0.0, 1 - min(1.0, abs(x) / w) ** 2.0) ** .5) * k

    body = fuselage([dict(z=z * k, w=w * k, h=h * k, y=y * k, e=2.2, eb=2.0) for z, w, h, y in B], n=28, interp=2, surf=SK)
    recolor(body, BELLY, lambda c: c.y < -.14 * k)
    recolor(body, SK2, lambda c: c.y > .3 * k and abs(c.x) < .5 * k)
    # whip tail with a small fin at its root
    fuselage([dict(z=-3.9 * k, w=.3 * k, h=.2 * k, e=2), dict(z=-5.2 * k, w=.19 * k, h=.14 * k, e=2), dict(z=-7.2 * k, w=.09 * k, h=.08 * k, e=2),
              dict(z=-9.5 * k, w=.02 * k, h=.02 * k, e=2)], n=10, interp=2, surf=SK2)
    wing([(0, -3.2 * k, -4.2 * k, 0, .14 * k), (.3 * k, -3.6 * k, -4.4 * k, 0, .08 * k), (.55 * k, -4.15 * k, -4.6 * k, 0, .02 * k)], m=4, surf=SK2,
         loc=(0, .1 * k, 0), rot=(0, 0, pi / 2))
    sphere(.07 * k, (0, 0, -9.5 * k), segs=8, rings=5, layer='glow')
    # head: mouth, horn-like lobes, eyes
    box(1.6 * k, .1 * k, .34 * k, (0, -.1 * k, 3.62 * k), bevel=.03 * k, surf=DK)
    for sx in (1, -1):
        sphere(.05 * k, (sx * .72 * k, -.2 * k, 4.75 * k), segs=8, rings=5, layer='glow')
    # pale speckles over the back
    for i in range(90 if big else 44):
        z = rnd.uniform(-2.7, 2.6)
        x = rnd.uniform(-1.0, 1.0) * bt(z)[1] * .82
        r_ = rnd.uniform(.03, .075) * k * (1.0 if not big else .7)
        sphere(r_, (x * k, top(x, z), z * k), scale=(1, .22, rnd.uniform(1, 1.6)), segs=6, rings=3, surf=SPOT)
    for sx in (1, -1):
        fuselage([dict(z=2.8 * k, w=.22 * k, h=.36 * k, x=sx * 1.34 * k, y=-.04 * k, e=2), dict(z=3.7 * k, w=.18 * k, h=.32 * k, x=sx * 1.16 * k, y=-.1 * k, e=2),
                  dict(z=4.35 * k, w=.12 * k, h=.22 * k, x=sx * .9 * k, y=-.16 * k, e=2), dict(z=4.75 * k, w=.03 * k, h=.06 * k, x=sx * .72 * k, y=-.2 * k, e=2)],
                 n=10, interp=2, surf=SK)
        sphere(.12 * k, (sx * 1.5 * k, .12 * k, 2.6 * k), segs=10, rings=6, surf=DK)
        sphere(.06 * k, (sx * 1.59 * k, .13 * k, 2.64 * k), segs=8, rings=5, layer='glow')
        # gill slits underneath
        for i in range(5):
            zg = 1.9 - i * .3
            box(.5 * k, .03 * k, .07 * k, (sx * .55 * k, bot(.55, zg) - .005 * k, zg * k), rot=(0, sx * .25, 0), bevel=0, surf=DK)
        # rows of light organs down the back
        for i in range(6 if big else 5):
            z = 1.9 - i * (1.0 if not big else .9)
            sphere(.075 * k * (1 - i * .08), (sx * .62 * k, top(.62, z) - .01 * k, z * k), scale=(1, .5, 1.5), segs=8, rings=5, layer='glow')
            if big:
                sphere(.05 * k, (sx * .95 * k, top(.95, z - .4) - .006 * k, (z - .4) * k), scale=(1, .5, 1.3), segs=8, rings=5, layer='glow')
    # dorsal ridge
    for i in range(10):
        z = 2.2 - i * .58
        sphere(.1 * k * (1 - i * .05), (0, top(0, z), z * k), scale=(.8, .6, 2.2), segs=8, rings=5, surf=SK2)
    marker('muzzle', (0, 0, 3.6 * k))
    if big:
        # old growths along the spine and shoulders, and healed scars
        for i in range(46):
            z = rnd.uniform(-2.6, 2.6)
            x = rnd.uniform(-1.0, 1.0) * bt(z)[1] * .8
            r_ = rnd.uniform(.035, .085) * k
            hgt = r_ * rnd.uniform(.6, 1.2)
            revolve([(r_, -hgt * .3), (r_ * .62, hgt), (r_ * .36, hgt), (r_ * .3, hgt * .55), (0, hgt * .5)], loc=(x * k, top(x, z), z * k),
                    rot=(rnd.uniform(-.3, .3), 0, rnd.uniform(-.3, .3) - x * .35), segs=7, surf=PALE)
        for (x0, z0, x1, z1) in ((.3, 1.6, 1.0, .4), (.45, 1.75, 1.15, .6), (.6, 1.85, 1.25, .85), (-.9, -.6, -.2, -1.9), (-1.05, -.75, -.4, -2.0)):
            pipe([((x0 + (x1 - x0) * t) * k, top(x0 + (x1 - x0) * t, z0 + (z1 - z0) * t) - .012 * k, (z0 + (z1 - z0) * t) * k) for t in [i / 6 for i in range(7)]],
                 .022 * k, segs=4, surf=SCAR)
        for sx in (1, -1):
            wing([(0, -2.4 * k, -3.5 * k, 0, .1 * k), (.7 * k, -2.9 * k, -3.8 * k, 0, .05 * k), (1.3 * k, -3.6 * k, -4.0 * k, 0, .015 * k)], m=4, surf=SK2,
                 loc=(sx * .5 * k, -.05 * k, 0), rot=(0, 0, sx * -.5) if sx > 0 else (0, 0, pi + .5))

    # ---- wings ----
    node('wing_L', (1.1 * k, 0, 0), 'body')
    WS = [(1.1, 3.1, -2.7, 0, .8), (2.3, 2.7, -2.75, 0, .56), (3.6, 1.9, -2.5, .03, .36), (4.8, .8, -2.0, .08, .22), (5.8, -.4, -1.7, .15, .12),
          (6.5, -1.5, -2.0, .22, .06), (6.9, -2.3, -2.55, .27, .02)]

    def ws(x):
        for a, b in zip(WS, WS[1:]):
            if a[0] <= x <= b[0]:
                t = (x - a[0]) / (b[0] - a[0])
                return [a[i] + (b[i] - a[i]) * t for i in range(5)]
        return list(WS[-1])

    wg = wing([(x * k, a * k, b * k, y * k, t * k) for x, a, b, y, t in [ws(x) for x in (1.1, 1.7, 2.3, 3.0, 3.6, 4.2, 4.8, 5.3, 5.8, 6.2, 6.5, 6.75, 6.9)]], m=8, surf=SK)
    recolor(wg, BELLY, lambda c: c.y < (ws(c.x / k)[3] - .004) * k)
    recolor(wg, SK2, lambda c: c.y >= (ws(c.x / k)[3] - .004) * k and (c.z / k - ws(c.x / k)[2]) < .16 * (ws(c.x / k)[1] - ws(c.x / k)[2]))
    # light organs: a dotted line behind the leading edge and two veins toward the trailing edge
    for i in range(12 if big else 9):
        x = 1.9 + i * (4.5 / (11 if big else 8))
        _, le, te, yo, t = ws(x)
        sphere(.06 * k * (1 - i * .05), (x * k, (yo + t * .4) * k, (le - (le - te) * .16) * k), scale=(2.4, .45, .8), rot=(0, atan2(ws(x + .2)[1] - le, .2) * -1, 0),
               segs=8, rings=5, layer='glow')
    for v, n_ in ((.45, 7), (.72, 6)):
        for i in range(n_):
            x = 2.0 + i * (3.4 / n_) * (1.1 if v < .5 else .9)
            _, le, te, yo, t = ws(x)
            sphere(.04 * k * (1.2 - i * .08), (x * k, (yo + t * (.45 if v < .5 else .3)) * k, (le - (le - te) * (v + i * .012)) * k), scale=(.8, .45, 2.2), segs=8, rings=5,
                   layer='glow')
    if big:
        for i in range(14):
            x = rnd.uniform(1.3, 3.2)
            _, le, te, yo, t = ws(x)
            f = rnd.uniform(.25, .6)
            r_ = rnd.uniform(.03, .07) * k
            revolve([(r_, -r_ * .3), (r_ * .62, r_), (r_ * .36, r_), (r_ * .3, r_ * .55), (0, r_ * .5)], loc=(x * k, (yo + t * (.5 - abs(f - .3) * .5)) * k - .01 * k, (le - (le - te) * f) * k),
                    segs=7, surf=PALE)
    mirror_node('wing_L', 'wing_R')
    if big:
        use('wing_L')
        for j in range(3):
            pts = []
            for i in range(7):
                x = 3.0 + j * .22 + i * .32
                _, le, te, yo, t = ws(x)
                pts.append((x * k, (yo + t * .44) * k, (le - (le - te) * (.3 + i * .06 + j * .02)) * k))
            pipe(pts, .02 * k, segs=4, surf=SCAR)
    return end(tex=2048 if big else 1024, samples=16, sharp=80, detail=max(1.2, k * .9), rivets=0, line_w=.03 * k, wear=0.0, dirt=.2, bevel_r=.02 * k,
               ao_dist=1.2 * k, glow=(.16, .8, 1.0), glow_strength=3.0, cavity=.5, ground=-60 * k,
               views=[(35, 22), (215, 30), (0, 80), (150, -30), (20, 10, 2.6, (0, 0, 3.0 * k))],
               poses={'flap': [('wing_L', 0, 0, .42), ('wing_R', 0, 0, -.42)]})


ALL = dict(ray=lambda: ray('ray', 1.0, False), matriarch=lambda: ray('matriarch', 5.5, True))
for n in which(ALL):
    ALL[n]()
