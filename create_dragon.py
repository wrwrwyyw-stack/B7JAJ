import bpy, math, os
from mathutils import Vector

root=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
def material(name,c):
    m=bpy.data.materials.new(name); m.diffuse_color=(*c,1); m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF'); p.inputs['Base Color'].default_value=(*c,1)
    p.inputs['Roughness'].default_value=.73
    m.use_backface_culling=False
    return m
hide=material('Hide',(.12,.28,.18)); ridge=material('Ridge',(.23,.40,.24))
mem=material('Membrane',(.20,.34,.23)); belly=material('Belly',(.43,.43,.26))
horn=material('Horn',(.50,.42,.29)); eye=material('Eye',(.9,.58,.12))
def xyz(p): return (p[0],-p[2],p[1])
def attach(o,parent):
    if parent:
        bpy.context.view_layer.update(); w=o.matrix_world.copy(); o.parent=parent; o.matrix_world=w
    return o
def pivot(name,p,parent=None):
    o=bpy.data.objects.new(name,None); bpy.context.collection.objects.link(o); o.location=xyz(p)
    return attach(o,parent)
def oval(name,p,scale,m,parent=None):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=16,ring_count=10,location=xyz(p))
    o=bpy.context.object; o.name=name; o.scale=(scale[0],scale[2],scale[1]); o.data.materials.append(m)
    for f in o.data.polygons: f.use_smooth=True
    return attach(o,parent)
def mesh(name,v,f,m,parent=None):
    d=bpy.data.meshes.new(name); d.from_pydata([xyz(p) for p in v],[],f); d.update()
    o=bpy.data.objects.new(name,d); bpy.context.collection.objects.link(o); o.data.materials.append(m)
    for q in d.polygons: q.use_smooth=True
    return attach(o,parent)
def tube(name,pts,radii,m,parent=None):
    v=[]; f=[]; n=10
    for i,p in enumerate(pts):
        t=Vector(pts[min(i+1,len(pts)-1)])-Vector(pts[max(0,i-1)]); t.normalize()
        a=t.cross(Vector((0,1,0)))
        if a.length<.01: a=t.cross(Vector((1,0,0)))
        a.normalize(); b=t.cross(a).normalized()
        for j in range(n):
            q=Vector(p)+radii[i]*(math.cos(j*math.tau/n)*a+math.sin(j*math.tau/n)*b); v.append(tuple(q))
    for i in range(len(pts)-1):
        for j in range(n):
            a=i*n+j; b=i*n+(j+1)%n; f.append((a,b,b+n,a+n))
    return mesh(name,v,f,m,parent)
sections=[(-5,0,.5,.55),(-3.8,0,1.25,1.15),(-1.8,.05,1.65,1.4),(.5,.12,1.7,1.5),(2.6,.28,1.4,1.35),(4.2,.7,.98,1.03),(5.6,1.3,.76,.82),(6.9,1.85,.66,.68),(7.6,1.95,.57,.53)]
v=[]; f=[]; n=20
for z,y,w,h in sections:
    for j in range(n):
        a=j*math.tau/n; v.append((math.cos(a)*w,y+math.sin(a)*h,z))
for i in range(len(sections)-1):
    for j in range(n):
        a=i*n+j; b=i*n+(j+1)%n; f.append((a,b,b+n,a+n))
mesh('Body',v,f,hide); oval('Belly',(0,-.95,.1),(1.05,.45,2.7),belly)
head=pivot('Head',(0,1.95,7.1))
oval('Skull',(0,1.95,7.45),(.83,.73,1.1),hide,head)
oval('Muzzle',(0,1.85,8.23),(.67,.46,.93),hide,head)
jaw=pivot('Jaw',(0,1.55,7.6),head)
oval('Lower jaw',(0,1.47,8.24),(.57,.24,.98),belly,jaw)
for s in [-1,1]:
    oval('Eye',(s*.70,2.13,7.76),(.16,.21,.23),eye,head)
    oval('Pupil',(s*.83,2.14,7.79),(.038,.14,.075),hide,head)
    tube('Horn',[(s*.51,2.35,7.13),(s*.83,2.73,6.55),(s*1.02,2.97,5.96)],[.23,.16,.01],horn,head)
    oval('Nostril',(s*.32,2.01,8.89),(.15,.095,.14),ridge,head)
tail=pivot('Tail',(0,0,-4.3))
tube('Tail skin',[(0,0,-4.3),(0,-.15,-7.5),(.8,-.4,-10.7),(1.4,0,-13.8),(2.2,.6,-16.3)],[.85,.65,.43,.24,.025],hide,tail)
for z in [i*.9-4 for i in range(12)]:
    y=1.55+(z-3)*.18 if z>3 else 1.35
    tube('Dorsal ridge',[(0,y,z),(0,y+.4,z-.10),(0,y+.76,z-.20)],[.23,.15,.01],ridge)
idx=0
for s in [-1,1]:
    for z in [-2.7,1.8]:
        x=s*1.14; leg=pivot('Leg_'+str(idx),(x,-.38,z)); idx+=1
        oval('Haunch',(x+s*.12,-.83,z),(.60,.88,.71),hide,leg)
        tube('Leg',[(x+s*.12,-.88,z),(x+s*.18,-1.56,z-.34),(x+s*.14,-2.23,z+.08)],[.46,.37,.24],hide,leg)
        oval('Foot',(x+s*.14,-2.28,z+.23),(.38,.23,.59),hide,leg)
        for j in [-1,0,1]:
            tube('Claw',[(x+s*.14+j*.19,-2.29,z+.60),(x+s*.14+j*.19,-2.34,z+.93)],[.11,.01],horn,leg)
for s,side in [(-1,'L'),(1,'R')]:
    wing=pivot('Wing_'+side,(s*.92,.72,.2)); v=[]; f=[]; nu=28; nv=8
    for i in range(nu+1):
        u=i/nu; lead=1.55+math.sin(u*math.pi)*1.5-u*u*4.8
        width=(6.2*(1-u)+.08)*(.88+.12*math.cos(u*math.pi*8))
        for j in range(nv+1):
            t=j/nv; v.append((s*.92+s*u*14.8,.72+math.sin(u*math.pi)*1.4+math.sin(t*math.pi)*(1-u)*.4,.2+lead-t*width))
    for i in range(nu):
        for j in range(nv):
            a=i*(nv+1)+j; b=a+nv+1; f.append((a,b,b+1,a+1))
    mesh('Wing membrane',v,f,mem,wing)
    tube('Wing leading edge',[(s*.92,.72,1.75),(s*4.92,1.97,2.8),(s*9.92,1.92,.9),(s*15.72,.72,-3.05)],[.39,.32,.19,.035],hide,wing)
    for u in [.24,.48,.72]:
        x=s*u*14.8; y=math.sin(u*math.pi)*1.4
        end=1.55+math.sin(u*math.pi)*1.5-u*u*4.8-6.2*(1-u)
        tube('Wing rib',[(s*.92,.72,1.75),(s*.92+x*.65,.72+y,.3),(s*.92+x,.72+y*.8,.2+end)],[.16,.11,.022],ridge,wing)
bpy.ops.object.select_all(action='DESELECT')
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(root,'art','dragon.blend'))
bpy.ops.export_scene.gltf(filepath=os.path.join(root,'public','assets','dragon.glb'),export_format='GLB')
