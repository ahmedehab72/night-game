# Realistic round card table: walnut rim, recessed green felt, brass ring, turned pedestal with a flared base.
# Run inside Blender after table-real-textures.py:  exec(open(r"<this file>").read())
# Felt surface is at Z = 0.771 (the web scene places game boxes on that height).
import bpy, bmesh, math, os
from mathutils import Vector

TEX = r"d:\New folder\zestwell-—-citrus-season\scripts\blender\tex"
OUT = r"d:\New folder\zestwell-—-citrus-season\public\models\table-real.glb"
SEG = 128

# ---- clean ----
for o in list(bpy.data.objects):
    bpy.data.objects.remove(o, do_unlink=True)
for blk in (bpy.data.meshes, bpy.data.materials, bpy.data.collections):
    for b in list(blk):
        blk.remove(b)
col = bpy.data.collections.new('TABLE_REAL'); bpy.context.scene.collection.children.link(col)


# ---- materials ----
def tex_node(nt, path, cs, x, y):
    n = nt.nodes.new('ShaderNodeTexImage'); n.location = (x, y)
    n.image = bpy.data.images.load(path, check_existing=True)
    n.image.colorspace_settings.name = cs
    n.extension = 'REPEAT'
    return n


def pbr(name, color_img, normal_img, rough, normal_strength=1.0, metallic=0.0, tint=None):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree
    bsdf = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    bsdf.inputs['Roughness'].default_value = rough
    bsdf.inputs['Metallic'].default_value = metallic
    if color_img:
        c = tex_node(nt, os.path.join(TEX, color_img), 'sRGB', -600, 200)
        nt.links.new(c.outputs['Color'], bsdf.inputs['Base Color'])
    if normal_img:
        nn = tex_node(nt, os.path.join(TEX, normal_img), 'Non-Color', -600, -150)
        nm = nt.nodes.new('ShaderNodeNormalMap'); nm.location = (-300, -150)
        nm.inputs['Strength'].default_value = normal_strength
        nt.links.new(nn.outputs['Color'], nm.inputs['Color'])
        nt.links.new(nm.outputs['Normal'], bsdf.inputs['Normal'])
    return m


wood = pbr('Walnut', 'table_wood.jpg', 'table_wood_n.jpg', 0.42, 0.55)
felt = pbr('Felt', 'table_felt.jpg', 'table_felt_n.jpg', 0.96, 0.9)
brass = bpy.data.materials.new('Brass'); brass.use_nodes = True
bb = next(n for n in brass.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
bb.inputs['Base Color'].default_value = (0.78, 0.55, 0.22, 1); bb.inputs['Metallic'].default_value = 1.0; bb.inputs['Roughness'].default_value = 0.32
dark = bpy.data.materials.new('Underside'); dark.use_nodes = True
db = next(n for n in dark.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
db.inputs['Base Color'].default_value = (0.05, 0.035, 0.025, 1); db.inputs['Roughness'].default_value = 0.8


# ---- lathe a (r, z) profile around Z ----
def lathe(name, profile, mat, closed_top=False, uv_mode='ring', u_scale=4.0, v_scale=1.0):
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new('UV')
    rows = []
    total = [0.0]
    for i in range(1, len(profile)):
        total.append(total[-1] + math.hypot(profile[i][0] - profile[i - 1][0], profile[i][1] - profile[i - 1][1]))
    L = max(total[-1], 1e-6)
    for (r, z) in profile:
        row = []
        for k in range(SEG):
            a = 2 * math.pi * k / SEG
            row.append(bm.verts.new((r * math.cos(a), r * math.sin(a), z)))
        rows.append(row)
    for i in range(len(rows) - 1):
        for k in range(SEG):
            k2 = (k + 1) % SEG
            f = bm.faces.new((rows[i][k], rows[i][k2], rows[i + 1][k2], rows[i + 1][k]))
            f.smooth = True
            for loop in f.loops:
                kk = [rows[i][k], rows[i][k2], rows[i + 1][k2], rows[i + 1][k]].index(loop.vert)
                ang = k + (1 if kk in (1, 2) else 0)
                ii = i + (1 if kk in (2, 3) else 0)
                u = ang / SEG * u_scale
                v = total[ii] / L * v_scale
                loop[uv].uv = (u, v) if uv_mode == 'ring' else (v, u)
    # cap the inner end if the profile does not reach the axis
    if closed_top:
        first = rows[0]
        if profile[0][0] > 1e-5:
            f = bm.faces.new(first[::-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); o.data.materials.append(mat)
    col.objects.link(o)
    return o


def disc(name, r, z, mat, uv_scale=3.0, flip=False):
    me = bpy.data.meshes.new(name); bm = bmesh.new(); uv = bm.loops.layers.uv.new('UV')
    c = bm.verts.new((0, 0, z)); ring = [bm.verts.new((r * math.cos(2 * math.pi * k / SEG), r * math.sin(2 * math.pi * k / SEG), z)) for k in range(SEG)]
    for k in range(SEG):
        f = bm.faces.new((c, ring[k], ring[(k + 1) % SEG]) if not flip else (c, ring[(k + 1) % SEG], ring[k]))
        f.smooth = True
        for loop in f.loops:
            loop[uv].uv = (0.5 + loop.vert.co.x / (2 * r) * uv_scale, 0.5 + loop.vert.co.y / (2 * r) * uv_scale)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); o.data.materials.append(mat); col.objects.link(o)
    return o


# ---- the top: rounded walnut rim (profile outer-bottom -> over the lip -> down to the felt) ----
rim_profile = [
    (0.640, 0.700), (0.655, 0.708), (0.664, 0.722), (0.667, 0.745), (0.664, 0.775), (0.655, 0.795),
    (0.640, 0.806), (0.615, 0.811), (0.585, 0.808), (0.560, 0.800), (0.552, 0.790), (0.549, 0.772),
]
lathe('Rim', rim_profile, wood, uv_mode='ring', u_scale=6.0, v_scale=1.2)
disc('Felt', 0.549, 0.771, felt, uv_scale=2.6)

# brass ring where the felt meets the wood
lathe('BrassRing', [(0.5535, 0.7725), (0.5535, 0.7885), (0.5490, 0.7885), (0.5490, 0.7725)], brass, u_scale=1.0)

# underside of the top and the apron
lathe('Apron', [(0.640, 0.700), (0.600, 0.690), (0.600, 0.640), (0.140, 0.640)], dark, u_scale=1.0)

# ---- turned pedestal and flared base ----
ped = [
    (0.140, 0.640), (0.105, 0.630), (0.090, 0.600), (0.082, 0.560), (0.095, 0.520), (0.100, 0.470), (0.078, 0.430),
    (0.070, 0.360), (0.078, 0.300), (0.110, 0.255), (0.128, 0.215), (0.118, 0.185), (0.140, 0.160),
    (0.205, 0.120), (0.285, 0.080), (0.325, 0.046), (0.330, 0.020), (0.318, 0.004), (0.0, 0.004),
]
lathe('Pedestal', ped, wood, uv_mode='col', u_scale=3.0, v_scale=4.0)
disc('BaseBottom', 0.318, 0.004, dark, uv_scale=1.0, flip=True)

# a tiny brass band on the pedestal
lathe('PedestalBand', [(0.0845, 0.545), (0.0845, 0.553), (0.0785, 0.553), (0.0785, 0.545)], brass, u_scale=1.0)

# ---- export (the scene only contains the table, so no selection is needed) ----
os.makedirs(os.path.dirname(OUT), exist_ok=True)
props = bpy.ops.export_scene.gltf.get_rna_type().properties
want = dict(filepath=OUT, export_format='GLB', use_selection=False, export_apply=True, export_yup=True,
            export_animations=False, export_cameras=False, export_lights=False,
            export_image_format='JPEG', export_jpeg_quality=88,
            export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=6)
import logging
prev = logging.root.manager.disable
logging.disable(logging.INFO)
try:
    bpy.ops.export_scene.gltf(**{k: v for k, v in want.items() if k in props})
finally:
    logging.disable(prev)
print('exported', OUT, round(os.path.getsize(OUT) / 1024), 'KB', 'skipped:', [k for k in want if k not in props])
