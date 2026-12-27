# lib2.py: shared fittings for buildings and ships (fork C). Builds on lib.py / units.py, additive only.
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from units import *
import math
from math import atan2, atan, hypot, sqrt, tan

white_line = decal(0xe6e6de)
yellow_line = decal(0xe2b616)
black = paint(0x050505, rough=.85, wear=0, panel=0)


def which(default):
    """Model names given after `--` on the command line, else all of `default`."""
    a = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    return a or list(default)


def rails(pts, h=1.0, post=3.0, r=.035, surf=None, mid=True):
    """Handrail along a polyline of (x, y, z) deck-level points: top rail, mid rail, posts."""
    s = surf or steel(.2, .5)
    out = []
    P = [Vector(q) for q in pts]
    up = Vector((0, 1, 0))
    for a, b in zip(P, P[1:]):
        out.append(pipe([tuple(a + up * h), tuple(b + up * h)], r, segs=4, surf=s))
        if mid:
            out.append(pipe([tuple(a + up * h * .5), tuple(b + up * h * .5)], r * .8, segs=4, surf=s))
        n = max(1, int((b - a).length / post))
        for i in range(n + 1):
            q = a + (b - a) * (i / n)
            out.append(pipe([tuple(q), tuple(q + up * h)], r, segs=4, surf=s))
    return join(out)


def ladder(h, loc, rot=None, w=.5, surf=None):
    """Vertical ladder of height h standing at loc, rungs facing +Z before rot."""
    s = surf or steel(.2, .5)
    with frame(loc, rot):
        out = [box(.05, h, .05, (sx * w / 2, h / 2, 0), bevel=0, surf=s) for sx in (1, -1)]
        n = int(h / .35)
        out += [box(w, .03, .03, (0, (i + .5) * h / n, 0), bevel=0, surf=s) for i in range(n)]
    return join(out)


def window(w, h, loc, rot=None, fr=None, lit=None, depth=.12, bars=(1, 1), sill=None, bv=.01):
    """Window facing +Z before rot: recessed pane (glass, or glow when lit), frame, glazing bars, sill."""
    f = fr or paint(0x3a3f45, rough=.6, panel=0, wear=.5)
    with frame(loc, rot):
        box(w, h, .04, (0, 0, -.02), bevel=0, layer='glow' if lit else 'glass')
        t = .07
        out = [box(w + 2 * t, t, depth, (0, sy * (h + t) / 2, 0), bevel=bv, surf=f) for sy in (1, -1)]
        out += [box(t, h, depth, (sx * (w + t) / 2, 0, 0), bevel=bv, surf=f) for sx in (1, -1)]
        for i in range(1, bars[0] + 1):
            out.append(box(.04, h, .05, (-w / 2 + w * i / (bars[0] + 1), 0, .01), bevel=0, surf=f))
        for i in range(1, bars[1] + 1):
            out.append(box(w, .04, .05, (0, -h / 2 + h * i / (bars[1] + 1), .01), bevel=0, surf=f))
        if sill is not None:
            out.append(box(w + .3, .08, depth + .14, (0, -h / 2 - .08, .05), bevel=bv * 1.5, surf=sill))
    return join(out)


def vent(w, h, d, loc, rot=None, surf=None, n=5):
    """Louvred vent box."""
    s = surf or steel(.25, .5)
    with frame(loc, rot):
        box(w, h, d, (0, 0, 0), bevel=.02, surf=s)
        box(w * .86, h * .8, .02, (0, 0, d / 2 + .005), bevel=0, surf=black)
        slats(n, w * .86, .02, h * .8 / n * .7, (0, 0, d / 2 + .03), pitch=h * .8 / n, along='y', tilt=.6, surf=s)


def dish(r, loc, rot=None, surf=None, depth=.28):
    """Parabolic dish opening toward +Z before rot, with feed horn."""
    s = surf or paint(0xd8d8d2, rough=.5, panel=0)
    with frame(loc, rot):
        n = 6
        prof = [(r * i / n, depth * r * (i / n) ** 2) for i in range(n + 1)]
        prof = [(0, 0)] + prof[1:] + [(r * 1.0, depth * r + .03), (r * .98, depth * r + .03)] + [(r * i / n, depth * r * (i / n) ** 2 + .04) for i in range(n - 1, 0, -1)] + [(0, .04)]
        revolve(prof, axis='z', segs=20, surf=s)
        for a in (0, 2.094, 4.188):
            pipe([(r * .8 * cos(a), r * .8 * sin(a), depth * r * .64), (0, 0, r * .75)], r * .02 + .01, segs=4, surf=steel(.2, .5))
        cyl(r * .07 + .02, r * .12, (0, 0, r * .75), axis='z', segs=8, surf=steel(.2, .5))


def truss(a, b, w=.5, bay=None, r=.04, surf=None):
    """Square lattice girder from point a to point b."""
    s = surf or steel(.22, .55, wear=.7)
    A, B = Vector(a), Vector(b)
    d = (B - A)
    L = d.length
    t = d.normalized()
    u = t.cross(Vector((0, 1, 0)) if abs(t.y) < .9 else Vector((1, 0, 0))).normalized()
    v = t.cross(u)
    n = max(1, int(L / (bay or w * 1.6)))
    cs = [(u * sx + v * sy) * (w / 2) for sx, sy in ((1, 1), (-1, 1), (-1, -1), (1, -1))]
    out = [pipe([tuple(A + c), tuple(B + c)], r, segs=4, surf=s) for c in cs]
    for i in range(n):
        p0, p1 = A + d * (i / n), A + d * ((i + 1) / n)
        for k in range(4):
            c0, c1 = cs[k], cs[(k + 1) % 4]
            out.append(pipe([tuple(p0 + (c0 if i % 2 else c1)), tuple(p1 + (c1 if i % 2 else c0))], r * .7, segs=3, surf=s, caps=False))
            out.append(pipe([tuple(p0 + c0), tuple(p0 + c1)], r * .7, segs=3, surf=s, caps=False))
    return join(out)


def dashes(x0, z0, x1, z1, y, w=.5, on=8.0, off=6.0, surf=None):
    """Painted dashed line on a deck or road from (x0, z0) to (x1, z1)."""
    s = surf or white_line
    L = math.hypot(x1 - x0, z1 - z0)
    a = math.atan2(x1 - x0, z1 - z0)
    out, t = [], 0.0
    while t < L:
        l = min(on, L - t)
        c = t + l / 2
        out.append(box(w, .03, l, (x0 + sin(a) * c, y, z0 + cos(a) * c), rot=(0, a, 0), bevel=0, surf=s))
        t += on + off
    return join(out)


def extrude(pts, a, b, axis='z', surf=None, **kw):
    """Prism: profile `pts` in the plane across `axis` ((x, y) for 'z', (z, y) for 'x'), from a to b."""
    if axis == 'z':
        rings = [[(x, y, t) for x, y in pts] for t in (a, b)]
    else:
        rings = [[(t, y, z) for z, y in pts] for t in (a, b)]
    return loft(rings, surf=surf, **kw)


def ring_rail(r, y, cx=0.0, cz=0.0, h=1.0, n=16, surf=None, rr=.035):
    """Circular handrail of radius r standing on height y."""
    return rails([(cx + r * cos(2 * pi * k / n), y, cz + r * sin(2 * pi * k / n)) for k in range(n + 1)], h=h, post=99, r=rr, surf=surf)


def crate(sx, sy, sz, loc, rot=None, surf=None):
    s = surf or paint(0x4d5340, rough=.75)
    with frame(loc, rot):
        box(sx, sy, sz, (0, sy / 2, 0), bevel=.03, surf=s)
        for dy in (.18, sy - .18):
            box(sx + .06, .1, sz + .06, (0, dy, 0), bevel=0, surf=s)


def drum(loc, r=.3, h=.9, surf=None):
    s = surf or paint(0x7a2a1e, rough=.6)
    cyl(r, h, (loc[0], loc[1] + h / 2, loc[2]), segs=10, surf=s)
    for dy in (.3, .6):
        cyl(r + .015, .04, (loc[0], loc[1] + h * dy, loc[2]), segs=10, surf=s, caps=False)
