import bpy, os
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ART=os.path.join(ROOT,'art'); OUT=os.path.join(ROOT,'public','assets')
def create(floors):
    bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
    mats={}
    for n,c,r,m in [('Siding',(1,1,1),.78,0),('Concrete',(.55,.49,.40),.88,0),
      ('Dark metal',(.065,.059,.048),.38,.58),('Glass',(.035,.075,.10),.17,.55),
      ('Timber',(.25,.14,.065),.79,0),('Plant',(.07,.19,.065),.92,0)]:
        mat=bpy.data.materials.new(n);mat.use_nodes=True;p=mat.node_tree.nodes.get('Principled BSDF')
        p.inputs['Base Color'].default_value=(*c,1);p.inputs['Roughness'].default_value=r;p.inputs['Metallic'].default_value=m;mats[n]=mat
    batches={n:([],[]) for n in mats};h=floors*3.45
    def box(n,x,y,z,w,hh,d):
        v,f=batches[n];i=len(v);a=w/2;b=hh/2;c=d/2
        pts=[(x-a,y-b,z+c),(x+a,y-b,z+c),(x+a,y-b,z-c),(x-a,y-b,z-c),
             (x-a,y+b,z+c),(x+a,y+b,z+c),(x+a,y+b,z-c),(x-a,y+b,z-c)]
        v.extend((xx/20,-zz/20,yy/h-.5) for xx,yy,zz in pts)
        f.extend(tuple(i+k for k in face) for face in [(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)])
    box('Concrete',0,1.25,0,20.4,2.5,20.4)
    box('Siding',0,(h+2.5)/2,0,20.08,h-2.5,20.08)
    for f in range(floors):
        y=f*3.45+1.9
        for s in [-1,1]:
            for x in [-6.8,-2.4,2.4,6.8]:
                box('Dark metal',x,y,s*10.1,3.5,2.7,.20)
                box('Glass',x,y,s*10.23,3.15,2.35,.12)
                box('Dark metal',x,y,s*10.31,.09,2.4,.08)
            for z in [-6.8,-2.4,2.4,6.8]:
                box('Dark metal',s*10.1,y,z,.2,2.7,3.5)
                box('Glass',s*10.23,y,z,.12,2.35,3.15)
        if f>0:
            box('Concrete',-4.1,f*3.45+.12,10.7,11.4,.4,2.3)
            box('Dark metal',-4.1,f*3.45+1.12,11.78,11.2,.10,.12)
            for x in range(-9,2): box('Dark metal',x,f*3.45+.62,11.78,.07,1,.08)
    box('Concrete',0,h+.1,0,20.8,.4,20.8)
    box('Siding',-5.4,h+.72,-2,9.3,1.2,15.5)
    box('Concrete',-5.4,h+1.36,-2,9.8,.22,16)
    for i in range(16):
        x=2.2+i*.42
        box('Timber',x,h-2.0,10.44,.18,3.1,.23)
    box('Concrete',0,2.62,11,20.4,.28,3)
    box('Dark metal',5.3,4.0,10.45,6.1,2.9,.22)
    for y in range(8): box('Timber',5.3,2.8+y*.34,10.59,5.9,.09,.08)
    box('Concrete',-4.5,3.0,12.0,5.5,.35,2.0)
    for x in [-8,-7,-6]: box('Plant',x,3.3,11.8,.9,1.3,.9)
    for n,(v,f) in batches.items():
        me=bpy.data.meshes.new(n);me.from_pydata(v,[],f);me.update()
        ob=bpy.data.objects.new(n,me);bpy.context.collection.objects.link(ob);ob.data.materials.append(mats[n])
    name='modern-villa-'+str(floors)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ART,name+'.blend'))
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT,name+'.glb'),export_format='GLB')
for f in [2,3]:create(f)
