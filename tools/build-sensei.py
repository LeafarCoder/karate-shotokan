"""Tailor a karate uniform around the packed, unmodified 65-bone karate rig.

Run Blender --background --python-exit-code 1 --python tools/build-sensei.py
All pattern dimensions are in metres, Z up, front towards -Y.
"""

import json
import struct
import sys
from math import asin, cos, exp, hypot, pi, sin, sqrt, tau
from pathlib import Path
from random import Random

import bmesh
from mathutils.bvhtree import BVHTree
import bpy
import numpy as np
from mathutils import Vector

sys.dont_write_bytecode = True
ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'public/models'
SOURCE = ROOT / 'assets/characters/karate'
bpy.ops.wm.open_mainfile(filepath=str(SOURCE / 'karate-prototype.blend'))
sys.path.insert(0, str(ROOT / 'tools'))
from karate_garment import boundaries

rig = bpy.data.objects['Karate_Rig']
rig.data.pose_position = 'REST'
for obj in list(bpy.context.scene.objects):
    if obj.name.startswith(('Gi ', 'Obi ')):
        bpy.data.objects.remove(obj, do_unlink=True)


def ramp(a, b, x):
    t = min(1, max(0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def blend(a, b, t):
    return a + (b - a) * t


def bell(x):
    return exp(-x * x)


def profile(z, rows):
    """Linear interpolation through cross sections of a garment."""
    return tuple(
        float(np.interp(z, *zip(*[(r[0], r[i]) for r in rows]))) for i in range(1, len(rows[0]))
    )


def crease(x):
    """Asymmetric crest and narrower shadow of a folded cotton panel."""
    return bell(x) - 0.76 * bell((x - 1.42) * 1.32)


def joint(name):
    return rig.matrix_world @ rig.data.bones[name].head_local


# Taper the buried parts of the chest into the new collar.
body = bpy.data.objects['MPFB_Human']
for vertex in body.data.vertices:
    p = body.matrix_world @ vertex.co
    if 1.28 < p.z < 1.565 and abs(p.x) < 0.20:
        covered = max(ramp(0.062, 0.103, abs(p.x)), ramp(-0.018, 0.04, p.y), ramp(1.48, 1.34, p.z))
        t = covered * ramp(1.563, 1.512, p.z)
        p.y *= 1 - 0.27 * t
        p.x *= 1 - 0.19 * t
        p.z -= 0.041 * t
        vertex.co = body.matrix_world.inverted() @ p

# A slightly stronger jawline and cheekbones. Keep the eye sockets, lips,
# hairline and neck attachment fixed. Shade the jaw and hollows in bind space.
skin = body.data.color_attributes.new(name='Pele', type='BYTE_COLOR', domain='POINT')
for vertex in body.data.vertices:
    p = body.matrix_world @ vertex.co
    x, d, h = abs(p.x), -p.y, p.z
    front = ramp(0.06, 0.13, d)
    jaw = bell((h - 1.583) / 0.034) * ramp(0.039, 0.10, d)
    cheek = bell((h - 1.638) / 0.016) * front
    if h < 1.53:
        skin.data[vertex.index].color = (1, 1, 1, 1)
        continue
    # Shape the nasal bridge and brow ridge without moving the orbit.
    p.y -= 0.0038 * bell(x / 0.011) * bell((h - 1.653) / 0.022) * front
    p.y -= 0.002 * bell((x - 0.030) / 0.026) * bell((h - 1.690) / 0.008) * front
    p.x *= 1 + 0.063 * jaw + 0.051 * cheek
    # Round off the peaked top of the helix.
    p.z -= 0.004 * ramp(0.079, 0.090, x) * ramp(1.663, 1.684, h)
    # Draw the corners of the relaxed mouth slightly out. The philtrum
    # catches light above the lip, with a shallower crease below it.
    lips = bell((h - 1.603) / 0.012) * bell(x / 0.031) * ramp(0.144, 0.165, d)
    p.x *= 1 + 0.11 * lips
    p.z += 0.0017 * lips * ramp(0.010, 0.022, x)
    p.y += 0.0028 * lips
    p.y += 0.0017 * bell((h - 1.617) / 0.006) * bell(x / 0.004) * front
    p.y -= 0.004 * front * bell((h - 1.566) / 0.018)
    p.y += 0.003 * front * bell((h - 1.608) / 0.019) * bell((x - 0.043) / 0.012)
    vertex.co = body.matrix_world.inverted() @ p
    stubble = (
        ramp(1.544, 1.56, h) * ramp(1.617 + 0.47 * x, 1.598 + 0.20 * x, h) * ramp(0.048, 0.108, d)
    )
    stubble += 0.41 * bell((h - 1.614) / 0.004) * bell(x / 0.022) * front
    stubble *= 0.44
    stubble *= 1 - ramp(0.027, 0.016, x) * bell((h - 1.603) / 0.013)
    brow = bell((h - 1.668) / 0.012) * bell((x - 0.032) / 0.019) * front
    throat = bell((h - 1.538) / 0.045) * ramp(0.012, 0.06, d)
    # Warm the cheeks and tone down the lip texture. Shade the underside
    # of the nose and the crease where each nostril meets the cheek.
    nostril = bell((h - 1.627) / 0.004) * bell((x - 0.011) / 0.006) * ramp(0.159, 0.174, d)
    alar = bell((h - 1.631) / 0.006) * bell((x - 0.018) / 0.003) * front
    shade = 0.31 * nostril + 0.14 * alar + 0.14 * bell((h - 1.59) / 0.004) * bell(x / 0.017) * front
    skin.data[vertex.index].color = (
        1 - shade - 0.095 * lips - 0.32 * stubble - 0.15 * brow - 0.23 * throat,
        1 - shade - 0.065 * cheek - 0.22 * stubble - 0.16 * brow - 0.23 * throat,
        1 - shade - 0.075 * cheek - 0.12 * stubble - 0.15 * brow - 0.20 * throat,
        1,
    )


# Smooth the ears and eyelid contours before binding. Keep the rig,
# vertex groups and all existing anatomical seams.
bpy.context.view_layer.objects.active = body
detail = body.modifiers.new('Skin surface', 'SUBSURF')
detail.levels = 1
bpy.ops.object.modifier_move_to_index(modifier=detail.name, index=0)
bpy.ops.object.modifier_apply(modifier=detail.name)

# Follow the revised brow ridge with the textured brows. The inward
# slope is subtle enough to keep the expression neutral at rest.
brows = bpy.data.objects['MPFB_Eyebrows']
for vertex in brows.data.vertices:
    p = brows.matrix_world @ vertex.co
    x = abs(p.x)
    p.z += (
        0.34 * (p.z - 1.687)
        - 0.0025 * bell((x - 0.014) / 0.016)
        + 0.0013 * bell((x - 0.044) / 0.013)
    )
    p.y -= 0.0022 * bell((x - 0.030) / 0.026)
    vertex.co = brows.matrix_world.inverted() @ p

# Push the front off centre and taper the temples. Preserve the textured
# base mesh underneath the individually tapered locks.
hair = bpy.data.objects['MPFB_Hair']
# Retain the continuous scalp. Replace the original flat, isolated
# ribbons with finer brush strokes so the silhouette holds up in profile.
bm = bmesh.new()
bm.from_mesh(hair.data)
seed = min(bm.verts, key=lambda v: v.co.z)
stack = [seed]
seed.tag = True
while stack:
    vertex = stack.pop()
    for edge in vertex.link_edges:
        other = edge.other_vert(vertex)
        if not other.tag:
            other.tag = True
            stack.append(other)
bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.tag], context='VERTS')
bm.to_mesh(hair.data)
bm.free()

for vertex in hair.data.vertices:
    p = hair.matrix_world @ vertex.co
    crest = ramp(1.735, 1.802, p.z) * ramp(-0.02, 0.12, -p.y)
    p.x *= 1 + 0.017 * bell((p.z - 1.715) / 0.046)
    p.x += 0.014 * crest
    p.z += crest * (0.009 + 0.006 * sin(45 * p.x)) - 0.008 * bell((p.x + 0.046) / 0.016) * ramp(
        0.1, 0.14, -p.y
    ) * ramp(1.70, 1.75, p.z)
    p.y -= 0.009 * crest
    vertex.co = hair.matrix_world.inverted() @ p


def pair(a, b, t):
    return {a: 1 - t, b: t}


def torso(x, z):
    if z < 1.06:
        # The jacket hangs from the obi. Its vented panels are draped over
        # the moving thighs in pelvis space by the browser.
        return {'pelvis': 1}
    if z < 1.126:
        return pair('pelvis', 'spine_02', ramp(1.06, 1.126, z))
    t = 0.62 * ramp(1.29, 1.51, z) * ramp(0.06, 0.20, abs(x))
    return {
        'spine_02': (1 - t) * ramp(1.24, 1.126, z),
        'spine_03': (1 - t) * ramp(1.126, 1.24, z),
        'clavicle_' + ('l' if x > 0 else 'r'): t,
    }


# Small repeating woven normal tile. UVs follow the cut of each panel.
y, x = np.indices((256, 256)) * tau / 8
height = 0.38 * np.cos(x) * np.cos(y) + 0.17 * (np.cos(2 * x) + np.cos(2 * y))
height += np.random.default_rng(42).normal(0, 0.04, x.shape)
pixels = np.ones((*x.shape, 4), dtype=np.float32)
for axis in [0, 1]:
    pixels[:, :, 1 - axis] = 0.5 + 0.26 * (np.roll(height, 1, axis) - np.roll(height, -1, axis))
pixels[:, :, 2] = 0.97
weave = bpy.data.images.new('Sarja', width=256, height=256, alpha=False)
weave.colorspace_settings.name = 'Non-Color'
weave.pixels.foreach_set(pixels.ravel())
weave.pack()
fabric = bpy.data.materials.new('Sensei · algodão')
fabric.use_nodes = True
nodes = fabric.node_tree.nodes
shader = nodes.get('Principled BSDF')
shader.inputs['Roughness'].default_value = 0.87
tex = nodes.new('ShaderNodeTexImage')
tex.image = weave
normal = nodes.new('ShaderNodeNormalMap')
normal.inputs['Strength'].default_value = 0.48
fabric.node_tree.links.new(tex.outputs['Color'], normal.inputs['Color'])
fabric.node_tree.links.new(normal.outputs['Normal'], shader.inputs['Normal'])
color = nodes.new('ShaderNodeVertexColor')
color.layer_name = 'Tecido'
fabric.node_tree.links.new(color.outputs['Color'], shader.inputs['Base Color'])

WHITE = Vector((0.84, 0.865, 0.90))
BLACK = Vector((0.104, 0.113, 0.132))
GOLD = Vector((0.85, 0.428, 0.085))
RED = Vector((0.59, 0.018, 0.035))


class Pattern:
    def __init__(self):
        self.points, self.faces, self.colors, self.uv, self.weights = [], [], [], [], []
        self.correctives = {}
        self.cut = {}

    def add(self, p, w, uv, color=WHITE):
        self.points.append(Vector(p))
        self.uv.append(uv)
        self.colors.append(color)
        self.weights.append(w)
        return len(self.points) - 1

    def crease(self, name, idx, offset):
        self.correctives.setdefault(name, {})[idx] = offset

    def stitch(self, a, b, closed=False):
        assert len(a) == len(b)
        for i in range(0 if closed else 1, len(a)):
            face = tuple(dict.fromkeys((a[i - 1], a[i], b[i], b[i - 1])))
            if len(face) > 2:
                self.faces.append(face)

    def finish(self, name, sewn=False, material=fabric):
        data = bpy.data.meshes.new(name)
        data.from_pydata(self.points, [], self.faces)
        obj = bpy.data.objects.new(name, data)
        bpy.context.collection.objects.link(obj)
        bm = bmesh.new()
        bm.from_mesh(data)
        bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
        if sewn:
            assert not any(len(e.link_faces) > 2 for e in bm.edges)
            obj['connected_surface_components'] = 1
            # Verify three boundary loops (neck/front/hem plus two cuffs, or
            # waistband plus two ankles). Orient open cloth consistently.
            assert len(boundaries(bm)) == 3
            probe = min(bm.faces, key=lambda f: f.calc_center_median().y)
            if probe.normal.y > 0:
                bmesh.ops.reverse_faces(bm, faces=list(bm.faces))
        bm.to_mesh(data)
        bm.free()
        if self.cut:
            cut = data.attributes.new('_cut', 'FLOAT_VECTOR', 'POINT')
            for index, coords in self.cut.items():
                cut.data[index].vector = coords
        data.materials.append(material)
        uv = data.uv_layers.new(name='Corte')
        tint = data.color_attributes.new(name='Tecido', type='BYTE_COLOR', domain='POINT')
        # Local ambient occlusion retains definition in the dojo's diffuse
        # light. Limit rays to nearby folds, never bake shadows of other limbs.
        if sewn:
            tree = BVHTree.FromPolygons(self.points, self.faces)
            for vertex in data.vertices:
                n = vertex.normal
                if n.length < 0.5:
                    continue
                tangent = n.orthogonal().normalized()
                bitangent = n.cross(tangent)
                light = 0
                for j in range(24):
                    a, r = j * 2.4, sqrt((j + 0.5) / 24)
                    ray = n * sqrt(1 - r * r) + r * (tangent * cos(a) + bitangent * sin(a))
                    distance = tree.ray_cast(vertex.co + n * 0.0015, ray, 0.073)[3]
                    if distance is not None:
                        light += 1 - distance / 0.073
                self.colors[vertex.index] *= 1 - 0.63 * light / 24
        for i, c in enumerate(self.colors):
            tint.data[i].color = (*c, 1)
        for loop in data.loops:
            u, v = self.uv[loop.vertex_index]
            uv.data[loop.index].uv = (u * 23, v * 23)
        for face in data.polygons:
            face.use_smooth = True
        groups = {}
        for i, weights in enumerate(self.weights):
            for key, w in weights.items():
                if w <= 0:
                    continue
                if key not in groups:
                    groups[key] = obj.vertex_groups.new(name=key)
                groups[key].add([i], w, 'REPLACE')
        if self.correctives:
            obj.shape_key_add(name='Basis')
            for key, deltas in self.correctives.items():
                shape = obj.shape_key_add(name=key, from_mix=False)
                for idx, delta in deltas.items():
                    shape.data[idx].co += delta
        obj.parent = rig
        obj.matrix_parent_inverse = rig.matrix_world.inverted()
        obj.modifiers.new('Esqueleto', 'ARMATURE').object = rig
        return obj


# Cut from the lower hem through the waist and across the shoulder. The inner
# and outer fronts cross at the sternum. Their first 45 mm form a quilted lapel.
def jacket():
    cloth = Pattern()
    back = {}
    sections = [
        (0.779, 0.245, 0.179, 0.005),
        (0.895, 0.232, 0.163, 0.004),
        (0.96, 0.217, 0.161, 0.009),
        (1.001, 0.173, 0.126, 0.008),
        (1.055, 0.173, 0.126, 0.008),
        (1.084, 0.200, 0.150, 0.012),
        (1.13, 0.193, 0.145, 0.012),
        (1.21, 0.19, 0.148, 0.013),
        (1.28, 0.204, 0.155, 0.012),
        (1.345, 0.217, 0.161, 0.010),
        (1.40, 0.231, 0.153, 0.013),
        (1.46, 0.225, 0.126, 0.010),
        (1.51, 0.207, 0.093, 0.008),
    ]
    # Dense support rows on the turned hem and on the lapel seam.
    levels = [
        0.78,
        0.783,
        0.791,
        0.798,
        0.8,
        0.803,
        *np.linspace(0.81, 1.27, 51),
        *np.linspace(1.27, 1.51, 25)[1:],
    ]
    facing = [0, 0.002, 0.005, 0.012, 0.019, 0.026, 0.033, 0.040, 0.043, 0.045, 0.047, 0.050]
    lift = [0.002, 0.007, *([0.009] * 6), 0.008, 0.005, 0, 0]
    seam_shadow = [0.14, 0.02, 0, *([0.025] * 4), 0, 0.03, 0.095, 0.15, 0.06]
    n, m = 36, 48
    for s, side in [(1, 'l'), (-1, 'r')]:
        arm_front, arm_back = [], []
        seam = {}
        lapel = []
        previous = None
        for row, h in enumerate(levels):
            # Ease the abrupt changes of slope between the torso sections.
            w, d, mid = profile(h, sections)
            if h > 1.064:
                samples = [
                    profile(h + offset, sections) for offset in (-0.021, -0.011, 0, 0.011, 0.021)
                ]
                w, d, mid = np.average(samples, axis=0, weights=[1, 3, 4, 3, 1])
            cap = ramp(1.27, 1.51, h)
            opening = max(0, (h - 1.27) / 0.24)
            # Taper the lapel overlap away inside the obi. Below it the
            # two front panels meet on one seam, even when fully raised.
            overlap = ramp(1.007, 1.052, h)
            edge = max(-0.139, 0.474 * (h - 1.338)) + 0.028 * ramp(0.99, 0.81, h)
            start = asin(edge / w) * overlap
            end = pi / 2 - 0.64 * sin(pi * opening) ** 0.8
            line = []
            for i in range(n + m + 1):
                front = i <= n
                if front:
                    if i < len(facing):
                        u = facing[i] / (w * (end - start))
                    else:
                        u = blend(
                            0.050 / (w * (end - start)),
                            1,
                            (i - len(facing) + 1) / (n - len(facing) + 1),
                        )
                    u = blend(i / n, u, overlap)
                    a = blend(start, end, u)
                else:
                    u = (n + m - i) / m
                    a = pi - end * u
                # Both halves share the centre-back seam.
                if i == n + m and s < 0:
                    line.append(back[row])
                    continue
                if row == len(levels) - 1 and not front and i <= 2 * n:
                    line.append(seam[2 * n - i])
                    continue
                x = w * sin(a)
                z = h - 0.046 * cap * u * u
                depth = d * cos(a) + mid
                # Open a tapered side vent below each hip. The front and
                # back hems can now spread independently in a side kick.
                vent = ramp(0.962, 0.78, h)
                if i == n:
                    depth += 0.013 * vent
                # Raise the underarm and narrow its seam to leave room
                # between the upper sleeve and a folded forearm.
                inset = bell((i - n) / 11) * ramp(1.13, 1.27, h) * ramp(1.51, 1.27, h)
                z += 0.064 * inset
                x -= 0.010 * inset
                depth = blend(depth, mid, 0.21 * inset)
                # Shape the shoulder into a seam from collar to sleeve.
                top = ramp(1.435, 1.51, h)
                if front:
                    x = blend(x, blend(0.079, 0.197, i / n), top)
                    depth = blend(depth, 0.016, top**3)
                    # Turn up the facing gradually around the sides of the neck.
                    stand = ramp(1.44, 1.51, h) * ramp(16, 0, i)
                    z += 0.035 * stand
                    x += 0.007 * stand
                else:
                    k = (i - n) / n
                    x = blend(
                        x, 0.197 - 0.118 * k if k <= 1 else 0.079 * cos((k - 1) * 1.5 * pi), top
                    )
                    depth = blend(depth, 0.016 - 0.076 * sin(max(0, k - 1) * 1.5 * pi), top**4)
                    z += 0.035 * ramp(1.44, 1.51, h) * ramp(20, 36, i - n)
                    x += 0.007 * top * min(1, ramp(20, 36, i - n)) * cos(max(0, k - 1) * 1.5 * pi)
                # Compression gathers above the obi, tension lines running to
                # the armholes, and longer flutes below the belt.
                theta = a * s
                f = (
                    sin(13 * theta + 3 * h)
                    + 0.28 * sin(21 * theta - 8 * h)
                    + 0.14 * sin(29 * theta + 4 * h)
                )
                fold = 0.0045 * f * ramp(1.009, 0.863, h)
                fold += 0.005 * f * bell((h - 1.095) / 0.056)
                fold += 0.0035 * sin(9 * theta + 13 * h) * bell((h - 1.24) / 0.185)
                t = h - 1.093 - 0.115 * abs(x) / 0.2 + 0.013 * sin(9 * theta)
                fold += (
                    0.011
                    * (bell(t / 0.024) - 0.76 * bell((t - 0.027) / 0.014))
                    * bell((abs(x) - 0.123) / 0.077)
                )
                fold += (
                    0.009
                    * sin(75 * h + 8 * theta)
                    * bell((h - 1.32) / 0.10)
                    * bell((a - pi / 2) / 0.67)
                )
                # Compression above the obi, and longer creases curving
                # from the back of the shoulder toward the opposite hip.
                panel = ramp(1.055, 1.109, h) * ramp(1.50, 1.415, h)
                if not front:
                    along = h - 0.48 * x - 0.032 * sin(8 * theta + 3 * h)
                    pleat = (
                        0.007
                        * crease((along - 1.238 + 0.014 * s) / 0.024)
                        * bell((x - 0.118) / 0.09)
                    )
                    pleat += (
                        0.0055
                        * crease((h - 1.42 + 0.59 * x + 0.022 * sin(3 * theta)) / 0.021)
                        * bell((x - 0.105) / 0.111)
                    )
                    pleat += (
                        0.005
                        * crease((h - 1.115 - 0.53 * x + 0.019 * sin(theta * 5)) / 0.018)
                        * bell((x - 0.102) / 0.155)
                    )
                    pleat += (
                        0.0016
                        * sin(17 * theta - 13 * h + 0.9 * sin(theta * 4 + 10 * h))
                        * bell((h - 1.19) / 0.15)
                    )
                    fold += pleat * panel * ramp(0, 0.034, x)
                else:
                    # Draw the front cloth diagonally toward the belt,
                    # keeping the facing and embroidered breast flat.
                    clear = ramp(0.045, 0.079, hypot(x - 0.112, z - 1.357)) if s > 0 else 1
                    pull = bell((x - 0.123) / 0.092)
                    bias = h - 0.30 * x + 0.025 * sin(4 * theta + 1.6 * h)
                    fold += (
                        clear
                        * pull
                        * panel
                        * (
                            0.006 * crease((bias - 1.193) / 0.025)
                            + 0.0055 * crease((bias - 1.082) / 0.016)
                        )
                    )
                    fold += (
                        clear
                        * panel
                        * 0.005
                        * crease((h - 1.39 - 0.35 * x + 0.009 * sin(18 * theta)) / 0.021)
                    )
                # Keep the wide tension lines. The back is a single panel
                # with less gathering than the overlapping fronts. Scale
                # before baking shadows and adding the stitched edges.
                fold *= 0.6 if front else 0.44
                fold *= 1 - 0.95 * inset
                fold *= 1 - ramp(1.43, 1.51, h)
                if front:
                    fold *= ramp(0.09, 0.30, u) * ramp(-0.018, 0.097, x)
                fold *= 1 - 0.96 * bell((h - 1.026) / 0.038)
                fade = 1 - 0.2 * bell((h - 1.024) / 0.046)
                fade *= 1 + 0.11 * min(0, fold / 0.014)
                fade *= 1 - 0.29 * bell((h - 1.29) / 0.07) * bell((i - n) / 8)
                if front:
                    layer = (1 - inset) * ramp(1.38, 1.31, h) * ramp(0.186, 0.097, x)
                    depth += (0.006 if s > 0 else -0.016) * layer * overlap
                    fade *= 1 - 0.22 * layer * overlap if s < 0 else 1
                    pad = ramp(1.036, 1.088, h)
                    if i < len(facing):
                        depth += lift[i] * pad * (1 - top)
                        fade *= 1 - pad * seam_shadow[i]
                if row < 6:
                    fold += [0.001, 0.003, 0.003, 0.003, 0.001, -0.001][row]
                    fade *= [0.64, 0.99, 1, 1, 0.80, 0.88][row]
                x = s * (x + fold * sin(a))
                depth += fold * cos(a)
                z += (0.005 * sin(4 * theta) + 0.003 * cos(theta * 7)) * ramp(0.96, 0.81, h)
                # Keep the inner corners of the collar against the neck
                # even as the head counter-rotates across the shoulders.
                if front:
                    x *= 1 - 0.18 * ramp(1.365, 1.49, h) * ramp(16, 0, i)
                p = (x, -depth, z)
                idx = cloth.add(p, torso(x, z), (a * 0.178, h), WHITE * fade)
                if h < 1.006:
                    cloth.cut[idx] = (
                        0,
                        # Ease the vent across several columns so the last
                        # strip cannot turn past its neighbour at full lift.
                        theta + (-s if front else s) * 0.052 * vent * ramp(6, 0, abs(i - n)),
                        (1.006 - h) / 0.226,
                    )
                line.append(idx)
                if row == len(levels) - 1:
                    seam[i] = idx
                if h > 1.08 and i > 12 and i < n + m - 1:
                    # Bias wrinkles radiating down the ribs from the armhole.
                    # Keep the lapels and the crest clear of the pull.
                    strength = (1 - 0.95 * inset) * ramp(0.085, 0.175, abs(x)) * ramp(1.51, 1.43, z)
                    if front:
                        strength *= ramp(0.046, 0.079, hypot(abs(x) - 0.112, z - 1.357))
                    distance = z - 1.285 - 0.65 * (abs(x) - 0.195) + 0.022 * sin(5 * a)
                    tuck = 0.010 * bell(distance / 0.021) - 0.009 * bell((distance + 0.026) / 0.014)
                    tuck += 0.007 * bell((distance + 0.056) / 0.024) - 0.005 * bell(
                        (distance - 0.041) / 0.016
                    )
                    if not front:
                        bias = z - 1.225 - 0.99 * x + 0.018 * sin(8 * a)
                        tuck += 0.014 * crease(bias / 0.028) + 0.008 * crease(
                            (bias + 0.071) / 0.019
                        )
                        strength = (1 - 0.95 * inset) * ramp(0, 0.094, abs(x)) * ramp(1.51, 1.43, z)
                    tuck *= 0.56
                    pull = strength * bell((z - 1.32) / 0.18)
                    cloth.crease(
                        'shoulder_' + side,
                        idx,
                        Vector((s * sin(a) * tuck, -cos(a) * tuck, 0.019)) * pull,
                    )
                if i == n + m:
                    back[row] = idx
                if i == n and vent:
                    rear = (x, -depth + 0.026 * vent, z)
                    line.append(cloth.add(rear, torso(x, z), (a * 0.178, h), WHITE * fade))
                    cloth.cut[line[-1]] = (0, theta + s * 0.052 * vent, (1.006 - h) / 0.226)
                if i == n and h >= 1.27:
                    arm_front.append(idx)
                if i == n and 1.27 < h < 1.51:
                    # Back edge of the armhole starts at the same underarm.
                    p = (x, depth - 2 * mid, z)
                    idx = cloth.add(p, torso(x, z), (pi * 0.178 - a * 0.178, h), WHITE * fade)
                    line.append(idx)
                    arm_back.append(idx)
                    if arm_front[-1] in cloth.correctives['shoulder_' + side]:
                        delta = cloth.correctives['shoulder_' + side][arm_front[-1]].copy()
                        delta.y *= -1
                        cloth.crease('shoulder_' + side, idx, delta)
            if previous:
                # The split row at the armpit has one boundary on each panel.
                cloth.stitch(previous[: n + 1], line[: n + 1])
                cloth.stitch(previous[-m - 1 :], line[-m - 1 :])
            previous = line
            if h >= 1.32:
                lapel.append(line[0])
        # Return the cut edge towards the chest to give the facing depth
        # through turns, when the outer panel pulls away from the neck.
        last = lapel
        for inset, tint in [(0.003, 0.94), (0.012, 0.84), (0.044, 0.58)]:
            inside = []
            for idx in lapel:
                p = cloth.points[idx]
                turn = ramp(1.47, 1.54, p.z)
                delta = Vector((-s * 0.12, 1 - turn, -0.5 * turn)) * inset
                inside.append(cloth.add(p + delta, cloth.weights[idx], (inset, p.z), WHITE * tint))
            cloth.stitch(last, inside)
            last = inside
        sleeve(cloth, s, side, arm_front + arm_back[::-1])
    insignia(BVHTree.FromPolygons(cloth.points, cloth.faces))
    obj = cloth.finish('Gi · Uwagi', True)
    obj['hemAnchor'] = 1.006
    return obj


def insignia(surface):
    # A small embroidered sunrise over a mountain on the left breast. Project
    # every stitch onto the finished pattern and bind it to the same chest.
    patch = Pattern()

    def point(u, v, depth, tint):
        x, z = 0.112 + u, 1.357 + v
        p = surface.ray_cast(Vector((x, -0.4, z)), Vector((0, 1, 0)), 0.4)[0]
        return patch.add((x, p.y - depth, z), torso(x, z), (u, v), tint)

    last = []
    for r, tint in [
        (0.0001, WHITE),
        (0.011, WHITE),
        (0.022, WHITE),
        (0.028, WHITE),
        (0.029, BLACK),
        (0.031, BLACK),
        (0.032, WHITE),
        (0.033, WHITE),
        (0.034, BLACK),
        (0.035, BLACK),
    ]:
        row = [point(r * cos(a), r * sin(a), 0.002, tint) for a in np.arange(64) * tau / 64]
        if last:
            patch.stitch(last, row, True)
        last = row
    center = point(0.006, 0.010, 0.0035, RED)
    ring = [
        point(0.006 + 0.010 * cos(a), 0.010 + 0.010 * sin(a), 0.0035, RED)
        for a in np.arange(40) * tau / 40
    ]
    patch.stitch([center] * 40, ring, True)
    for x0, y0, span in [(-0.004, 0.008, 0.019), (0.011, 0.001, 0.012)]:
        top, bottom = [], []
        for u in np.linspace(-1, 1, 21):
            x, y = x0 + span * u, y0 - 0.018 * abs(u)
            top.append(point(x, y, 0.0045, BLACK))
            bottom.append(point(x, y - 0.005, 0.0045, BLACK))
        patch.stitch(top, bottom)
    patch.finish('Emblema · alvorada')


def sleeve(cloth, s, side, ring):
    shoulder, elbow, wrist = [joint(part + '_' + side) for part in ('upperarm', 'lowerarm', 'hand')]
    upper, lower = elbow - shoulder, wrist - elbow
    axis = upper.normalized()
    inside = Vector((-s * abs(axis.z), 0, -abs(axis.x))).normalized()
    front = Vector((0, -1, 0))
    # The entire cuff follows the radius as a unit, so winding the hand
    # never twists a narrow crease into a stiff canvas sleeve.
    # Signed row and column allow the viewer to follow each seam
    # after the glTF exporter reorders the pattern vertices.
    for i, index in enumerate(ring):
        cloth.cut[index] = (s, i, 0)
    for j, t in enumerate(
        [
            *np.linspace(0.28, 1.52, 40),
            1.534,
            1.542,
            1.55,
            1.57,
            1.59,
            1.61,
            1.623,
            1.63,
            1.632,
            1.63,
        ]
    ):
        center = shoulder + upper * min(1, t) + lower * max(0, t - 1)
        rotation = axis.rotation_difference(axis.lerp(lower.normalized(), ramp(0.63, 1.37, t)))
        radius = 0.065 - 0.013 * ramp(0.38, 1.55, t)
        w = pair('upperarm_' + side, 'lowerarm_' + side, ramp(0.72, 1.28, t))
        attach = ramp(0.23, 0.71, t)
        w = {k: v * attach for k, v in w.items()}
        # Blend across the shoulder cap rather than stretching one row from
        # the rib cage to a fully rotated upper arm on overhead blocks.
        w['upperarm_' + side] += 0.33 * (1 - attach)
        w['clavicle_' + side] = 0.40 * (1 - attach)
        w['spine_03'] = 0.27 * (1 - attach)
        line = []
        for i, old in enumerate(ring):
            a = tau * i / len(ring)
            f = sin(7 * a - 2 * t) + 0.64 * cos(4 * a + 3 * t) + 0.38 * sin(12 * a + t)
            fold = 0.004 * f + 0.004 * sin(24 * t + 3 * a) * bell((t - 0.97) / 0.34)
            fold += 0.0048 * bell((t - 0.52) / 0.25) * sin(5 * a + 11 * t)
            crease = t - 0.92 + 0.14 * sin(a + s * 0.3)
            fold += 0.009 * (bell(crease / 0.068) - bell((crease - 0.071) / 0.05))
            fold *= ramp(0.28, 0.64, t) * (1 - 0.65 * ramp(1.33, 1.55, t))
            fold *= 0.34
            shade = 1 + 0.08 * min(0, fold / 0.01)
            shade *= 1 - 0.32 * ramp(0.65, 0.28, t) * ramp(0.1, 0.95, cos(a))
            if j >= 40:
                fold += [-0.001, -0.002, 0, 0.001, 0.001, 0.001, 0.001, 0.001, -0.001, -0.004][
                    j - 40
                ]
                shade *= [0.83, 0.72, 0.96, 1, 0.95, 1, 0.95, 1, 0.82, 0.46][j - 40]
            normal = rotation @ (inside * cos(a) + front * sin(a))
            p = center + normal * (radius + fold)
            if t < 0.50:
                p = cloth.points[old].lerp(p, 0.40 + 0.6 * ramp(0.28, 0.50, t))
            idx = cloth.add(p, w, (a * 0.09, t * 0.26), WHITE * shade)
            line.append(idx)
            cloth.cut[idx] = (s * (j + 2), i, radius + fold)
            if t < 0.93:
                # The cap lifts as the arm reaches. Bunch the underside of
                # the sleeve, offsetting the fold lines across the grain.
                bias = t + 0.115 * sin(a + 0.45 * s)
                wr = 0.011 * bell((bias - 0.51) / 0.084) - 0.009 * bell((bias - 0.60) / 0.052)
                wr += 0.008 * bell((bias - 0.68) / 0.062) - 0.005 * bell((bias - 0.39) / 0.055)
                cap = bell((t - 0.36) / 0.235)
                delta = normal * (0.65 * wr + 0.009 * cap) + Vector((s * 0.005, 0, 0.014)) * cap
                cloth.crease('shoulder_' + side, idx, delta * 0.45)
            if 0.56 < t < 1.46:
                # Restore elbow volume lost to linear skinning and compress
                # the fabric into diagonal folds on the inside of the elbow.
                delta = 0.002 * bell((t - 1) / 0.23) + 0.004 * sin(31 * t + 3 * a) * bell(
                    (t - 0.97) / 0.26
                )
                cloth.crease('elbow_' + side, idx, normal * delta)
        cloth.stitch(ring, line, True)
        ring = line
    # Roll the inside edge back into the sleeve. The underside is shaded
    # progressively more deeply as it recedes from the light at the cuff.
    for j, (depth, radius) in enumerate(
        [
            (0.003, 0.047),
            (0.009, 0.046),
            (0.016, 0.044),
            (0.023, 0.042),
            (0.029, 0.039),
            (0.034, 0.037),
            (0.038, 0.035),
        ]
    ):
        line = []
        for i in range(len(ring)):
            a = tau * i / len(ring)
            normal = rotation @ (inside * cos(a) + front * sin(a))
            p = center + normal * radius - lower.normalized() * depth
            idx = cloth.add(
                p, w, (a * 0.09, 0.43 + depth), WHITE * (0.81 - 0.59 * ramp(0.002, 0.038, depth))
            )
            cloth.cut[idx] = (s * (52 + j), i, radius)
            line.append(idx)
        cloth.stitch(ring, line, True)
        ring = line


def trousers():
    cloth = Pattern()
    shared = {}
    for s, side in [(1, 'l'), (-1, 'r')]:
        hip, knee, ankle = [joint(p + '_' + side) for p in ('thigh', 'calf', 'foot')]
        levels = [
            0.121,
            0.119,
            0.122,
            0.126,
            0.134,
            0.141,
            0.145,
            0.148,
            0.152,
            *np.linspace(0.158, 0.795, 64),
            *np.linspace(0.808, 1.012, 18),
        ]
        previous = None
        for row, z in enumerate(levels):
            center = (
                knee.lerp(ankle, (knee.z - z) / (knee.z - ankle.z))
                if z < knee.z
                else knee.lerp(hip, (z - knee.z) / (hip.z - knee.z))
            )
            radius, depth = profile(
                z,
                [
                    (0.119, 0.083, 0.086),
                    (0.25, 0.084, 0.085),
                    (0.46, 0.090, 0.092),
                    (0.56, 0.093, 0.101),
                    (0.70, 0.105, 0.112),
                    (0.80, 0.112, 0.12),
                ],
            )
            w = pair('calf_' + side, 'thigh_' + side, ramp(0.433, 0.61, z))
            line = []
            for i in range(37 if z > 0.795 else 48):
                a = (i - 18) * tau / 48
                # One saddle-shaped gusset shared by both inside seams.
                if (z == 0.795 and (i >= 36 or i == 0)) or (z > 0.795 and i in (0, 36)):
                    if s < 0:
                        line.append(shared[row, i])
                        continue
                f = sin(7 * a + z * 4) + 0.48 * cos(12 * a - 7 * z) + 0.62 * cos(4 * a + z * 5 + s)
                fold = (0.0025 + 0.002 * bell((z - 0.68) / 0.17)) * f
                fold += 0.004 * sin(64 * z + 2 * a) * bell((z - 0.494) / 0.097)
                for k, slope in [(0.409, 0.049), (0.549, -0.061), (0.634, 0.088), (0.733, -0.042)]:
                    t = z - k - slope * cos(a + 0.36 * s)
                    fold += (
                        0.008
                        * (bell(t / 0.019) - 0.87 * bell((t - 0.021) / 0.011))
                        * (0.63 + 0.37 * sin(a + 8 * k))
                    )
                fold += (
                    0.004
                    * crease((z - 0.278 - 0.071 * cos(a + 0.35 * s)) / 0.025)
                    * bell((z - 0.34) / 0.135)
                )
                fold += 0.003 * sin(5 * a + 9 * z + sin(11 * z)) * ramp(0.44, 0.239, z)
                fold *= 0.72 * ramp(0.81, 0.729, z) * (0.35 + 0.65 * ramp(0.15, 0.26, z))
                shade = 1 + 0.10 * min(0, fold / 0.012)
                if row < 9:
                    fold += [-0.003, 0, 0.001, 0.001, 0.001, 0.001, 0, -0.002, 0][row]
                    shade *= [0.48, 0.82, 1, 0.94, 1, 0.96, 0.93, 0.73, 0.96][row]
                x = abs(center.x) + (radius + fold) * cos(a)
                y = center.y + (depth + fold) * sin(a)
                h = z + 0.004 * sin(3 * a + 0.3 * s) * ramp(0.24, 0.12, z)
                saddle = ramp(0.692, 0.795, z)
                if i <= 36:
                    waist = ramp(0.795, 1.012, z)
                    arc = (i - 18) * pi / 36
                    x = blend(x, (0.211 - 0.056 * waist) * cos(arc), saddle)
                    y = blend(y, (0.117 - 0.015 * waist) * sin(arc) - 0.003, saddle)
                else:
                    x *= 1 - saddle
                    y = blend(y, 0.117 * cos(pi * (i - 36) / 12) - 0.003, saddle)
                    h -= 0.038 * saddle * sin(pi * (i - 36) / 12)
                t = ramp(0.088, 0, x) * saddle * 0.5
                weights = dict(w)
                if z > 0.636:
                    # Release the inside seam sooner to keep the gusset
                    # tucked under the jacket while the outer leg swings.
                    seat = ramp(0.064, 0.162, x)
                    weights = pair(
                        'thigh_' + side,
                        'pelvis',
                        ramp(0.636 + 0.058 * seat, 0.889 + 0.045 * seat, z),
                    )
                if t:
                    other = weights['thigh_' + side] * t
                    weights['thigh_' + side] -= other
                    weights['thigh_' + ('r' if s == 1 else 'l')] = other
                idx = cloth.add((s * x, y, h), weights, (a * 0.099, z), WHITE * shade)
                line.append(idx)
                if 0.56 < z < 0.942 and x > 0.001:
                    # A diagonal stack forms where the rising thigh flexes
                    # against the waistband. Ease the seat across the back.
                    bias = z - 0.061 * cos(a + 0.48) + 0.018 * sin(3 * a)
                    tuck = 0.013 * bell((bias - 0.751) / 0.021) - 0.011 * bell(
                        (bias - 0.781) / 0.015
                    )
                    tuck += 0.008 * bell((bias - 0.813) / 0.026) - 0.005 * bell(
                        (bias - 0.711) / 0.017
                    )
                    spring = 0.013 * bell((z - 0.748) / 0.073)
                    strength = ramp(0, 0.082, x) * ramp(0.94, 0.88, z) * ramp(0.56, 0.67, z)
                    delta = Vector((s * cos(a), sin(a), 0)) * (spring + 0.68 * tuck)
                    delta.z = 0.014 * bell((z - 0.762) / 0.078) * sin(a)
                    cloth.crease('hip_' + side, idx, delta * strength)
                if 0.34 < z < 0.72:
                    delta = 0.013 * bell((z - 0.53) / 0.084)
                    delta += (
                        0.006
                        * sin(92 * z + 3 * a)
                        * bell((z - 0.51) / 0.092)
                        * (0.5 + 0.5 * sin(a))
                    )
                    cloth.crease('knee_' + side, idx, Vector((s * cos(a), sin(a), 0)) * delta)
                if z >= 0.795:
                    shared[row, i] = idx
            if row == 0:
                # The masked leg ends just above the hem. Turn the facing back
                # towards the ankle so a raised foot never exposes that cut.
                last = line
                for inset, radius, shade in [
                    (0.007, 0.077, 0.73),
                    (0.015, 0.061, 0.46),
                    (0.018, 0.016, 0.22),
                ]:
                    inner = []
                    for i in range(len(line)):
                        a = (i - 18) * tau / 48
                        p = (center.x + s * radius * cos(a), center.y + radius * sin(a), z + inset)
                        inner.append(cloth.add(p, w, (a * 0.099, z - inset), WHITE * shade))
                    cloth.stitch(last, inner, True)
                    last = inner
            if previous:
                cloth.stitch(previous[: len(line)], line, z <= 0.795)
            previous = line
    return cloth.finish('Gi · Zubon', True)


def obi():
    # Broad woven tape, with rounded selvedges and parallel lines of stitching.
    def tape(name, path, width, loop=False):
        cloth = Pattern()
        last = first = None
        for i, (p, across, normal) in enumerate(path):
            line = []
            for j in range(25):
                u = j / 12 - 1
                offset = 0.00045 * (j % 2) - 0.0035 * abs(u) ** 14
                tint = BLACK * (0.67 if j % 2 == 0 else 1)
                if not loop and len(path) > 25 and 3 <= len(path) - i <= 5:
                    tint = GOLD if j in range(2, 23) else BLACK
                line.append(
                    cloth.add(
                        p + across * (width * u / 2) + normal * offset,
                        {'pelvis': 1},
                        (u * width / 2, i * 0.009),
                        tint,
                    )
                )
            if last:
                cloth.stitch(last, line)
            else:
                first = line
            last = line
        if loop:
            cloth.stitch(last, first)
        return cloth.finish('Obi · ' + name)

    for layer in (0, 1):
        path = []
        for i in range(128):
            a = i * tau / 128
            z = 1.028 + 0.004 * cos(a * 3 + 0.4) + (0.008 * sin(a + 0.7) - 0.005) * (1 - layer)
            normal = Vector((sin(a), -cos(a), 0))
            p = Vector((0.187 * sin(a), -0.010 - 0.143 * cos(a), z)) + normal * (layer * 0.005)
            path.append((p, Vector((0, 0, 1)), normal))
        tape('volta ' + str(layer + 1), path, 0.048, True)
    for s in (-1, 1):
        path = []
        for t in np.linspace(0, 1, 44):
            # Two slightly different free ends, folded over at their roots.
            x = s * (0.012 + 0.080 * sin(t * 1.76) + 0.014 * t * s)
            y = -0.200 - 0.061 * sin(2.42 * t) - 0.009 * s * t
            z = 1.03 - (0.251 + 0.024 * s) * t + 0.019 * sin(4 * t)
            a = s * (0.88 * (1 - t) ** 3 + 0.035)
            r = s * (0.58 * sin(5 * t) - 0.38 * t)
            across = Vector((cos(a) * cos(r), sin(r), sin(a) * cos(r)))
            normal = Vector((cos(a) * sin(r), -cos(r), sin(a) * sin(r)))
            path.append((Vector((x, y, z)), across, normal))
        tape('ponta ' + str(s), path, 0.044)['obiSide'] = 'L' if s > 0 else 'R'
    # The tucked horizontal pass fills the core of the knot.
    path = []
    for i in range(24):
        a = tau * i / 24
        path.append(
            (
                Vector((0.037 * cos(a), -0.182 + 0.023 * sin(a), 1.028)),
                Vector((0, 0, 1)),
                Vector((cos(a), sin(a), 0)),
            )
        )
    tape('centro', path, 0.039, True)['obiKnot'] = True
    # Interlocking diagonal wraps of the square knot.
    for s in (-1, 1):
        path = []
        for i in range(24):
            a = tau * i / 24
            p = Vector(
                (s * 0.014 + 0.012 * sin(a), -0.183 - 0.030 * cos(a), 1.027 + 0.027 * sin(a))
            )
            path.append((p, Vector((0.93, 0, -0.36)), Vector((0, -cos(a), sin(a)))))
        tape('nó ' + str(s), path, 0.037, True)['obiKnot'] = True


def groom():
    # Build small curved strips in the head's bind space. Their roots are
    # buried in the original hair cap and all detail follows the head bone.
    rng = Random(31)
    locks = Pattern()
    pigment = bpy.data.materials.new('Sensei · cabelo')
    pigment.use_nodes = True
    shader = pigment.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Roughness'].default_value = 0.58
    # The hair cards sample a strip of the same high-resolution colour
    # reference as the facial shader. Pack it once for offline playback.
    image = bpy.data.images.load(str(SOURCE / 'sensei-complexion.png'))
    image.pack()
    tex = pigment.node_tree.nodes.new('ShaderNodeTexImage')
    tex.image = image
    pigment.node_tree.links.new(tex.outputs['Color'], shader.inputs['Base Color'])
    w = {'head': 1}

    def surface(obj):
        return BVHTree.FromPolygons(
            [obj.matrix_world @ v.co for v in obj.data.vertices],
            [tuple(p.vertices) for p in obj.data.polygons],
        )

    cap = surface(hair)
    center = Vector((0, -0.046, 1.69))

    def scalp(a, b):
        n = Vector((sin(a), -cos(a) * cos(b), cos(a) * sin(b)))
        p = cap.ray_cast(center + n * 0.21, -n, 0.158)[0]
        if p is None:
            return None
        return p, n

    for i in range(910):
        a = rng.uniform(-0.91, 0.81)
        start = rng.uniform(0.51, 1.55)
        length = rng.uniform(0.52, 1.26)
        sweep = rng.uniform(0.24, 0.57) if a > -0.49 else rng.uniform(-0.34, -0.16)
        lift = rng.uniform(0.0035, 0.012)
        width = rng.uniform(0.00055, 0.0014) if i < 210 else rng.uniform(0.00009, 0.00036)
        color = Vector((0.101, 0.090, 0.083)) * rng.uniform(0.65, 1.37)
        curve = []
        for t in (0, 0.25, 0.5, 0.75, 1):
            u = a + sweep * sin(t * 2.15) * (0.95 - abs(a) * 0.5)
            hit = scalp(u, start + t * length)
            if hit is None:
                break
            p, n = hit
            curve.append(p + n * (lift * sin(pi * t) ** 0.86 - 0.003))
        if len(curve) < 5:
            continue
        last = None
        for j in range(10):
            t = j / 9
            p = sum(
                (
                    v * c
                    for v, c in zip(
                        curve,
                        [
                            (1 - t) ** 4,
                            4 * t * (1 - t) ** 3,
                            6 * t * t * (1 - t) ** 2,
                            4 * t**3 * (1 - t),
                            t**4,
                        ],
                    )
                ),
                Vector(),
            )
            n = (p - center).normalized()
            tangent = curve[min(4, 1 + j // 3)] - curve[max(0, j // 3)]
            axis = n.cross(tangent).normalized()
            size = width * (1 - 0.98 * t**1.7) * ramp(-0.02, 0.22, t)
            line = [
                locks.add(
                    p + axis * size * k + n * size * 0.35 * (1 - abs(k)),
                    w,
                    (k, t),
                    color * (1 - 0.31 * abs(k)),
                )
                for k in (-1, 0, 1)
            ]
            if last:
                locks.stitch(last, line)
            last = line
    # Short temple hairs follow the swept-back profile above the ears.
    for sign in (-1, 1):
        for i in range(340):
            z = rng.uniform(1.69, 1.747)
            y = rng.uniform(-0.095, 0.003)
            origin = Vector((sign * 0.14, y, z))
            axis = Vector((-sign, 0, 0))
            p = cap.ray_cast(origin, axis, 0.083)[0]
            if p is None:
                continue
            end = cap.ray_cast(origin + Vector((0, 0.026, 0.014)), axis, 0.083)[0]
            if end is None:
                continue
            color = Vector((0.088, 0.08, 0.074)) * rng.uniform(0.62, 1.3)
            last = None
            for t in (0, 0.33, 0.67, 1):
                q = p.lerp(end, t) - axis * (0.0026 * sin(pi * t) - 0.001)
                row = [
                    locks.add(
                        q + Vector((0, -0.3, 1)) * k * 0.00018 * (1 - t * 0.95), w, (k, t), color
                    )
                    for k in (-1, 1)
                ]
                if last:
                    locks.stitch(last, row)
                last = row
    for i, (k, t) in enumerate(locks.uv):
        # A tuft samples a narrow diagonal ribbon of natural hair.
        x = locks.points[i].x
        u = 0.48 + 0.92 * x + 0.078 * t + 0.0014 * k
        locks.uv[i] = (u / 23, (0.825 + 0.076 * t) / 23)
        locks.colors[i] *= 8.5
    locks.finish('Sensei · mechas', material=pigment)['groom'] = True


groom()
jacket()
trousers()
obi()
bpy.context.view_layer.update()
bpy.ops.object.select_all(action='DESELECT')
for obj in bpy.context.visible_objects:
    if obj.type in ('MESH', 'ARMATURE'):
        obj.select_set(True)
bpy.ops.export_scene.gltf(
    filepath=str(OUT / 'sensei.glb'),
    export_format='GLB',
    use_selection=True,
    export_vertex_color='ACTIVE',
    export_animations=False,
    export_morph=True,
    export_extras=True,
    export_attributes=True,
)
# Keep the explicit opaque depth contract of the prototype export.
path = OUT / 'sensei.glb'
binary = path.read_bytes()
length = struct.unpack_from('<I', binary, 12)[0]
gltf = json.loads(binary[20 : 20 + length])
for mat in gltf['materials']:
    mat.setdefault('alphaMode', 'OPAQUE')
data = json.dumps(gltf, separators=(',', ':')).encode()
data += b' ' * ((-len(data)) % 4)
remaining = binary[20 + length :]
path.write_bytes(
    struct.pack('<IIIII', 0x46546C67, 2, 20 + len(data) + len(remaining), len(data), 0x4E4F534A)
    + data
    + remaining
)
metadata = json.loads((OUT / 'karate-prototype.json').read_text())
metadata.update(
    appearance='sensei',
    generator='Embusen · Sensei',
    clothing='Karategi de algodão e faixa preta',
    source='tools/build-sensei.py',
)
(OUT / 'sensei.json').write_text(json.dumps(metadata, indent=2) + '\n')
rig.data.pose_position = 'POSE'
if '--save-source' in sys.argv:
    (ROOT / 'artifacts').mkdir(exist_ok=True)
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / 'artifacts/sensei.blend'))
