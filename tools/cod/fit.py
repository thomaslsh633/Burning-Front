# Fits one captured soldier (unrigged meshes, any stance) onto our skeleton at CoH proportions (docs/infantry-art-plan.md
# §3 step 1) and exports it as a rigged glTF for tools/import-figure.js. Run inside Blender with the MPFB body made by
# tools/mpfb/make-body.py in the file (objects BODY and RIG):
#   g = dict(OBJECTS=[...], HEAD_OBJECT='...', TEX_DIR=r'...', OUT=r'...\base.gltf', __name__='bf')
#   exec(open(r'tools\cod\fit.py').read(), g)
# OBJECTS: the soldier's mesh objects, helmet and markings left out (our headgear and marks replace them); HEAD_OBJECT:
# the one with the face texture; TEX_DIR: the folder of the capture's textures (an image named 'x.dds' is 'x_4X.png' there).
# The output goes to scratch, never the repository: these are non-free models (§1). Nothing in the source objects changes.
#
# Steps: copy and join the objects in a scene of their own; scale to the body's height, ankles over the body's; aim a copy of
# our rig's arms and legs at the capture's elbows, wrists, fingertips, knees and ankles; give every vertex the weights of the
# posed body's nearest face; undo the pose (inverse linear blend skinning) into our T-pose rest, the head and hands grown
# by HEAD and HAND on the way (the same CoH reading as make-body.py PROPORTIONS). Each object keeps its own texture as a
# material (fit_head for HEAD_OBJECT, fit_<n> for the rest). The capture's own hands are replaced by the body's at import (tools/cod/zones.js --hands).
import os
import bpy
import numpy as np
from mathutils import Vector, Matrix

G = globals()
OBJECTS, HEAD_OBJECT, TEX_DIR, OUT = G['OBJECTS'], G['HEAD_OBJECT'], G['TEX_DIR'], G.get('OUT')
BODY, RIG, SCENE = G.get('BODY', 'bf_body'), G.get('RIG', 'bf_rig'), G.get('SCENE', 'bf_fit')
HEAD, HAND = G.get('HEAD', 1.10), G.get('HAND', 1.05)

# --- a scene of its own, holding copies -------------------------------------------------------------------------------
if SCENE in bpy.data.scenes:
    for o in list(bpy.data.scenes[SCENE].objects): bpy.data.objects.remove(o, do_unlink=True)
    scene = bpy.data.scenes[SCENE]
else:
    scene = bpy.data.scenes.new(SCENE)
bpy.context.window.scene = scene

def png_for(obj):   # the object's texture file in TEX_DIR
    for m in obj.data.materials:
        n = m and m.use_nodes and next((n for n in m.node_tree.nodes if n.type == 'TEX_IMAGE' and n.image), None)
        if n:
            base = n.image.name.split('.dds')[0]
            for name in (base + '_4X.png', base + '.png'):
                if os.path.exists(os.path.join(TEX_DIR, name)): return os.path.join(TEX_DIR, name)
    raise RuntimeError(f'{obj.name}: no texture in {TEX_DIR}')

def material(name, png):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; bsdf = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    img = next((n for n in nt.nodes if n.type == 'TEX_IMAGE'), None) or nt.nodes.new('ShaderNodeTexImage')
    img.image = bpy.data.images.load(png, check_existing=True); img.image.name = name   # the exporter names the file after it
    nt.links.new(img.outputs['Color'], bsdf.inputs['Base Color'])
    return m

pngs, parts = {}, []
for name in OBJECTS:
    src = bpy.data.objects[name]; o = src.copy(); o.data = src.data.copy(); scene.collection.objects.link(o)
    o.parent = None; o.data.transform(src.matrix_world); o.matrix_world = Matrix()   # unparent first, or the parent's offset stays
    png = png_for(src); key = 'fit_head' if name == HEAD_OBJECT else pngs.setdefault(png, f'fit_{len(pngs)}')
    o.data.materials.clear(); o.data.materials.append(material(key, png))
    for p in o.data.polygons: p.material_index = 0
    parts.append(o)
bpy.ops.object.select_all(action='DESELECT')
for o in parts: o.select_set(True)
bpy.context.view_layer.objects.active = parts[0]
bpy.ops.object.join(); cod = bpy.context.view_layer.objects.active; cod.name = 'fit_soldier'

# --- our rig and body, unposed ----------------------------------------------------------------------------------------
rig = bpy.data.objects[RIG].copy(); rig.data = bpy.data.objects[RIG].data.copy(); rig.name = 'fit_rig'; scene.collection.objects.link(rig)
body = bpy.data.objects[BODY].copy(); body.data = bpy.data.objects[BODY].data.copy(); body.name = 'fit_body'; scene.collection.objects.link(body)
body.parent = rig
for m in list(body.modifiers):
    if m.type == 'ARMATURE': m.object = rig
    elif m.type == 'DECIMATE': body.modifiers.remove(m)
for pb in rig.pose.bones: pb.matrix_basis = Matrix()
bpy.context.view_layer.update()
Mw = rig.matrix_world
J = lambda n: np.array((Mw @ rig.data.bones[n].head_local)[:])

# --- the capture onto the body's height and footprint -----------------------------------------------------------------
dg = bpy.context.evaluated_depsgraph_get(); ev = body.evaluated_get(dg); me = ev.to_mesh()
BP = np.array([(body.matrix_world @ v.co)[:] for v in me.vertices]); ev.to_mesh_clear()
bz = BP[:, 2].min(); bh = BP[:, 2].max() - bz; bank = BP[(BP[:, 2] > bz + 0.08) & (BP[:, 2] < bz + 0.12)].mean(0)
P = np.array([v.co[:] for v in cod.data.vertices]); z0 = P[:, 2].min(); h = P[:, 2].max() - z0
cank = P[(P[:, 2] > z0 + 0.08) & (P[:, 2] < z0 + 0.12)].mean(0)
cod.data.transform(Matrix.Translation((bank[0], bank[1], bz)) @ Matrix.Scale(bh / h, 4) @ Matrix.Translation((-cank[0], -cank[1], -z0)))
P = np.array([v.co[:] for v in cod.data.vertices]); g = P[:, 2].min()

# --- joints traced on the capture ---------------------------------------------------------------------------------------
T = {}
for s, sgn in (('l', 1), ('r', -1)):
    sh = J(f'upperarm_{s}'); d = P - sh; dist = np.linalg.norm(d, axis=1)
    out = sgn * d[:, 0] / np.maximum(dist, 1e-6) > 0.35   # outward from the shoulder
    ua = np.linalg.norm(J(f'lowerarm_{s}') - sh); fa = np.linalg.norm(J(f'hand_{s}') - J(f'lowerarm_{s}'))
    el = P[out & (abs(dist - ua) < 0.02)].mean(0)
    de = np.linalg.norm(P - el, axis=1); wr = P[out & (abs(de - fa) < 0.02) & (dist > ua + 0.1)].mean(0)
    dw = np.linalg.norm(P - wr, axis=1); tip = P[out & (abs(dw - 0.09) < 0.015) & (dist > ua + fa)].mean(0)
    tx = J(f'thigh_{s}')[0]; kz = J(f'calf_{s}')[2]; az = J(f'foot_{s}')[2]
    leg = abs(P[:, 0] - tx) < 0.09   # leg points only: a scabbard or bag beside the leg must not pull the knee
    T[s] = dict(elbow=el, wrist=wr, tip=tip, knee=P[leg & (abs(P[:, 2] - kz) < 0.02)].mean(0), ankle=P[leg & (abs(P[:, 2] - az) < 0.02)].mean(0))

def aim(name, target):
    pb = rig.pose.bones[name]; bpy.context.view_layer.update()
    hd = Mw @ pb.head; tl = Mw @ pb.tail
    q = (tl - hd).rotation_difference(Vector(target) - hd)
    hl = pb.head.copy(); ql = Mw.to_3x3().inverted() @ q.to_matrix() @ Mw.to_3x3()
    pb.matrix = Matrix.Translation(hl) @ ql.to_4x4() @ Matrix.Translation(-hl) @ pb.matrix
    bpy.context.view_layer.update()

bpy.context.view_layer.objects.active = rig; bpy.ops.object.mode_set(mode='POSE')
for s in 'lr':
    aim(f'upperarm_{s}', T[s]['elbow']); aim(f'lowerarm_{s}', T[s]['wrist']); aim(f'hand_{s}', T[s]['tip'])
    aim(f'thigh_{s}', T[s]['knee']); aim(f'calf_{s}', T[s]['ankle'])
bpy.ops.object.mode_set(mode='OBJECT'); bpy.context.view_layer.update()
err = max(np.linalg.norm(np.array((Mw @ rig.pose.bones[f'hand_{s}'].head)[:]) - T[s]['wrist']) for s in 'lr')

# --- weights from the posed body, nearest face ---------------------------------------------------------------------------
for gr in list(cod.vertex_groups): cod.vertex_groups.remove(gr)
dt = cod.modifiers.new('wt', 'DATA_TRANSFER'); dt.object = body; dt.use_vert_data = True
dt.data_types_verts = {'VGROUP_WEIGHTS'}; dt.vert_mapping = 'POLYINTERP_NEAREST'
dt.layers_vgroup_select_src = 'ALL'; dt.layers_vgroup_select_dst = 'NAME'
bpy.context.view_layer.objects.active = cod
bpy.ops.object.datalayout_transfer(modifier='wt'); bpy.ops.object.modifier_apply(modifier='wt')
bones = set(b.name for b in rig.data.bones)
for gr in list(cod.vertex_groups):
    if gr.name not in bones: cod.vertex_groups.remove(gr)
bpy.ops.object.vertex_group_limit_total(group_select_mode='ALL', limit=4); bpy.ops.object.vertex_group_normalize_all(lock_active=False)

# --- undo the pose into our rest; head and hands grown by HEAD and HAND ---------------------------------------------------
rig.pose.bones['Head'].scale = (1 / HEAD,) * 3
for s in 'lr': rig.pose.bones[f'hand_{s}'].scale = (1 / HAND,) * 3
bpy.context.view_layer.update()
names = [gr.name for gr in cod.vertex_groups]
S = np.array([np.array((Mw @ rig.pose.bones[n].matrix) @ (Mw @ rig.data.bones[n].matrix_local).inverted()) for n in names])
for v in cod.data.vertices:
    A = sum(gr.weight * S[gr.group] for gr in v.groups)
    v.co = np.linalg.solve(A, np.array([*v.co, 1.0]))[:3]
for pb in rig.pose.bones: pb.matrix_basis = Matrix()
bpy.context.view_layer.update()
cod.parent = rig; cod.matrix_parent_inverse = rig.matrix_world.inverted()
arm = cod.modifiers.new('arm', 'ARMATURE'); arm.object = rig

body.hide_set(True)
print(f'fit: {len(cod.data.polygons)} faces, height {bh:.3f} m, wrist error {err * 100:.1f} cm, materials {[m.name for m in cod.data.materials]}')
if OUT:
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    for o in scene.objects: o.select_set(o in (cod, rig))
    bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLTF_SEPARATE', use_selection=True, use_active_scene=True, export_apply=True,
                              export_skins=True, export_animations=False, export_morph=False, export_materials='EXPORT')
    print('fit: wrote', OUT)
