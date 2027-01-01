"""Surface and joint tools for the four travellers. Author in right-handed Y up, +Z forward."""
from math import cos, sin, pi, tau
from functools import lru_cache

import bpy
import bmesh
from mathutils import Vector as V


def to_blender(p):
    return (p[0], -p[2], p[1])


def mix(a, b, t):
    return a + (b - a) * t


def sat(t):
    return max(0., min(t, 1.))


def smooth(t):
    t = sat(t)
    return t*t*(3.-2.*t)


def weights(a, b, t):
    if t <= 0: return a
    if t >= 1: return b
    return {a: 1 - t, b: t}


def suffix(s):
    return '_L' if s > 0 else '_R'


@lru_cache(maxsize=None)
def linear(value):
    def channel(i):
        t = int(value[i:i+2], 16) / 255
        return t / 12.92 if t < .04045 else ((t + .055) / 1.055) ** 2.4
    return V([channel(i) for i in (0, 2, 4)])


def rgb(c):
    return linear(c) if isinstance(c, str) else V(c)


def tint(c, l):
    return rgb(c) * l


def blend(c, d, t):
    return rgb(c).lerp(rgb(d), t)


def signed_pow(t, n):
    return (1 if t >= 0 else -1) * abs(t) ** n


def spline(points, k=3):
    """Uniform Catmull-Rom with tangent extrapolation at the two ends."""
    p = [V(v) for v in points]
    p = [2*p[0]-p[1], *p, 2*p[-1]-p[-2]]
    out = []
    for a, b, c, d in zip(p, p[1:], p[2:], p[3:]):
        for j in range(k):
            t = j/k
            out.append(b + .5*t*((c-a) + t*((2*a-5*b+4*c-d) + t*(3*b-3*c+d-a))))
    return out + [p[-2]]


class Surface:
    def __init__(self, name, mat='Cloth', subd=0):
        self.name, self.mat, self.subd = name, mat, subd
        self.verts, self.faces, self.bones, self.colors = [], [], [], []

    def point(self, p, c, joint):
        self.verts.append(V(p))
        self.colors.append(rgb(c))
        self.bones.append({joint: 1.} if isinstance(joint, str) else joint)
        return len(self.verts)-1

    def join(self, a, b, closed=True, skip=()):
        for i in range(len(a) - int(not closed)):
            if i in skip: continue
            j = (i+1) % len(a)
            self.faces.append((a[i], a[j], b[j], b[i]))

    def rings(self, rows, closed=True, caps=False):
        for a, b in zip(rows, rows[1:]):
            self.join(a, b, closed)
        if caps:
            self.faces.extend([rows[0][::-1], rows[-1]])

    def loft(self, sections, color, joint, n=20, power=1., point_fn=None, caps=True):
        """Sections are [height, half width, half depth, center x, center z]."""
        rows = []
        for j, (y, w, d, *ctr) in enumerate(sections):
            cx, cz = (ctr+[0, 0])[:2]
            ring = []
            for i in range(n):
                a = i*tau/n
                p = V((cx+w*signed_pow(sin(a),power), y, cz+d*signed_pow(cos(a),power)))
                if point_fn: p = point_fn(p, a, j)
                c = color(p,a,j) if callable(color) else color
                b = joint(p,a,j) if callable(joint) else joint
                ring.append(self.point(p, c, b))
            rows.append(ring)
        self.rings(rows, caps=caps)
        return rows

    def ball(self, p, radius, c, joint, n=10, lat=6):
        r = V(radius) if isinstance(radius,(list, tuple,V)) else V((radius,)*3)
        p = V(p)
        sections = []
        for i in range(1,lat):
            a = pi*(i/lat-.5)
            sections.append([p.y+sin(a)*r.y, r.x*cos(a), r.z*cos(a), p.x, p.z])
        rows = self.loft(sections, c, joint, n, caps=False)
        for s, row in [(-1,rows[0][::-1]), (1, rows[-1])]:
            v = self.point(p + V((0,s*r.y,0)), c, joint)
            for i,j in zip(row, row[1:]+row[:1]): self.faces.append((i,j,v))

    def pipe(self, points, r, c, joint, n=6, axis=(1,0,0), loop=False, flatness=1.):
        """Parallel transport, recomputing the normal from the previous section."""
        pts = [V(v) for v in points]
        a = V(axis)
        rows = []
        for i, p in enumerate(pts):
            q = pts[(i+1)%len(pts)] if loop or i<len(pts)-1 else p
            t = (q-(pts[i-1] if loop or i else p)).normalized()
            if abs(t.dot(a)) > .997: a = t.orthogonal().normalized()
            a = (a - t*a.dot(t)).normalized()
            b = t.cross(a)
            rad = r[i] if isinstance(r, (list, tuple)) else r
            row = []
            for k in range(n):
                theta = k*tau/n
                v = p + rad*(a*cos(theta)+b*sin(theta)*flatness)
                col = c(p,i,theta) if callable(c) else c
                bone = joint(p,i) if callable(joint) else joint
                row.append(self.point(v,col,bone))
            rows.append(row)
        self.rings(rows + [rows[0]] if loop else rows, caps=not loop)

    def ribbon(self, points, widths, color, joint, normal=(0,0,1), dome=.0, count=3):
        pts = [V(p) for p in points]
        rows = []
        for i, p in enumerate(pts):
            direction = (pts[min(i+1,len(pts)-1)]-pts[max(0,i-1)]).normalized()
            out = V(normal(p,i) if callable(normal) else normal).normalized()
            across = direction.cross(out).normalized()
            out = across.cross(direction)
            w = widths[i] if isinstance(widths,(list,tuple)) else widths
            row = []
            for j in range(count):
                t = 2*j/(count-1)-1
                v = p + w*(across*t+out*dome*(1-t*t))
                c = color(p,i,t) if callable(color) else color
                b = joint(p,i) if callable(joint) else joint
                row.append(self.point(v,c,b))
            rows.append(row)
        self.rings(rows,closed=False)
        return rows

    def mesh(self, collection, rig, material):
        mesh = bpy.data.meshes.new(self.name)
        mesh.from_pydata([to_blender(p) for p in self.verts], [], self.faces)
        if mesh.validate(): raise ValueError('Invalid faces in ' + self.name)
        bm = bmesh.new()
        bm.from_mesh(mesh)
        bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
        bm.to_mesh(mesh)
        bm.free()
        mesh.update()
        mesh.materials.append(material)
        col = mesh.color_attributes.new(name='Pigment', type='BYTE_COLOR', domain='POINT')
        for v, c in zip(col.data, self.colors):
            v.color = (*c, 1)
        for f in mesh.polygons: f.use_smooth = True
        obj = bpy.data.objects.new(self.name, mesh)
        collection.objects.link(obj)
        groups = {}
        for i, w in enumerate(self.bones):
            assert 0 < len(w) <= 4 and abs(sum(w.values())-1) < .0001
            for name, value in w.items():
                if name not in groups:
                    assert rig.data.bones.get(name), (name,self.name)
                    groups[name] = obj.vertex_groups.new(name=name)
                groups[name].add([i],value,'REPLACE')
        obj.parent = rig
        if self.subd:
            mod = obj.modifiers.new('Catmull-Clark', 'SUBSURF')
            mod.levels = mod.render_levels = self.subd
        skin = obj.modifiers.new('Skin', 'ARMATURE')
        skin.object = rig
        return obj


def textile(name, roughness, metalness):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    bsdf = nodes.get('Principled BSDF')
    bsdf.inputs['Metallic'].default_value = metalness
    bsdf.inputs['Roughness'].default_value = roughness
    pigment = nodes.new('ShaderNodeVertexColor')
    pigment.layer_name = 'Pigment'
    pigment.location = (-260,250)
    mat.node_tree.links.new(pigment.outputs['Color'], bsdf.inputs['Base Color'])
    mat.use_backface_culling = False
    return mat


class Traveller:
    def __init__(self, code, colors):
        self.code = code
        self.masculine = code in ('noel','ash')
        self.colors = colors
        self.parts = []
        self.bones = []
        self.hip = .927
        self.sh = .189 if self.masculine else .17
        self.elbow = self.sh+.049
        self.wrist = self.sh+.085

    def part(self, name, mat='Cloth', subd=0):
        part = Surface(name, mat, subd)
        self.parts.append(part)
        return part

    def bone(self, name, parent, start, end):
        self.bones.append((name, parent, V(start), V(end)))

    def skeleton(self):
        self.bone('Root',None,(0,0,0),(0,.12,0))
        self.bone('Hip','Root',(0,self.hip,0),(0,1.068,0))
        self.bone('Chest','Hip',(0,1.068,0),(0,1.398,0))
        self.bone('Neck','Chest',(0,1.398,0),(0,1.492,.005))
        self.bone('Head','Neck',(0,1.492,.005),(0,1.69,.005))
        for s in (-1,1):
            k = suffix(s)
            shoulder = (s*self.sh,1.35,0)
            elbow = (s*self.elbow,1.08,-.025)
            wrist = (s*self.wrist,.842,.049)
            self.bone('Arm'+k,'Chest',shoulder,elbow)
            self.bone('Fore'+k,'Arm'+k,elbow,wrist)
            self.bone('Hand'+k,'Fore'+k,wrist,(wrist[0],.764,.062))
            hip = (s*.097,self.hip,0)
            knee = (s*.097,.513,0)
            ankle = (s*.097,.099,0)
            self.bone('Thigh'+k,'Hip',hip,knee)
            self.bone('Shin'+k,'Thigh'+k,knee,ankle)
            self.bone('Foot'+k,'Shin'+k,ankle,(s*.097,.035,.142))
            self.bone('Coat'+k,'Hip',(s*.095,.937,-.071),(s*.124,.691,-.105))
            self.bone('Tail'+k,'Coat'+k,(s*.124,.691,-.105),(s*.18,.436,-.165))
            self.bone('Lock'+k,'Head',(s*.097,1.562,-.012),(s*.107,1.427,-.041))
        self.bone('Ribbon','Chest',(0,1.337,-.104),(.072,1.21,-.14))

    def realize(self, materials, collection):
        data = bpy.data.armatures.new(self.code + ' • FK')
        rig = bpy.data.objects.new('Rig_' + self.code, data)
        collection.objects.link(rig)
        data.display_type = 'OCTAHEDRAL'
        bpy.context.view_layer.objects.active = rig
        bpy.ops.object.mode_set(mode='EDIT')
        for name, parent, start, end in self.bones:
            b = data.edit_bones.new(name)
            if parent: b.parent = data.edit_bones[parent]
            b.head, b.tail = to_blender(start), to_blender(end)
        bpy.ops.object.mode_set(mode='OBJECT')
        for part in self.parts:
            if part.verts: part.mesh(collection,rig,materials[part.mat])
        return rig
