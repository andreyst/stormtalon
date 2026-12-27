# bomber: the Iron Concord heavy flying-wing bomber, 28 m span.
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from units import *

p = palette('enemy')
begin('bomber')
node('body')
W = [(0, 5.0, -4.5, 0, 1.5), (2.5, 3.6, -4.2, 0, 1.25), (6.0, 1.4, -4.4, .1, .72), (10.0, -1.2, -5.0, .25, .4), (14.0, -3.8, -5.8, .45, .14)]


def wsec(x):
    for a, b in zip(W, W[1:]):
        if a[0] <= x <= b[0]:
            t = (x - a[0]) / (b[0] - a[0])
            return tuple(a[k] + (b[k] - a[k]) * t for k in range(5))


def wpaint(w):
    recolor(w, p.tmid, lambda c: c.y < wsec(min(abs(c.x), 14))[3] - .004)
    recolor(w, p.tacc, lambda c: 11.2 < c.x < 12.2 and c.y >= wsec(min(abs(c.x), 14))[3] - .004)
    mirror(w)


wpaint(wing([wsec(x) for x in (0, 1.2, 2.5, 4.2, 6, 8, 10, 11.2, 12.2, 14)], m=8, surf=p.tmain, s1=.8, caps=(False, True)))
wpaint(wing([wsec(x) for x in (2.6, 4.2, 6, 7.9)], m=3, surf=p.tmain, s0=.81))
wpaint(wing([wsec(x) for x in (8.1, 10, 11.2, 12.2, 13.9)], m=3, surf=p.tmain, s0=.81))
tailc = wing([wsec(x) for x in (0, 1.2, 2.4)], m=3, surf=p.tdark, s0=.81, caps=(False, True))
mirror(tailc)
# crew section and spine
b = fuselage([dict(z=6.3, w=.3, h=.25, y=.1, e=2.4), dict(z=5.4, w=1.0, h=.7, y=.25, e=2.6, eb=3), dict(z=3.6, w=1.45, h=1.0, y=.4, e=2.8, eb=3), dict(z=.5, w=1.4, h=.95, y=.45, e=2.6),
              dict(z=-2.5, w=.9, h=.6, y=.4, e=2.4), dict(z=-5.3, w=.3, h=.3, y=.2, e=2.2)], n=20, interp=2, surf=p.main)
recolor(b, p.dark, lambda c: c.z > 5.75)
recolor(b, p.acc, lambda c: -1.6 < c.z < -1.0 and c.y > .5)
for sx in (1, -1):
    box(.75, .34, .05, (sx * .5, .95, 4.86), rot=(-.62, sx * .2, 0), bevel=0, layer='glass')
    box(.6, .3, .05, (sx * 1.18, .78, 4.35), rot=(-.4, sx * .95, 0), bevel=0, layer='glass')
box(.08, .5, .06, (0, .95, 4.86), rot=(-.62, 0, 0), bevel=0, surf=p.main)
sphere(.2, (0, -.3, 5.7), segs=10, rings=6, layer='glass')
# dorsal and tail gun positions
cyl(.6, .25, (0, 1.4, 1.5), segs=14, surf=p.mid)
sphere(.5, (0, 1.5, 1.5), segs=12, rings=8, layer='glass')
for sx in (1, -1):
    cyl(.04, 1.1, (sx * .14, 1.62, 2.1), axis='z', rot=(-.2, 0, 0), segs=5, surf=p.gun)
    cyl(.045, 1.0, (sx * .14, .2, -5.7), axis='z', segs=5, surf=p.gun)
sphere(.34, (0, .2, -5.3), segs=10, rings=6, surf=p.dark)
# four buried engines: intakes on the upper surface, flat exhaust troughs
for x in (2.7, 5.3):
    s = wsec(x)
    yt = s[3] + s[4] * .46
    e = fuselage([dict(z=s[1] - 1.3, w=.6, h=.42, e=3.5), dict(z=s[1] - 2.6, w=.7, h=.5, e=3.5), dict(z=-1.5, w=.62, h=.42, e=3), dict(z=-3.4, w=.5, h=.2, e=3)], n=14, interp=1,
                 surf=p.main, loc=(x, yt - .1, 0))
    cut(e, box(1.0, .56, .8, (x, yt + .06, s[1] - 1.3), bevel=0, surf=p.black))
    lip = box(1.3, .08, .14, (x, yt + .36, s[1] - 1.42), bevel=0, surf=p.haz)
    ex = box(.9, .1, 1.3, (x, yt - .22, -3.7), bevel=0, surf=p.hot)
    gl = box(.7, .06, .04, (x, yt - .16, -3.38), bevel=0, layer='glow')
    mirror([e, lip, ex, gl])
# fins, tip lamps, aerials
fin = wing([(0, -3.4, -5.3, 0, .2), (2.2, -5.0, -6.0, 0, .08)], m=5, surf=p.tmain, loc=(8.0, .3, 0), rot=(0, 0, radians(78)))
recolor(fin, p.tacc, lambda c: c.y > 1.9)
mirror(fin)
mirror(sphere(.09, (14.02, .45, -4.6), segs=6, rings=4, layer='glow'))
mirror(revolve([(0, .9), (.06, .7), (.1, .3), (.1, -.5), (0, -.7)], loc=(14.05, .45, -4.8), axis='z', segs=8, surf=p.mid))
cyl(.02, 1.4, (0, 2.0, -.6), segs=5, surf=p.steel)
box(.04, .5, .6, (0, 1.55, -2.0), bevel=0, surf=p.mid, taper=(1, .5, 0, -.15))
# bomb bay doors, belly blister, wheel-well fairings
for sx in (1, -1):
    box(.9, .06, 5.0, (sx * .5, -.78, -.2), bevel=.015, surf=p.mid)
    box(.08, .07, 5.0, (sx * .98, -.78, -.2), bevel=0, surf=p.haz)
    fuselage([dict(z=1.6, w=.2, h=.15), dict(z=.6, w=.5, h=.4, e=3), dict(z=-1.8, w=.45, h=.36, e=3), dict(z=-3.2, w=.15, h=.1)], n=12, interp=1, surf=p.mid, loc=(sx * 4.0, -.5, 0))
box(.06, .08, 5.0, (0, -.8, -.2), bevel=0, surf=p.black)
sphere(.45, (0, -.75, 3.3), scale=(1, .6, 1.3), segs=12, rings=6, surf=p.dark)
marker('bay', (0, -.9, -.2), (0, -1, 0))
text('X-9', 1.6, (7.0, .62, -2.2), rot=(-pi / 2, 0, 0), surf=p.mark)
text('X-9', 1.6, (-9.6, .66, -2.2), rot=(-pi / 2, 0, 0), surf=p.mark)
soot = [(sx * x, .4, -4.3, 1.5) for x in (2.7, 5.3) for sx in (1, -1)]
end(tex=1024, samples=16, detail=2.2, line_w=.05, rivets=0, panel=(2.4, 2.0, 2.2), dirt=1.3, wear=1.3,
    glow=p.glow, glow_strength=6, soot=soot, views=[(35, 18), (215, 30), (0, 80), (90, 5)], ground=-9.0)
