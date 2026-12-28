import bpy, bmesh, math, os
from mathutils import Vector

ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ART=os.path.join(ROOT,'art')
OUT=os.path.join(ROOT,'public','assets')
os.makedirs(OUT,exist_ok=True)

def material(name,color,metal=0,rough=.45,emission=0):
    m=bpy.data.materials.new(name); m.diffuse_color=(*color,1); m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value=(*color,1)
    p.inputs['Metallic'].default_value=metal; p.inputs['Roughness'].default_value=rough
    if emission:
        p.inputs['Emission Color'].default_value=(*color,1); p.inputs['Emission Strength'].default_value=emission
    return m

def assign(o,m):
    o.data.materials.clear(); o.data.materials.append(m); return o

def bevel(o,r=.04):
    bpy.context.view_layer.objects.active=o; o.select_set(True)
    mod=o.modifiers.new('Rounded edges','BEVEL'); mod.width=r; mod.segments=3
    bpy.ops.object.modifier_apply(modifier=mod.name)
    mod=o.modifiers.new('Surface normals','WEIGHTED_NORMAL'); mod.keep_sharp=True
    bpy.ops.object.modifier_apply(modifier=mod.name)
    return o

def cube(name,loc,scale,mat,r=.025):
    bpy.ops.mesh.primitive_cube_add(size=1,location=loc); o=bpy.context.object; o.name=name
    o.dimensions=scale; bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    assign(o,mat); return bevel(o,r) if r else o

def cylinder(name,loc,radius,depth,mat,axis=(0,0,1),vertices=32):
    bpy.ops.mesh.primitive_cylinder_add(vertices=vertices,radius=radius,depth=depth,location=loc)
    o=bpy.context.object; o.name=name; o.rotation_euler=Vector(axis).to_track_quat('Z','Y').to_euler()
    assign(o,mat); bevel(o,.012)
    for p in o.data.polygons: p.use_smooth=True
    return o

def tube(name,a,b,r,mat):
    a,b=Vector(a),Vector(b); d=b-a
    return cylinder(name,(a+b)/2,r,d.length,mat,d,12)

def loft(name,sections,mat):
    verts=[]; faces=[]
    for y,profile in sections:
        verts.extend((x,y,z) for x,z in profile)
    n=len(sections[0][1])
    faces.append(tuple(range(n-1,-1,-1)))
    for i in range(len(sections)-1):
        for j in range(n):
            a=i*n+j; b=i*n+(j+1)%n
            faces.append((a,b,b+n,a+n))
    faces.append(tuple(range((len(sections)-1)*n,len(sections)*n)))
    me=bpy.data.meshes.new(name); me.from_pydata(verts,[],faces); me.update()
    bm=bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces)); bm.to_mesh(me); bm.free()
    o=bpy.data.objects.new(name,me); bpy.context.collection.objects.link(o); assign(o,mat)
    for p in me.polygons: p.use_smooth=True
    return o

def create(style):
    bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
    classic=style=='classic'
    paint=material('Paint',(.37,.035,.025) if classic else (.025,.19,.28),.55,.23)
    chrome=material('Chrome',(.73,.76,.78),.9,.19)
    rubber=material('Rubber',(.018,.021,.025),.03,.87)
    glass=material('Glass',(.025,.053,.072),.65,.12)
    dark=material('Trim',(.032,.037,.041),.48,.42)
    lamp=material('Headlamp',(.85,.89,.82),.12,.22,.6)
    tail=material('Tail lamp',(.55,.014,.009),.18,.23,.35)
    # Longitudinal body sections with rounded shoulders and tapered ends.
    dims=[(-2.22,.69,.64),(-2.02,.86,.79),(-1.42,.94,.91),(-.65,.91,.91),(.4,.91,.9),(1.35,.95,.88),(2.02,.86,.75),(2.2,.73,.66)]
    sections=[]
    for y,w,h in dims:
        if not classic: h-=.05 if y<-.8 else 0
        profile=[(-w*.76,.31),(-w,.43),(-w,.70),(-w*.86,h),(-w*.5,h+.035),
                 (w*.5,h+.035),(w*.86,h),(w,.70),(w,.43),(w*.76,.31)]
        sections.append((y,profile))
    body=loft('Body',sections,paint)
    # Wheel arches cut through the body before rounding its edges.
    for x in [-.91,.91]:
        for y in [-1.38,1.38]:
            bpy.ops.mesh.primitive_cylinder_add(vertices=40,radius=.415,depth=.7,location=(x,y,.38),rotation=(0,math.pi/2,0))
            cut=bpy.context.object; bpy.context.view_layer.objects.active=body
            mod=body.modifiers.new('Wheel arch','BOOLEAN'); mod.operation='DIFFERENCE'; mod.object=cut
            bpy.ops.object.modifier_apply(modifier=mod.name); bpy.data.objects.remove(cut,do_unlink=True)
    bevel(body,.045)
    if classic:
        cabin=[(-.75,.66,1.31),(-.46,.73,1.48),(.42,.74,1.46),(1.04,.68,1.12)]
    else:
        cabin=[(-.9,.62,1.10),(-.30,.70,1.40),(.40,.69,1.41),(1.05,.65,1.05)]
    cs=[]
    for y,w,h in cabin:
        cs.append((y,[(-w,.91),(-w*.85,h-.07),(-w*.55,h),(w*.55,h),(w*.85,h-.07),(w,.91)]))
    cab=loft('Glazed cabin',cs,glass); bevel(cab,.025)
    roof=cube('Roof',(0,(cabin[1][0]+cabin[2][0])/2,1.46 if classic else 1.405),(1.04,.94 if classic else .81,.055),paint,.035)
    for s in [-1,1]:
        tube('Window pillar',(s*.70,.12,.92),(s*.58,.12,1.40),.034,paint)
        tube('Sill trim',(s*.925,-1.95,.57),(s*.925,1.95,.57),.018,chrome if classic else dark)
        cube('Door handle',(s*.93,.48,.82),(.055,.29,.045),chrome,.018)
        cube('Mirror',(s*1.0,-.53,1.02),(.25,.27,.13),paint,.06)
        if classic:
            cylinder('Round headlamp',(s*.60,-2.15,.72),.17,.13,chrome,(0,1,0))
            cylinder('Lens',(s*.60,-2.23,.72),.135,.045,lamp,(0,1,0))
        else:
            cube('Headlamp bezel',(s*.57,-2.15,.67),(.42,.15,.19),dark,.045)
            cube('LED lens',(s*.57,-2.235,.68),(.36,.035,.09),lamp,.025)
        cube('Tail light',(s*.59,2.19,.64),(.38,.10,.15),tail,.035)
        cylinder('Exhaust',(s*.50,2.20,.37),.075,.23,chrome,(0,1,0))
    cube('Grille',(0,-2.22,.52),(.75,.09,.23),dark,.04)
    for z in [.46,.53,.60]: cube('Grille bar',(0,-2.28,z),(.67,.025,.018),chrome,.007)
    for y in [-2.21,2.21]: cube('Bumper',(0,y,.38),(1.58,.16,.12),chrome if classic else dark,.055)
    for side in [-1,1]:
        for y in [-1.38,1.38]:
            x=side*.93; name=('Wheel_L' if side<0 else 'Wheel_R')+('_F' if y<0 else '_R')
            bpy.ops.object.empty_add(type='PLAIN_AXES',location=(x,y,.38)); parent=bpy.context.object; parent.name=name
            parts=[]
            parts.append(cylinder('Tire',(x,y,.38),.37,.25,rubber,(1,0,0),40))
            parts.append(cylinder('Rim',(x+side*.135,y,.38),.245,.04,chrome,(1,0,0)))
            parts.append(cylinder('Hub',(x+side*.16,y,.38),.085,.05,dark,(1,0,0)))
            for i in range(8):
                a=i*math.tau/8
                parts.append(tube('Spoke',(x+side*.165,y+math.cos(a)*.09,.38+math.sin(a)*.09),
                                  (x+side*.165,y+math.cos(a)*.22,.38+math.sin(a)*.22),.023,dark))
            for o in parts:
                world=o.matrix_world.copy(); o.parent=parent; o.matrix_world=world
    bpy.ops.object.select_all(action='DESELECT')
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ART,style+'-sport.blend'))
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT,style+'-sport.glb'),export_format='GLB',export_apply=True)

if __name__=='__main__':
    create('classic')
    create('modern')
