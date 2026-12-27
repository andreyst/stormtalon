# Bakes one tree to hemi-octahedral impostor atlases (colour+coverage, world normal).
#   Blender -b <tree.blend> -P bake_tree.py -- <name> <outdir> [--frames 8] [--px 256] [--verify "i,j;i,j"]
#           [--object <mesh object name>] [--samples 32] [--threads 6]
# Contract: tools/blender/README.md, section "Tree impostors". All frames are rendered in ONE image:
# 64 linked copies of the tree stand in a grid in front of a single orthographic camera, each copy
# turned so the camera sees it from that frame's direction with the contract's right/up basis.
import bpy, sys, os, math, json, time
import numpy as np
from mathutils import Vector, Matrix

argv = sys.argv[sys.argv.index('--') + 1:]
name, outdir = argv[0], argv[1]
def opt(k, d=None):
    return argv[argv.index('--' + k) + 1] if ('--' + k) in argv else d
N = int(opt('frames', 8)); PX = int(opt('px', 256)); SAMPLES = int(opt('samples', 32)); THREADS = int(opt('threads', 6))
PUFF = float(opt('puff', 0.55)); AO_K = float(opt('ao', 0.8))
os.makedirs(outdir, exist_ok=True)

# ---- pick the tree mesh -------------------------------------------------------------------------
src = None
if opt('object'):
    src = bpy.data.objects[opt('object')]
else:
    meshes = [o for o in bpy.data.objects if o.type == 'MESH' and 'geometry_nodes' not in o.name]
    lod0 = [o for o in meshes if 'LOD0' in o.name]
    src = max(lod0 or meshes, key=lambda o: len(o.data.polygons))
print('TREE', src.name, len(src.data.polygons), 'polys')

# A copy of the mesh with the object transform applied, so mesh space is the tree's canonical space.
me = src.data.copy()
me.transform(src.matrix_world)
me.update()

nv = len(me.vertices)
co = np.empty(nv * 3, dtype=np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
zmin, zmax = float(co[:, 2].min()), float(co[:, 2].max())
co[:, 2] -= zmin                                        # stand the tree on z = 0
me.transform(Matrix.Translation((0, 0, -zmin))); me.update()
height = zmax - zmin
# Trunk foot: where the lowest part of the tree meets the ground.
low = co[co[:, 2] < max(0.03, height * 0.02)]
TRUNK = (float(low[:, 0].mean()), float(low[:, 1].mean()))
# Smallest enclosing sphere (Badoiu-Clarkson); the tree is then shifted so the sphere's axis is x = y = 0.
cen = co.mean(axis=0).astype(np.float64)
sub = co[::max(1, len(co) // 300000)].astype(np.float64)
for it in range(1, 400):
    far = sub[np.argmax(((sub - cen) ** 2).sum(axis=1))]
    cen += (far - cen) / (it + 1)
if opt('trunk-centred'): cen[0], cen[1] = TRUNK
RAD = float(np.sqrt(((co - cen) ** 2).sum(axis=1)).max())
me.transform(Matrix.Translation((-cen[0], -cen[1], 0))); me.update()
co[:, 0] -= cen[0]; co[:, 1] -= cen[1]
TRUNK = (TRUNK[0] - float(cen[0]), TRUNK[1] - float(cen[1]))
CZ = float(cen[2])
SIZE = RAD * 2 * 1.02
print('HEIGHT %.3f CENTER %.3f SIZE %.3f TRUNK %s' % (height, CZ, SIZE, TRUNK))

# Canopy centre (leaf vertices), for the soft "puff" normals blended into the leaves.
mat_names = [m.name if m else '' for m in me.materials]
leaf_slots = [i for i, n in enumerate(mat_names) if any(k in n.lower() for k in ('leaves', 'leaf', 'twig', 'needle'))]
npoly = len(me.polygons)
pmat = np.empty(npoly, dtype=np.int32); me.polygons.foreach_get('material_index', pmat)
pcen = np.empty(npoly * 3, dtype=np.float32); me.polygons.foreach_get('center', pcen); pcen = pcen.reshape(-1, 3)
sel = np.isin(pmat, leaf_slots) if leaf_slots else np.ones(npoly, dtype=bool)
lc = pcen[sel]
CAN = Vector((float(lc[:, 0].mean()), float(lc[:, 1].mean()), float(lc[:, 2].mean() - 0.18 * (lc[:, 2].max() - lc[:, 2].min()))))
print('LEAF SLOTS', [mat_names[i] for i in leaf_slots], 'CANOPY', tuple(round(v, 2) for v in CAN))

# ---- materials: unlit albedo x AO, or packed normal, cut out by the leaf alpha ------------------------------
switch = []   # (links, output socket, colour shader socket, normal shader socket)
def img_node(nt, key):
    for n in nt.nodes:
        if n.type == 'TEX_IMAGE' and n.image and key in n.image.name.lower(): return n
    return None

for slot, mat in enumerate(me.materials):
    if not mat or not mat.node_tree: continue
    nt = mat.node_tree; nodes, links = nt.nodes, nt.links
    out = next(n for n in nodes if n.type == 'OUTPUT_MATERIAL' and n.is_active_output)
    diff = img_node(nt, 'diff')
    nor = img_node(nt, 'nor_gl')
    alpha_sock = None
    for l in links:
        if l.to_socket.name == 'Alpha' and l.to_node.type in ('BSDF_PRINCIPLED', 'GROUP'): alpha_sock = l.from_socket
    if alpha_sock is None:
        a = img_node(nt, 'alpha')
        if a: alpha_sock = a.outputs['Color']
    is_leaf = slot in leaf_slots

    # colour: albedo * (1 - k + k * AO)
    ao = nodes.new('ShaderNodeAmbientOcclusion'); ao.samples = 8; ao.inputs['Distance'].default_value = max(0.35, height * 0.22)
    fac = nodes.new('ShaderNodeMath'); fac.operation = 'MULTIPLY_ADD'
    links.new(ao.outputs['AO'], fac.inputs[0]); fac.inputs[1].default_value = AO_K; fac.inputs[2].default_value = 1 - AO_K
    scl = nodes.new('ShaderNodeVectorMath'); scl.operation = 'SCALE'
    if diff: links.new(diff.outputs['Color'], scl.inputs[0])
    elif me.color_attributes:
        vc = nodes.new('ShaderNodeVertexColor'); vc.layer_name = me.color_attributes[0].name; links.new(vc.outputs['Color'], scl.inputs[0])
    else: scl.inputs[0].default_value = (0.3, 0.3, 0.3)
    links.new(fac.outputs[0], scl.inputs['Scale'])
    e_col = nodes.new('ShaderNodeEmission'); links.new(scl.outputs['Vector'], e_col.inputs['Color'])

    # normal: shading normal in the tree's own space, leaves blended toward the canopy "puff" direction
    if nor:
        nm = nodes.new('ShaderNodeNormalMap'); links.new(nor.outputs['Color'], nm.inputs['Color']); n_sock = nm.outputs['Normal']
    else:
        n_sock = nodes.new('ShaderNodeNewGeometry').outputs['Normal']
    vt = nodes.new('ShaderNodeVectorTransform'); vt.vector_type = 'NORMAL'; vt.convert_from = 'WORLD'; vt.convert_to = 'OBJECT'
    links.new(n_sock, vt.inputs[0])
    nvec = vt.outputs[0]
    if is_leaf and PUFF > 0:
        tc = nodes.new('ShaderNodeTexCoord')
        sub = nodes.new('ShaderNodeVectorMath'); sub.operation = 'SUBTRACT'
        links.new(tc.outputs['Object'], sub.inputs[0]); sub.inputs[1].default_value = CAN
        nrm = nodes.new('ShaderNodeVectorMath'); nrm.operation = 'NORMALIZE'; links.new(sub.outputs['Vector'], nrm.inputs[0])
        s1 = nodes.new('ShaderNodeVectorMath'); s1.operation = 'SCALE'; links.new(nvec, s1.inputs[0]); s1.inputs['Scale'].default_value = 1 - PUFF
        s2 = nodes.new('ShaderNodeVectorMath'); s2.operation = 'SCALE'; links.new(nrm.outputs['Vector'], s2.inputs[0]); s2.inputs['Scale'].default_value = PUFF
        add = nodes.new('ShaderNodeVectorMath'); add.operation = 'ADD'; links.new(s1.outputs['Vector'], add.inputs[0]); links.new(s2.outputs['Vector'], add.inputs[1])
        nn = nodes.new('ShaderNodeVectorMath'); nn.operation = 'NORMALIZE'; links.new(add.outputs['Vector'], nn.inputs[0])
        nvec = nn.outputs['Vector']
    # Blender (x, y, z) -> glTF (x, z, -y), then pack to 0..1
    sep = nodes.new('ShaderNodeSeparateXYZ'); links.new(nvec, sep.inputs[0])
    neg = nodes.new('ShaderNodeMath'); neg.operation = 'MULTIPLY'; links.new(sep.outputs['Y'], neg.inputs[0]); neg.inputs[1].default_value = -1
    comb = nodes.new('ShaderNodeCombineXYZ'); links.new(sep.outputs['X'], comb.inputs['X']); links.new(sep.outputs['Z'], comb.inputs['Y']); links.new(neg.outputs[0], comb.inputs['Z'])
    pack = nodes.new('ShaderNodeVectorMath'); pack.operation = 'MULTIPLY_ADD'
    links.new(comb.outputs[0], pack.inputs[0]); pack.inputs[1].default_value = (0.5, 0.5, 0.5); pack.inputs[2].default_value = (0.5, 0.5, 0.5)
    e_nor = nodes.new('ShaderNodeEmission'); links.new(pack.outputs['Vector'], e_nor.inputs['Color'])

    outs = []
    for e in (e_col, e_nor):
        if alpha_sock is not None:
            tr = nodes.new('ShaderNodeBsdfTransparent'); mx = nodes.new('ShaderNodeMixShader')
            links.new(alpha_sock, mx.inputs[0]); links.new(tr.outputs[0], mx.inputs[1]); links.new(e.outputs[0], mx.inputs[2])
            outs.append(mx.outputs[0])
        else:
            outs.append(e.outputs[0])
    switch.append((links, out.inputs['Surface'], outs[0], outs[1]))
    print('MAT', mat.name, 'diff', bool(diff), 'nor', bool(nor), 'alpha', alpha_sock is not None, 'leaf', is_leaf)

def set_mode(mode):
    for links, surf, c, n in switch:
        for l in list(surf.links): links.remove(l)
        links.new(c if mode == 'color' else n, surf)

# ---- scene -----------------------------------------------------------------------------------------
scene = bpy.data.scenes.new('bake')
if bpy.context.window: bpy.context.window.scene = scene
scene.world = bpy.data.worlds.new('black'); scene.world.use_nodes = False; scene.world.color = (0, 0, 0)
r = scene.render
r.engine = 'CYCLES'
scene.cycles.device = 'CPU'
scene.cycles.samples = SAMPLES
scene.cycles.use_adaptive_sampling = False
scene.cycles.use_denoising = False
scene.cycles.max_bounces = 0
scene.cycles.transparent_max_bounces = 256
r.film_transparent = True
r.threads_mode = 'FIXED'; r.threads = THREADS
r.use_persistent_data = False
r.resolution_percentage = 100
r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGBA'; r.image_settings.color_depth = '8'; r.image_settings.compression = 30
scene.display_settings.display_device = 'sRGB'
scene.view_settings.look = 'None'; scene.view_settings.exposure = 0; scene.view_settings.gamma = 1

def frame_dir(i, j):
    fx = (i + 0.5) / N * 2 - 1; fy = (j + 0.5) / N * 2 - 1
    tx = (fx + fy) / 2; ty = (fx - fy) / 2
    return Vector((tx, 1 - abs(tx) - abs(ty), ty)).normalized()      # glTF axes, y up

def g2b(v): return Vector((v.x, -v.z, v.y))                           # glTF -> Blender axes

def basis(i, j):
    d = frame_dir(i, j)
    right = Vector((0, 1, 0)).cross(d).normalized()
    up = d.cross(right)
    return g2b(right), g2b(up), g2b(d)

C = Vector((0, 0, CZ))
copies = []
target = Matrix(((1, 0, 0), (0, 0, -1), (0, 1, 0)))                   # columns: X, Z, -Y
for j in range(N):
    for i in range(N):
        rb, ub, db = basis(i, j)
        S = Matrix((rb, ub, db)).transposed()                         # columns: right, up, d
        R = target @ S.transposed()
        centre = Vector(((i + 0.5) * SIZE, 0, (N - 1 - j + 0.5) * SIZE))
        o = bpy.data.objects.new('f_%d_%d' % (i, j), me)
        o.matrix_world = Matrix.Translation(centre) @ R.to_4x4() @ Matrix.Translation(-C)
        scene.collection.objects.link(o); copies.append(o)
single = bpy.data.objects.new('single', me)
scene.collection.objects.link(single); single.hide_render = True

cam_data = bpy.data.cameras.new('cam'); cam_data.type = 'ORTHO'
cam = bpy.data.objects.new('cam', cam_data); scene.collection.objects.link(cam); scene.camera = cam
cam_data.clip_start = 0.1; cam_data.clip_end = 5000

def render(path, mode, res):
    set_mode(mode)
    scene.view_settings.view_transform = 'Standard' if mode == 'color' else 'Raw'
    scene.cycles.samples = SAMPLES if mode == 'color' else max(16, SAMPLES // 2)
    r.resolution_x = r.resolution_y = res
    r.filepath = path
    t = time.time(); bpy.ops.render.render(write_still=True, scene=scene.name); print('RENDER', os.path.basename(path), '%.1fs' % (time.time() - t))

def load(path):
    im = bpy.data.images.load(path); w, h = im.size
    a = np.empty(w * h * 4, dtype=np.float32); im.pixels.foreach_get(a)
    bpy.data.images.remove(im)
    return np.flipud(a.reshape(h, w, 4)).copy()                     # row 0 = top

def save(path, arr):
    h, w, c = arr.shape
    im = bpy.data.images.new('tmp', w, h, alpha=True)
    full = np.ones((h, w, 4), dtype=np.float32); full[:, :, :c] = arr
    im.pixels.foreach_set(np.flipud(full).ravel())
    im.filepath_raw = path; im.file_format = 'PNG'; im.save()
    bpy.data.images.remove(im)

raw = os.path.join(outdir, 'raw'); os.makedirs(raw, exist_ok=True)
if opt('verify'):
    # Independent single renders straight from the contract's camera definition.
    for o in copies: o.hide_render = True
    single.hide_render = False
    cam_data.ortho_scale = SIZE
    atl_c = load(os.path.join(raw, name + '_color.png')); atl_n = load(os.path.join(raw, name + '_normal.png'))
    for pair in opt('verify').split(';'):
        i, j = [int(v) for v in pair.split(',')]
        rb, ub, db = basis(i, j)
        m = Matrix((rb, ub, db)).transposed().to_4x4()
        cam.matrix_world = Matrix.Translation(C + db * 500) @ m
        for mode, atl in (('color', atl_c), ('normal', atl_n)):
            p = os.path.join(raw, 'verify_%s_%d_%d.png' % (mode, i, j))
            render(p, mode, PX)
            a = load(p); b = atl[j * PX:(j + 1) * PX, i * PX:(i + 1) * PX]
            wa = a[:, :, 3:4] * b[:, :, 3:4]
            print('VERIFY %s frame (%d,%d): mean |alpha diff| %.4f, mean |rgb diff| on covered %.4f, d=%s' % (
                mode, i, j, float(np.abs(a[:, :, 3] - b[:, :, 3]).mean()), float((np.abs(a[:, :, :3] - b[:, :, :3]) * wa).sum() / max(1e-6, wa.sum() * 3)),
                tuple(round(v, 3) for v in frame_dir(i, j))))
    sys.exit(0)

cam_data.ortho_scale = N * SIZE
cam.matrix_world = Matrix.Translation((N * SIZE / 2, -1000, N * SIZE / 2)) @ Matrix.Rotation(math.pi / 2, 4, 'X')
render(os.path.join(raw, name + '_color.png'), 'color', N * PX)
render(os.path.join(raw, name + '_normal.png'), 'normal', N * PX)

# ---- post: dilate colour under transparent pixels, frame by frame ------------------------------------------
def dilate(rgb, alpha, iters=24, thr=0.02):
    rgb = rgb.copy(); known = alpha > thr
    for _ in range(iters):
        if known.all(): break
        acc = np.zeros_like(rgb); cnt = np.zeros(alpha.shape, dtype=np.float32)
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0), (1, 1), (1, -1), (-1, 1), (-1, -1)):
            k = np.roll(np.roll(known, dy, 0), dx, 1); c = np.roll(np.roll(rgb, dy, 0), dx, 1)
            if dy == 1: k[0, :] = False
            if dy == -1: k[-1, :] = False
            if dx == 1: k[:, 0] = False
            if dx == -1: k[:, -1] = False
            acc += c * k[:, :, None]; cnt += k
        new = (~known) & (cnt > 0)
        rgb[new] = acc[new] / cnt[new][:, None]
        known |= new
    return rgb, known

col = load(os.path.join(raw, name + '_color.png')); nor = load(os.path.join(raw, name + '_normal.png'))
out_c = col.copy(); out_n = np.zeros((N * PX, N * PX, 3), dtype=np.float32)
cover = []
for j in range(N):
    for i in range(N):
        sl = (slice(j * PX, (j + 1) * PX), slice(i * PX, (i + 1) * PX))
        a = col[sl][:, :, 3]
        cover.append(float((a > 0.5).mean()))
        rgb, known = dilate(col[sl][:, :, :3], a)
        mean = col[sl][:, :, :3][a > 0.5].mean(axis=0) if (a > 0.5).any() else np.array([0.2, 0.3, 0.1])
        rgb[~known] = mean                                   # far background: the frame's average leaf colour
        out_c[sl][:, :, :3] = rgb
        nrgb, nknown = dilate(nor[sl][:, :, :3], nor[sl][:, :, 3])
        nrgb[~nknown] = (0.5, 1.0, 0.5)
        out_n[sl] = nrgb
save(os.path.join(outdir, name + '_color.png'), out_c)
save(os.path.join(outdir, name + '_normal.png'), out_n)

# Normal sanity numbers: top-down frames should be green-ish, a frame seen from +X red-ish.
def mean_n(i, j):
    sl = (slice(j * PX, (j + 1) * PX), slice(i * PX, (i + 1) * PX)); a = nor[sl][:, :, 3] > 0.5
    return tuple(round(float(v), 3) for v in (nor[sl][:, :, :3][a].mean(axis=0) * 2 - 1))
for (i, j) in ((N // 2, N // 2), (N - 1, N - 1), (0, 0), (N - 1, 0), (0, N - 1)):
    print('NORMAL frame (%d,%d) d=%s mean n=%s' % (i, j, tuple(round(v, 2) for v in frame_dir(i, j)), mean_n(i, j)))

meta = {'name': name, 'frames': N, 'size': round(SIZE, 3), 'centerY': round(CZ, 3), 'height': round(height, 3),
        'coverage': round(float(np.mean(cover)), 3), 'trunk': [round(TRUNK[0], 3), round(-TRUNK[1], 3)], 'source': src.name, 'polys': len(src.data.polygons)}
json.dump(meta, open(os.path.join(outdir, name + '.json'), 'w'))
print('META', json.dumps(meta))
