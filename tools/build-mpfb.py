"""Build the free MPFB trial character (run with Blender --background --python).

Arguments after --: --addon <unpacked mpfb parent> --assets <system assets>
--output <directory>. Downloads are external tooling, not runtime dependencies.
"""
import argparse
import json
import pathlib
import sys
import tempfile
import bpy
from mathutils import Vector

args = argparse.ArgumentParser()
args.add_argument('--addon', required=True)
args.add_argument('--assets', required=True)
args.add_argument('--output', required=True)
args.add_argument('--source', help='Optional editable .blend file, including packed textures')
opts = args.parse_args(sys.argv[sys.argv.index('--') + 1:])
assets = pathlib.Path(opts.assets).resolve()
out = pathlib.Path(opts.output).resolve()
out.mkdir(parents=True, exist_ok=True)
sys.path.insert(0, str(pathlib.Path(opts.addon).resolve()))
# Allow headless use of an unpacked official extension without installing it or
# saving preferences. Isolate MPFB's user assets and logs in a temporary folder.
cache = pathlib.Path(tempfile.mkdtemp(prefix='karate-mpfb-'))
old_extension_path = bpy.utils.extension_path_user
old_resource_path = bpy.utils.resource_path
bpy.utils.extension_path_user = lambda package, path='', create=False: str(cache / path)
bpy.utils.resource_path = lambda kind: str(cache) if kind == 'USER' else old_resource_path(kind)
import mpfb
bpy.context.preferences.addons.new().module = 'mpfb'
mpfb.register()
bpy.utils.extension_path_user = old_extension_path
bpy.utils.resource_path = old_resource_path
from mpfb.services.humanservice import HumanService
from mpfb.services.targetservice import TargetService
from mpfb.services.exportservice import ExportService

bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
macro = TargetService.get_default_macro_info_dict()
macro.update(gender=1.0, age=0.35, muscle=0.65, weight=0.45, height=0.5)
body = HumanService.create_human(macro_detail_dict=macro)
body.name = 'MPFB_Human'
HumanService.set_character_skin(str(assets / 'skins/young_caucasian_male/young_caucasian_male.mhmat'), body, skin_type='GAMEENGINE')
rig = HumanService.add_builtin_rig(body, 'game_engine')
rig.name = 'MPFB_Rig'
items = [
    ('eyes', 'high-poly', 'Eyes'),
    ('eyebrows', 'eyebrow001', 'Eyebrows'),
    ('eyelashes', 'eyelashes01', 'Eyelashes'),
    ('teeth', 'teeth_base', 'Teeth'),
    ('hair', 'short01', 'Hair'),
    ('clothes', 'male_casualsuit06', 'Clothes'),
]
for category, name, kind in items:
    path = assets / category / name / (name + '.mhclo')
    obj = HumanService.add_mhclo_asset(str(path), body, asset_type=kind, material_type='GAMEENGINE', subdiv_levels=0)
    obj.name = 'MPFB_' + kind
    if kind == 'Clothes':
        # Use the authored T-shirt/trouser mesh as neutral training wear.
        # A fitted karate gi is a separate asset, not fabricated from primitives.
        for mat in obj.data.materials:
            if mat and mat.use_nodes:
                for node in mat.node_tree.nodes:
                    if node.type == 'BSDF_PRINCIPLED':
                        socket = node.inputs['Base Color']
                        for link in list(socket.links): mat.node_tree.links.remove(link)
                        socket.default_value = (0.72, 0.74, 0.77, 1)
                        node.inputs['Roughness'].default_value = 0.9

if opts.source:
    source = pathlib.Path(opts.source).resolve()
    source.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.file.pack_all()
    bpy.ops.wm.save_as_mainfile(filepath=str(source))

# Bake body shape and clothing masks before exporting; avoid shipping modeling
# targets or hidden helper geometry in the browser model.
for obj in list(bpy.context.scene.objects):
    if obj.type == 'MESH' and obj.data.shape_keys:
        bpy.context.view_layer.objects.active = obj
        bpy.ops.object.shape_key_remove(all=True, apply_mix=True)
ExportService.bake_modifiers_remove_helpers(body, bake_masks=True, bake_subdiv=False, remove_helpers=True)
for obj in list(bpy.context.scene.objects):
    if obj.type == 'MESH':
        for modifier in list(obj.modifiers):
            if modifier.type in {'MASK', 'SUBSURF'}:
                bpy.context.view_layer.objects.active = obj
                if modifier.type == 'MASK': bpy.ops.object.modifier_apply(modifier=modifier.name)
                else: obj.modifiers.remove(modifier)
        for polygon in obj.data.polygons: polygon.use_smooth = True

# Keep textures bounded for an initial browser trial.
for image in bpy.data.images:
    if image.size[0] > 2048 or image.size[1] > 2048:
        ratio = 2048 / max(image.size)
        image.scale(max(1, round(image.size[0]*ratio)), max(1, round(image.size[1]*ratio)))

# Normalize the anatomical mesh to approximately adult stature.
rig.scale *= 1.80 / body.dimensions.z
bpy.context.view_layer.update()
def web(v):
    return [v.x, v.z, -v.y]
metadata = {'generator': 'MPFB 2.0.18', 'rig': 'game_engine', 'license': 'CC0-1.0', 'clothing': 'MakeHuman male_casualsuit06, neutral training wear (not a karate gi)', 'bones': {}}
for bone in rig.data.bones:
    metadata['bones'][bone.name] = {
        'head': web(rig.matrix_world @ bone.head_local),
        'tail': web(rig.matrix_world @ bone.tail_local),
        'parent': bone.parent.name if bone.parent else None,
    }
(out / 'mpfb-human.json').write_text(json.dumps(metadata, indent=2) + '\n')
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=str(out / 'mpfb-human.glb'), export_format='GLB', use_selection=True, export_animations=False, export_morph=False, export_extras=False, export_image_format='AUTO')
print('MPFB_EXPORT', str(out / 'mpfb-human.glb'))

# MPFB's source shader groups connect alpha even on opaque skin and clothing.
# Make the web material intent explicit to avoid transparent triangle sorting.
import struct
model_path = out / 'mpfb-human.glb'
binary = model_path.read_bytes()
json_length = struct.unpack_from('<I', binary, 12)[0]
gltf = json.loads(binary[20:20+json_length])
for material in gltf['materials']:
    name = material.get('name', '').lower()
    masked = any(part in name for part in ['eyebrow', 'eyelash', 'short01'])
    material['alphaMode'] = 'MASK' if masked else 'OPAQUE'
    material['doubleSided'] = masked
    if masked:
        material['alphaCutoff'] = 0.4
    if 'male_casualsuit06' in name:
        material['pbrMetallicRoughness'].pop('baseColorTexture', None)
json_data = json.dumps(gltf, separators=(',', ':')).encode()
json_data += b' ' * ((4-len(json_data)%4)%4)
remaining = binary[20+json_length:]
header = struct.pack('<IIIII', 0x46546c67, 2, 20+len(json_data)+len(remaining), len(json_data), 0x4e4f534a)
model_path.write_bytes(header+json_data+remaining)
