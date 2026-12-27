# Turns Poly Haven rock scans into game rocks: <= 3k triangles, baked 1024 colour (with a little
# ambient occlusion) and tangent normal maps, exported as a self-contained GLB (JPEG textures),
# origin at the centre of the base, glTF axes.
#   Blender -b <scan.blend> -P bake_rock.py -- <recipe> <outdir>
import bpy, sys, os, math, json, time
import numpy as np
from mathutils import Vector, Matrix, Euler

argv = sys.argv[sys.argv.index('--') + 1:]
recipe_name, outdir = argv[0], argv[1]
os.makedirs(outdir, exist_ok=True)
TRIS = 2900
TEX = 1024

# Each recipe: source objects placed as (object name, location, euler rotation, scale).
# mode 'single': decimate the scan itself. 'shell': pieces overlap; a voxel shell is wrapped around them, then decimated.
# 'group': pieces stay separate rocks, each decimated.
R = {
    'rock_a': dict(mode='single', parts=[('boulder_01_LOD0', (0, 0, 0), (0, 0, 0), 1)]),
    'rock_b': dict(mode='single', parts=[('namaqualand_boulder_03_LOD0', (0, 0, 0), (0, 0, 0), 1)]),
    'rock_c': dict(mode='single', parts=[('namaqualand_boulder_05_LOD0', (0, 0, 0), (0, 0, 0), 1)]),
    'rock_cluster': dict(mode='group', parts=[
        ('rock_moss_set_01_rock01', (-1.3, 0.9, 0), (0, 0, 0.3), 1), ('rock_moss_set_01_rock02', (1.4, 1.1, 0), (0, 0, -0.5), 1),
        ('rock_moss_set_01_rock03', (0.2, -1.6, 0), (0, 0, 1.1), 0.9), ('rock_moss_set_01_rock05', (-2.3, -1.4, 0), (0, 0, 2.2), 0.8),
        ('rock_moss_set_01_rock06', (2.5, -1.0, 0), (0, 0, 0.7), 0.7), ('rock_moss_set_01_rock04', (0.1, 0.2, 0.55), (0.25, 0.1, 1.9), 0.75)]),
    # A pinnacle: the same craggy boulder five times, stood on end and piled, so it reads as one formation.
    'stack_a': dict(mode='shell', parts=[
        ('boulder_01_LOD0', (0, 0, 2.1), (1.5708, 0, 0.2), 2.5), ('boulder_01_LOD0', (0.3, -0.2, 4.2), (1.5708, 0.25, 1.8), 2.35),
        ('boulder_01_LOD0', (-0.15, 0.15, 6.0), (1.5708, -0.2, 3.5), 2.0), ('boulder_01_LOD0', (0.1, 0.0, 7.6), (1.5708, 0.3, 5.0), 1.5),
        ('boulder_01_LOD0', (1.3, 0.8, 1.0), (0.3, 0.2, 0.9), 2.2), ('boulder_01_LOD0', (-1.4, -0.7, 0.9), (-0.2, 0.3, 2.8), 2.0),
        ('boulder_01_LOD0', (-0.6, 1.4, 0.7), (0.1, -0.2, 4.4), 1.7), ('boulder_01_LOD0', (0.7, -1.3, 0.7), (0.2, 0.1, 5.9), 1.6)]),
    # A layered tower: one-sided cliff scans stood up as leaning walls in two tiers, each tier capped by the same scan laid flat.
    'stack_b': dict(mode='radial', src='rock_face_02', walls=[
        dict(k=0, hw=2.15, lean=-0.24, s=1.0, z=0), dict(k=1, hw=2.15, lean=-0.24, s=1.0, z=0), dict(k=2, hw=2.15, lean=-0.24, s=1.0, z=0), dict(k=3, hw=2.15, lean=-0.24, s=1.0, z=0),
        dict(k=0.5, hw=1.35, lean=-0.2, s=0.66, z=3.9), dict(k=1.5, hw=1.35, lean=-0.2, s=0.66, z=3.9), dict(k=2.5, hw=1.35, lean=-0.2, s=0.66, z=3.9), dict(k=3.5, hw=1.35, lean=-0.2, s=0.66, z=3.9)],
        caps=[dict(s=0.78, z=4.25, rot=0.4), dict(s=0.5, z=6.75, rot=1.3)]),
}
rec = R[recipe_name]

sc = bpy.context.scene
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 12; sc.cycles.use_denoising = False
sc.render.threads_mode = 'FIXED'; sc.render.threads = 6

def bbox(objs):
    mn = Vector((1e9,) * 3); mx = Vector((-1e9,) * 3)
    for o in objs:
        for c in o.bound_box:
            v = o.matrix_world @ Vector(c)
            mn = Vector((min(mn.x, v.x), min(mn.y, v.y), min(mn.z, v.z))); mx = Vector((max(mx.x, v.x), max(mx.y, v.y), max(mx.z, v.z)))
    return mn, mx

def only(objs, active):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = active

col = bpy.data.collections.new('work'); sc.collection.children.link(col)
for o in list(bpy.data.objects):
    o.hide_render = True
his = []
def aligned(src, target):
    """Copy of a one-sided scan turned so its average normal points along target, centred, base on z = 0."""
    me = src.data.copy(); me.transform(src.matrix_world)
    n = len(me.polygons)
    nor = np.empty(n * 3, dtype=np.float32); me.polygons.foreach_get('normal', nor); nor = nor.reshape(-1, 3)
    ar = np.empty(n, dtype=np.float32); me.polygons.foreach_get('area', ar)
    avg = Vector((nor * ar[:, None]).sum(axis=0).tolist()).normalized()
    me.transform(avg.rotation_difference(Vector(target)).to_matrix().to_4x4())
    co = np.empty(len(me.vertices) * 3, dtype=np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
    mn, mx = co.min(axis=0), co.max(axis=0); mid = (mn + mx) / 2
    t = Vector(target)
    off = [-(float(mid[i])) for i in range(3)]
    if abs(t.z) < 0.5: off[2] = -float(mn[2]); off[1] = -float(co[:, 1].mean())
    else: off[2] = -float(co[:, 2].mean())
    me.transform(Matrix.Translation(off)); me.update()
    return me
if rec['mode'] == 'radial':
    src = bpy.data.objects[rec['src']]
    for wdef in rec['walls']:
        me = aligned(src, (0, -1, 0))
        m = Matrix.Rotation(wdef['k'] * math.pi / 2, 4, 'Z') @ Matrix.Translation((0, -wdef['hw'], wdef['z'])) @ Matrix.Rotation(wdef['lean'], 4, 'X') @ Matrix.Scale(wdef['s'], 4)
        me.transform(m); me.update()
        o = bpy.data.objects.new('hi_wall', me); col.objects.link(o); o.hide_render = False; his.append(o)
    for cdef in rec['caps']:
        me = aligned(src, (0, 0, 1))
        me.transform(Matrix.Translation((0, 0, cdef['z'])) @ Matrix.Rotation(cdef['rot'], 4, 'Z') @ Matrix.Scale(cdef['s'], 4)); me.update()
        o = bpy.data.objects.new('hi_cap', me); col.objects.link(o); o.hide_render = False; his.append(o)
else:
  for (oname, loc, rot, s) in rec['parts']:
    src = bpy.data.objects[oname]
    o = bpy.data.objects.new('hi_' + oname, src.data.copy())
    base = src.matrix_world.copy(); base.translation = (0, 0, 0)       # drop the layout offset, keep rotation and scale
    o.data.transform(Euler(rot).to_matrix().to_4x4() @ Matrix.Scale(s, 4) @ base)
    co = np.empty(len(o.data.vertices) * 3, dtype=np.float32); o.data.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
    mn_, mx_ = co.min(axis=0), co.max(axis=0)
    # 'shell' piles place each piece by its centre; the others by the centre of its footprint and its lowest point.
    zref = (mn_[2] + mx_[2]) / 2 if rec['mode'] == 'shell' else mn_[2]
    o.data.transform(Matrix.Translation((loc[0] - (mn_[0] + mx_[0]) / 2, loc[1] - (mn_[1] + mx_[1]) / 2, loc[2] - zref))); o.data.update()
    col.objects.link(o); o.hide_render = False; his.append(o)
bpy.context.view_layer.update()

# Stand everything on z = 0, centred in x and y.
mn, mx = bbox(his)
shift = Matrix.Translation((-(mn.x + mx.x) / 2, -(mn.y + mx.y) / 2, -mn.z))
for o in his: o.data.transform(shift); o.data.update()
bpy.context.view_layer.update()
mn, mx = bbox(his); dims = mx - mn
print('DIMS', tuple(round(v, 2) for v in dims))

def decimate(o, tris):
    n = sum(len(p.vertices) - 2 for p in o.data.polygons)
    if n <= tris: return
    md = o.modifiers.new('dec', 'DECIMATE'); md.ratio = tris / n
    only([o], o); bpy.ops.object.modifier_apply(modifier=md.name)

lows = []
if rec['mode'] == 'single':
    lo = bpy.data.objects.new('low', his[0].data.copy()); col.objects.link(lo); decimate(lo, TRIS); lows = [lo]
elif rec['mode'] == 'group':
    total = sum(len(o.data.polygons) for o in his)
    for o in his:
        lo = bpy.data.objects.new('low_' + o.name, o.data.copy()); col.objects.link(lo)
        decimate(lo, max(250, int(TRIS * len(o.data.polygons) / total))); lows.append(lo)
elif rec['mode'] == 'radial':
    # Hull by ray casting: a sphere of rays aimed at the middle takes the outermost surface in every direction.
    from mathutils.bvhtree import BVHTree
    import bmesh
    vs, ps = [], []
    for o in his:
        base_i = len(vs)
        vs += [v.co.copy() for v in o.data.vertices]
        ps += [[base_i + i for i in p.vertices] for p in o.data.polygons]
    tree = BVHTree.FromPolygons(vs, ps)
    SEG, RING = 48, 30
    Cc = Vector((0, 0, dims.z * 0.45)); BIG = max(dims) * 3
    rad = np.full((RING + 1, SEG), np.nan)
    dirs = {}
    for r_ in range(RING + 1):
        th = math.pi * r_ / RING
        for s_ in range(SEG):
            ph = 2 * math.pi * s_ / SEG
            u = Vector((math.sin(th) * math.cos(ph), math.sin(th) * math.sin(ph), math.cos(th))); dirs[(r_, s_)] = u
            hit = tree.ray_cast(Cc + u * BIG, -u)
            if hit[0] is not None: rad[r_, s_] = (hit[0] - Cc).length
    for _ in range(200):                                    # fill misses from their neighbours
        miss = np.isnan(rad)
        if not miss.any(): break
        acc = np.zeros_like(rad); cnt = np.zeros_like(rad)
        for dr, ds in ((0, 1), (0, -1), (1, 0), (-1, 0)):
            sh = np.roll(rad, ds, axis=1) if dr == 0 else np.roll(rad, dr, axis=0)
            if dr == 1: sh[0, :] = np.nan
            if dr == -1: sh[-1, :] = np.nan
            ok = ~np.isnan(sh); acc[ok] += sh[ok]; cnt += ok
        fill = miss & (cnt > 0); rad[fill] = acc[fill] / cnt[fill]
    # Ragged scan borders leave spikes: clamp every ray to the local median, then soften.
    def neigh(a, k):
        out = []
        for dr in range(-k, k + 1):
            rr = np.clip(np.arange(a.shape[0]) + dr, 0, a.shape[0] - 1)
            for ds in range(-k, k + 1): out.append(np.roll(a[rr], ds, axis=1))
        return np.stack(out)
    med = np.median(neigh(rad, 2), axis=0)
    rad = np.clip(rad, med * 0.86, med * 1.04)
    for _ in range(2): rad = neigh(rad, 1).mean(axis=0)
    rad[0, :] = np.nanmean(rad[0, :]); rad[RING, :] = np.nanmean(rad[RING, :])
    bm = bmesh.new(); grid = {}
    for (r_, s_), u in dirs.items():
        if r_ in (0, RING) and s_ > 0: grid[(r_, s_)] = grid[(r_, 0)]; continue
        rr = float(rad[r_, s_])
        if u.z < 0: rr = min(rr, Cc.z / -u.z)               # flat base on the ground
        grid[(r_, s_)] = bm.verts.new(Cc + u * rr)
    for r_ in range(RING):
        for s_ in range(SEG):
            a_, b_, c_, d_ = grid[(r_, s_)], grid[(r_, (s_ + 1) % SEG)], grid[(r_ + 1, (s_ + 1) % SEG)], grid[(r_ + 1, s_)]
            f = [v for i, v in enumerate((a_, b_, c_, d_)) if v not in (a_, b_, c_, d_)[:i]]
            if len(f) >= 3: bm.faces.new(f)
    bm.normal_update()
    me = bpy.data.meshes.new('hull'); bm.to_mesh(me); bm.free()
    lo = bpy.data.objects.new('low', me); col.objects.link(lo)
    only([lo], lo); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode='OBJECT')
    decimate(lo, TRIS); lows = [lo]
else:
    # Join copies, wrap a voxel shell around the pile, then decimate the shell.
    tmp = []
    for o in his:
        t = bpy.data.objects.new('t', o.data.copy()); col.objects.link(t); tmp.append(t)
    only(tmp, tmp[0]); bpy.ops.object.join(); lo = tmp[0]
    md = lo.modifiers.new('vox', 'REMESH'); md.mode = 'VOXEL'; md.voxel_size = max(dims) / 110; md.adaptivity = 0
    only([lo], lo); bpy.ops.object.modifier_apply(modifier=md.name)
    sm = lo.modifiers.new('sm', 'SMOOTH'); sm.iterations = 2; sm.factor = 0.5
    bpy.ops.object.modifier_apply(modifier=sm.name)
    decimate(lo, TRIS); lows = [lo]
if len(lows) > 1:
    only(lows, lows[0]); bpy.ops.object.join()
low = lows[0]; low.name = recipe_name
for p in low.data.polygons: p.use_smooth = True
low.data.materials.clear()
only([low], low)
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.mesh.quads_convert_to_tris()
bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.012)
bpy.ops.object.mode_set(mode='OBJECT')
ntri = len(low.data.polygons)
print('LOW tris', ntri)

# Bake targets.
def new_img(n, cs):
    im = bpy.data.images.new(n, TEX, TEX, alpha=True); im.colorspace_settings.name = cs; return im
img_c, img_n, img_ao = new_img(recipe_name + '_color', 'sRGB'), new_img(recipe_name + '_normal', 'Non-Color'), new_img(recipe_name + '_ao', 'Non-Color')
mat = bpy.data.materials.new(recipe_name); mat.use_nodes = True
nt = mat.node_tree; bsdf = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
tex = nt.nodes.new('ShaderNodeTexImage')
low.data.materials.append(mat)

ext = max(dims) * 0.03
def bake(kind, img, **kw):
    tex.image = img; nt.nodes.active = tex; tex.select = True
    only(his + [low], low)
    t = time.time()
    bpy.ops.object.bake(type=kind, use_selected_to_active=True, cage_extrusion=ext, max_ray_distance=ext * 3, margin=12, use_clear=True, **kw)
    print('BAKE', kind, '%.1fs' % (time.time() - t))
bake('DIFFUSE', img_c, pass_filter={'COLOR'})
bake('NORMAL', img_n, normal_space='TANGENT')
sc.cycles.samples = 48
bake('AO', img_ao)

def px(im):
    a = np.empty(TEX * TEX * 4, dtype=np.float32); im.pixels.foreach_get(a); return a.reshape(TEX, TEX, 4)
def fill(a, iters=96):
    """Spread baked texels into unbaked ones (margins, and gaps the rays missed)."""
    known = a[:, :, 3] > 0.5; rgb = a[:, :, :3]
    for _ in range(iters):
        if known.all(): break
        acc = np.zeros_like(rgb); cnt = np.zeros(known.shape, dtype=np.float32)
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
            k = np.roll(np.roll(known, dy, 0), dx, 1); cc = np.roll(np.roll(rgb, dy, 0), dx, 1)
            acc += cc * k[:, :, None]; cnt += k
        new = (~known) & (cnt > 0); rgb[new] = acc[new] / cnt[new][:, None]; known |= new
    a[:, :, 3] = 1.0
    return a
c = px(img_c); ao = px(img_ao); n_ = px(img_n)
print('UNBAKED color %.3f normal %.3f' % (float((c[:, :, 3] < 0.5).mean()), float((n_[:, :, 3] < 0.5).mean())))
c = fill(c); ao = fill(ao)[:, :, :1]; n_ = fill(n_)
c[:, :, :3] *= (0.45 + 0.55 * np.clip(ao, 0, 1))
img_c.pixels.foreach_set(c.ravel()); img_n.pixels.foreach_set(n_.ravel())
for im, n in ((img_c, 'color'), (img_n, 'normal')):
    im.filepath_raw = os.path.join(outdir, '%s_%s.png' % (recipe_name, n)); im.file_format = 'PNG'; im.save()

# Final material and export.
tex.image = img_c
nt.links.new(tex.outputs['Color'], bsdf.inputs['Base Color'])
tn = nt.nodes.new('ShaderNodeTexImage'); tn.image = img_n
nm = nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(tn.outputs['Color'], nm.inputs['Color']); nt.links.new(nm.outputs['Normal'], bsdf.inputs['Normal'])
bsdf.inputs['Roughness'].default_value = 0.92; bsdf.inputs['Metallic'].default_value = 0.0
for o in his: o.hide_render = True
low.hide_render = False
mat.use_backface_culling = True
# The game rock is the low mesh: put its base centre exactly on the origin and measure it.
co = np.empty(len(low.data.vertices) * 3, dtype=np.float32); low.data.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
lmn, lmx = co.min(axis=0), co.max(axis=0)
low.data.transform(Matrix.Translation((-(float(lmn[0]) + float(lmx[0])) / 2, -(float(lmn[1]) + float(lmx[1])) / 2, -float(lmn[2])))); low.data.update()
dims = Vector((float(lmx[0] - lmn[0]), float(lmx[1] - lmn[1]), float(lmx[2] - lmn[2])))
only([low], low)
glb = os.path.join(outdir, recipe_name + '.glb')
bpy.ops.export_scene.gltf(filepath=glb, export_format='GLB', use_selection=True, export_image_format='JPEG', export_image_quality=86,
                          export_yup=True, export_apply=True, export_tangents=False, export_materials='EXPORT')
print('GLB %.0f kB' % (os.path.getsize(glb) / 1024))

# Preview: two views under a sun.
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
w.node_tree.nodes['Background'].inputs[0].default_value = (0.5, 0.63, 0.8, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 0.7
sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); sun.data.energy = 3.5; sun.rotation_euler = (math.radians(52), 0, math.radians(40)); sc.collection.objects.link(sun)
cen = Vector((0, 0, dims.z / 2)); rad = dims.length / 2
cd = bpy.data.cameras.new('c'); cd.type = 'ORTHO'; cd.ortho_scale = rad * 2.1; cam = bpy.data.objects.new('c', cd); sc.collection.objects.link(cam); sc.camera = cam
sc.render.resolution_x = sc.render.resolution_y = 512; sc.render.image_settings.file_format = 'JPEG'; sc.view_settings.view_transform = 'Standard'; sc.cycles.samples = 32
sc.render.film_transparent = False
for k, (az, el) in enumerate(((35, 14), (215, 30))):
    a, e = math.radians(az), math.radians(el)
    d = Vector((math.cos(e) * math.cos(a), math.cos(e) * math.sin(a), math.sin(e)))
    cam.location = cen + d * rad * 6; cam.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
    sc.render.filepath = os.path.join(outdir, 'prev_%s_%d.jpg' % (recipe_name, k)); bpy.ops.render.render(write_still=True)

# glTF size: x, y (up), z  <-  Blender x, z, y
meta = {'name': recipe_name, 'file': recipe_name + '.glb', 'size': [round(dims.x, 2), round(dims.z, 2), round(dims.y, 2)], 'tris': ntri}
json.dump(meta, open(os.path.join(outdir, recipe_name + '.json'), 'w'))
print('META', json.dumps(meta))
