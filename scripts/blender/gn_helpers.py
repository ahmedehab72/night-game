# Shared helpers for the Game Night per-game "example turn" stages.
# Loaded in Blender with: exec(open(PATH).read())
import bpy, bmesh, math, os, random
from mathutils import Vector

OUT_DIR = r"d:\New folder\zestwell-—-citrus-season\public\models\games"
PAL = dict(O='#EC5D3D', OD='#C8462A', G='#235451', GD='#183A38', C='#FDFBEF', CS='#EFE6CF',
           W='#8A5A35', T='#F1E2BE', Y='#F2B84B')
FPS = 30
END = 120        # every stage animation is frames 1..END
TOP = 0.004      # height of the felt surface


def hex_lin(h):
    h = h.lstrip('#'); c = [int(h[i:i+2], 16)/255 for i in (0, 2, 4)]
    f = lambda x: x/12.92 if x <= 0.04045 else ((x+0.055)/1.055)**2.4
    return (f(c[0]), f(c[1]), f(c[2]), 1)


def mat(name, hexcol, rough=0.55):
    m = bpy.data.materials.get(name)
    if m is None:
        m = bpy.data.materials.new(name); m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = hex_lin(hexcol)
    b.inputs['Roughness'].default_value = rough
    return m


def M(key, rough=0.55):
    return mat('GN_' + key, PAL[key], rough)


def reset():
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    for blk in (bpy.data.meshes, bpy.data.materials, bpy.data.images, bpy.data.actions, bpy.data.curves, bpy.data.collections):
        for b in list(blk):
            blk.remove(b)
    sc = bpy.context.scene
    sc.frame_start, sc.frame_end = 1, END
    sc.render.fps = FPS
    try:
        sc.view_settings.view_transform = 'Standard'
    except TypeError:
        pass


def new_col(name):
    c = bpy.data.collections.new(name); bpy.context.scene.collection.children.link(c); return c


def put(obj, col, parent=None):
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    col.objects.link(obj)
    if parent is not None:
        obj.parent = parent
    return obj


def smooth(obj):
    if obj.type == 'MESH':
        for p in obj.data.polygons:
            p.use_smooth = True


# ---------------- geometry ----------------
def rr_points(w, h, r, seg=6):
    pts = []
    for (x, y, a0) in [(w/2-r, h/2-r, 0), (-(w/2-r), h/2-r, 90), (-(w/2-r), -(h/2-r), 180), (w/2-r, -(h/2-r), 270)]:
        for i in range(seg+1):
            a = math.radians(a0 + 90*i/seg)
            pts.append((x + r*math.cos(a), y + r*math.sin(a)))
    return pts


def rr_mesh(name, w, h, r, thick=0.0, z=0.0):
    me = bpy.data.meshes.new(name); bm = bmesh.new()
    vs = [bm.verts.new((x, y, z - thick/2)) for x, y in rr_points(w, h, r)]
    f = bm.faces.new(vs)
    if thick > 0:
        ex = bmesh.ops.extrude_face_region(bm, geom=[f])
        vv = [e for e in ex['geom'] if isinstance(e, bmesh.types.BMVert)]
        bmesh.ops.translate(bm, vec=(0, 0, thick), verts=vv)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me); bm.free()
    return me


def cyl(name, r, depth, loc, mat_, col, verts=48, parent=None):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=depth, location=loc)
    o = bpy.context.active_object; o.name = name; o.data.materials.append(mat_)
    return put(o, col, parent)


def box(name, size, loc, mat_, col, parent=None, bevel=0.0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    o = bpy.context.active_object; o.name = name; o.scale = size; o.data.materials.append(mat_)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bevel:
        b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = 2
    return put(o, col, parent)


def disc(name, r, z, mat_, col, parent=None, sx=1, sy=1, verts=40):
    bpy.ops.mesh.primitive_circle_add(vertices=verts, radius=r, fill_type='NGON', location=(0, 0, z))
    o = bpy.context.active_object; o.name = name; o.scale = (sx, sy, 1); o.data.materials.append(mat_)
    return put(o, col, parent)


def flat_poly(name, pts, z, mat_, col, parent=None):
    me = bpy.data.meshes.new(name); bm = bmesh.new()
    bm.faces.new([bm.verts.new((x, y, z)) for x, y in pts])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); o.data.materials.append(mat_)
    bpy.context.scene.collection.objects.link(o)
    return put(o, col, parent)


def star_pts(r, n=5, k=0.45):
    return [((r if i % 2 == 0 else r*k)*math.cos(i*math.pi/n - math.pi/2),
             (r if i % 2 == 0 else r*k)*math.sin(i*math.pi/n - math.pi/2)) for i in range(2*n)]


# ---------------- stage ----------------
def stage(col, radius=0.27):
    cyl('Stage_Rim', radius + 0.022, 0.03, (0, 0, -0.015), M('W', 0.45), col, verts=96)
    cyl('Stage_Felt', radius, 0.0085, (0, 0, TOP - 0.00425), M('G', 0.95), col, verts=96)


# ---------------- cards ----------------
CW, CH, CR, CT = 0.063, 0.088, 0.0035, 0.0007


def make_card(name, col, front='O', back='G', emblem='C', k=1.0, designs=True):
    """Rounded card, face-up at origin. front/back are PAL keys (or None for plain cream)."""
    w, h, r, t = CW*k, CH*k, CR*k, CT
    body = bpy.data.objects.new(name, rr_mesh(name + '_b', w, h, r, t)); body.data.materials.append(M('C', 0.5))
    bpy.context.scene.collection.objects.link(body); put(body, col)
    if designs:
        fr = bpy.data.objects.new(name + '_f', rr_mesh(name + '_fm', w - 0.006*k, h - 0.006*k, r - 0.001*k, 0, t/2 + 0.00004))
        fr.data.materials.append(M(front, 0.4)); bpy.context.scene.collection.objects.link(fr); put(fr, col, body)
        bk = bpy.data.objects.new(name + '_k', rr_mesh(name + '_km', w - 0.006*k, h - 0.006*k, r - 0.001*k, 0, 0))
        bk.rotation_euler = (math.pi, 0, 0); bk.location = (0, 0, -(t/2 + 0.00004))
        bk.data.materials.append(M(back, 0.55)); bpy.context.scene.collection.objects.link(bk); put(bk, col, body)
        for flip, zz, rot, mkey in ((False, t/2 + 0.00008, 0.5, emblem), (True, -t/2 - 0.00008, -0.5, 'C')):
            e = disc(name + ('_eb' if flip else '_ef'), 1, 0, M(mkey, 0.4), col, body, sx=0.018*k, sy=0.032*k)
            e.rotation_euler = (math.pi if flip else 0, 0, rot); e.location = (0, 0, zz)
    smooth(body)
    return body


# ---------------- animation ----------------
def key(obj, frame, loc=None, rot=None, scl=None):
    if loc is not None: obj.location = loc
    if rot is not None: obj.rotation_euler = rot
    if scl is not None: obj.scale = scl
    if loc is not None: obj.keyframe_insert('location', frame=frame)
    if rot is not None: obj.keyframe_insert('rotation_euler', frame=frame)
    if scl is not None: obj.keyframe_insert('scale', frame=frame)


def hold(obj, f0, f1):
    """Keep current transform from f0..f1 (so a later move doesn't start early)."""
    key(obj, f0, tuple(obj.location), tuple(obj.rotation_euler), tuple(obj.scale))
    key(obj, f1, tuple(obj.location), tuple(obj.rotation_euler), tuple(obj.scale))


# ---------------- export ----------------
def export(slug, col):
    os.makedirs(OUT_DIR, exist_ok=True)
    path = os.path.join(OUT_DIR, slug + '.glb')
    for o in bpy.context.view_layer.objects:
        o.select_set(False)
    for o in col.all_objects:
        o.select_set(True)
    bpy.context.view_layer.objects.active = next(iter(col.all_objects))
    props = bpy.ops.export_scene.gltf.get_rna_type().properties
    want = dict(filepath=path, export_format='GLB', use_selection=True, export_apply=True, export_animations=True,
                export_yup=True, export_cameras=False, export_lights=False,
                export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=6)
    import logging
    for name in ('io_scene_gltf2', 'root'):          # the exporter logs one INFO line per mesh
        logging.getLogger(name).setLevel(logging.WARNING)
    prev = logging.root.manager.disable
    logging.disable(logging.INFO)
    try:
        bpy.ops.export_scene.gltf(**{k: v for k, v in want.items() if k in props})
    finally:
        logging.disable(prev)
    return path, round(os.path.getsize(path)/1024, 1)


def preview_cam(dist=0.8, elev=52, fov=30):
    sc = bpy.context.scene
    cam_d = bpy.data.cameras.new('PCam'); cam_d.angle = math.radians(fov)
    cam = bpy.data.objects.new('PCam', cam_d); sc.collection.objects.link(cam)
    el = math.radians(elev)
    cam.location = (0, -dist*math.cos(el), dist*math.sin(el))
    cam.rotation_euler = (math.radians(90 - elev), 0, 0)
    sc.camera = cam
    # soft lights for look() previews only (not exported)
    for n, loc, e in (('PKey', (0.6, -0.6, 1.4), 28), ('PFill', (-1, 0.8, 1.0), 10)):
        d = bpy.data.lights.new(n, 'AREA'); d.energy = e; d.size = 1.5
        o = bpy.data.objects.new(n, d); sc.collection.objects.link(o); o.location = loc
        o.rotation_euler = (math.radians(35), 0, math.radians(40 if loc[0] > 0 else -40))
    w = sc.world or bpy.data.worlds.new('W'); sc.world = w; w.use_nodes = True
    bg = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND')
    bg.inputs['Color'].default_value = hex_lin('#F4ECD6'); bg.inputs['Strength'].default_value = 0.8


# ---------------- textured material (image on Base Color) ----------------
def tex_mat(name, path, rough=0.5):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    tex = nt.nodes.new('ShaderNodeTexImage')
    tex.image = bpy.data.images.load(path, check_existing=True)
    nt.links.new(tex.outputs['Color'], bsdf.inputs['Base Color'])
    bsdf.inputs['Roughness'].default_value = rough
    return m


def quad(name, w, h, z, mat_, col, parent=None):
    """Flat textured rectangle facing +Z, with UVs."""
    bpy.ops.mesh.primitive_plane_add(size=1, location=(0, 0, z))
    o = bpy.context.active_object; o.name = name; o.scale = (w, h, 1)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    o.data.materials.append(mat_)
    return put(o, col, parent)
