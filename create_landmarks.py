import bpy, math, os, random

ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ART=os.path.join(ROOT,'art')
OUT=os.path.join(ROOT,'public','assets')
os.makedirs(OUT,exist_ok=True)

def setup():
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete(use_global=False)
    global materials, batches
    materials={}; batches={}

def mat(name,color,rough=.7,metal=0,emission=0):
    m=bpy.data.materials.new(name); m.diffuse_color=(*color,1); m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value=(*color,1)
    p.inputs['Roughness'].default_value=rough; p.inputs['Metallic'].default_value=metal
    p.inputs['Emission Color'].default_value=(*color,1)
    p.inputs['Emission Strength'].default_value=emission
    materials[name]=m; batches[name]=([],[])

def point(x,y,z):
    return (x,-z,y)

def poly(name,verts,faces):
    v,f=batches[name]; n=len(v)
    v.extend(point(*p) for p in verts)
    f.extend(tuple(n+i for i in face) for face in faces)

def box(name,x,y,z,w,h,d):
    a,b,c=w/2,d/2,h/2
    # Build in Blender coordinates to keep normals outward.
    v=[(x-a,-z-b,y-c),(x+a,-z-b,y-c),(x+a,-z+b,y-c),(x-a,-z+b,y-c),
       (x-a,-z-b,y+c),(x+a,-z-b,y+c),(x+a,-z+b,y+c),(x-a,-z+b,y+c)]
    vs=[(xx,zz,-yy) for xx,yy,zz in v]
    poly(name,vs,[(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)])

def save(name):
    for key,(verts,faces) in batches.items():
        if not verts: continue
        mesh=bpy.data.meshes.new(key); mesh.from_pydata(verts,[],faces); mesh.update()
        obj=bpy.data.objects.new(key,mesh); bpy.context.collection.objects.link(obj)
        obj.data.materials.append(materials[key])
        if len(faces)<30000:
            mod=obj.modifiers.new('Edge highlights','BEVEL'); mod.width=.035; mod.segments=2
            bpy.context.view_layer.objects.active=obj; obj.select_set(True)
            bpy.ops.object.modifier_apply(modifier=mod.name)
            obj.select_set(False)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ART,name+'.blend'))
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT,name+'.glb'),export_format='GLB',export_apply=True)

setup()
mat('Stucco',(.67,.56,.40)); mat('White trim',(.83,.81,.72))
mat('Window glass',(.035,.075,.09),.15,.55)
mat('Limestone',(.39,.37,.32)); mat('Wood',(.24,.11,.052))
mat('Metal',(.12,.15,.17),.32,.65); mat('Warm lamp',(.9,.48,.17),.3,0,1.2)
mat('Leaves',(.055,.19,.07)); mat('Bark',(.19,.11,.055))
box('Limestone',-10,.12,0,122,.24,68)
mat('Sea glass',(.065,.23,.25),.18,.38)
mat('Door teal',(.08,.29,.29),.6)
mat('Lawn',(.09,.22,.075))
box('Lawn',-22,.27,20,83,.06,22)
box('Sea glass',35,.28,0,23,.06,52)
box('White trim',22.9,.34,0,1,.15,54)
box('Wood',25,.45,0,4,.3,29)
for z in range(-14,15,2): box('Limestone',25,.62,z,4,.03,.09)
# A small moored motorboat in the waterfront basin.
poly('White trim',[(30,.45,-7),(34,.45,-7),(34.4,.45,2),(32,.45,8),(29.6,.45,2),
  (30.5,-.35,-6),(33.5,-.35,-6),(33.6,-.35,2),(32,-.2,6),(30.4,-.35,2)],
  [(0,1,2,3,4),(0,5,6,1),(1,6,7,2),(2,7,8,3),(3,8,9,4),(4,9,5,0)])
box('Stucco',32,.85,-1,2.8,.8,4.8);box('Window glass',32,1.37,0,2.7,.55,2.5)
box('White trim',32,1.72,-.3,3.2,.16,3.4)
box('Limestone',-24,.26,-12,79,.10,29)
# Long two-storey waterfront apartments, open exterior galleries and teal doors.
box('Stucco',-24,4,-24,76,8,.65)
for x in [-61.7,13.7]: box('Stucco',x,4,-14,.65,8,20)
for i in range(8):
    x=-57.25+i*9.5
    for y in [0,4.4]:
        if i==3:
            box('Stucco',x-4.29,y+2.15,-6.1,.92,4.3,.6)
            box('Stucco',x+1.1875,y+2.15,-6.1,7.125,4.3,.6)
            box('Stucco',x-3.1,y+3.7,-6.1,1.45,1.2,.6)
        else:
            box('Stucco',x,y+2.15,-6.1,9.5,4.3,.6)
            box('Door teal',x-3.1,y+1.55,-5.73,1.45,3.1,.16)
            box('Metal',x-2.59,y+1.5,-5.60,.13,.18,.12)
        box('Window glass',x+1.2,y+2.08,-5.73,4.8,2.9,.18)
        for dx in [-1.25,1.2,3.65]: box('White trim',x+dx,y+2.08,-5.57,.13,3.1,.20)
        for dy in [.55,2.7,3.6]: box('White trim',x+1.2,y+dy,-5.57,5,.12,.20)
    box('Stucco',x-4.7,4,-15,.45,8,18)
    box('Wood',x,.6,-19,4,.7,1.8)
    box('White trim',x,1.03,-19,4,.2,1.8)
    box('Wood',x+2,1,-15,1.6,1.5,1.2)
    box('Warm lamp',x-3.1,3.6,-5.4,.55,.35,.3)
box('White trim',-24,4.3,-14,77,.35,23)
box('White trim',-63.2,4.3,-3.8,4,.35,3)
box('White trim',-24,8.75,-14,78,.45,24)
box('Stucco',-24,8.4,-25.5,78,.75,.5)
for x in range(-62,15,4):
    box('White trim',x,4.35,-2.7,.24,8.7,.24)
for x in range(-62,15):
    box('White trim',x,5.1,-2.65,.085,1.3,.09)
for y in [4.7,5.8]: box('White trim',-24,y,-2.65,77,.11,.13)
# Exterior stair reaches the upper gallery.
for i in range(22):
    h=(i+1)*.2
    box('Limestone',-63.5,h/2,13-(i+.5)*.72,2.4,h,.73)
for x in [-64.7,-62.3]:
    for i in range(8): box('White trim',x,.6+i*.6,12.5-i*2.2,.10,1.2,.10)
for x in [-64,18,25,49]:
    for z in [15,30]:
        box('Bark',x,3.8,z,.42,7.6,.42)
        for j in range(9):
            a=j*math.tau/9; dx,dz=math.cos(a),math.sin(a)
            poly('Leaves',[(x,7.6,z),(x+dx*2-dz*.55,8.1,z+dz*2+dx*.55),
              (x+dx*3.8,7.1,z+dz*3.8),(x+dx*2+dz*.55,8.1,z+dz*2-dx*.55)],
              [(0,1,2),(0,2,3),(2,1,0),(3,2,0)])
save('dexter-residence')
setup()
mat('Limestone',(.46,.37,.25)); mat('Cut stone',(.63,.53,.37))
mat('Recess',(.27,.21,.15)); mat('Weathered stone',(.51,.42,.29))
mat('Foliage',(.08,.19,.075)); mat('Trunk',(.19,.11,.06))
box('Limestone',0,.05,0,112,.1,112)
for i in range(9):
    r=43-i*3.3; y=i*2.4
    box('Limestone',0,y+1.1,0,r*2,2.2,r*2)
    box('Cut stone',0,y+2.28,0,r*2+.5,.24,r*2+.5)
    for k in range(int((2*r-3)/3.5)):
        t=-r+2+k*3.5
        for s in [-1,1]:
            box('Recess',t,y+1.05,s*(r+.02),1.4,1.1,.13)
            box('Recess',s*(r+.02),y+1.05,t,.13,1.1,1.4)
for i in range(60):
    z=51-(i+.5)*38/60; h=(i+1)*.36
    box('Cut stone',0,h/2,z,12,h,38/60+.025)
    for s in [-1,1]: box('Weathered stone',s*6.5,h/2+.25,z,.9,h+.5,38/60+.025)
box('Cut stone',0,21.85,0,17,.5,15)
box('Limestone',0,25,-5.4,15,6.4,2.2)
for x in [-6.5,6.5]: box('Limestone',x,25,0,2,6.4,12)
for x in [-4.4,4.4]: box('Cut stone',x,25,5.4,3,6.4,2)
box('Cut stone',0,27.8,0,16,1.2,14); box('Limestone',0,28.8,0,17,.8,15)
for i in range(6): box('Cut stone' if i%2 else 'Limestone',76,1+i*1.8,-24,36-i*4,1.9,36-i*4)
box('Cut stone',76,12,-24,10,3,10)
for i in range(4): box('Cut stone',75,1.1+i*2.2,40,28-i*4,2.2,28-i*4)
for x in range(-90,91,15):
    for z in [-82,82]:
        box('Trunk',x,2.5,z,.7,5,.7)
        box('Foliage',x,6,z,5.5,3.5,5.5)
save('maya-ruins')
