import bpy, os

ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ART=os.path.join(ROOT,'art'); OUT=os.path.join(ROOT,'public','assets')
os.makedirs(OUT,exist_ok=True)

def create(floors):
    bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
    mats={}
    for name,col,rough,metal in [
      ('Siding',(1,1,1),.78,0),('White trim',(.82,.79,.69),.68,0),
      ('Shingle',(.10,.115,.13),.9,0),('Glass',(.035,.075,.095),.18,.5),
      ('Door',(.14,.20,.24),.58,0),('Foundation',(.35,.32,.28),.92,0)]:
        m=bpy.data.materials.new(name); m.use_nodes=True
        p=m.node_tree.nodes.get('Principled BSDF')
        p.inputs['Base Color'].default_value=(*col,1)
        p.inputs['Roughness'].default_value=rough; p.inputs['Metallic'].default_value=metal
        mats[name]=m
    batches={k:([],[]) for k in mats}; h=floors*3.45
    def poly(name,points,faces):
        v,f=batches[name]; n=len(v)
        v.extend((x/20,-z/20,y/h-.5) for x,y,z in points)
        f.extend(tuple(n+i for i in face) for face in faces)
    cube_faces=[(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]
    def box(name,x,y,z,w,hh,d):
        a=w/2; b=d/2; c=hh/2
        pts=[(x-a,y-c,z+b),(x+a,y-c,z+b),(x+a,y-c,z-b),(x-a,y-c,z-b),
             (x-a,y+c,z+b),(x+a,y+c,z+b),(x+a,y+c,z-b),(x-a,y+c,z-b)]
        poly(name,pts,cube_faces)
    box('Foundation',0,1.25,0,20.5,2.5,20.5)
    box('Siding',0,(h+2.5)/2,0,20.06,h-2.5,20.06)
    for n in range(10,int(h/.3)):
        y=n*.3
        for s in [-1,1]:
            box('Siding',0,y,s*10.05,20.12,.055,.12)
            box('Siding',s*10.05,y,0,.12,.055,20.12)
    for x in [-10.03,10.03]:
        for z in [-10.03,10.03]: box('White trim',x,(h+2.5)/2,z,.34,h-2.5,.34)
    for floor in range(floors):
        y=floor*3.45+1.85
        for s in [-1,1]:
            for x in [-7,-3.6,3.6,7]:
                z=s*10.16
                box('White trim',x,y,z,2.4,2.1,.22)
                box('Glass',x,y,z+s*.14,2.03,1.73,.12)
                box('White trim',x,y,z+s*.22,.09,1.74,.08)
                box('White trim',x,y,z+s*.22,2.05,.08,.08)
                box('White trim',x,y-1.1,z+s*.13,2.62,.17,.48)
            for z in [-7,-3.6,3.6,7]:
                x=s*10.16
                box('White trim',x,y,z,.22,2.1,2.4)
                box('Glass',x+s*.14,y,z,.12,1.73,2.03)
                box('White trim',x+s*.22,y,z,.08,1.74,.09)
                box('White trim',x+s*.22,y,z,.08,.08,2.05)
                box('White trim',x+s*.13,y-1.1,z,.48,.17,2.62)
    # Pitched shingle roof, white fascia and front gable.
    for s in [-1,1]:
        poly('Shingle',[(0,h+3.7,-10.8),(s*10.8,h+.15,-10.8),(s*10.8,h+.15,10.8),(0,h+3.7,10.8),
          (0,h+3.45,-10.8),(s*10.8,h-.1,-10.8),(s*10.8,h-.1,10.8),(0,h+3.45,10.8)],cube_faces)
        box('White trim',s*10.65,h,0,.28,.36,21.7)
    for z in [-10.05,10.05]:
        poly('Siding',[(-10,h,z),(10,h,z),(0,h+3.45,z)],[(0,1,2),(2,1,0)])
    box('White trim',0,h-.03,0,20.8,.3,21.1)
    box('Foundation',0,2.55,11.25,7.6,.34,3.2)
    box('White trim',0,4.0,10.18,2.3,3.1,.25)
    box('Door',0,4.0,10.34,1.9,2.9,.18)
    for x in [-3.3,3.3]: box('White trim',x,4.25,12.4,.3,3.2,.3)
    box('White trim',0,5.95,11.3,7.7,.28,3.5)
    box('Shingle',0,6.18,11.3,7.8,.24,3.6)
    box('Foundation',-6,h+2.1,-4,1.4,3.1,1.6)
    for name,(verts,faces) in batches.items():
        me=bpy.data.meshes.new(name); me.from_pydata(verts,[],faces); me.update()
        ob=bpy.data.objects.new(name,me); bpy.context.collection.objects.link(ob); ob.data.materials.append(mats[name])
    name='american-villa-'+str(floors)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ART,name+'.blend'))
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT,name+'.glb'),export_format='GLB')
for floors in [2,3]: create(floors)
