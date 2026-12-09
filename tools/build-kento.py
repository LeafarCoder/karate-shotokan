"""Prepare Bazsi1986's CC-BY Kento for the app's canonical humanoid adapter.
Run with Blender --background --python tools/build-kento.py.
Original downloads remain in references/kento/; only prepared assets ship.
"""
import bpy, json, pathlib, re, math
from mathutils import Vector, Matrix
ROOT=pathlib.Path(__file__).resolve().parents[1]
OUT=ROOT/'public/models'
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
bpy.ops.import_scene.gltf(filepath=str(ROOT/'references/kento/kento-original.glb'))
rig=next(o for o in bpy.data.objects if o.type=='ARMATURE')
for obj in bpy.data.objects:
    obj.animation_data_clear()
rig.data.pose_position='REST'
for bone in rig.pose.bones:
    bone.matrix_basis.identity()
# Map only deform bones. Editor controllers and unused end markers are not needed.
names={'Hips':'pelvis','Spine':'spine_01','Spine1':'spine_02','Spine2':'spine_03','Neck':'neck_01','Head':'head'}
for source,side in [('Left','l'),('Right','r')]:
    for native,canonical in [('Shoulder','clavicle'),('Arm','upperarm'),('ForeArm','lowerarm'),('Hand','hand'),('UpLeg','thigh'),('Leg','calf'),('Foot','foot'),('ToeBase','ball')]:
        names[source+native]=canonical+'_'+side
    for finger in ['Thumb','Index','Middle','Ring','Pinky']:
        for joint in range(1,4):names[f'{source}Hand{finger}{joint}']=f'{finger.lower()}_0{joint}_{side}'
renames={}
for bone in rig.data.bones:
    match=re.fullmatch(r'mixamorig:(\w+)_\d+',bone.name)
    if match and match[1] in names:renames[bone.name]=names[match[1]]
assert len(renames)==52, f'Unexpected Kento deform rig: {len(renames)}'
# Save authored directions before discarding unused tips (especially distal fingers).
tails={new:bone.tail_local.copy() for old,new in renames.items() for bone in [rig.data.bones[old]]}
for old,new in renames.items():rig.data.bones[old].name=new
root=rig.data.bones.get('_rootJoint');root.name='Root'
bpy.context.view_layer.objects.active=rig
bpy.ops.object.mode_set(mode='EDIT')
for bone in list(rig.data.edit_bones):
    if bone.name not in set(renames.values())|{'Root'}:rig.data.edit_bones.remove(bone)
bpy.ops.object.mode_set(mode='OBJECT')
# Remove import-only helpers, keeping the actual skinned meshes and their parents.
meshes=[o for o in bpy.data.objects if o.type=='MESH' and any(m.type=='ARMATURE' and m.object==rig for m in o.modifiers)]
keep={rig,*meshes}
for obj in list(keep):
    parent=obj.parent
    while parent:keep.add(parent);parent=parent.parent
for obj in list(bpy.data.objects):
    if obj not in keep:bpy.data.objects.remove(obj,do_unlink=True)
# Recover the original upright bind orientation before exporting a clean GLB.
for obj in bpy.context.scene.objects:
    if not obj.parent:obj.matrix_world=Matrix.Rotation(math.pi/2,4,'X')@obj.matrix_world

# The downloaded rig is already metre-scaled. Normalize stature without changing
# authored proportions; the runtime places its joints on the solved karate pose.
bpy.context.view_layer.update()
coords=[o.matrix_world@Vector(corner) for o in meshes for corner in o.bound_box]
height=max(p.z for p in coords)-min(p.z for p in coords)
# Blender's imported GLB is Z-up. Uniformly transform the whole imported scene.
scale=1.80/height
for obj in bpy.context.scene.objects:
    if not obj.parent:obj.scale*=scale
bpy.context.view_layer.update()
# Child joint locations give reliable directions; imported terminal head helpers
# had collapsed positions and must not define the skull's direction.
next_bone={'pelvis':'spine_01','spine_01':'spine_02','spine_02':'spine_03','spine_03':'neck_01','neck_01':'head'}
for side in ['l','r']:
    for a,b in [('clavicle','upperarm'),('upperarm','lowerarm'),('lowerarm','hand'),('thigh','calf'),('calf','foot'),('foot','ball')]:next_bone[f'{a}_{side}']=f'{b}_{side}'
    for finger in ['thumb','index','middle','ring','pinky']:
        for j in [1,2]:next_bone[f'{finger}_0{j}_{side}']=f'{finger}_0{j+1}_{side}'
def web(p):return [p.x,p.z,-p.y]
metadata={'generator':'Kento import adapter','rig':'kento-mixamo','license':'CC-BY-4.0','author':'Bazsi1986','source':'https://sketchfab.com/3d-models/kento-push-up-40461cd5285c47f5b1441c8d6c17fc33','bones':{}}
for bone in rig.data.bones:
    head=rig.matrix_world@bone.head_local
    if bone.name in next_bone:tail=rig.matrix_world@rig.data.bones[next_bone[bone.name]].head_local
    elif bone.name=='head':tail=head+Vector((0,0,0.17))
    elif re.match(r'(thumb|index|middle|ring|pinky)_03_',bone.name):
        previous=rig.matrix_world@bone.parent.head_local
        tail=head+(head-previous)*0.75
    elif bone.name.startswith('ball_'):
        previous=rig.matrix_world@bone.parent.head_local
        tail=head+(head-previous).normalized()*0.1
    else:tail=rig.matrix_world@tails.get(bone.name,bone.tail_local)
    metadata['bones'][bone.name]={'head':web(head),'tail':web(tail),'parent':bone.parent.name if bone.parent else None}
# Keep original texture detail; the GLB retains all embedded materials.
for material in bpy.data.materials:
    if not material.use_nodes:continue
    for node in material.node_tree.nodes:
        if node.type=='BSDF_PRINCIPLED':node.inputs['Roughness'].default_value=0.8
for mesh in meshes:
    for polygon in mesh.data.polygons:polygon.use_smooth=True
bpy.ops.object.select_all(action='SELECT')
rig.data.pose_position='POSE'
bpy.context.view_layer.update()
bpy.ops.export_scene.gltf(filepath=str(OUT/'kento.glb'),export_format='GLB',use_selection=True,export_animations=False,export_morph=False,export_extras=False,export_image_format='AUTO')
(OUT/'kento.json').write_text(json.dumps(metadata,indent=2)+'\n')
print('KENTO_EXPORT',len(meshes),'meshes',len(rig.data.bones),'bones','height',height,'scale',scale)
