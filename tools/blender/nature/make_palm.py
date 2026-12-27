# Builds a coconut palm as real geometry (trunk rings, fronds with individual leaflets, old hanging
# fronds, nuts), coloured per vertex. Poly Haven has no palm, so this one is made here; it is only
# ever seen through the impostor bake (a few centimetres per pixel), where leaflets resolve as feathering.
#   Blender -b -P make_palm.py -P bake_tree.py -- palm out --object palm
import bpy, bmesh, math, random
from mathutils import Vector, Matrix

random.seed(7)
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
bm = bmesh.new()
col = bm.loops.layers.float_color.new('Col')
TRUNK, LEAF = 0, 1
Z = Vector((0, 0, 1))

def quad(a, b, c, d, ca, cb, cc, cd, mat):
    f = bm.faces.new([bm.verts.new(a), bm.verts.new(b), bm.verts.new(c), bm.verts.new(d)])
    f.material_index = mat; f.smooth = True
    for l, cl in zip(f.loops, (ca, cb, cc, cd)): l[col] = (cl[0], cl[1], cl[2], 1.0)

def mix(a, b, t): return tuple(a[i] + (b[i] - a[i]) * t for i in range(3))
def jit(c, k): 
    j = 1 + random.uniform(-k, k)
    return (c[0] * j, c[1] * j, c[2] * j)

# ---- trunk: a leaning, slightly S-curved column with leaf-scar rings ---------------------------
H = 8.6; SEG = 10; RINGS = 150
lean_dir = Vector((1, 0.35, 0)).normalized(); LEAN = 1.5
def axis(h):
    t = max(0.0, h / H)
    return lean_dir * (LEAN * t ** 1.7) + Vector((math.sin(t * 5.0) * 0.07, math.cos(t * 3.7) * 0.06, h))
def radius(h):
    t = h / H
    return 0.15 + 0.07 * (1 - t) + 0.17 * math.exp(-h / 0.45) + 0.03 * math.exp(-(H - h) / 0.5)
prev = None
for r in range(RINGS + 1):
    h = H * r / RINGS
    c = axis(h); tan = (axis(h + 0.05) - axis(h - 0.05)).normalized()
    u = tan.cross(Vector((0, 1, 0))).normalized(); v = tan.cross(u)
    ring_bump = 1 + 0.035 * (1 if r % 3 == 0 else 0)
    base = mix((0.30, 0.25, 0.19), (0.38, 0.34, 0.27), h / H)
    dark = 0.55 if r % 3 == 0 else (0.9 if r % 3 == 1 else 1.0)
    ring = []
    for s in range(SEG):
        a = 2 * math.pi * s / SEG
        streak = 0.85 + 0.3 * random.random()
        ring.append((c + (u * math.cos(a) + v * math.sin(a)) * radius(h) * ring_bump, tuple(x * dark * streak for x in base)))
    if prev:
        for s in range(SEG):
            a0, a1 = prev[s], prev[(s + 1) % SEG]; b0, b1 = ring[s], ring[(s + 1) % SEG]
            quad(a0[0], a1[0], b1[0], b0[0], a0[1], a1[1], b1[1], b0[1], TRUNK)
    prev = ring
top = axis(H)

# ---- fronds -------------------------------------------------------------------------------------------
def frond(yaw, elev, droop, length, green, tip_green, n_leaf=46, ragged=0.0, width=0.055):
    f = Vector((math.cos(yaw), math.sin(yaw), 0)); s = Z.cross(f)
    twist = random.uniform(-0.25, 0.25)
    pts = []; p = top + f * 0.12 + Z * 0.15; step = length / n_leaf
    for i in range(n_leaf + 1):
        t = i / n_leaf
        a = elev - droop * t ** 1.35
        d = (f * math.cos(a) + Z * math.sin(a)).normalized()
        pts.append((p.copy(), d)); p += d * step
    rach = (0.34, 0.33, 0.11)
    for i in range(n_leaf):                                     # rachis: two crossed tapering strips
        (p0, d0), (p1, d1) = pts[i], pts[i + 1]
        w0 = 0.035 * (1 - i / n_leaf) + 0.006; w1 = 0.035 * (1 - (i + 1) / n_leaf) + 0.006
        n0 = d0.cross(s).normalized()
        for side in (s, n0):
            quad(p0 - side * w0, p0 + side * w0, p1 + side * w1, p1 - side * w1, rach, rach, rach, rach, LEAF)
    for i in range(int(n_leaf * 0.1), n_leaf + 1):                # leaflets, a pair at every station
        t = i / n_leaf
        p0, d = pts[i]
        n = s.cross(d).normalized()
        if n.z < 0: n = -n
        ll = (0.95 * math.sin(math.pi * (0.08 + 0.92 * t)) ** 0.55 + 0.12) * (0.75 + length / 16)
        for sg in (-1, 1):
            if random.random() < ragged: continue
            side = (s * sg * math.cos(twist) + n * math.sin(twist) * sg).normalized()
            ld = (side * 0.8 + d * (0.62 - 0.25 * t) + n * 0.22).normalized()
            L = ll * random.uniform(0.85, 1.1)
            c0 = jit(mix(green, tip_green, 0.25), 0.18); c1 = jit(mix(green, tip_green, 0.9), 0.18)
            a = p0.copy(); K = 4
            w = ld.cross(n).normalized()
            for k in range(K):
                sag = (ld + Vector((0, 0, -1)) * (0.2 + 0.45 * (k + 1) / K) * (0.6 + 0.8 * t)).normalized()
                b = a + sag * (L / K)
                wa = width * (1 - 0.8 * (k / K) ** 1.5); wb = width * (1 - 0.8 * ((k + 1) / K) ** 1.5)
                ca = mix(c0, c1, k / K); cb = mix(c0, c1, (k + 1) / K)
                quad(a - w * wa, a + w * wa, b + w * wb, b - w * wb, ca, ca, cb, cb, LEAF)
                a = b

N = 26
for i in range(N):
    u = i / (N - 1)                                             # 0 newest (upright) .. 1 oldest (hanging)
    yaw = i * 2.39996 + random.uniform(-0.2, 0.2)
    elev = math.radians(78 - 100 * u ** 0.85) + random.uniform(-0.08, 0.08)
    droop = 0.75 + 0.75 * u + random.uniform(-0.1, 0.1)
    length = 3.3 + 1.5 * math.sin(math.pi * min(1, u * 1.15)) + random.uniform(-0.2, 0.2)
    young, mid, old = (0.115, 0.20, 0.04), (0.065, 0.14, 0.025), (0.16, 0.175, 0.045)
    g = mix(young, mid, min(1, u * 2.2)) if u < 0.7 else mix(mid, old, (u - 0.7) / 0.3)
    g = jit(g, 0.22)
    frond(yaw, elev, droop, length, g, mix(g, (0.24, 0.27, 0.08), 0.35))
for i in range(4):                                              # dead fronds hanging against the trunk
    frond(i * 1.7 + 0.6, math.radians(-48 - 8 * i), 0.45, 3.0 + 0.3 * i, (0.26, 0.17, 0.08), (0.34, 0.24, 0.12), n_leaf=34, ragged=0.35)

# crown shaft and nuts
def blob(c, r, colr, mat, sx=1, sz=1, seg=8):
    prevr = None
    for i in range(seg + 1):
        th = math.pi * i / seg
        ring = [c + Vector((math.sin(th) * math.cos(2 * math.pi * j / seg) * r * sx, math.sin(th) * math.sin(2 * math.pi * j / seg) * r * sx, math.cos(th) * r * sz)) for j in range(seg)]
        if prevr:
            for j in range(seg):
                cc = jit(colr, 0.15)
                quad(prevr[j], prevr[(j + 1) % seg], ring[(j + 1) % seg], ring[j], cc, cc, cc, cc, mat)
        prevr = ring
blob(top + Z * 0.05, 0.3, (0.27, 0.24, 0.12), TRUNK, sx=1.0, sz=1.6)
for i in range(7):
    a = i * 0.9
    blob(top + Vector((math.cos(a) * 0.3, math.sin(a) * 0.3, -0.28 - 0.1 * (i % 2))), 0.13, (0.20, 0.23, 0.07) if i % 3 else (0.30, 0.22, 0.10), TRUNK)

bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0005)
me = bpy.data.meshes.new('palm'); bm.to_mesh(me); bm.free()
for n in ('palm_trunk', 'palm_leaves'):
    m = bpy.data.materials.new(n); m.use_nodes = True; me.materials.append(m)
ob = bpy.data.objects.new('palm', me)
bpy.context.scene.collection.objects.link(ob)
print('PALM polys', len(me.polygons))
