"""Build the editable first-party karate gi on our CC0 MPFB anatomy.

Run: Blender --background --python tools/build-karate-model.py
The model is an initial deformation prototype, not a finished production asset.
"""
import bpy
import json
import math
import struct
from pathlib import Path
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'public/models'
SOURCE = ROOT / 'assets/characters/karate'
SOURCE.mkdir(parents=True, exist_ok=True)
# Use the full editable source, not the browser mesh with its torso masked out.
base_source=ROOT/'artifacts/mpfb-human.blend'
if not base_source.exists():
    raise FileNotFoundError('Build the editable MPFB source first: see README.md')
bpy.ops.wm.open_mainfile(filepath=str(base_source))
rig=bpy.data.objects['MPFB_Rig'];rig.name='Karate_Rig'
body=bpy.data.objects['MPFB_Human']
clothes=bpy.data.objects['MPFB_Clothes']
rig.data.pose_position='REST'
# Preserve existing anatomy; remove clothing masks and modeling helpers only.
for obj in list(bpy.context.scene.objects):
    if obj.type=='MESH' and obj.data.shape_keys:
        bpy.context.view_layer.objects.active=obj
        bpy.ops.object.shape_key_remove(all=True,apply_mix=True)
bpy.context.view_layer.objects.active=body
for modifier in list(body.modifiers):
    if modifier.type=='MASK':
        if modifier.name=='Hide helpers':bpy.ops.object.modifier_apply(modifier=modifier.name)
        else:body.modifiers.remove(modifier)
bpy.context.view_layer.update()
rig.scale*=1.8/body.dimensions.z
bpy.context.view_layer.update()

def material(name, color, roughness=0.85):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*color, 1)
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value = (*color, 1)
    shader.inputs['Roughness'].default_value = roughness
    return mat

cotton = material('Karategi · algodão cru', (0.82, 0.80, 0.74))
trim = material('Karategi · gola de algodão', (0.82, 0.80, 0.74), .90)
beltmat = material('Cinto · algodão preto', (0.016, 0.019, 0.024))
garments = []

def skin(obj, reference=clothes, rigid=None):
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    if rigid:
        obj.vertex_groups.new(name=rigid).add(list(range(len(obj.data.vertices))), 1, 'REPLACE')
    else:
        for group in reference.vertex_groups:
            obj.vertex_groups.new(name=group.name)
        transfer = obj.modifiers.new('Pesos interpolados da anatomia', 'DATA_TRANSFER')
        transfer.object = reference
        transfer.use_vert_data = True
        transfer.data_types_verts = {'VGROUP_WEIGHTS'}
        transfer.vert_mapping = 'POLYINTERP_NEAREST'
        bpy.ops.object.modifier_apply(modifier=transfer.name)
        # Normalize and cap influences to the browser's four-weight skinning.
        bpy.ops.object.mode_set(mode='WEIGHT_PAINT')
        bpy.ops.object.vertex_group_limit_total(limit=4)
        bpy.ops.object.vertex_group_normalize_all(lock_active=False)
        bpy.ops.object.mode_set(mode='OBJECT')
    arm = obj.modifiers.new('Deformação · esqueleto comum', 'ARMATURE')
    arm.object = rig
    arm.use_deform_preserve_volume = False
    obj.parent = rig
    obj.matrix_parent_inverse = rig.matrix_world.inverted()
    for polygon in obj.data.polygons:
        polygon.use_smooth = True
    obj.select_set(False)
    garments.append(obj)
    return obj

def mesh(name, verts, faces, mat=cotton, rigid=None):
    data = bpy.data.meshes.new(name)
    data.from_pydata(verts, [], faces)
    data.update()
    obj = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(obj)
    data.materials.append(mat)
    # Give each panel predictable UVs for later fabric texturing.
    uv = data.uv_layers.new(name='Tecido')
    for polygon in data.polygons:
        for loop_index in polygon.loop_indices:
            p = data.vertices[data.loops[loop_index].vertex_index].co
            uv.data[loop_index].uv = (p.x + p.y, p.z)
    return skin(obj, rigid=rigid)

def rings(name, rows, segments=48, mat=cotton, rigid=None):
    verts = [point(i / segments * math.tau) for point in rows for i in range(segments)]
    faces = []
    for row in range(len(rows)-1):
        for i in range(segments):
            a = row * segments + i
            b = row * segments + (i+1) % segments
            faces.append((a, b, b+segments, a+segments))
    return mesh(name, verts, faces, mat, rigid)

# Build two genuinely connected cloth surfaces, retaining source seam topology.
import sys
sys.dont_write_bytecode=True
sys.path.insert(0,str(ROOT/'tools'))
from karate_garment import build_garments, author_forearm_twists, mask_covered_anatomy
sewn=build_garments(rig,clothes,cotton,trim,beltmat)
garments.extend(sewn)

rings('Obi · duas voltas',[(lambda a,z=z:(.211*math.cos(a),-.025+.172*math.sin(a),z)) for z in [1.035,1.041,1.065,1.089,1.095]],mat=beltmat,rigid='pelvis')
bpy.ops.mesh.primitive_cube_add(size=1, location=(0,-.205,1.064))
knot=bpy.context.object
knot.name='Obi · nó'
knot.scale=(.075,.045,.045)
bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
knot.data.materials.append(beltmat)
bevel=knot.modifiers.new('Cantos do tecido','BEVEL');bevel.width=.009;bevel.segments=3
bpy.ops.object.modifier_apply(modifier=bevel.name)
skin(knot,rigid='pelvis')
for sign in [-1,1]:
    verts=[]
    for x,y,z in [(sign*.018,-.23,1.06),(sign*.06,-.23,.96),(sign*.075,-.21,.83)]:
        verts.extend([(x-.020,y,z),(x+.020,y,z)])
    mesh('Obi · ponta '+str(sign),verts,[(0,1,3,2),(2,3,5,4)],beltmat,rigid='pelvis')

# Apply a thin fabric shell before the armature; preserve transferred weights.
for obj in garments:
    bpy.context.view_layer.objects.active=obj
    shell=obj.modifiers.new('Espessura do tecido','SOLIDIFY');shell.thickness=.002
    bpy.ops.object.modifier_move_up(modifier=shell.name)
    bpy.ops.object.modifier_apply(modifier=shell.name)
bpy.data.objects.remove(clothes,do_unlink=True)
# Remove the opaque blue outer corneal atlas patch in the editable source too.
import bmesh
eyes=bpy.data.objects.get('MPFB_Eyes')
if eyes:
    bm=bmesh.new();bm.from_mesh(eyes.data)
    uv=bm.loops.layers.uv.active
    # Blender imports glTF V coordinates flipped relative to the web loader.
    shell=[f for f in bm.faces if all(l[uv].uv.x>.86 and l[uv].uv.y<.14 for l in f.loops)]
    bmesh.ops.delete(bm,geom=shell,context='FACES')
    bm.to_mesh(eyes.data);bm.free()
# Build the deform helpers in the authoring skeleton and bind them explicitly.
author_forearm_twists(rig,[o for o in bpy.context.scene.objects if o.type=='MESH'])
bpy.context.view_layer.update()
full_body,body_mask=mask_covered_anatomy(body,rig)
metadata=json.loads((OUT/'mpfb-human.json').read_text())
metadata.update(generator='Karate próprio · protótipo 3',rig='karate-mpfb',
    clothing='Karategi com casaco e mangas contínuos, calças com entreperna contínua; adaptado da topologia CC0',
    development=True, source='assets/characters/karate/karate-prototype.blend')
metadata['anatomy']={'height':1.8,'up':'+Y','forward':'+Z','left':'+X',
    'note':'MPFB bind proportions retained; independent model proportions are not yet supported by the shared motion solver.'}
def web(v):return [v.x,v.z,-v.y]
metadata['bones']={bone.name:{'head':web(rig.matrix_world@bone.head_local),'tail':web(rig.matrix_world@bone.tail_local),'parent':bone.parent.name if bone.parent else None} for bone in rig.data.bones}
metadata['rigChanges']={'baseBones':53,'authoredForearmTwistBones':12,'totalBones':65,'newAnatomicalJoints':0,'fullAnatomyInSourceOnly':True,'sewnGarmentComponents':2}
metadata['bodyMask']=body_mask
(OUT/'karate-prototype.json').write_text(json.dumps(metadata,indent=2)+'\n')
for mat in bpy.data.materials:
    mat.surface_render_method='DITHERED'
    if mat.use_nodes:
        for node in mat.node_tree.nodes:
            if node.type=='BSDF_PRINCIPLED' and not any(s in mat.name.lower() for s in ['brow','lash','short01']):
                for link in list(node.inputs['Alpha'].links): mat.node_tree.links.remove(link)
                node.inputs['Alpha'].default_value=1
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=str(OUT/'karate-prototype.glb'),export_format='GLB',use_selection=True,
    export_animations=False,export_morph=False,export_extras=True)
# Explicit alpha modes keep the asset contract identical to the existing model.
model_path=OUT/'karate-prototype.glb'
binary=model_path.read_bytes();length=struct.unpack_from('<I',binary,12)[0]
gltf=json.loads(binary[20:20+length])
for mat in gltf['materials']:mat.setdefault('alphaMode','OPAQUE')
data=json.dumps(gltf,separators=(',',':')).encode();data+=b' '*((-len(data))%4)
remaining=binary[20+length:]
model_path.write_bytes(struct.pack('<IIIII',0x46546c67,2,20+len(data)+len(remaining),len(data),0x4e4f534a)+data+remaining)

# Keep full anatomy recoverable in the source but out of the web asset.
reference=bpy.data.collections.new('Referência · corpo completo (oculto)')
bpy.context.scene.collection.children.link(reference)
reference.objects.link(full_body)
reference.hide_viewport=True;reference.hide_render=True
full_body.hide_render=True
# Studio belongs to the source file only, not the web export.
def point_at(obj,target):obj.rotation_euler=(Vector(target)-obj.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.camera_add(location=(3,-5,2.4))
camera=bpy.context.object;point_at(camera,(0,0,.95));camera.data.type='ORTHO';camera.data.ortho_scale=2.25
bpy.context.scene.camera=camera
for location,power,size in [((2,-4,4),450,4),((-3,-1,2),280,3),((1,3,3),550,3)]:
    bpy.ops.object.light_add(type='AREA',location=location)
    light=bpy.context.object;light.data.energy=power;light.data.shape='DISK';light.data.size=size;point_at(light,(0,0,1))
scene=bpy.context.scene
scene.render.engine='CYCLES';scene.cycles.samples=24
scene.world.color=(.18,.18,.18)
scene.render.resolution_x=850;scene.render.resolution_y=1000;scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG'
scene.render.filepath=str(SOURCE/'preview.png')
rig['prototype_notes']='CC0 full MPFB anatomy. Connected gi adapted from CC0 garment topology. 53 base bones + 12 authored forearm twist deformers (not new anatomical joints). No corrective shapes, simulated cloth or independent scapula controls yet.'
rig['coordinate_contract']='Browser: metres, +Y up, +Z forward, +X anatomical left.'
rig.data.pose_position='POSE'
rig.hide_set(False)
bpy.ops.object.select_all(action='DESELECT');rig.select_set(True);bpy.context.view_layer.objects.active=rig
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=str(SOURCE/'karate-prototype.blend'))
bpy.ops.render.render(write_still=True)
print('KARATE_PROTOTYPE',len(garments),'garment parts',len(rig.data.bones),'bones')
