"""Connected garment construction from the CC0 source garment topology.

Retain sewn shoulder/armpit/crotch connectivity, extend sleeves with edge rings,
and preserve skinning. Joining independent objects alone is not a sewn mesh.
"""
import bpy
import bmesh
import math
from mathutils import Vector
from mathutils.bvhtree import BVHTree


def components(bm):
    unseen = set(bm.verts)
    parts = []
    while unseen:
        first = unseen.pop()
        part = {first}
        stack = [first]
        while stack:
            for edge in stack.pop().link_edges:
                for vertex in edge.verts:
                    if vertex in unseen:
                        unseen.remove(vertex)
                        part.add(vertex)
                        stack.append(vertex)
        parts.append(part)
    return parts


def boundaries(bm):
    remaining = set(edge for edge in bm.edges if edge.is_boundary)
    loops = []
    while remaining:
        edge = remaining.pop()
        first, current = edge.verts
        ordered = [first, current]
        while current != first:
            next_edge = next((e for e in current.link_edges if e in remaining), None)
            if next_edge is None:
                break
            remaining.remove(next_edge)
            current = next_edge.other_vert(current)
            if current != first:
                ordered.append(current)
        loops.append(ordered)
    return loops


def build_garments(rig, clothes, cotton, trim, beltmat):
    # Work in world metres. Source clothing already has matching seam vertices;
    # weld them before making new loops so UV islands do not become loose cloth.
    bm = bmesh.new()
    bm.from_mesh(clothes.data)
    bmesh.ops.transform(bm, matrix=clothes.matrix_world, verts=list(bm.verts))
    bmesh.ops.remove_doubles(bm, verts=list(bm.verts), dist=0.0015)
    parts = components(bm)
    assert len(parts) == 2, f'Expected connected shirt and trousers, got {len(parts)}'
    objs = []
    for label, part in [('Casaco', max(parts, key=lambda p: max(v.co.z for v in p))),
                        ('Calças', min(parts, key=lambda p: max(v.co.z for v in p)))]:
        copy = bm.copy()
        # A stable coordinate key identifies which of the two disconnected
        # garments to retain; source has no coincident interior duplicate faces.
        keys = {tuple(round(c, 6) for c in v.co) for v in part}
        bmesh.ops.delete(copy, geom=[v for v in copy.verts if tuple(round(c, 6) for c in v.co) not in keys], context='VERTS')
        mesh = bpy.data.meshes.new('Gi · '+label)
        copy.to_mesh(mesh)
        copy.free()
        obj = bpy.data.objects.new('Gi · '+label, mesh)
        bpy.context.collection.objects.link(obj)
        for group in clothes.vertex_groups:
            obj.vertex_groups.new(name=group.name)
        obj.data.materials.append(cotton)
        obj.data.materials.append(trim)
        work = bmesh.new()
        work.from_mesh(obj.data)
        deform = work.verts.layers.deform.verify()

        def weights(vertex, values):
            vertex[deform].clear()
            for name, weight in values.items():
                if weight:
                    vertex[deform][obj.vertex_groups[name].index] = weight

        def bridge(old, coordinates, weight_rows=None, mat=0):
            new = [work.verts.new(co) for co in coordinates]
            for i, vertex in enumerate(new):
                if weight_rows:
                    weights(vertex, weight_rows[i])
                else:
                    for index, value in old[i][deform].items():
                        vertex[deform][index] = value
            for i in range(len(old)):
                nxt = (i+1) % len(old)
                face = work.faces.new((old[nxt], old[i], new[i], new[nxt]))
                face.material_index = mat
            return new

        if label == 'Casaco':
            # Add modest torso ease (roughly 1–2 cm), not an inflated tube.
            for vertex in work.verts:
                p = vertex.co
                if abs(p.x) < .20:
                    p.x *= 1.075
                    p.y = (p.y+.02)*1.08-.02
                # Sculpt a V into the existing neckline and adjacent front rows.
                if p.y < -.035 and p.z > 1.34 and abs(p.x) < .14:
                    drop = .13*max(0,1-abs(p.x)/.13)*max(0,min(1,(p.z-1.34)/.15))
                    p.z -= drop
            loops = boundaries(work)
            for loop in loops:
                center = sum((v.co for v in loop), Vector())/len(loop)
                if abs(center.x) > .22:  # Existing sewn sleeve cuff.
                    side = 'l' if center.x > 0 else 'r'
                    def head(name):return rig.matrix_world@rig.data.bones[name+'_'+side].head_local
                    shoulder, elbow, wrist = [head(name) for name in ['upperarm','lowerarm','hand']]
                    axis = (elbow-shoulder).normalized()
                    # Preserve the authored cuff loop shape, with modest gi ease.
                    offsets = [(v.co-center)*1.12 for v in loop]
                    for v, offset in zip(loop, offsets):v.co=center+offset
                    old = loop
                    path = [(center.lerp(elbow,t),t*.5) for t in [.3,.65,1.0]]
                    path += [(elbow.lerp(wrist,t),.5+.5*min(1,t/.65)) for t in [.25,.5,.68]]
                    for i,(point,roll) in enumerate(path):
                        direction = (path[min(i+1,len(path)-1)][0]-(center if i==0 else path[i-1][0])).normalized()
                        turn = axis.rotation_difference(direction)
                        fullness = [1.02,1.02,1.00,.97,.94,.90][i]
                        coordinates = [point+turn@offset*fullness for offset in offsets]
                        old = bridge(old, coordinates,[{'upperarm_'+side:1-roll,'lowerarm_'+side:roll}]*len(loop))
                elif center.z < 1.1:  # Extend the connected jacket skirt.
                    old = loop
                    for fraction in [.5,1]:
                        coordinates = [Vector((v.co.x*1.04,v.co.y*1.04,v.co.z-.055*fraction)) for v in loop]
                        old = bridge(old,coordinates,[{'pelvis':1}]*len(loop))
                else:
                    # Replace the round T-shirt neckline with straight V edges.
                    for vertex in loop:
                        p=vertex.co
                        if p.y<-.025:
                            u=min(1,abs(p.x)/.085)
                            p.z=1.365+.135*u
                            p.y=-.058-.095*(1-u)
            # Cut an actual opening from the neckline to the hem. A painted
            # diagonal on a closed T-shirt cannot form two overlapping fronts.
            front_faces=[f for f in work.faces if f.calc_center_median().y<-.025]
            geom=set(front_faces)
            for face in front_faces:geom.update(face.edges);geom.update(face.verts)
            bmesh.ops.bisect_plane(work,geom=list(geom),dist=1e-6,
                plane_co=Vector((0,0,0)),plane_no=Vector((1,0,0)))
            center_edges=[e for e in work.edges if all(abs(v.co.x)<1e-5 and v.co.y<-.025 for v in e.verts)]
            assert center_edges,'The jacket needs a real front opening'
            bmesh.ops.split_edges(work,edges=center_edges)
            unwrapped_surface=BVHTree.FromBMesh(work)
            panel_sides={vertex:1 if (vertex.co.x if abs(vertex.co.x)>1e-5 else
                sum(f.calc_center_median().x for f in vertex.link_faces))>=0 else -1 for vertex in work.verts}
            for vertex in work.verts:
                p=vertex.co
                if p.y>=-.025 or p.z>=1.40 or abs(p.x)>=.20:continue
                side=panel_sides[vertex]
                height=max(0,min(1,(1.39-p.z)/.31))
                ease=max(0,1-abs(p.x)/.20)**2
                p.x-=side*.115*height*ease
                hit,_,_,_=unwrapped_surface.ray_cast(Vector((p.x,-1,p.z)),Vector((0,1,0)),2)
                if hit is not None:p.y=hit.y
                # Anatomical left front is the outer flap. Separate the layers
                # by millimetres rather than leaving coplanar faces to flicker.
                p.y-= (.012 if side==1 else -.003)*ease*height
            bmesh.ops.recalc_face_normals(work,faces=list(work.faces))
            # A broad padded facing is sewn to the opening: back neckline and
            # both diagonal lapels down to the belt. It uses fabric geometry,
            # not a stair-stepped change of face material.
            edges=[e for e in work.edges if e.is_boundary and all(v.co.z>1.045 and abs(v.co.x)<.235 for v in e.verts)
                and (all(v.co.y<-.025 for v in e.verts) or all(v.co.z>1.46 for v in e.verts))]
            edges=[e for e in edges if not all(v.co.z<1.31 and panel_sides.get(v,-1)<0 for v in e.verts)]
            surface=BVHTree.FromBMesh(work)
            vertices={v for edge in edges for v in edge.verts}
            duplicates={};hinges={}
            for vertex in vertices:
                p=vertex.co
                center=sum((f.calc_center_median() for f in vertex.link_faces),Vector())/len(vertex.link_faces)
                neighbours=[e.other_vert(vertex) for e in vertex.link_edges if e in edges]
                tangent=(neighbours[-1].co-neighbours[0].co) if len(neighbours)>1 else neighbours[0].co-p
                inward=(Vector((tangent.z,0,-tangent.x)) if p.y<-.025 else vertex.normal.cross(tangent)).normalized()
                if inward.dot(center-p)<0:inward.negate()
                # Fold the facing back over the cloth and lift it 4 mm.
                normal=Vector((0,-1,0)) if p.y<-.025 else vertex.normal.normalized()
                normal.y=-abs(normal.y) if p.y<0 else normal.y
                hinge=work.verts.new(p+normal*.004)
                facing=p+inward*.036+normal*.006
                if p.y<-.025:
                    hit,_,_,_=surface.ray_cast(Vector((facing.x,-1,facing.z)),Vector((0,1,0)),2)
                    if hit is not None:
                        underlap=panel_sides.get(vertex,1)<0 and p.z<1.345
                        facing.y=hit.y+(.012 if underlap else -.006)
                new=work.verts.new(facing)
                for index,value in vertex[deform].items():
                    new[deform][index]=value;hinge[deform][index]=value
                duplicates[vertex]=new
                hinges[vertex]=hinge
            for edge in edges:
                a,b=edge.verts
                edge.smooth=False
                wall=work.faces.new((b,a,hinges[a],hinges[b]));wall.material_index=1
                face=work.faces.new((hinges[b],hinges[a],duplicates[a],duplicates[b]));face.material_index=1
                work.edges.get((hinges[a],hinges[b])).smooth=False
            obj['wrap_front']=True
            obj['lapel_width_m']=.036
        else:
            # Source trousers already have one continuous crotch and two legs.
            for vertex in work.verts:
                p=vertex.co
                side='l' if p.x>=0 else 'r'
                hip=rig.matrix_world@rig.data.bones['thigh_'+side].head_local
                ankle=rig.matrix_world@rig.data.bones['foot_'+side].head_local
                t=max(0,min(1,(hip.z-p.z)/(hip.z-ankle.z)))
                center=hip.lerp(ankle,t)
                if p.z<.92:
                    p.x=center.x+(p.x-center.x)*1.09
                    p.y=center.y+(p.y-center.y)*1.08
                # Gi hems stop above the ankle, with no separate floating cuffs.
                if p.z<.19:p.z=.19+(p.z-.19)*.40
        bmesh.ops.recalc_face_normals(work,faces=list(work.faces))
        assert len(components(work))==1, label+' must be one sewn surface'
        expected_openings=3
        assert len(boundaries(work))==expected_openings, label+' has unexpected openings in its cloth'
        obj['connected_surface_components']=1
        obj['fabric_openings']=expected_openings
        obj['construction']='CC0 sewn topology, seam-welded; extended connected edge rings'
        work.to_mesh(obj.data)
        work.free()
        for face in obj.data.polygons:face.use_smooth=True
        arm=obj.modifiers.new('Esqueleto · deformação linear','ARMATURE');arm.object=rig
        obj.parent=rig;obj.matrix_parent_inverse=rig.matrix_world.inverted()
        objs.append(obj)
    bm.free()
    return objs


def mask_covered_anatomy(body,rig):
    """Keep a recoverable full source; web anatomy ends underneath cloth edges."""
    backup=body.copy();backup.data=body.data.copy();backup.name='Anatomia completa · referência'
    bm=bmesh.new();bm.from_mesh(body.data)
    deform=bm.verts.layers.deform.verify()
    names={group.index:group.name for group in body.vertex_groups}
    def visible(vertex):
        p=body.matrix_world@vertex.co
        weights={names[index]:value for index,value in vertex[deform].items() if index in names}
        # All finger/hand surface stays intact, including the wrist transition.
        if sum(value for name,value in weights.items() if name.startswith(('hand_','thumb_','index_','middle_','ring_','pinky_')))>0.05:
            return True
        for side in ['l','r']:
            arm=sum(value for name,value in weights.items() if name.startswith(('upperarm_'+side,'lowerarm_'+side)))
            if arm>.3:
                elbow=rig.matrix_world@rig.data.bones['lowerarm_'+side].head_local
                wrist=rig.matrix_world@rig.data.bones['hand_'+side].head_local
                span=wrist-elbow
                # Cuff ends at 0.68 of forearm; hide skin only to 0.48, leaving
                # an overlap under the fabric when the elbow bends.
                return (p-elbow).dot(span)/span.length_squared>.48
        leg=sum(value for name,value in weights.items() if name.startswith(('thigh_','calf_','foot_','ball_')))
        if leg>.3:return p.z<.145
        # Head, neck and the small central chest opening. Shoulder and torso
        # skin stay removed even when an arm swings in front of the jacket.
        return p.z>1.54 or (p.z>1.325 and abs(p.x)<.14)
    original=len(bm.verts)
    bmesh.ops.delete(bm,geom=[v for v in bm.verts if not visible(v)],context='VERTS')
    bm.to_mesh(body.data);bm.free()
    body['hidden_under_gi_vertices']=original-len(body.data.vertices)
    return backup,{'fullVertices':original,'visibleVertices':len(body.data.vertices),'removedVertices':original-len(body.data.vertices)}


def author_forearm_twists(rig, meshes):
    """Materialize the six progressive forearm twist bones per side in Blender.

    Blender and browser both use the same named deform bones and vertex weights.
    These distribute one forearm axial rotation; they are not twelve new joints.
    """
    bpy.context.view_layer.objects.active=rig
    bpy.ops.object.mode_set(mode='EDIT')
    for side in ['l','r']:
        forearm=rig.data.edit_bones['lowerarm_'+side]
        for i in range(1,7):
            helper=rig.data.edit_bones.new(f'lowerarm_{side}_twist_{i}')
            helper.head=forearm.head;helper.tail=forearm.tail;helper.roll=forearm.roll
            helper.parent=forearm;helper.use_deform=True
    bpy.ops.object.mode_set(mode='OBJECT')
    for obj in meshes:
        if obj.type!='MESH':continue
        for side in ['l','r']:
            group=obj.vertex_groups.get('lowerarm_'+side)
            if group is None:continue
            helpers=[obj.vertex_groups.new(name=f'lowerarm_{side}_twist_{i}') for i in range(1,7)]
            origin=rig.matrix_world@rig.data.bones['lowerarm_'+side].head_local
            wrist=rig.matrix_world@rig.data.bones['hand_'+side].head_local
            span=wrist-origin
            for vertex in obj.data.vertices:
                weight=next((v.weight for v in vertex.groups if v.group==group.index),0)
                if weight==0:continue
                t=(obj.matrix_world@vertex.co-origin).dot(span)/span.length_squared
                t=max(0,min(1,(t-.18)/(.94-.18)))
                step=int(math.floor(6*t*t*(3-2*t)+.5))
                if step:
                    helpers[step-1].add([vertex.index],weight,'REPLACE')
                    group.remove([vertex.index])
    # Local-Y rotation is the bone's axial twist. Drivers make the source
    # interactive; browser evaluates the equivalent rotation in its adapter.
    for side in ['l','r']:
        for i in range(1,7):
            bone=rig.pose.bones[f'lowerarm_{side}_twist_{i}'];bone.rotation_mode='XYZ'
            driver=bone.driver_add('rotation_euler',1).driver
            variable=driver.variables.new();variable.name='roll';variable.type='SINGLE_PROP'
            target=variable.targets[0];target.id=rig;target.data_path=f'["forearm_roll_{side}"]'
            driver.expression=f'roll*{i}/6'
        rig[f'forearm_roll_{side}']=0.0
        rig.id_properties_ui(f'forearm_roll_{side}').update(min=-math.pi/2,max=math.pi/2,description='Pronação/supinação distribuída pelo antebraço, em radianos')
