import bpy, math, os, random
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ART=os.path.join(ROOT,'art'); OUT=os.path.join(ROOT,'public','assets')
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
r=random.Random(51)
def mat(n,c,rough=.92):
    m=bpy.data.materials.new(n);m.diffuse_color=(*c,1);m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*c,1);p.inputs['Roughness'].default_value=rough
    return m
rock=mat('Basalt',(.17,.16,.13)); light=mat('Stone seams',(.26,.24,.18))
moss=mat('Moss',(.12,.22,.085)); snow=mat('Snow',(.76,.84,.87)); wood=mat('Timber',(.22,.10,.045))
def mesh(name,v,f,m):
    me=bpy.data.meshes.new(name);me.from_pydata([(x,-z,y) for x,y,z in v],[],f);me.update()
    ob=bpy.data.objects.new(name,me);bpy.context.collection.objects.link(ob);ob.data.materials.append(m);return ob
def tower(x,z,rad,height,seed):
    rr=random.Random(seed);n=15;levels=13;v=[];f=[]
    for j in range(levels):
        t=j/(levels-1); radius=rad*(1-t*.88)**.76
        for i in range(n):
            a=i*math.tau/n
            k=1+math.sin(a*3+seed)*.17+rr.uniform(-.11,.11)
            v.append((x+math.cos(a)*radius*k+t*t*rad*.14,t*height+rr.uniform(-.7,.7),z+math.sin(a)*radius*k))
    for j in range(levels-1):
        for i in range(n):
            a=j*n+i;b=j*n+(i+1)%n;f.extend([(a,b,b+n),(a,b+n,a+n)])
    f.append(tuple(range((levels-1)*n,levels*n)))
    ob=mesh('Stratified cliff',v,f,rock)
    for j in range(2,levels-1,3):
        ring=[]
        for i in range(n):
            x1,y1,z1=v[j*n+i];ring.extend([(x1,y1+.03,z1),(x1,y1+.25,z1)])
        mesh('Stone strata',ring,[(2*i,2*((i+1)%n),2*((i+1)%n)+1,2*i+1) for i in range(n)],light)
    top=v[-n:]; cx=sum(p[0] for p in top)/n;cz=sum(p[2] for p in top)/n
    mesh('Snow cap',[(a,b+.14,c) for a,b,c in top]+[(cx,height+.6,cz)],
      [(i,(i+1)%n,n) for i in range(n)],snow)
    # Small shelves of moss along the upper slopes.
    for j in [5,8,10]:
        pts=v[j*n:(j+1)*n];mesh('Moss ledge',[(a,b+.18,c) for a,b,c in pts]+[(x,height*j/(levels-1)+.25,z)],
          [(i,(i+1)%n,n) for i in range(n)],moss)
tower(-105,-136,24,49,4)
tower(-18,-148,19,78,8)
tower(14,-151,11,51,11)
tower(115,-140,23,56,13)
# Natural arch, open through the center.
v=[];f=[];segments=20
for depth in [-9,9]:
    for i in range(segments+1):
        a=math.pi*i/segments
        for radius in [15,24]:
            v.append((78+math.cos(a)*radius,math.sin(a)*radius*1.85-1,-132+depth+math.sin(a*4)*1.4))
stride=(segments+1)*2
for i in range(segments):
    a=i*2
    f.extend([(a,a+2,a+3,a+1),(a+stride,a+1+stride,a+3+stride,a+2+stride),
      (a,a+stride,a+2+stride,a+2),(a+1,a+3,a+3+stride,a+1+stride)])
mesh('Coastal stone arch',v,f,rock)
for x,z in [(-105,-136),(-18,-148),(115,-140)]:
    bpy.ops.mesh.primitive_cone_add(vertices=7,radius1=1.1,radius2=0,depth=3,location=(x,-z,2))
    ob=bpy.context.object;ob.data.materials.append(moss)
# Village and docks are built in the same coordinates as the playable island.
roof=mat('Roof shingles',(.12,.095,.073)); timber=mat('Timber walls',(.29,.15,.067))
beam=mat('Dark timber',(.12,.065,.032)); window=mat('Warm windows',(.58,.32,.10),.4)
metal=mat('Ironwork',(.15,.17,.15)); batches={}
def poly(m,pts,faces):
    v,f=batches.setdefault(m.name,([],[]));n=len(v);v.extend(pts);f.extend(tuple(n+i for i in face) for face in faces)
def box(m,x,y,z,w,h,d):
    a=w/2;b=h/2;c=d/2
    poly(m,[(x-a,y-b,z+c),(x+a,y-b,z+c),(x+a,y-b,z-c),(x-a,y-b,z-c),
      (x-a,y+b,z+c),(x+a,y+b,z+c),(x+a,y+b,z-c),(x-a,y+b,z-c)],
      [(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)])
def gable(x,z,w,d,y,h):
    for s in [-1,1]:
        pts=[(x,y+h,z-d/2),(x+s*w/2,y,z-d/2),(x+s*w/2,y,z+d/2),(x,y+h,z+d/2)]
        poly(roof,pts,[(0,1,2,3),(3,2,1,0)])
        poly(snow,[(a,b+.18,c) for a,b,c in pts],[(0,1,2,3),(3,2,1,0)])
    box(beam,x,y+h,z,.3,.3,d+.4)
def cabin(x,z,w,d,h):
    box(timber,x,h/2,z,w,h,d)
    for y in [i*.65+.3 for i in range(int(h/.65))]:
        box(beam,x,y,z+d/2+.04,w,.06,.10)
    for xx in [x-w/2+.25,x+w/2-.25]:
        box(beam,xx,h/2,z+d/2,.5,h,.45)
    box(beam,x,1.7,z+d/2+.10,2.2,3.4,.25)
    for xx in [x-w*.31,x+w*.31]:
        box(beam,xx,h*.59,z+d/2+.11,2.8,2.4,.25)
        box(window,xx,h*.59,z+d/2+.27,2.3,1.9,.12)
        box(beam,xx,h*.59,z+d/2+.35,.12,1.9,.13)
    gable(x,z,w+2.5,d+2.4,h,h*.65)
box(timber,0,4,-48,48,8,36)
for x in range(-22,23,4):
    box(beam,x,4,-29.6,.7,8,.8)
    box(window,x+1.7,5,-29.4,2.1,2.4,.28)
box(beam,0,3,-29.1,5,6,.4);gable(0,-48,54,42,8,12)
for x in [-88,-58,58,88]:
    for z in [0,38,76]:cabin(x,z,15,14,5.4)
box(light,-65,3,-56,22,6,19);gable(-65,-56,25,22,6,6)
for i in range(28):
    a=i*math.tau/28;x=65+math.sin(a)*23;z=-52+math.cos(a)*23
    box(beam,x,1.7,z,.45,3.4,.45)
    q=(i+1)*math.tau/28;xx=65+math.sin(q)*23;zz=-52+math.cos(q)*23
    poly(timber,[(x,2.5,z),(xx,2.5,zz),(xx,3.2,zz),(x,3.2,z)],[(0,1,2,3),(3,2,1,0)])
box(timber,0,.21,105,15,.5,55)
for z in range(78,133):box(beam,0,.47,z,15,.035,.055)
box(light,0,-6.5,245,13,1.2,175)
for x in [-6,6]:box(metal,x,-5.2,245,.35,1.4,175)
for z in range(160,332,3):box(beam,0,-5.87,z,12,.05,.09)
for z in range(170,330,25):box(light,0,-15,z,2.6,18,2.6)
# Layered evergreens and a snow-covered coastal shelf.
pts=[(0,.025,0)]+[(math.cos(i*math.tau/80)*143,.025,math.sin(i*math.tau/80)*143) for i in range(80)]
poly(snow,pts,[(0,1+i,1+(i+1)%80) for i in range(80)])
for i in range(90):
    a=r.random()*math.tau;dist=r.uniform(95,140);x=math.cos(a)*dist;z=math.sin(a)*dist
    if abs(x)<18 or z<-115:continue
    box(beam,x,1.4,z,.45,2.8,.45)
    for k in range(3):
        rad=2.3-k*.48;y=2+k*1.7
        pts=[(x+math.cos(j*math.tau/7)*rad,y,z+math.sin(j*math.tau/7)*rad) for j in range(7)]+[(x,y+3,z)]
        poly(moss,pts,[(j,(j+1)%7,7) for j in range(7)])
        poly(snow,[(x+math.cos(j*math.tau/7)*rad*.72,y+.9,z+math.sin(j*math.tau/7)*rad*.72) for j in range(7)]+[(x,y+3.08,z)],
          [(j,(j+1)%7,7) for j in range(7)])
for name,(verts,faces) in batches.items():mesh(name,verts,faces,bpy.data.materials[name])
bpy.ops.object.select_all(action='DESELECT')
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ART,'berk-cliffs.blend'))
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT,'berk-cliffs.glb'),export_format='GLB')
