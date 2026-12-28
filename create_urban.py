import bpy, os

ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ART=os.path.join(ROOT,'art')
OUT=os.path.join(ROOT,'public','assets')
os.makedirs(OUT,exist_ok=True)

def material(name,color,rough,metal=0):
    m=bpy.data.materials.new(name); m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value=(*color,1)
    p.inputs['Roughness'].default_value=rough
    p.inputs['Metallic'].default_value=metal
    return m

def create(floors):
    bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
    mats={
      'Carved limestone':material('Carved limestone',(.65,.57,.44),.82),
      'Window glass':material('Window glass',(.035,.065,.085),.2,.55),
      'Bronze frames':material('Bronze frames',(.16,.105,.065),.36,.65),
    }
    batches={k:([],[]) for k in mats}; height=floors*3.45
    def box(name,x,y,z,w,h,d):
        vertices,faces=batches[name]; n=len(vertices)
        # The model is centered and normalized to the building body.
        for yy in [y-h/2,y+h/2]:
            for xx,zz in [(x-w/2,z+d/2),(x+w/2,z+d/2),(x+w/2,z-d/2),(x-w/2,z-d/2)]:
                vertices.append((xx/20,-zz/20,yy/height-.5))
        faces.extend(tuple(n+i for i in f) for f in
          [(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)])
    for floor in range(floors):
        y=floor*3.45+1.75
        for side in [-1,1]:
            for t in [-7.1,-3.6,3.6,7.1]:
                z=side*10
                box('Carved limestone',t,y,z+side*.075,2.35,2.13,.20)
                box('Window glass',t,y,z+side*.19,1.94,1.74,.08)
                box('Bronze frames',t,y,z+side*.25,.065,1.75,.07)
                box('Bronze frames',t,y+.22,z+side*.25,1.95,.055,.07)
                box('Carved limestone',t,y-1.08,z+side*.19,2.58,.16,.46)
                x=side*10
                box('Carved limestone',x+side*.075,y,t,.20,2.13,2.35)
                box('Window glass',x+side*.19,y,t,.08,1.74,1.94)
                box('Bronze frames',x+side*.25,y,t,.07,1.75,.065)
                box('Bronze frames',x+side*.25,y+.22,t,.07,.055,1.95)
                box('Carved limestone',x+side*.19,y-1.08,t,.46,.16,2.58)
        if floor>0:
            for side in [-1,1]:
                box('Carved limestone',0,floor*3.45,side*10.03,20.25,.12,.23)
                box('Carved limestone',side*10.03,floor*3.45,0,.23,.12,20.25)
    for name,(verts,faces) in batches.items():
        mesh=bpy.data.meshes.new(name); mesh.from_pydata(verts,[],faces); mesh.update()
        obj=bpy.data.objects.new(name,mesh); bpy.context.collection.objects.link(obj)
        obj.data.materials.append(mats[name])
    name='amman-facade-'+str(floors)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ART,name+'.blend'))
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT,name+'.glb'),export_format='GLB')

for floors in range(2,7): create(floors)
