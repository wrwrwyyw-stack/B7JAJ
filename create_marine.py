import bpy, math, os, random
from mathutils import Vector
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ART=os.path.join(ROOT,'art'); OUT=os.path.join(ROOT,'public','assets')
os.makedirs(OUT,exist_ok=True)
rng=random.Random(193)
def reset():
    bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
    global mats,parts
    mats={}; parts={}
def material(name,color,rough=.65,metal=0,alpha=1,emit=0):
    m=bpy.data.materials.new(name); m.use_nodes=True; m.diffuse_color=(*color,alpha)
    p=m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value=(*color,1); p.inputs['Roughness'].default_value=rough
    p.inputs['Metallic'].default_value=metal; p.inputs['Alpha'].default_value=alpha
    p.inputs['Emission Color'].default_value=(*color,1); p.inputs['Emission Strength'].default_value=emit
    mats[name]=m; parts[name]=([],[])
def poly(name,points,faces):
    v,f=parts[name]; n=len(v)
    v.extend((x,-z,y) for x,y,z in points)
    f.extend(tuple(n+i for i in face) for face in faces)
def box(name,x,y,z,w,h,d):
    a=w/2; b=h/2; c=d/2
    poly(name,[(x-a,y-b,z+c),(x+a,y-b,z+c),(x+a,y-b,z-c),(x-a,y-b,z-c),
      (x-a,y+b,z+c),(x+a,y+b,z+c),(x+a,y+b,z-c),(x-a,y+b,z-c)],
      [(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)])
def oval(name,x,y,z,a,b,c):
    v=[]; faces=[]; n=12; m=8
    for j in range(m+1):
        t=math.pi*j/m
        for i in range(n):
            q=math.tau*i/n
            v.append((x+a*math.sin(t)*math.cos(q),y+b*math.cos(t),z+c*math.sin(t)*math.sin(q)))
    for j in range(m):
        for i in range(n):
            a1=j*n+i; a2=j*n+(i+1)%n
            faces.append((a1,a2,a2+n,a1+n))
    poly(name,v,faces)
def tube(name,start,end,r1,r2,n=8):
    a,b=Vector(start),Vector(end); axis=(b-a).normalized()
    u=axis.cross(Vector((0,1,0)))
    if u.length<.01: u=axis.cross(Vector((1,0,0)))
    u.normalize(); v=axis.cross(u).normalized(); pts=[]
    for p,r in [(a,r1),(b,r2)]:
        for i in range(n):
            q=p+r*(math.cos(math.tau*i/n)*u+math.sin(math.tau*i/n)*v); pts.append(tuple(q))
    faces=[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
    poly(name,pts,faces)
def save(name):
    for key,(v,f) in parts.items():
        if not v: continue
        me=bpy.data.meshes.new(key); me.from_pydata(v,[],f); me.update()
        ob=bpy.data.objects.new(key,me); bpy.context.collection.objects.link(ob); ob.data.materials.append(mats[key])
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ART,name+'.blend'))
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT,name+'.glb'),export_format='GLB')

reset()
material('Silver blue',(.16,.43,.51),.3,.55); material('Fin gold',(.75,.42,.09),.46,.12)
material('Eye',(.012,.018,.022),.18,.15)
oval('Silver blue',0,0,0,.17,.24,.58)
for s in [-1,1]:
    oval('Eye',s*.13,.045,.39,.045,.045,.045)
    poly('Fin gold',[(s*.10,0,.08),(s*.34,-.07,-.13),(s*.12,-.07,-.24)],[(0,1,2),(2,1,0)])
poly('Fin gold',[(0,.15,-.14),(0,.34,-.31),(0,.10,-.43),
                (0,0,-.47),(0,.29,-.78),(0,0,-.65),(0,-.29,-.78)],
     [(0,1,2),(2,1,0),(3,4,5),(5,4,3),(3,5,6),(6,5,3)])
save('reef-fish')

reset()
material('Rock',(.26,.23,.17)); material('Coral peach',(.65,.24,.13))
material('Coral violet',(.36,.19,.47)); material('Coral gold',(.70,.46,.15))
material('Sea grass',(.12,.31,.16))
for i in range(9):
    x=rng.uniform(-1.7,1.7); z=rng.uniform(-1.7,1.7)
    oval('Rock',x,.12,z,rng.uniform(.4,.9),rng.uniform(.18,.45),rng.uniform(.4,.8))
for i in range(12):
    x=rng.uniform(-1.4,1.4); z=rng.uniform(-1.4,1.4); h=rng.uniform(.5,1.7)
    col=['Coral peach','Coral violet','Coral gold'][i%3]
    tube(col,(x,.15,z),(x,h*.65,z),.12,.07)
    for j in range(4):
        a=j*math.tau/4+i
        tube(col,(x,h*.45,z),(x+math.cos(a)*h*.32,h,z+math.sin(a)*h*.32),.065,.025)
for i in range(18):
    x=rng.uniform(-2,2); z=rng.uniform(-2,2)
    poly('Sea grass',[(x-.06,.1,z),(x+.06,.1,z),(x+.18,.8+rng.random()*.45,z+.1)],[(0,1,2),(2,1,0)])
save('reef-garden')

reset()
material('Tunnel glass',(.20,.68,.73),.09,.12,.22)
material('Steel',(.18,.26,.29),.29,.78)
material('Deck',(.21,.24,.25),.85)
material('Light strip',(.30,.79,.82),.35,.1,1,2)
box('Deck',0,-.18,0,5.8,.36,72)
for x in [-2.7,2.7]:
    box('Steel',x,.10,0,.22,.2,72); box('Light strip',x,.22,0,.10,.045,71)
    box('Steel',x,1.05,0,.09,.09,72)
    for z in range(-36,37,3): box('Steel',x,.55,z,.07,1.1,.07)
for z in range(-36,37,4):
    for j in range(16):
        a=math.pi*j/16; b=math.pi*(j+1)/16
        tube('Steel',(3*math.cos(a),3*math.sin(a),z),(3*math.cos(b),3*math.sin(b),z),.075,.075,6)
for j in range(16):
    a=math.pi*j/16; b=math.pi*(j+1)/16
    for z in range(-36,36,4):
        poly('Tunnel glass',[(3*math.cos(a),3*math.sin(a),z),(3*math.cos(b),3*math.sin(b),z),
          (3*math.cos(b),3*math.sin(b),z+4),(3*math.cos(a),3*math.sin(a),z+4)],[(0,1,2,3)])
for z in range(-35,36):
    box('Steel',0,.005,z,5.1,.012,.025)
save('glass-passage')

reset()
material('Sign wood',(.22,.11,.05)); material('Sign face',(.12,.19,.18))
material('Arrow',(.87,.75,.43),.5,0,1,.18)
for x in [-.8,.8]: box('Sign wood',x,1,0,.13,2,.13)
box('Sign face',0,1.85,0,2.5,.8,.18)
box('Arrow',-.15,1.85,.14,1.1,.12,.06)
poly('Arrow',[(.35,1.58,.12),(.9,1.85,.12),(.35,2.12,.12),
              (.35,1.58,.18),(.9,1.85,.18),(.35,2.12,.18)],
     [(0,2,1),(3,4,5),(0,1,4,3),(1,2,5,4),(2,0,3,5)])
save('cave-sign')

reset()
material('Cave limestone',(.24,.22,.17),.92)
material('Cave shade',(.12,.15,.13),.94)
for j in range(5):
    z=-j*2.7
    for i in range(11):
        a=math.pi*i/10
        x=math.cos(a)*5.2; y=math.sin(a)*5.5
        oval('Cave limestone' if (i+j)%3 else 'Cave shade',
             x+rng.uniform(-.35,.35),y,z,rng.uniform(1.3,2.0),rng.uniform(1.1,1.9),rng.uniform(1.8,2.8))
save('sea-cave')
