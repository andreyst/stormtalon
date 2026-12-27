# lib.py: scripted hard-surface modelling, texture baking and GLB export for the game's assets.
#
# Run a build script headless:
#   /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P build_x.py
#
# Everything is authored in the GAME's axes (glTF): metres, +Y up, +Z forward, +X = the
# machine's left. The library converts to Blender's axes when it creates objects.
#
#   from lib import *
#   begin('tank_enemy')
#   node('body')                                   # a pivot node; parts made after it belong to it
#   box(3.2, 1.0, 6.8, (0, 1.1, 0), surf=paint(0x4a4f57))
#   node('turret', (0, 1.65, -0.2), parent='body')
#   ...
#   marker('muzzle', (0, 2.1, 4.8), parent='barrel')
#   end(tex=1024)                                  # joins, unwraps, bakes, exports, renders a preview
#
# Rotations passed to parts are Euler angles in radians applied about the fixed game axes X,
# then Y, then Z.
import bpy, bmesh, math, os, sys, json, struct, time
import numpy as np
from math import pi, sin, cos, sqrt, radians
from mathutils import Vector, Matrix, Euler, Quaternion

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'out')
PREVIEW = os.path.join(HERE, 'preview')
os.makedirs(OUT, exist_ok=True)
os.makedirs(PREVIEW, exist_ok=True)

G2B = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))   # game axes -> Blender axes
B2G = G2B.inverted()


def log(*a):
    print('[lib]', *a)
    sys.stdout.flush()


# ---- colours and surfaces ----------------------------------------------------------------------

def lin(c):
    """sRGB hex int, or an already-linear (r, g, b) tuple, to linear rgb."""
    if isinstance(c, (tuple, list)):
        return tuple(c[:3])
    out = []
    for sh in (16, 8, 0):
        v = ((c >> sh) & 255) / 255.0
        out.append(v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4)
    return tuple(out)


def surf(col, metal=0.0, rough=0.5, wear=1.0, panel=1.0, fx=0.0):
    """A surface: base colour, metallic, roughness, how readily it chips (wear), whether it gets
    panel lines (panel), and a special effect (fx: 1 hazard stripes, 2 concrete)."""
    return dict(col=lin(col), metal=metal, rough=rough, wear=wear, panel=panel, fx=fx)


def paint(col, rough=0.5, wear=1.0, panel=1.0):
    return surf(col, 0.0, rough, wear, panel)


def steel(v=0.3, rough=0.42, wear=0.45, panel=0.0):
    return surf((v, v, v * 1.03), 1.0, rough, wear, panel)


def chrome():
    return surf((0.78, 0.78, 0.8), 1.0, 0.12, 0.0, 0.0)


def rubber():
    return surf((0.018, 0.018, 0.02), 0.0, 0.86, 0.0, 0.0)


def hazard():
    return surf((0.8, 0.5, 0.02), 0.0, 0.6, 0.7, 0.0, 1.0)


def concrete(v=0.42, panel=1.0):
    return surf((v, v * 0.98, v * 0.94), 0.0, 0.86, 0.6, panel, 2.0)


def decal(col):
    return surf(col, 0.0, 0.6, 0.3, 0.0)


# ---- model state ---------------------------------------------------------------------------------

class _Model:
    pass


M = None


def begin(name):
    """Start a new model in an empty scene."""
    global M
    bpy.ops.wm.read_factory_settings(use_empty=True)
    M = _Model()
    M.name = name
    M.nodes = {}
    M.order = []
    M.markers = []
    M.cur = None
    M.frame = Matrix.Identity(4)
    M.t0 = time.time()
    log('begin', name)


def node(name, loc=(0, 0, 0), parent=None):
    """Declare a pivot node at `loc` (model space) and make it current."""
    if name not in M.nodes:
        M.nodes[name] = dict(name=name, loc=Vector(loc), parent=parent, objs=[])
        M.order.append(name)
    M.cur = name
    return name


def use(name):
    M.cur = name


def marker(name, loc, dir=(0, 0, 1), parent=None):
    """An empty node at `loc` (model space) whose +Z axis points along `dir`."""
    l = M.frame @ Vector(loc)
    d = (M.frame.to_3x3() @ Vector(dir)).normalized()
    M.markers.append(dict(name=name, loc=l, dir=d, parent=parent or M.cur))


class frame:
    """with frame(loc, rot): parts and markers made inside are placed relative to this frame
    (frames nest). Lets you build an assembly at the origin and then put it where it belongs."""

    def __init__(self, loc=(0, 0, 0), rot=None):
        self.m = _xf(loc, rot)

    def __enter__(self):
        self.prev = M.frame
        M.frame = M.frame @ self.m
        return self

    def __exit__(self, *a):
        M.frame = self.prev


def _xf(loc, rot):
    m = Matrix.Translation(Vector(loc))
    if rot is not None:
        m = m @ Euler(rot, 'XYZ').to_matrix().to_4x4()
    return m


def _finish(bm, surface, name='part', layer='paint', node=None, recalc=True, loc=None, rot=None, pre=None, scale=None):
    m = M.frame @ _xf(loc or (0, 0, 0), rot)
    if scale is not None:
        m = m @ Matrix.Diagonal((scale[0], scale[1], scale[2], 1.0))
    if pre is not None:
        m = m @ pre
    bmesh.ops.transform(bm, matrix=m, verts=bm.verts)
    if recalc:
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    lc = bm.loops.layers.float_color.get('col') or bm.loops.layers.float_color.new('col')
    lm = bm.loops.layers.float_color.get('mat') or bm.loops.layers.float_color.new('mat')
    if surface is not None:
        c = (*surface['col'], surface['panel'])
        mt = (surface['metal'], surface['rough'], surface['wear'], surface['fx'])
        for f in bm.faces:
            for l in f.loops:
                l[lc] = c
                l[lm] = mt
    for f in bm.faces:
        f.smooth = True
    bmesh.ops.transform(bm, matrix=G2B, verts=bm.verts)
    bm.normal_update()
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    ob['layer'] = layer
    n = node or M.cur
    ob['node'] = n
    M.nodes[n]['objs'].append(ob)
    return ob


def recolor(ob, surface, where=None):
    """Repaint faces of a part; `where(centre)` gets each face centre in game axes."""
    me = ob.data
    lc = me.color_attributes['col']
    lm = me.color_attributes['mat']
    c = (*surface['col'], surface['panel'])
    mt = (surface['metal'], surface['rough'], surface['wear'], surface['fx'])
    for p in me.polygons:
        if where is None or where(B2G @ p.center):
            for li in p.loop_indices:
                lc.data[li].color = c
                lm.data[li].color = mt
    return ob


# ---- primitives -----------------------------------------------------------------------------------

_AX = {'y': Matrix.Rotation(-pi / 2, 4, 'X'), 'z': Matrix.Identity(4), 'x': Matrix.Rotation(pi / 2, 4, 'Y')}


def _bevel(bm, edges, offset, segs=1):
    if offset > 0 and edges:
        bmesh.ops.bevel(bm, geom=edges, offset=offset, offset_type='OFFSET', segments=segs, profile=0.5,
                        affect='EDGES', clamp_overlap=True)


def box(sx, sy, sz, loc=(0, 0, 0), rot=None, bevel=0.03, surf=None, taper=None, segs=1, **kw):
    """Bevelled box. taper=(tx, tz[, ox, oz]) scales and shifts the top (+Y) face."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co.x *= sx
        v.co.y *= sy
        v.co.z *= sz
        if taper and v.co.y > 0:
            v.co.x = v.co.x * taper[0] + (taper[2] if len(taper) > 2 else 0)
            v.co.z = v.co.z * taper[1] + (taper[3] if len(taper) > 3 else 0)
    _bevel(bm, bm.edges[:], min(bevel, 0.45 * min(sx, sy, sz)), segs)
    return _finish(bm, surf, loc=loc, rot=rot, **kw)


def cyl(r, h, loc=(0, 0, 0), rot=None, axis='y', segs=16, r2=None, bevel=0.0, surf=None, caps=True, **kw):
    """Cylinder or cone frustum along `axis`: radius r at the low end, r2 at the high end."""
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=caps, cap_tris=False, segments=segs, radius1=r,
                          radius2=(r if r2 is None else r2), depth=h)
    if bevel > 0 and caps:
        es = [e for e in bm.edges if abs(e.verts[0].co.z - e.verts[1].co.z) < 1e-6]
        _bevel(bm, es, bevel)
    return _finish(bm, surf, loc=loc, rot=rot, pre=_AX[axis], **kw)


def revolve(profile, loc=(0, 0, 0), rot=None, axis='y', segs=20, surf=None, **kw):
    """Lathe: profile is [(radius, position along the axis), ...]; radius 0 makes a pole."""
    bm = bmesh.new()
    rings = []
    for (r, t) in profile:
        if r <= 1e-6:
            rings.append([bm.verts.new((0, 0, t))])
        else:
            rings.append([bm.verts.new((r * cos(2 * pi * i / segs), r * sin(2 * pi * i / segs), t)) for i in range(segs)])
    for a, b in zip(rings, rings[1:]):
        if len(a) == 1 and len(b) == 1:
            continue
        for i in range(segs):
            j = (i + 1) % segs
            if len(a) == 1:
                bm.faces.new((a[0], b[i], b[j]))
            elif len(b) == 1:
                bm.faces.new((a[i], a[j], b[0]))
            else:
                bm.faces.new((a[i], a[j], b[j], b[i]))
    if len(rings[0]) > 1:
        bm.faces.new(rings[0][::-1])
    if len(rings[-1]) > 1:
        bm.faces.new(rings[-1])
    return _finish(bm, surf, loc=loc, rot=rot, pre=_AX[axis], **kw)


def arc(r, h, n=5, t0=0.0, flip=False):
    """Quarter-circle profile points for revolve(): a dome of radius r and height h starting at t0."""
    pts = [(r * cos(pi / 2 * i / n), t0 + (-1 if flip else 1) * h * sin(pi / 2 * i / n)) for i in range(n + 1)]
    pts[-1] = (0.0, pts[-1][1])
    return pts


def loft(rings, surf=None, caps=(True, True), **kw):
    """Skin between closed rings of points (each ring the same length)."""
    bm = bmesh.new()
    vr = [[bm.verts.new(p) for p in ring] for ring in rings]
    n = len(vr[0])
    for a, b in zip(vr, vr[1:]):
        for i in range(n):
            j = (i + 1) % n
            bm.faces.new((a[i], a[j], b[j], b[i]))
    if caps[0]:
        bm.faces.new(vr[0][::-1])
    if caps[1]:
        bm.faces.new(vr[-1])
    return _finish(bm, surf, **kw)


def sect(w, h, n=20, e=2.5, eb=None, cx=0.0, cy=0.0):
    """Superellipse outline with half-width w and half-height h. e: squareness of the top half
    (2 = ellipse, higher = boxier); eb: the same for the bottom half."""
    pts = []
    for k in range(n):
        a = 2 * pi * (k + 0.5) / n
        c, s = cos(a), sin(a)
        ex = e if (s >= 0 or eb is None) else eb
        x = (abs(c) ** (2 / ex)) * (1 if c >= 0 else -1) * w
        y = (abs(s) ** (2 / ex)) * (1 if s >= 0 else -1) * h
        pts.append((cx + x, cy + y))
    return pts


def _cr(p0, p1, p2, p3, t):
    return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t)


def fuselage(stations, n=20, interp=2, caps=(True, True), surf=None, axis='z', **kw):
    """Smooth body lofted through cross-sections. Each station is a dict:
    z (position along the axis), w, h (half-sizes), and optionally y, x (centre offsets), e, eb.
    `interp` extra sections are inserted between stations on a smooth curve."""
    keys = ('w', 'h', 'y', 'x', 'e', 'eb')
    st = []
    for s in stations:
        d = dict(y=0.0, x=0.0, e=2.5)
        d.update(s)
        if d.get('eb') is None:
            d['eb'] = d['e']
        st.append(d)
    full = []
    for i in range(len(st) - 1):
        a0, a1, a2, a3 = st[max(i - 1, 0)], st[i], st[i + 1], st[min(i + 2, len(st) - 1)]
        for k in range(interp + 1):
            t = k / (interp + 1)
            d = {'z': a1['z'] + (a2['z'] - a1['z']) * t}
            for key in keys:
                d[key] = _cr(a0[key], a1[key], a2[key], a3[key], t)
            lo, hi = min(a1['w'], a2['w']), max(a1['w'], a2['w'])
            d['w'] = min(max(d['w'], lo * 0.9), hi * 1.06)
            lo, hi = min(a1['h'], a2['h']), max(a1['h'], a2['h'])
            d['h'] = min(max(d['h'], lo * 0.9), hi * 1.06)
            d['e'] = max(d['e'], 1.2)
            d['eb'] = max(d['eb'], 1.2)
            full.append(d)
    full.append(dict(st[-1]))
    rings = []
    for d in full:
        ring = sect(max(d['w'], 0.004), max(d['h'], 0.004), n, d['e'], d['eb'], d['x'], d['y'])
        if axis == 'z':
            rings.append([(px, py, d['z']) for px, py in ring])
        elif axis == 'y':
            rings.append([(px, d['z'], -py) for px, py in ring])
        else:
            rings.append([(d['z'], py, -px) for px, py in ring])
    return loft(rings, surf=surf, caps=caps, **kw)


def wing(sections, m=7, surf=None, caps=(True, True), s0=0.0, s1=1.0, **kw):
    """Aerofoil surface through sections (x, z_leading, z_trailing, y, thickness).
    s0..s1 keeps only that part of the chord (0 = leading edge, 1 = trailing edge), with a flat
    cut face: use it to make a wing and its flaps as separate pieces with a real gap."""
    rings = []
    for (x, zl, zt, y, t) in sections:
        c = zl - zt
        ss = [s0 + (s1 - s0) * (0.5 * (1 - cos(pi * i / m)) if s0 == 0.0 else i / m) for i in range(m + 1)]

        def yt(s):
            return 5 * t * (0.2969 * sqrt(s) - 0.1260 * s - 0.3516 * s * s + 0.2843 * s ** 3 - 0.1036 * s ** 4)
        up = [(x, y + yt(s), zl - s * c) for s in ss]
        lo = [(x, y - yt(s), zl - s * c) for s in ss[::-1]]
        if s1 >= 1.0:
            lo = lo[1:]
        if s0 <= 0.0:
            lo = lo[:-1]
        rings.append(up + lo)
    return loft(rings, surf=surf, caps=caps, **kw)


def prism(pts, depth, loc=(0, 0, 0), rot=None, bevel=0.0, surf=None, **kw):
    """Plate: outline [(x, z), ...] in plan, `depth` thick along Y."""
    bm = bmesh.new()
    t = depth / 2
    top = [bm.verts.new((x, t, z)) for x, z in pts]
    bot = [bm.verts.new((x, -t, z)) for x, z in pts]
    bm.faces.new(top)
    bm.faces.new(bot[::-1])
    n = len(pts)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((top[i], bot[i], bot[j], top[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    _bevel(bm, bm.edges[:], min(bevel, depth * 0.45))
    return _finish(bm, surf, loc=loc, rot=rot, **kw)


def fillet(points, radius, steps=3):
    """Round the corners of a polyline (for pipes and cables)."""
    pts = [Vector(p) for p in points]
    out = [pts[0]]
    for i in range(1, len(pts) - 1):
        p = pts[i]
        d1 = (pts[i - 1] - p)
        d2 = (pts[i + 1] - p)
        r = min(radius, d1.length * 0.45, d2.length * 0.45)
        a = p + d1.normalized() * r
        b = p + d2.normalized() * r
        for k in range(steps + 1):
            t = k / steps
            out.append((1 - t) * (1 - t) * a + 2 * (1 - t) * t * p + t * t * b)
    out.append(pts[-1])
    return out


def pipe(points, r, segs=8, surf=None, caps=True, **kw):
    """Tube of radius r swept along a polyline."""
    pts = [Vector(p) for p in points]
    rings = []
    prev = None
    for i, p in enumerate(pts):
        if i == 0:
            t = pts[1] - p
        elif i == len(pts) - 1:
            t = p - pts[i - 1]
        else:
            t = (pts[i + 1] - p).normalized() + (p - pts[i - 1]).normalized()
        if t.length < 1e-9:
            t = pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]
        t.normalize()
        if prev is None:
            a = Vector((0, 1, 0)) if abs(t.y) < 0.9 else Vector((1, 0, 0))
            nrm = t.cross(a).normalized()
        else:
            nrm = (prev - t * prev.dot(t)).normalized()
        bn = t.cross(nrm)
        rings.append([tuple(p + (nrm * cos(2 * pi * k / segs) + bn * sin(2 * pi * k / segs)) * r) for k in range(segs)])
        prev = nrm
    return loft(rings, surf=surf, caps=(caps, caps), **kw)


def sphere(r, loc=(0, 0, 0), scale=(1, 1, 1), rot=None, segs=16, rings=10, surf=None, **kw):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=rings, radius=r)
    bmesh.ops.transform(bm, matrix=_AX['y'], verts=bm.verts)
    for v in bm.verts:
        v.co.x *= scale[0]
        v.co.y *= scale[1]
        v.co.z *= scale[2]
    return _finish(bm, surf, loc=loc, rot=rot, **kw)


def torus(R, r, loc=(0, 0, 0), rot=None, axis='y', segs=24, tsegs=8, surf=None, **kw):
    bm = bmesh.new()
    vs = [[bm.verts.new(((R + r * cos(2 * pi * j / tsegs)) * cos(2 * pi * i / segs),
                         (R + r * cos(2 * pi * j / tsegs)) * sin(2 * pi * i / segs),
                         r * sin(2 * pi * j / tsegs))) for j in range(tsegs)] for i in range(segs)]
    for i in range(segs):
        for j in range(tsegs):
            i2, j2 = (i + 1) % segs, (j + 1) % tsegs
            bm.faces.new((vs[i][j], vs[i2][j], vs[i2][j2], vs[i][j2]))
    return _finish(bm, surf, loc=loc, rot=rot, pre=_AX[axis], **kw)


def text(s, size, loc=(0, 0, 0), rot=None, surf=None, **kw):
    """Flat lettering in the XY plane facing +Z (before rot); use for stencilled numbers.
    Keep it 1.5 to 2 cm proud of the surface behind it."""
    cu = bpy.data.curves.new('txt', 'FONT')
    cu.body = s
    cu.size = size
    cu.align_x = 'CENTER'
    cu.align_y = 'CENTER'
    cu.resolution_u = 2
    tmp = bpy.data.objects.new('txt', cu)
    bpy.context.scene.collection.objects.link(tmp)
    dg = bpy.context.evaluated_depsgraph_get()
    dg.update()
    me = bpy.data.meshes.new_from_object(tmp.evaluated_get(dg))
    bm = bmesh.new()
    bm.from_mesh(me)
    bpy.data.objects.remove(tmp)
    bpy.data.meshes.remove(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-5)
    return _finish(bm, surf, loc=loc, rot=rot, recalc=False, **kw)


def bolts(points, r=0.03, h=0.02, normal=(0, 1, 0), surf=None, **kw):
    """Hex bolt heads at `points`, standing along `normal`."""
    bm = bmesh.new()
    q = Vector((0, 0, 1)).rotation_difference(Vector(normal).normalized()).to_matrix().to_4x4()
    for p in points:
        m = Matrix.Translation(Vector(p)) @ q @ Matrix.Translation((0, 0, h / 2))
        bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=6, radius1=r, radius2=r * 0.85, depth=h, matrix=m)
    return _finish(bm, surf or steel(0.2, 0.5), recalc=False, **kw)


def slats(n, w, h, d, loc=(0, 0, 0), pitch=0.1, along='z', tilt=0.5, surf=None, **kw):
    """A row of n louvre slats (each w wide, h thick, d deep) spaced `pitch` apart: grilles and vents."""
    out = []
    for i in range(n):
        o = (i - (n - 1) / 2) * pitch
        p = list(loc)
        p['xyz'.index(along)] += o
        out.append(box(w, h, d, tuple(p), rot=(tilt, 0, 0) if along != 'x' else (0, 0, tilt), bevel=0.0, surf=surf, **kw))
    return join(out)


# ---- combining ------------------------------------------------------------------------------------

def _forget(ob):
    for n in M.nodes.values():
        if ob in n['objs']:
            n['objs'].remove(ob)


def remove(ob):
    _forget(ob)
    me = ob.data
    bpy.data.objects.remove(ob)
    if me.users == 0:
        bpy.data.meshes.remove(me)


def join(objs):
    """Merge parts into the first one."""
    objs = [o for o in objs if o is not None]
    if len(objs) < 2:
        return objs[0] if objs else None
    bm = bmesh.new()
    for o in objs:
        bm.from_mesh(o.data)
    bm.to_mesh(objs[0].data)
    bm.free()
    for o in objs[1:]:
        remove(o)
    return objs[0]


def _boolean(ob, other, op):
    mod = ob.modifiers.new('b', 'BOOLEAN')
    mod.object = other
    mod.operation = op
    try:
        mod.solver = 'EXACT'
    except Exception:
        pass
    dg = bpy.context.evaluated_depsgraph_get()
    dg.update()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg)
    ob.modifiers.clear()
    old = ob.data
    ob.data = me
    bpy.data.meshes.remove(old)
    remove(other)
    return ob


def cut(ob, cutter):
    """Subtract `cutter` from `ob` (the cutter is consumed). The cut faces take the cutter's surface."""
    return _boolean(ob, cutter, 'DIFFERENCE')


def union(ob, other):
    return _boolean(ob, other, 'UNION')


def mirror(objs, node=None):
    """Mirrored copies (x -> -x) of one part or a list, optionally into another node."""
    single = not isinstance(objs, (list, tuple))
    out = []
    for ob in ([objs] if single else objs):
        me = ob.data.copy()
        bm = bmesh.new()
        bm.from_mesh(me)
        for v in bm.verts:
            v.co.x = -v.co.x
        bmesh.ops.reverse_faces(bm, faces=bm.faces[:])
        bm.to_mesh(me)
        bm.free()
        o2 = bpy.data.objects.new(ob.name + '_m', me)
        bpy.context.scene.collection.objects.link(o2)
        o2['layer'] = ob['layer']
        n = node or ob['node']
        o2['node'] = n
        M.nodes[n]['objs'].append(o2)
        out.append(o2)
    return out[0] if single else out


def mirror_node(src, dst, parent=None):
    """Mirror every part of node `src` into a new node `dst` across the centre plane."""
    s = M.nodes[src]
    p = parent if parent is not None else (s['parent'].replace('_L', '_R') if s['parent'] and s['parent'].endswith('_L') else s['parent'])
    cur = M.cur
    node(dst, (-s['loc'].x, s['loc'].y, s['loc'].z), p)
    M.cur = cur
    mirror(list(s['objs']), node=dst)


def tris_of(ob):
    return sum(len(p.vertices) - 2 for p in ob.data.polygons)


def count():
    """Triangles so far, per node."""
    out = {n: sum(tris_of(o) for o in M.nodes[n]['objs']) for n in M.order}
    log('tris', out, 'total', sum(out.values()))
    return out


# ---- the procedural bake material ---------------------------------------------------------------

class NT:
    def __init__(self, tree):
        self.t = tree

    def new(self, typ, **props):
        n = self.t.nodes.new(typ)
        for k, v in props.items():
            setattr(n, k, v)
        return n

    def _in(self, sock, v):
        if v is None:
            return
        if isinstance(v, bpy.types.NodeSocket):
            self.t.links.new(v, sock)
        else:
            sock.default_value = v

    def math(self, op, a, b=None, c=None, clamp=False):
        n = self.new('ShaderNodeMath', operation=op, use_clamp=clamp)
        self._in(n.inputs[0], a)
        self._in(n.inputs[1], b)
        self._in(n.inputs[2], c)
        return n.outputs[0]

    def vmath(self, op, a, b=None, scale=None):
        n = self.new('ShaderNodeVectorMath', operation=op)
        self._in(n.inputs[0], a)
        self._in(n.inputs[1], b)
        if scale is not None:
            self._in(n.inputs[3], scale)
        return n.outputs[0]

    def dist(self, a, b):
        n = self.new('ShaderNodeVectorMath', operation='DISTANCE')
        self._in(n.inputs[0], a)
        self._in(n.inputs[1], b)
        return n.outputs[1]

    def mixc(self, f, a, b):
        n = self.new('ShaderNodeMix', data_type='RGBA', blend_type='MIX', clamp_factor=True)
        self._in(n.inputs[0], f)
        self._in(n.inputs[6], a)
        self._in(n.inputs[7], b)
        return n.outputs[2]

    def mixf(self, f, a, b):
        n = self.new('ShaderNodeMix', data_type='FLOAT', clamp_factor=True)
        self._in(n.inputs[0], f)
        self._in(n.inputs[2], a)
        self._in(n.inputs[3], b)
        return n.outputs[0]

    def sstep(self, v, lo, hi, a=0.0, b=1.0):
        n = self.new('ShaderNodeMapRange', interpolation_type='SMOOTHSTEP', clamp=True)
        self._in(n.inputs[0], v)
        self._in(n.inputs[1], lo)
        self._in(n.inputs[2], hi)
        self._in(n.inputs[3], a)
        self._in(n.inputs[4], b)
        return n.outputs[0]

    def noise(self, vec, scale, detail=2.0, rough=0.55):
        n = self.new('ShaderNodeTexNoise', noise_dimensions='3D')
        self._in(n.inputs['Vector'], vec)
        n.inputs['Scale'].default_value = scale
        n.inputs['Detail'].default_value = detail
        n.inputs['Roughness'].default_value = rough
        return n.outputs[0]

    def sep(self, v):
        n = self.new('ShaderNodeSeparateXYZ')
        self.t.links.new(v, n.inputs[0])
        return n.outputs[0], n.outputs[1], n.outputs[2]

    def comb(self, x, y, z):
        n = self.new('ShaderNodeCombineXYZ')
        self._in(n.inputs[0], x)
        self._in(n.inputs[1], y)
        self._in(n.inputs[2], z)
        return n.outputs[0]

    def white(self, vec):
        n = self.new('ShaderNodeTexWhiteNoise', noise_dimensions='3D')
        self.t.links.new(vec, n.inputs['Vector'])
        return n.outputs['Value']


def _bake_material(detail, bevel_r, line_w, dirt, wear_k, panel, rivets=1.0, soot=()):
    m = bpy.data.materials.new('bake')
    m.use_nodes = True
    t = m.node_tree
    t.nodes.clear()
    N = NT(t)
    P = N.new('ShaderNodeTexCoord').outputs['Object']
    TN = N.new('ShaderNodeNewGeometry').outputs['True Normal']
    ac = N.new('ShaderNodeAttribute', attribute_name='col')
    am = N.new('ShaderNodeAttribute', attribute_name='mat')
    base, panelS = ac.outputs['Color'], ac.outputs['Alpha']
    sm = N.new('ShaderNodeSeparateColor')
    t.links.new(am.outputs['Color'], sm.inputs[0])
    metal0, rough0, wearA = sm.outputs[0], sm.outputs[1], sm.outputs[2]
    fx = am.outputs['Alpha']
    isHaz = N.math('COMPARE', fx, 1.0, 0.25)
    isCon = N.math('COMPARE', fx, 2.0, 0.25)
    notCon = N.math('SUBTRACT', 1.0, isCon)

    nb = N.noise(P, 0.7 / detail, 3.0)
    nm = N.noise(P, 3.2 / detail, 3.0)
    nf = N.noise(P, 24.0 / detail, 2.0)
    ns = N.noise(N.vmath('MULTIPLY', P, (5 / detail, 5 / detail, 0.3 / detail)), 1.0, 2.0)
    nsc = N.noise(N.vmath('MULTIPLY', P, (40 / detail, 1.2 / detail, 40 / detail)), 1.0, 1.0)

    aoi = N.new('ShaderNodeAmbientOcclusion', inside=True, only_local=True, samples=8)
    aoi.inputs['Distance'].default_value = 0.06 * detail
    edge = N.math('SUBTRACT', 1.0, aoi.outputs['AO'])
    aoo = N.new('ShaderNodeAmbientOcclusion', samples=8)
    aoo.inputs['Distance'].default_value = 0.7 * detail
    cav = N.math('SUBTRACT', 1.0, aoo.outputs['AO'])

    # Panel lines: three families of planes, staggered like brickwork.
    px, py, pz = N.sep(P)
    sx, sy, sz = [v * detail for v in panel]
    uz = N.math('DIVIDE', pz, sz)
    fz = N.math('FLOOR', uz)
    uy = N.math('ADD', N.math('DIVIDE', py, sy), N.white(N.comb(fz, 0.0, 3.7)))
    fy = N.math('FLOOR', uy)
    ux = N.math('ADD', N.math('DIVIDE', px, sx), N.white(N.comb(fy, fz, 1.3)))
    fxx = N.math('FLOOR', ux)
    tnx, tny, tnz = N.sep(TN)

    def line(u, size, tn, along):
        fr = N.math('FRACT', u)
        d = N.math('MULTIPLY', N.math('MINIMUM', fr, N.math('SUBTRACT', 1.0, fr)), size)
        s = N.math('SQRT', N.math('MAXIMUM', N.math('SUBTRACT', 1.0, N.math('MULTIPLY', tn, tn)), 1e-4))
        ds = N.math('DIVIDE', d, s)                      # distance to the seam, measured on the surface
        ln = N.sstep(N.math('DIVIDE', ds, line_w), 0.45, 1.0, 1.0, 0.0)
        # A row of rivets just inside the seam.
        band = N.sstep(N.math('ABSOLUTE', N.math('SUBTRACT', ds, 0.04 * detail)), 0.0, 0.012 * detail, 1.0, 0.0)
        rs = 0.1 * detail
        fr2 = N.math('FRACT', N.math('DIVIDE', along, rs))
        dot = N.sstep(N.math('MULTIPLY', N.math('ABSOLUTE', N.math('SUBTRACT', fr2, 0.5)), rs), 0.0, 0.012 * detail, 1.0, 0.0)
        return ln, N.math('MULTIPLY', band, dot)

    lx, rx = line(ux, sx, tnx, N.math('ADD', py, pz))
    ly, ry = line(uy, sy, tny, N.math('ADD', px, pz))
    lz, rz = line(uz, sz, tnz, N.math('ADD', px, py))
    L = N.math('MULTIPLY', N.math('MAXIMUM', N.math('MAXIMUM', lx, ly), lz), panelS)
    RV = N.math('MULTIPLY', N.math('MAXIMUM', N.math('MAXIMUM', rx, ry), rz), N.math('MULTIPLY', panelS, rivets))
    cell = N.white(N.comb(fxx, fy, fz))

    # Base colour: hazard stripes, per-panel tone, fading.
    stripe = N.math('GREATER_THAN', N.math('FRACT', N.math('DIVIDE', N.math('ADD', N.math('ADD', px, py), pz), 0.34 * detail)), 0.5)
    haz = N.mixc(stripe, (0.80, 0.50, 0.03, 1), (0.016, 0.016, 0.016, 1))
    c = N.mixc(isHaz, base, haz)
    tone = N.math('ADD', 1.0, N.math('MULTIPLY', N.math('MULTIPLY', N.math('SUBTRACT', cell, 0.5), 0.09), panelS))
    fade = N.math('ADD', 0.88, N.math('MULTIPLY', nb, 0.24))
    c = N.vmath('SCALE', c, scale=N.math('MULTIPLY', tone, fade))

    # Grime: in cavities, in the panel lines, and in streaks that run downward.
    g = N.math('MULTIPLY', N.math('MULTIPLY', cav, 1.5), N.math('ADD', 0.4, nm))
    g = N.math('ADD', g, N.math('MULTIPLY', L, 0.45))
    st = N.math('MULTIPLY', N.math('MULTIPLY', N.math('MAXIMUM', N.math('SUBTRACT', ns, 0.52), 0.0), 1.6), N.math('ADD', 0.25, cav))
    g = N.math('MULTIPLY', N.math('ADD', g, st), dirt, clamp=True)
    c = N.mixc(N.math('MULTIPLY', g, 0.8), c, (0.035, 0.028, 0.02, 1))
    c = N.vmath('SCALE', c, scale=N.math('SUBTRACT', 1.0, N.math('ADD', N.math('MULTIPLY', L, 0.5), N.math('MULTIPLY', RV, 0.3))))
    up = N.math('MAXIMUM', tnz, 0.0)
    dust = N.math('MULTIPLY', N.math('MULTIPLY', N.math('MULTIPLY', up, up), N.math('ADD', 0.15, N.math('MULTIPLY', nb, 0.6))), 0.4 * dirt)
    c = N.mixc(dust, c, (0.3, 0.27, 0.22, 1))

    # Soot around exhausts and muzzles.
    sootAll = None
    for (sxg, syg, szg, sr) in soot:
        cb = G2B @ Vector((sxg, syg, szg))
        m1 = N.sstep(N.dist(P, (cb.x, cb.y, cb.z)), sr * 0.2, sr, 1.0, 0.0)
        sootAll = m1 if sootAll is None else N.math('MAXIMUM', sootAll, m1)
    if sootAll is not None:
        sootAll = N.math('MULTIPLY', sootAll, N.math('ADD', 0.45, N.math('MULTIPLY', nm, 0.9)), clamp=True)
        c = N.mixc(N.math('MULTIPLY', sootAll, 0.88), c, (0.012, 0.011, 0.01, 1))

    # Chipped paint on convex edges, scratches on flats.
    e2 = N.math('MULTIPLY', edge, N.sstep(cav, 0.2, 0.55, 1.0, 0.0))
    field = N.math('MULTIPLY', e2, 1.6)
    field = N.math('ADD', field, N.math('MULTIPLY', N.math('SUBTRACT', nf, 0.5), 1.1))
    field = N.math('ADD', field, N.math('MULTIPLY', N.math('SUBTRACT', nm, 0.5), 0.7))
    field = N.math('ADD', field, N.math('MULTIPLY', N.math('SUBTRACT', nsc, 0.5), 0.5))
    w = N.math('MULTIPLY', wearA, wear_k)
    chip = N.math('MULTIPLY', N.sstep(field, 0.62, 0.74), w)
    prim = N.math('MULTIPLY', N.sstep(field, 0.48, 0.62), w)
    scr = N.math('MULTIPLY', N.sstep(N.math('ADD', N.math('MULTIPLY', nsc, 0.75), N.math('MULTIPLY', nm, 0.35)), 0.80, 0.86), N.math('MULTIPLY', w, 0.7))
    chipAll = N.math('MAXIMUM', chip, scr, clamp=True)
    c = N.mixc(N.math('MULTIPLY', prim, 0.6), c, (0.06, 0.045, 0.04, 1))
    bare = N.mixc(isCon, (0.44, 0.43, 0.42, 1), (0.6, 0.58, 0.55, 1))
    c = N.mixc(chipAll, c, bare)
    cm = N.math('MULTIPLY', chipAll, notCon)
    metal = N.mixf(cm, metal0, 1.0)
    rough = N.math('ADD', N.math('ADD', rough0, N.math('MULTIPLY', N.math('SUBTRACT', nf, 0.5), 0.18)), N.math('MULTIPLY', g, 0.3))
    rough = N.mixf(cm, rough, 0.34)
    if sootAll is not None:
        rough = N.mixf(N.math('MULTIPLY', sootAll, 0.7), rough, 0.8)
    rough = N.math('MAXIMUM', N.math('MINIMUM', rough, 1.0), 0.06)

    height = N.math('SUBTRACT', N.math('MULTIPLY', N.math('SUBTRACT', nf, 0.5), 0.12), N.math('ADD', N.math('ADD', L, N.math('MULTIPLY', RV, 0.45)), N.math('MULTIPLY', chipAll, 0.25)))
    bev = N.new('ShaderNodeBevel', samples=6)
    bev.inputs['Radius'].default_value = bevel_r
    bump = N.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = 1.0
    bump.inputs['Distance'].default_value = 0.008 * detail
    t.links.new(height, bump.inputs['Height'])
    t.links.new(bev.outputs[0], bump.inputs['Normal'])

    out = N.new('ShaderNodeOutputMaterial')
    bsdf = N.new('ShaderNodeBsdfPrincipled')
    t.links.new(c, bsdf.inputs['Base Color'])
    t.links.new(metal, bsdf.inputs['Metallic'])
    t.links.new(rough, bsdf.inputs['Roughness'])
    t.links.new(bump.outputs[0], bsdf.inputs['Normal'])
    em = {}
    for key, sock in (('color', c), ('rough', rough), ('metal', metal)):
        e = N.new('ShaderNodeEmission')
        t.links.new(sock, e.inputs['Color'])
        em[key] = e
    tex = N.new('ShaderNodeTexImage')
    t.nodes.active = tex
    tex.select = True

    def route(key):
        for l in list(out.inputs['Surface'].links):
            t.links.remove(l)
        t.links.new((bsdf if key == 'bsdf' else em[key]).outputs[0], out.inputs['Surface'])
    return m, tex, route


# ---- finishing: join, unwrap, bake, export, preview ---------------------------------------------

def _gpu():
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    try:
        prefs = bpy.context.preferences.addons['cycles'].preferences
        prefs.compute_device_type = 'METAL'
        prefs.get_devices()
        for d in prefs.devices:
            d.use = (d.type == 'METAL')
        sc.cycles.device = 'GPU'
    except Exception as e:
        log('GPU setup failed, using CPU:', e)


def _pixels(img):
    a = np.empty(img.size[0] * img.size[1] * 4, np.float32)
    img.pixels.foreach_get(a)
    return a.reshape(img.size[1], img.size[0], 4)


def _save(name, arr, colorspace, quality):
    h, w = arr.shape[:2]
    img = bpy.data.images.new(name, w, h, alpha=False)
    img.colorspace_settings.name = colorspace
    img.pixels.foreach_set(arr.astype(np.float32).ravel())
    path = os.path.join(OUT, name + '.jpg')
    img.file_format = 'JPEG'
    img.save(filepath=path, quality=quality)
    bpy.data.images.remove(img)
    out = bpy.data.images.load(path)
    out.colorspace_settings.name = colorspace
    return out


def _gltf_group():
    g = bpy.data.node_groups.get('glTF Material Output')
    if g is None:
        g = bpy.data.node_groups.new('glTF Material Output', 'ShaderNodeTree')
        g.interface.new_socket(name='Occlusion', in_out='INPUT', socket_type='NodeSocketFloat')
        g.nodes.new('NodeGroupInput')
    return g


def _final_material(name, icol, iorm, inor):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    t = m.node_tree
    t.nodes.clear()
    out = t.nodes.new('ShaderNodeOutputMaterial')
    b = t.nodes.new('ShaderNodeBsdfPrincipled')
    t.links.new(b.outputs[0], out.inputs['Surface'])
    tc = t.nodes.new('ShaderNodeTexImage')
    tc.image = icol
    t.links.new(tc.outputs['Color'], b.inputs['Base Color'])
    to = t.nodes.new('ShaderNodeTexImage')
    to.image = iorm
    sp = t.nodes.new('ShaderNodeSeparateColor')
    t.links.new(to.outputs['Color'], sp.inputs[0])
    t.links.new(sp.outputs[1], b.inputs['Roughness'])
    t.links.new(sp.outputs[2], b.inputs['Metallic'])
    gn = t.nodes.new('ShaderNodeGroup')
    gn.node_tree = _gltf_group()
    t.links.new(sp.outputs[0], gn.inputs['Occlusion'])
    tn = t.nodes.new('ShaderNodeTexImage')
    tn.image = inor
    nm = t.nodes.new('ShaderNodeNormalMap')
    t.links.new(tn.outputs['Color'], nm.inputs['Color'])
    t.links.new(nm.outputs[0], b.inputs['Normal'])
    return m


def _simple_material(name, col, metal, rough, emit=None, strength=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes.get('Principled BSDF')
    b.inputs['Base Color'].default_value = (*col, 1)
    b.inputs['Metallic'].default_value = metal
    b.inputs['Roughness'].default_value = rough
    if emit:
        b.inputs['Emission Color'].default_value = (*emit, 1)
        b.inputs['Emission Strength'].default_value = strength
    return m


def end(tex=2048, detail=1.0, samples=24, ao_dist=1.0, sharp=50, bevel_r=0.025, line_w=0.014, dirt=1.0, wear=1.0,
        panel=(0.85, 1.25, 0.7), glow=(0.1, 0.6, 1.0), glow_strength=8.0, glass=(0.012, 0.03, 0.045),
        preview=True, poses=None, views=None, ground=None, cavity=0.35, margin=0.0035, preview_size=(800, 560),
        rivets=1.0, soot=()):
    """Join everything, unwrap into one atlas, bake, split back into the pivot nodes, export
    out/<name>.glb, check it, and render preview/<name>.jpg.
      tex: atlas size. detail: scales panel spacing, noise and wear features (use >1 for big ships).
      glow: emissive colour of the `glow` material. poses: {label: [(node, rx, ry, rz), ...]} extra
      previews with nodes rotated the way the game does it (three.js XYZ Euler, radians).
      ground: height of the preview ground plane (default: just under the model).
      rivets: 0..1 strength of the rivet rows beside panel seams (use 0 on 1024 atlases of big things).
      soot: [(x, y, z, radius), ...] in game axes: blackened areas around exhausts and muzzles.
      views: preview cameras [(azimuth, elevation[, zoom[, (x, y, z) target]]), ...]; azimuth is
      measured from the model's front toward its left."""
    sc = bpy.context.scene
    name = M.name
    tex = int(os.environ.get('FLY_TEX', tex))
    samples = int(os.environ.get('FLY_SAMPLES', samples))
    count()
    paint_objs = [o for n in M.order for o in M.nodes[n]['objs'] if o['layer'] == 'paint']

    # 1. One mesh for baking, remembering which node each face belongs to.
    bm = bmesh.new()
    bm.loops.layers.float_color.new('col')
    bm.loops.layers.float_color.new('mat')
    bm.faces.layers.int.new('nid')
    for i, nname in enumerate(M.order):
        for ob in M.nodes[nname]['objs']:
            if ob['layer'] != 'paint':
                continue
            for f in bm.faces:
                f.tag = True
            bm.from_mesh(ob.data)
            nid = bm.faces.layers.int['nid']
            for f in bm.faces:
                if not f.tag:
                    f[nid] = i
                    f.tag = True
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    th = radians(sharp)
    for f in bm.faces:
        f.smooth = True
    for e in bm.edges:
        e.smooth = (len(e.link_faces) == 2 and e.calc_face_angle(0.0) < th)
    me = bpy.data.meshes.new('bake')
    bm.to_mesh(me)
    bm.free()
    bake = bpy.data.objects.new('bake', me)
    sc.collection.objects.link(bake)
    pid = set(id(o) for o in paint_objs)
    for nd in M.nodes.values():
        nd['objs'] = [o for o in nd['objs'] if id(o) not in pid]
    for ob in paint_objs:
        old = ob.data
        bpy.data.objects.remove(ob)
        bpy.data.meshes.remove(old)
    mod = bake.modifiers.new('wn', 'WEIGHTED_NORMAL')
    mod.keep_sharp = True
    mod.weight = 50
    dg = bpy.context.evaluated_depsgraph_get()
    dg.update()
    me2 = bpy.data.meshes.new_from_object(bake.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg)
    bake.modifiers.clear()
    bake.data = me2
    bpy.data.meshes.remove(me)

    # 2. Unwrap.
    for o in sc.objects:
        o.select_set(False)
    bake.select_set(True)
    bpy.context.view_layer.objects.active = bake
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=radians(66), island_margin=margin, area_weight=0.0, correct_aspect=True, scale_to_bounds=False)
    try:
        bpy.ops.uv.pack_islands(rotate=True, margin=margin)
    except Exception as e:
        log('pack_islands skipped:', e)
    bpy.ops.object.mode_set(mode='OBJECT')
    log('unwrapped', len(bake.data.polygons), 'faces', round(time.time() - M.t0, 1), 's')

    # 3. Bake.
    _gpu()
    if sc.world is None:
        sc.world = bpy.data.worlds.new('w')
    sc.world.light_settings.distance = ao_dist
    mat, texnode, route = _bake_material(detail, bevel_r, line_w, dirt, wear, panel, rivets, soot)
    bake.data.materials.clear()
    bake.data.materials.append(mat)
    sc.render.bake.margin = max(4, tex // 256)
    sc.render.bake.use_clear = True

    def run(key, btype, colorspace, smp):
        img = bpy.data.images.new('bake_' + key, tex, tex, alpha=False)
        img.colorspace_settings.name = colorspace
        texnode.image = img
        route('bsdf' if btype != 'EMIT' else key)
        sc.cycles.samples = smp
        t1 = time.time()
        bpy.ops.object.bake(type=btype)
        log('baked', key, round(time.time() - t1, 1), 's')
        return img

    i_col = run('color', 'EMIT', 'sRGB', samples)
    i_rough = run('rough', 'EMIT', 'Non-Color', max(8, samples // 2))
    i_metal = run('metal', 'EMIT', 'Non-Color', max(8, samples // 2))
    i_ao = run('ao', 'AO', 'Non-Color', samples * 3)
    i_nor = run('normal', 'NORMAL', 'Non-Color', samples)
    col = _pixels(i_col)
    ao = _pixels(i_ao)[..., 0]
    col[..., :3] *= (1.0 - cavity + cavity * ao[..., None]) ** (1 / 2.2)
    orm = np.stack([ao, _pixels(i_rough)[..., 0], _pixels(i_metal)[..., 0], np.ones_like(ao)], -1)
    nor = _pixels(i_nor)
    f_col = _save(name + '_color', col, 'sRGB', 88)
    f_orm = _save(name + '_orm', orm, 'Non-Color', 86)
    f_nor = _save(name + '_normal', nor, 'Non-Color', 92)
    for im in (i_col, i_rough, i_metal, i_ao, i_nor):
        bpy.data.images.remove(im)

    # 4. Split back into nodes and build the hierarchy.
    body = _final_material(name, f_col, f_orm, f_nor)
    m_glow = _simple_material('glow', (0, 0, 0), 0.0, 0.5, glow, glow_strength)
    m_glass = _simple_material('glass', glass, 1.0, 0.05)
    finals = {}
    total = 0
    src = bake.data
    for i, nname in enumerate(M.order):
        nd = M.nodes[nname]
        bm = bmesh.new()
        bm.from_mesh(src)
        nid = bm.faces.layers.int['nid']
        kill = [f for f in bm.faces if f[nid] != i]
        if kill:
            bmesh.ops.delete(bm, geom=kill, context='FACES')
        for f in bm.faces:
            f.material_index = 0
        slots = [body]
        for layer, mt in (('glow', m_glow), ('glass', m_glass)):
            obs = [o for o in nd['objs'] if o['layer'] == layer]
            if not obs:
                continue
            slots.append(mt)
            for o in obs:
                for f in bm.faces:
                    f.tag = True
                bm.from_mesh(o.data)
                for f in bm.faces:
                    if not f.tag:
                        f.material_index = len(slots) - 1
                        f.tag = True
        ng = [f for f in bm.faces if len(f.verts) > 3]
        if ng:
            bmesh.ops.triangulate(bm, faces=ng)
        pivot_b = G2B @ nd['loc']
        bmesh.ops.translate(bm, vec=-pivot_b, verts=bm.verts[:])
        if len(bm.faces) == 0:
            bm.free()
            ob = bpy.data.objects.new(nname, None)
            ob.empty_display_size = 0.2
        else:
            fm = bpy.data.meshes.new(nname)
            bm.to_mesh(fm)
            bm.free()
            for an in ('col', 'mat'):
                a = fm.color_attributes.get(an)
                if a:
                    fm.color_attributes.remove(a)
            a = fm.attributes.get('nid')
            if a:
                fm.attributes.remove(a)
            for mt in slots:
                fm.materials.append(mt)
            ob = bpy.data.objects.new(nname, fm)
            total += sum(len(p.vertices) - 2 for p in fm.polygons)
            log('node', nname, [m.name for m in slots], [sum(1 for p in fm.polygons if p.material_index == k) for k in range(len(slots))])
        sc.collection.objects.link(ob)
        finals[nname] = ob
    for nname in M.order:
        nd = M.nodes[nname]
        ob = finals[nname]
        if nd['parent']:
            ob.parent = finals[nd['parent']]
            ob.location = G2B @ (nd['loc'] - M.nodes[nd['parent']]['loc'])
        else:
            ob.location = G2B @ nd['loc']
    for nname in M.order:
        for o in list(M.nodes[nname]['objs']):
            if o['layer'] != 'paint':
                old = o.data
                bpy.data.objects.remove(o)
                bpy.data.meshes.remove(old)
    bpy.data.objects.remove(bake)
    empties = []
    for mk in M.markers:
        e = bpy.data.objects.new(mk['name'], None)
        e.empty_display_size = 0.2
        sc.collection.objects.link(e)
        rg = Vector((0, 0, 1)).rotation_difference(mk['dir']).to_matrix().to_4x4()
        rb = G2B @ rg @ B2G
        e.rotation_mode = 'QUATERNION'
        e.rotation_quaternion = rb.to_quaternion()
        par = mk['parent']
        if par:
            e.parent = finals[par]
            e.location = G2B @ (mk['loc'] - M.nodes[par]['loc'])
        else:
            e.location = G2B @ mk['loc']
        empties.append(e)
    bpy.context.view_layer.update()

    # 5. Export and check.
    path = os.path.join(OUT, name + '.glb')
    for o in sc.objects:
        o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_yup=True, export_apply=False,
                              export_image_format='AUTO', export_tangents=True, export_materials='EXPORT',
                              export_vertex_color='NONE', export_animations=False, export_cameras=False,
                              export_lights=False, export_extras=False, use_selection=False)
    info = check_glb(path)
    info['tris_blender'] = total
    info['seconds'] = round(time.time() - M.t0, 1)
    with open(os.path.join(OUT, name + '.json'), 'w') as f:
        json.dump(info, f, indent=1)
    log('exported', path, info['bytes'], 'bytes', info['tris'], 'tris', 'nodes', info['nodes'])
    if info['problems']:
        log('PROBLEMS', info['problems'])

    # 6. Preview renders.
    if preview:
        render_preview(name, finals, views=views, ground=ground, size=preview_size)
        for label, pose_list in (poses or {}).items():
            for (nn, rx, ry, rz) in pose_list:
                pose(finals[nn], rx, ry, rz)
            render_preview(name + '_' + label, finals, views=views, ground=ground, size=preview_size)
            for (nn, rx, ry, rz) in pose_list:
                pose(finals[nn], 0, 0, 0)
    log('done', name, round(time.time() - M.t0, 1), 's')
    return info


def pose(ob, rx, ry, rz):
    """Rotate a node the way the game will: three.js Euler XYZ in game axes."""
    rg = (Matrix.Rotation(rx, 4, 'X') @ Matrix.Rotation(ry, 4, 'Y') @ Matrix.Rotation(rz, 4, 'Z'))
    rb = G2B @ rg @ B2G
    ob.rotation_mode = 'QUATERNION'
    ob.rotation_quaternion = rb.to_quaternion()


def check_glb(path):
    """Parse a GLB and report nodes, triangles, materials and anything that breaks the contract."""
    with open(path, 'rb') as f:
        data = f.read()
    jlen = struct.unpack('<I', data[12:16])[0]
    js = json.loads(data[20:20 + jlen])
    problems = []
    names = []
    for n in js.get('nodes', []):
        names.append(n.get('name'))
        if 'mesh' in n or True:
            r = n.get('rotation')
            s = n.get('scale')
            is_marker = 'mesh' not in n and not n.get('children')
            if r and not is_marker and max(abs(r[0]), abs(r[1]), abs(r[2])) > 1e-4:
                problems.append('rotation on ' + str(n.get('name')))
            if s and max(abs(s[0] - 1), abs(s[1] - 1), abs(s[2] - 1)) > 1e-4:
                problems.append('scale on ' + str(n.get('name')))
    tris = 0
    for m in js.get('meshes', []):
        for p in m['primitives']:
            if 'indices' in p:
                tris += js['accessors'][p['indices']]['count'] // 3
            else:
                tris += js['accessors'][p['attributes']['POSITION']]['count'] // 3
    mats = [m.get('name') for m in js.get('materials', [])]
    occ = any('occlusionTexture' in m for m in js.get('materials', []))
    return dict(file=os.path.basename(path), bytes=len(data), tris=tris, nodes=names, materials=mats,
                images=len(js.get('images', [])), occlusion=occ, problems=problems,
                translations={n.get('name'): [round(v, 4) for v in n.get('translation', [0, 0, 0])] for n in js.get('nodes', [])})


def _world():
    sc = bpy.context.scene
    w = bpy.data.worlds.new('sky')
    w.use_nodes = True
    t = w.node_tree
    t.nodes.clear()
    out = t.nodes.new('ShaderNodeOutputWorld')
    bg = t.nodes.new('ShaderNodeBackground')
    sky = t.nodes.new('ShaderNodeTexSky')
    try:
        sky.sky_type = 'MULTIPLE_SCATTERING'
    except Exception:
        pass
    sky.sun_elevation = radians(38)
    sky.sun_rotation = radians(215)
    try:
        sky.sun_intensity = 1.0
        sky.sun_size = radians(2.0)
    except Exception:
        pass
    t.links.new(sky.outputs[0], bg.inputs['Color'])
    bg.inputs['Strength'].default_value = 0.045
    t.links.new(bg.outputs[0], out.inputs['Surface'])
    sc.world = w


def render_preview(label, finals, views=None, ground=None, size=(800, 560), samples=40):
    sc = bpy.context.scene
    _gpu()
    _world()
    bpy.context.view_layer.update()
    lo = Vector((1e9, 1e9, 1e9))
    hi = Vector((-1e9, -1e9, -1e9))
    for ob in finals.values():
        if ob.type != 'MESH':
            continue
        for c in ob.bound_box:
            p = ob.matrix_world @ Vector(c)
            for k in range(3):
                lo[k] = min(lo[k], p[k])
                hi[k] = max(hi[k], p[k])
    ctr = (lo + hi) / 2
    rad = (hi - lo).length / 2
    gz = lo.z - 0.002 if ground is None else ground
    pm = bpy.data.meshes.new('ground')
    bm = bmesh.new()
    s = max(60.0, rad * 12)
    for x, y in ((-s, -s), (s, -s), (s, s), (-s, s)):
        bm.verts.new((ctr.x + x, ctr.y + y, gz))
    bm.faces.new(bm.verts[:])
    bm.to_mesh(pm)
    bm.free()
    gm = bpy.data.materials.new('ground')
    gm.use_nodes = True
    gb = gm.node_tree.nodes.get('Principled BSDF')
    gb.inputs['Base Color'].default_value = (0.2, 0.2, 0.19, 1)
    gb.inputs['Roughness'].default_value = 0.85
    pm.materials.append(gm)
    gp = bpy.data.objects.new('ground', pm)
    sc.collection.objects.link(gp)
    cam_d = bpy.data.cameras.new('cam')
    cam_d.lens = 60
    cam_d.clip_end = 5000
    cam = bpy.data.objects.new('cam', cam_d)
    sc.collection.objects.link(cam)
    sc.camera = cam
    sc.render.resolution_x, sc.render.resolution_y = size
    sc.render.resolution_percentage = 100
    sc.cycles.samples = samples
    try:
        sc.cycles.use_denoising = True
    except Exception:
        pass
    sc.view_settings.view_transform = 'Standard'
    sc.render.image_settings.file_format = 'JPEG'
    sc.render.image_settings.quality = 90
    half = math.atan(18 / cam_d.lens) * (size[1] / size[0])
    dist = rad / math.tan(half) * 0.82
    shots = []
    for i, v in enumerate(views or [(35, 16), (215, 28)]):
        az, el = v[0], v[1]
        zoom = v[2] if len(v) > 2 else 1.0
        tgt = (G2B @ Vector(v[3])) if len(v) > 3 else ctr
        a, e = radians(az), radians(el)
        # az measured from the model's front (+Z in game axes = -Y in Blender), toward its left (+X).
        d = Vector((sin(a) * cos(e), -cos(a) * cos(e), sin(e)))
        cam.location = tgt + d * dist / zoom
        cam.rotation_mode = 'QUATERNION'
        cam.rotation_quaternion = (-d).to_track_quat('-Z', 'Y')
        p = os.path.join(PREVIEW, '_%s_%d.jpg' % (label, i))
        sc.render.filepath = p
        bpy.ops.render.render(write_still=True)
        shots.append(p)
    imgs = [bpy.data.images.load(p) for p in shots]
    tiles = [_pixels(im) for im in imgs]
    if len(tiles) % 2 and len(tiles) > 1:
        tiles.append(np.zeros_like(tiles[0]))
    rows = [np.concatenate(tiles[i:i + 2], axis=1) for i in range(0, len(tiles), 2)] if len(tiles) > 1 else tiles
    arr = np.concatenate(rows[::-1], axis=0)
    out = bpy.data.images.new('sheet', arr.shape[1], arr.shape[0], alpha=False)
    out.pixels.foreach_set(arr.ravel())
    out.file_format = 'JPEG'
    out.save(filepath=os.path.join(PREVIEW, label + '.jpg'), quality=88)
    for im in imgs:
        bpy.data.images.remove(im)
    bpy.data.images.remove(out)
    for p in shots:
        os.remove(p)
    bpy.data.objects.remove(gp)
    bpy.data.objects.remove(cam)
    log('preview', label)
