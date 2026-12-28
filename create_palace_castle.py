import bpy, math, os, random

root=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def reset():
    bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
    batches.clear()
def mat(n,c,rough=.8,metal=0,glow=0):
    m=bpy.data.materials.new(n); m.use_nodes=True; m.diffuse_color=(*c,1)
    p=m.node_tree.nodes.get('Principled BSDF'); p.inputs['Base Color'].default_value=(*c,1)
    p.inputs['Roughness'].default_value=rough; p.inputs['Metallic'].default_value=metal
    p.inputs['Emission Color'].default_value=(*c,1); p.inputs['Emission Strength'].default_value=glow
    return m
batches={}
def poly(m,v,f):
    vs,fs=batches.setdefault(m,([],[])); k=len(vs)
    vs.extend((x,-z,y) for x,y,z in v); fs.extend(tuple(k+i for i in face) for face in f)
def box(m,x,y,z,w,h,d):
    a=w/2; b=h/2; c=d/2
    poly(m,[(x-a,y-b,z+c),(x+a,y-b,z+c),(x+a,y-b,z-c),(x-a,y-b,z-c),
      (x-a,y+b,z+c),(x+a,y+b,z+c),(x+a,y+b,z-c),(x-a,y+b,z-c)],
      [(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7),(4,5,6,7),(3,2,1,0)])
def rings(m,x,z,levels,n=24):
    v=[];f=[]
    for y,r in levels:
        v.extend((x+math.cos(i*math.tau/n)*r,y,z+math.sin(i*math.tau/n)*r) for i in range(n))
    for j in range(len(levels)-1):
        for i in range(n):
            a=j*n+i;b=j*n+(i+1)%n;f.append((a,b,b+n,a+n))
    f.extend([tuple(range(n-1,-1,-1)),tuple(range((len(levels)-1)*n,len(levels)*n))]);poly(m,v,f)
def ball(m,x,y,z,a,b,c):
    v=[];f=[];n=12;rows=8
    for j in range(rows+1):
        t=math.pi*j/rows
        for i in range(n):
            q=math.tau*i/n;v.append((x+a*math.sin(t)*math.cos(q),y+b*math.cos(t),z+c*math.sin(t)*math.sin(q)))
    for j in range(rows):
        for i in range(n):
            p=j*n+i;q=j*n+(i+1)%n;f.append((p,q,q+n,p+n))
    poly(m,v,f)
def arch(m,x,y,z,r,t,depth,pointed=False):
    # A raised arch surround, with its opening left clear.
    v=[];f=[];n=18
    for zz in [z-depth/2,z+depth/2]:
        for i in range(n+1):
            u=i/n; a=math.pi*u
            xx=math.cos(a); yy=math.sin(a)
            if pointed: yy=1-abs(2*u-1)**.72; xx=1-2*u
            for rr in [r,r+t]:v.append((x+xx*rr,y+yy*rr,zz))
    k=(n+1)*2
    for i in range(n):
        a=2*i;f.extend([(a,a+2,a+3,a+1),(k+a,k+a+1,k+a+3,k+a+2),
          (a,k+a,k+a+2,a+2),(a+1,a+3,k+a+3,k+a+1)])
    poly(m,v,f)
def hiproof(m,x,y,z,w,d,h):
    v=[];f=[]
    for yy,s in [(y,1),(y+h*.22,.91),(y+h*.85,.56),(y+h,.48)]:
        v.extend([(x-w*s/2,yy,z-d*s/2),(x+w*s/2,yy,z-d*s/2),
          (x+w*s/2,yy,z+d*s/2),(x-w*s/2,yy,z+d*s/2)])
    for j in range(3):
        for i in range(4):a=j*4+i;b=j*4+(i+1)%4;f.append((a,b,b+4,a+4))
    f.append((12,13,14,15));poly(m,v,f)
def save(name):
    for m,(v,f) in batches.items():
        me=bpy.data.meshes.new(m.name);me.from_pydata(v,[],f);me.update()
        o=bpy.data.objects.new(m.name,me);bpy.context.collection.objects.link(o);o.data.materials.append(m)
    bpy.ops.object.select_all(action='DESELECT')
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(root,'art',name+'.blend'))
    bpy.ops.export_scene.gltf(filepath=os.path.join(root,'public','assets',name+'.glb'),export_format='GLB')

reset()
stone=mat('Ivory limestone',(.67,.56,.39)); trim=mat('Carved pale stone',(.84,.74,.55))
roof=mat('Blue slate',(.055,.09,.13),.46,.27); gold=mat('Gilt bronze',(.65,.39,.10),.3,.72)
glass=mat('Amber windows',(.38,.22,.085),.24,.36,.28); floor=mat('Marble paving',(.52,.46,.34),.42,.08)
dark=mat('Dark marble inlay',(.12,.11,.09),.38); velvet=mat('Burgundy velvet',(.23,.025,.037))
green=mat('Clipped hedges',(.095,.20,.075)); leaf=mat('Garden trees',(.14,.26,.09))
water=mat('Fountain water',(.08,.32,.35),.13,.52); flower=mat('Rose beds',(.57,.18,.25))
box(floor,0,.09,-1.5,96,.18,47)
# The entrance and the central hall remain open for walking.
box(stone,0,6,-24,94,12,1.2)
for x in [-46,46]:box(stone,x,6,-6,1.2,12,36)
for x in [-18,18]:box(stone,x,6,-6,.8,12,36)
for x in [-32,32]:box(stone,x,6,12,28,12,1.1)
for x in [-10.5,10.5]:box(stone,x,6,12,14.5,12,1.1)
box(stone,0,9.4,12,6.5,5.2,1.1)
arch(trim,0,5.3,12.72,3.15,.42,.34)
box(trim,0,12.1,-6,96,.65,38);hiproof(roof,0,12.4,-6,96,38,5)
for y in [1,5.8,11.6]:
    for x in [-32,32]:box(trim,x,y,12.65,28,.23,.45)
for x in [-42,-36,-30,-24,-13,-8,8,13,24,30,36,42]:
    for y in [2.8,8.2]:
        box(dark,x,y,12.62,2.65,3.35,.10);box(glass,x,y,12.70,2.15,2.9,.10)
        for dx in [-1.3,1.3]:box(trim,x+dx,y,12.83,.18,3.6,.25)
        box(trim,x,y-1.72,12.87,2.95,.25,.38);arch(trim,x,y+1.35,12.85,1.18,.22,.24)
        box(gold,x,y,12.81,.10,2.9,.10);box(gold,x,y+.25,12.81,2.1,.08,.10)
# Portico and its column capitals.
box(floor,0,.09,16.8,20,.18,9.6)
for x in [-8,-4.7,4.7,8]:
    rings(trim,x,17,[(.18,1.02),(.48,1.02),(.62,.78),(1,.65),(7.8,.55),(8.2,.83),(8.55,.95)])
    box(trim,x,8.72,17,1.95,.35,1.95)
box(trim,0,9.25,16.2,19,.8,8.1);box(gold,0,9.72,16.2,19.3,.12,8.3)
hiproof(roof,0,9.8,16.2,19.6,8.5,2.2)
# Central dome, drum, ribs and finial.
rings(trim,0,-5,[(16,8.5),(16.5,8.5),(17,7.6),(20.8,7.6),(21.2,8.2)])
levels=[(21.2+7.6*math.sin(i*math.pi/18),8.1*math.cos(i*math.pi/18)) for i in range(10)]
rings(roof,0,-5,levels,48);rings(gold,0,-5,[(28.7,.45),(29.8,.36),(30.7,.06)])
for i in range(20):
    a=i*math.tau/20;x=7.63*math.cos(a);z=-5+7.63*math.sin(a)
    ball(glass,x,19,z,.50,1.18,.50)
# Hall walls, pilasters, marble floor inlays and chandeliers.
for x in [-16.9,16.9]:
    box(trim,x,6,-6,.36,.32,34)
    for z in [-20,-13,-6,1,8]:
        box(trim,x,4.8,z,.55,9.2,.85);box(gold,x,9.3,z,.70,.3,1.1)
for x in [-14,-7,7,14]:box(dark,x,.188,-5,.10,.018,32)
for z in [-21,-9,3,10]:box(dark,0,.19,z,32,.02,.10)
for z in [-14,1]:
    rings(gold,0,z,[(10,.09),(11.9,.09)],12);rings(gold,0,z,[(9.6,1.6),(9.8,1.6),(10.1,.5)],24)
    for i in range(10):
        a=i*math.tau/10;ball(glass,1.45*math.cos(a),10,z+1.45*math.sin(a),.19,.37,.19)
# Broad staircase with a back landing, usable via the matching game surface.
for i in range(14):
    h=(i+1)*.3;box(trim,0,.18+h/2,-7-(i+.5)*12/14,6.2,h,12/14+.01)
    box(gold,0,.18+h+.015,-7-i*12/14,6.2,.025,.055)
box(trim,0,2.28,-21.4,6.2,4.2,4.8)
for x in [-3.25,3.25]:
    for i in range(8):
        z=-7-i*12/7;y=.18+i*4.2/7
        rings(gold,x,z,[(y,.10),(y+1,.09)],10)
    # Continuous sloping handrail.
    poly(gold,[(x-.09,1.18,-7),(x+.09,1.18,-7),(x+.09,5.38,-19),(x-.09,5.38,-19),
      (x-.09,1.32,-7),(x+.09,1.32,-7),(x+.09,5.52,-19),(x-.09,5.52,-19)],
      [(0,1,2,3),(4,5,6,7),(0,4,7,3),(1,2,6,5)])
for x in [-12,12]:
    box(velvet,x,1.0,-18,4,.3,1.7);box(gold,x,.6,-18,3.4,.8,1.2)
# Formal garden, paths, fountains, rose parterres and clipped trees.
box(green,0,.025,75,88,.05,94);box(floor,0,.07,72,7,.08,98)
for z in [37,69,101]:
    box(floor,0,.075,z,86,.08,3.3)
for x in [-34,-15,15,34]:
    for z in [52,85,115]:
        box(floor,x,.07,z,13,.07,18);box(green,x,.14,z,11,.14,16)
        for dx in [-4.6,4.6]:box(green,x+dx,.38,z,1,.55,15)
        for j in range(6):
            for dx in [-2,2]:ball(flower,x+dx,.43,z-5+j*2,.42,.33,.42)
for z in [52,85]:
    rings(trim,0,z,[(.15,4.5),(.45,4.5),(.65,4.1)],32)
    rings(water,0,z,[(.65,3.8),(.69,3.8)],32)
    rings(trim,0,z,[(.7,.8),(1.7,.52),(2.2,1.3),(2.45,1.3),(2.65,.38),(3.35,.18)],24)
for x in [-45,45]:
    for z in range(32,125,9):
        rings(stone,x,z,[(0,.32),(2,.24)],10);ball(leaf,x,3.4,z,1.5,2.2,1.5)
save('baroque-palace')

reset()
rock=mat('Weathered castle stone',(.32,.32,.28)); edge=mat('Limestone trim',(.50,.47,.38))
slate=mat('Dark spires',(.046,.065,.078),.51,.25); recess=mat('Deep window recess',(.035,.042,.044))
lit=mat('Castle lantern glass',(.51,.26,.07),.35,.2,.6); iron=mat('Iron',(.08,.085,.08),.5,.55)
box(rock,0,.08,0,53,.16,55)
# Courtyard enclosure with an open pointed gateway.
for x in [-24,24]:box(rock,x,3,0,1.8,6,50)
box(rock,0,3,-25,49,6,1.8)
for x in [-14,14]:box(rock,x,3,24,20,6,2)
box(rock,0,7.7,24,8,3.4,2);arch(edge,0,4,25.1,3.6,.45,.45,True)
for x in range(-23,24,3):
    for z in [-25,24]:
        if z==24 and abs(x)<5:continue
        box(edge,x,6.55,z,1.4,1.1,2.1)
for z in range(-22,23,3):
    for x in [-24,24]:box(edge,x,6.55,z,2.1,1.1,1.4)
def tower(x,z,r,h,base=0):
    rings(rock,x,z,[(base,r*1.13),(base+1,r*1.13),(base+1.5,r),(h-1,r),(h,r*1.15)],16)
    for y in range(base+3,int(h),4):rings(edge,x,z,[(y,r*1.015),(y+.19,r*1.015)],16)
    rings(edge,x,z,[(h,r*1.18),(h+.5,r*1.18)],16)
    rings(slate,x,z,[(h+.5,r*1.15),(h+2,r*.93),(h+7,r*.28),(h+10,.04)],16)
    rings(iron,x,z,[(h+9.7,.13),(h+11,.04)],8)
    for y in [h*.45,h*.75]:
        for i in range(8):
            a=i*math.tau/8;ball(recess,x+r*.98*math.cos(a),y,z+r*.98*math.sin(a),.34,1.25,.34)
for x in [-23,23]:
    for z in [-23,23]:tower(x,z,3.6,16 if z>0 else 20)
# Keep at the rear, a tall central tower and clustered pinnacles.
box(rock,0,7,-21.5,26,14,1);box(rock,-12.5,7,-14,1,14,16);box(rock,12.5,7,-14,1,14,16)
for x in [-7.35,7.35]:box(rock,x,7,-6.4,11.3,14,1)
box(rock,0,9.6,-6.4,3.5,8.8,1);box(edge,0,14,-14,27,.6,17)
hiproof(slate,0,14.3,-14,27,17,5)
tower(0,-15,5.1,27,14)
for x in [-12,12]:tower(x,-10,2.5,18)
for x in [-9,-5,5,9]:
    for y in [4,9]:
        box(recess,x,y,-5.92,1.3,2.8,.15);arch(edge,x,y+1.15,-5.78,.67,.18,.25,True)
        box(lit,x,y,-5.78,.12,2.4,.12)
arch(edge,0,4.3,-5.6,1.7,.4,.3,True)
for z in range(-3,26,2):box(edge,0,.17,z,5,.03,.12)
save('gothic-castle')
