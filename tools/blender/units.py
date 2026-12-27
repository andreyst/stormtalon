# Shared pieces for the combat units: faction palettes, running gear, small fittings.
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *


class _P:
    pass


def palette(f):
    """Surfaces for a faction: 'enemy' (Iron Concord) or 'ally' (Free Isles)."""
    p = _P()
    if f == 'enemy':
        c = dict(main=0x4a4f57, dark=0x1b1d22, mid=0x2f333a, acc=0xa81f17, trim=0xd9861a, mark=0xc9c4b4)
        p.glow = (1.0, 0.2, 0.03)
    else:
        c = dict(main=0xd9dde0, dark=0x2b3a4c, mid=0x6f8296, acc=0x1c6fb8, trim=0xf0b323, mark=0x1d2733)
        p.glow = (0.1, 0.6, 1.0)
    p.f, p.hex = f, c
    p.main = paint(c['main'], rough=.6)
    p.dark = paint(c['dark'], rough=.62)
    p.mid = paint(c['mid'], rough=.58)
    p.acc = paint(c['acc'], rough=.5)
    p.trim = paint(c['trim'], rough=.5)
    # low-wear variants for thin parts (wings, fins, blades), where the edge-wear mask would cover the whole surface
    p.tmain = paint(c['main'], rough=.6, wear=.2)
    p.tmid = paint(c['mid'], rough=.58, wear=.2)
    p.tacc = paint(c['acc'], rough=.5, wear=.2)
    p.tdark = paint(c['dark'], rough=.62, wear=.2)
    p.mark = decal(c['mark'])
    p.steel = steel(.14, .5, wear=.6)
    p.gun = steel(.06, .42, wear=.5)
    p.track = steel(.08, .65, wear=.9)
    p.hot = steel(.2, .38, wear=.2)
    p.black = paint(0x050505, rough=.85, wear=0, panel=0)
    p.rub = rubber()
    p.conc = concrete()
    p.haz = hazard()
    return p


def factions():
    a = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    return a or ['enemy', 'ally']


def track_side(p, x=1.48, w=.6, L=6.2, r=.4, yc=.62, n=6, wr=.34):
    """Left-hand track unit (mirror it for the right): band, cleats, road wheels, sprocket, idler."""
    out = []
    zf = L / 2
    zb = zf - .55
    pts = [(0, -zb), (0, zb)]
    arcs = []
    for i in range(7):
        a = radians(-55 + 145 * i / 6)
        pts.append((yc + r * sin(a), zf + r * cos(a)))
        arcs.append((a, zf))
    for i in range(7):
        a = radians(90 + 145 * i / 6)
        pts.append((yc + r * sin(a), -zf + r * cos(a)))
        arcs.append((a, -zf))
    out.append(prism(pts, w, (x, 0, 0), rot=(0, 0, pi / 2), surf=p.track))
    k = int(L / .32)
    cl = [(yc + r + .012, -zf + L * (i + .5) / k, 0.0) for i in range(k)]
    cl += [(yc + (r + .012) * sin(a), zc + (r + .012) * cos(a), pi / 2 - a) for a, zc in arcs]
    for (y, z, t) in cl:
        out.append(box(w + .05, .05, .15, (x, y, z), rot=(t, 0, 0), bevel=0, surf=p.track))
    for i in range(n):
        z = -zb + .15 + (2 * zb - .3) * i / (n - 1)
        out.append(cyl(wr, w + .05, (x, wr + .07, z), axis='x', segs=12, surf=p.dark))
        out.append(cyl(wr * .42, .07, (x + w / 2 + .05, wr + .07, z), axis='x', segs=8, surf=p.steel))
    for z in (zf, -zf):
        out.append(cyl(r - .08, w + .05, (x, yc, z), axis='x', segs=12, surf=p.steel))
        out.append(cyl(.13, .08, (x + w / 2 + .06, yc, z), axis='x', segs=8, surf=p.dark))
    return out


def grille(p, w, d, loc, n=6):
    """Engine grille lying flat: dark recess with louvres across it."""
    box(w, .03, d, loc, bevel=0, surf=p.black)
    slats(n, w, .02, d / n * .7, (loc[0], loc[1] + .03, loc[2]), pitch=d / n, along='z', tilt=.5, surf=p.dark)


def gun_barrel(p, r, length, loc=(0, 0, 0), brake=True, sleeve=True, segs=12, surf=None):
    """Gun tube along +Z from loc: stepped sleeve, optional fume extractor and muzzle brake."""
    L = length
    pr = [(r * 1.45, 0), (r * 1.45, L * .18), (r, L * .2)]
    if sleeve:
        pr += [(r, L * .5), (r * 1.4, L * .52), (r * 1.4, L * .66), (r, L * .68)]
    if brake:
        pr += [(r, L - r * 5), (r * 1.5, L - r * 4.6), (r * 1.5, L), (r * .7, L), (r * .7, L - r * 3)]
    else:
        pr += [(r, L), (r * .7, L), (r * .7, L - r * 3)]
    return revolve(pr, loc=loc, axis='z', segs=segs, surf=surf or p.gun)
