import bpy, math, os, sys
from mathutils import Vector
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from create_cars import material,assign,cube,cylinder,tube,bevel
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ART=os.path.join(ROOT,'art'); OUT=os.path.join(ROOT,'public','assets')
def mesh(name,verts,faces,mat,smooth=False):
    me=bpy.data.meshes.new(name);me.from_pydata(verts,[],faces);me.update()
    ob=bpy.data.objects.new(name,me);bpy.context.collection.objects.link(ob);assign(ob,mat)
    for p in me.polygons:p.use_smooth=smooth
    return ob
def body(name,length,radius,mat):
    v=[];f=[];n=24
    sections=[(-.5,.03),(-.47,.46),(-.40,.83),(-.31,1),(.14,1),(.31,.78),(.44,.34),(.5,.05)]
    for t,r in sections:
        for j in range(n):
            a=j*math.tau/n
            v.append((math.cos(a)*radius*r,t*length,1.45+math.sin(a)*radius*r))
    for i in range(len(sections)-1):
        for j in range(n):
            a=i*n+j;b=i*n+(j+1)%n;f.append((a,b,b+n,a+n))
    return mesh(name,v,f,mat,True)
def wing(span,chord,sweep,z,mat,name='Wing',offset=0):
    v=[];f=[]
    for x,y,c,h in [(-span/2,sweep,chord*.34,.035),(-span*.34,sweep*.6,chord*.68,.07),
        (-span*.12,0,chord,.12),(span*.12,0,chord,.12),(span*.34,sweep*.6,chord*.68,.07),(span/2,sweep,chord*.34,.035)]:
        for yy,zz in [(-.50,0),(-.32,h),(.04,h*.85),(.50,0),(.04,-h*.55),(-.32,-h*.55)]:
            v.append((x,offset+y+yy*c,z+zz+abs(x)/span*.2))
    for i in range(5):
        for j in range(6):
            a=i*6+j;b=i*6+(j+1)%6;f.append((a,b,b+6,a+6))
    return mesh(name,v,f,mat,True)
def fin(y,z,mat,x=0,lean=0,height=2):
    pts=[(x,y-.9,z),(x,y+.95,z),(x+lean,y+.65,z+height),(x+lean,y+.08,z+height*.94)]
    mesh('Tail surface',pts,[(0,1,2,3),(3,2,1,0)],mat)
def prop(x,y,z,mat,hub):
    cylinder('Prop hub',(x,y,z),.13,.28,hub,(0,1,0),20)
    bpy.ops.object.empty_add(type='PLAIN_AXES',location=(x,y-.17,z));p=bpy.context.object;p.name='Propeller'
    parts=[]
    for a in [0,math.pi]:
        pts=[(x+math.sin(a)*.13,y-.18,z+math.cos(a)*.13),
          (x+math.sin(a+.2)*1.05,y-.18,z+math.cos(a+.2)*1.05),
          (x+math.sin(a+.34)*1.06,y-.18,z+math.cos(a+.34)*1.06),
          (x+math.sin(a+.6)*.16,y-.18,z+math.cos(a+.6)*.16)]
        parts.append(mesh('Prop blade',pts,[(0,1,2,3),(3,2,1,0)],mat))
    bpy.context.view_layer.update()
    for ob in parts: w=ob.matrix_world.copy();ob.parent=p;ob.matrix_world=w
def save(name):
    bpy.ops.object.select_all(action='DESELECT')
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ART,name+'.blend'))
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT,name+'.glb'),export_format='GLB')
def create(kind):
    bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
    red=kind=='biplane'
    paint=material('Airframe',(.52,.025,.017) if red else (.80,.52,.055) if kind=='agricultural' else (.30,.34,.37) if kind=='cargo' else (.72,.75,.77),.42,.28)
    accent=material('Livery',(.78,.52,.10) if kind=='agricultural' else (.04,.16,.26),.36,.33)
    glass=material('Cockpit',(.035,.065,.085),.65,.16)
    dark=material('Rubber and trim',(.025,.029,.034),.12,.75)
    metal=material('Alloy',(.48,.51,.54),.75,.28)
    jet=kind in ['swept-jet','flying-wing','private-jet','airliner','cargo']
    length=17 if kind=='airliner' else 15 if kind=='cargo' else 14 if jet else 10
    radius=1.05 if kind=='cargo' else .95 if kind=='airliner' else .8 if jet else .62
    if kind=='flying-wing':
        wing(18,5.2,3.1,1.35,paint,'Flying wing')
        body('Center body',6,.65,paint)
    else:
        body('Fuselage',length,radius,paint)
        span=19 if kind=='glider' else 15 if kind in ['airliner','cargo'] else 12
        sweep=2.5 if jet else .55
        wing(span,2.2 if jet else 1.6,sweep,2.0 if kind=='cargo' else 1.35,paint)
        if kind=='biplane':
            wing(11,1.65,.35,3.3,paint,'Upper wing')
            for x in [-3.7,3.7]:
                tube('Wing strut',(x,.0,1.43),(x,.3,3.3),.055,metal)
                tube('Wing strut',(x,1.05,1.43),(x,1.2,3.3),.055,metal)
        wing(5.2,1.1,.7,1.75,paint,'Tailplane',length*.36)
        if kind=='swept-jet':
            for s in [-1,1]:fin(4.8,1.7,accent,s*1.1,s*.65,1.8)
        else:fin(length*.37,1.75,accent,0,0,1.7)
    cockpit=cube('Canopy',(0,-length*.24,2.04),(radius*1.30,length*.19,.52),glass,.22)
    if kind in ['airliner','cargo','private-jet']:
        for s in [-1,1]:
            for j in range(0 if kind=='cargo' else 13 if kind!='private-jet' else 8):
                y=-length*.25+j*length*.48/13
                cube('Cabin window',(s*radius*.96,y,1.76),(.045,.25,.28),glass,.04)
        for s in [-1,1]:
            cylinder('Engine nacelle',(s*3,-.1,1.03),.48,1.75,paint,(0,1,0),24)
            cylinder('Intake',(s*3,-1.0,1.03),.34,.06,dark,(0,1,0),20)
        if kind=='cargo':cube('Cargo door',(0,length*.40,1.48),(1.35,.26,1.1),accent,.08)
    if kind in ['biplane','seaplane','turboprop','agricultural','glider']:
        if kind!='glider':prop(0,-length*.49,1.45,dark,metal)
    if kind=='seaplane':
        for s in [-1,1]:
            cube('Float',(s*1.4,0,.35),(.55,5,.5),paint,.23)
            tube('Float strut',(s*1.4,0,.55),(s*.6,0,1.3),.07,metal)
    elif kind not in ['flying-wing','glider']:
        for x,y in [(0,-length*.31),(-1,-.1),(1,-.1)]:
            tube('Landing strut',(x,y,.3),(x*.75,y,1.25),.065,metal)
            cylinder('Wheel',(x,y,.24),.23,.14,dark,(1,0,0),16)
    save('air-'+kind)
for kind in ['swept-jet','flying-wing','private-jet','airliner','cargo','biplane','seaplane','turboprop','agricultural','glider']:
    create(kind)
