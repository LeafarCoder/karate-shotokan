"""Render actual browser-driven deformation in Blender; preserve source rig axes.

First run node tools/check-karate-model.mjs --review, then run this in Blender.
Writes a separate .blend with named pose actions, leaving the neutral source intact.
"""
import bpy,json,math
from pathlib import Path
from mathutils import Matrix,Vector
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'assets/characters/karate'
bpy.ops.wm.open_mainfile(filepath=str(OUT/'karate-prototype.blend'))
data=json.loads(Path('/private/tmp/karate-model-poses.json').read_text())
rig=bpy.data.objects['Karate_Rig'];rig.data.pose_position='POSE'
conversion=Matrix.Rotation(math.pi/2,4,'X')
def matrix(values):return Matrix([values[i:i+4] for i in range(0,16,4)]).transposed()
rest={b.name:rig.matrix_world@b.matrix_local for b in rig.data.bones}
scene=bpy.context.scene
scene.render.resolution_x=650;scene.render.resolution_y=800
scene.cycles.samples=16
camera=scene.camera
saved_camera=camera.matrix_world.copy();saved_scale=camera.data.ortho_scale
for name,location in [('collar-front',(0,-5,1.34)),('collar-side',(4,-.01,1.34))]:
    camera.location=location
    camera.rotation_euler=(Vector((0,0,1.28))-camera.location).to_track_quat('-Z','Y').to_euler()
    camera.data.ortho_scale=1.15
    scene.render.filepath=str(OUT/(name+'.png'))
    bpy.ops.render.render(write_still=True)
camera.matrix_world=saved_camera;camera.data.ortho_scale=saved_scale
selected={'gyaku-chudan','age_uke-jodan','mae-jodan','keage-chudan','shuto_uke-chudan'}
for pose in data['poses']:
    if pose['name'] not in selected:continue
    rig.animation_data_clear()
    for bone in rig.pose.bones:bone.matrix_basis.identity()
    bpy.context.view_layer.update()
    for bone in rig.pose.bones:
        delta=conversion@matrix(pose['bones'][bone.name])@matrix(data['bind'][bone.name]).inverted()@conversion.inverted()
        bone.matrix=rig.matrix_world.inverted()@delta@rest[bone.name]
        bpy.context.view_layer.update()
    for bone in rig.pose.bones:
        bone.keyframe_insert(data_path='location',frame=1)
        bone.keyframe_insert(data_path='rotation_quaternion',frame=1)
        bone.keyframe_insert(data_path='scale',frame=1)
    if rig.animation_data and rig.animation_data.action:
        rig.animation_data.action.name=pose['name']
        rig.animation_data.action.use_fake_user=True
    scene.render.filepath=str(OUT/(pose['name']+'.png'))
    bpy.ops.render.render(write_still=True)
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'karate-pose-review.blend'))
