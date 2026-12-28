import bpy, math, os, sys
from mathutils import Vector
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from create_cars import material, assign, bevel, cube, cylinder, tube, loft
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ART=os.path.join(ROOT,'art'); OUT=os.path.join(ROOT,'public','assets')
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
paint=material('Paint Reference Red',(.55,.016,.012),.63,.2)
chrome=material('Polished alloy',(.7,.74,.77),.88,.18)
black=material('Intake mesh',(.018,.022,.026),.38,.47)
rubber=material('Tire rubber',(.018,.019,.022),.02,.9)
glass=material('Smoked glazing',(.028,.052,.068),.58,.13)
lamp=material('Headlamp lens',(.50,.65,.7),.7,.17,.12)
led=material('LED strip',(.86,.91,.87),.2,.2,1.0)
tail=material('Rear light',(.5,.008,.006),.2,.22,.6)
seam=material('Panel gaps',(.09,.01,.009),.4,.45)
interior=material('Interior leather',(.045,.038,.034),.05,.8)

def surface(name,points,faces,mat):
    me=bpy.data.meshes.new(name); me.from_pydata(points,[],faces); me.update()
    ob=bpy.data.objects.new(name,me); bpy.context.collection.objects.link(ob); assign(ob,mat)
    return ob
def strip(name,points,r,mat):
    cu=bpy.data.curves.new(name,'CURVE'); cu.dimensions='3D'; cu.resolution_u=18
    cu.bevel_depth=r; cu.bevel_resolution=3
    sp=cu.splines.new('BEZIER'); sp.bezier_points.add(len(points)-1)
    for p,co in zip(sp.bezier_points,points):
        p.co=co; p.handle_left_type='AUTO'; p.handle_right_type='AUTO'
    ob=bpy.data.objects.new(name,cu); bpy.context.collection.objects.link(ob)
    bpy.context.view_layer.objects.active=ob; ob.select_set(True)
    bpy.ops.object.convert(target='MESH'); ob=bpy.context.object; assign(ob,mat); ob.select_set(False)
    return ob

sections=[]
for y,w,h in [(-2.42,.75,.73),(-2.32,.9,.84),(-2.05,.99,.93),(-1.55,1.01,1.02),
              (-.95,.96,1.05),(-.35,.93,1.04),(.45,.94,1.03),(1.30,1.0,1.03),
              (1.87,.99,.96),(2.23,.91,.84),(2.35,.76,.75)]:
    sections.append((y,[(-w*.72,.28),(-w*.95,.37),(-w,.57),(-w*.98,h-.10),
      (-w*.86,h),(-w*.62,h+.025),(-w*.30,h+.045),(w*.30,h+.045),
      (w*.62,h+.025),(w*.86,h),(w*.98,h-.10),(w,.57),(w*.95,.37),(w*.72,.28)]))
body=loft('Sculpted coupe body',sections,paint)
for x in [-.94,.94]:
    for y in [-1.53,1.48]:
        bpy.ops.mesh.primitive_cylinder_add(vertices=64,radius=.43,depth=.72,location=(x,y,.39),rotation=(0,math.pi/2,0))
        cut=bpy.context.object; bpy.context.view_layer.objects.active=body
        mod=body.modifiers.new('Wheel opening','BOOLEAN'); mod.operation='DIFFERENCE'; mod.object=cut
        bpy.ops.object.modifier_apply(modifier=mod.name); bpy.data.objects.remove(cut,do_unlink=True)
bevel(body,.035)
# Long hood ridges follow the fenders.
for s in [-1,1]:
    strip('Hood shoulder',[(s*.47,-2.23,.87),(s*.55,-1.82,1.04),(s*.61,-1.16,1.10),(s*.65,-.56,1.08)],.018,paint)
    strip('Hood shut line',[(s*.72,-2.12,.96),(s*.77,-1.57,1.05),(s*.76,-.77,1.08),(s*.68,-.52,1.07)],.009,seam)
    strip('Rocker molding',[(s*.94,-1.05,.37),(s*.95,0,.34),(s*.98,1.0,.39)],.045,paint)
    strip('Door shut line',[(s*.965,-.58,1.00),(s*.98,-.52,.80),(s*.97,-.46,.43),
      (s*.97,.86,.43),(s*.99,1.03,.70),(s*.98,.87,1.01)],.008,seam)
    cube('Door handle',(s*.989,.75,.91),(.045,.27,.055),chrome,.018)
    cube('Mirror stalk',(s*.97,-.44,1.14),(.27,.09,.07),black,.025)
    cube('Painted mirror',(s*1.08,-.45,1.22),(.26,.32,.16),paint,.07)
    cube('Mirror glass',(s*1.08,-.28,1.22),(.19,.035,.10),glass,.02)
    for y in [-.86,-.70,-.54]:
        strip('Fender vent',[(s*.985,y,.64),(s*.98,y+.10,.78)],.018,black)
# Glazed cabin with red roof and pillars.
cab=loft('Wraparound glazing',[(-.63,[(-.68,1.05),(-.60,1.14),(-.36,1.28),(.36,1.28),(.60,1.14),(.68,1.05)]),
  (-.06,[(-.76,1.05),(-.66,1.38),(-.42,1.55),(.42,1.55),(.66,1.38),(.76,1.05)]),
  (.63,[(-.76,1.05),(-.66,1.40),(-.43,1.56),(.43,1.56),(.66,1.40),(.76,1.05)]),
  (1.48,[(-.73,1.05),(-.63,1.14),(-.40,1.23),(.40,1.23),(.63,1.14),(.73,1.05)])],glass)
bevel(cab,.02)
cube('Roof panel',(0,.28,1.56),(.89,.75,.07),paint,.055)
for s in [-1,1]:
    strip('A pillar',[(s*.70,-.61,1.05),(s*.61,-.30,1.28),(s*.43,-.04,1.56)],.047,paint)
    strip('Roof rail',[(s*.43,-.05,1.57),(s*.45,.34,1.59),(s*.45,.68,1.56)],.036,paint)
    strip('C pillar',[(s*.45,.67,1.56),(s*.64,1.05,1.30),(s*.74,1.48,1.05)],.075,paint)
    strip('Side window sill',[(s*.71,-.59,1.06),(s*.78,.23,1.07),(s*.75,1.45,1.06)],.018,chrome)
    strip('Window divider',[(s*.75,.62,1.06),(s*.64,.61,1.4)],.027,black)
    cube('Seat back',(s*.34,.40,1.14),(.42,.23,.54),interior,.10)
# Wide grille and horizontal bright bars on the nose.
grille=surface('Recessed grille',[(-.60,-2.438,.70),(.60,-2.438,.70),(.49,-2.445,.37),(-.49,-2.445,.37)],
               [(0,1,2,3)],black)
for z in [.405,.475,.545,.615,.68]:
    w=.49+(z-.37)*.32
    strip('Grille horizontal slat',[(-w,-2.455,z),(0,-2.48,z-.012),(w,-2.455,z)],.012,chrome if z in [.405,.68] else black)
strip('Grille surround',[(-.49,-2.46,.37),(-.60,-2.45,.7),(0,-2.46,.72),(.60,-2.45,.7),(.49,-2.46,.37),(0,-2.47,.35),(-.49,-2.46,.37)],.018,chrome)
for s in [-1,1]:
    p=[(s*.48,-2.29,.82),(s*.88,-2.19,.83),(s*.97,-1.55,1.00),(s*.70,-1.84,.99)]
    surface('Swept headlight housing',p,[(0,1,2,3),(3,2,1,0)],black)
    q=[(s*.53,-2.27,.834),(s*.86,-2.16,.85),(s*.93,-1.66,1.006),(s*.72,-1.91,1.004)]
    surface('Headlight lens',q,[(0,1,2,3),(3,2,1,0)],lamp)
    strip('Daylight signature',[q[0],q[1],q[2]],.018,led)
    cube('Lower intake',(s*.77,-2.29,.43),(.34,.16,.14),black,.055)
    cube('Lower running light',(s*.77,-2.38,.44),(.25,.03,.035),led,.015)
    cube('Rear lamp',(s*.60,2.27,.72),(.49,.14,.19),tail,.055)
cube('Rear diffuser',(0,2.30,.36),(1.45,.22,.16),black,.055)
for s in [-1,1]:
    cylinder('Exhaust tip',(s*.55,2.42,.36),.085,.25,chrome,(0,1,0))
for s in [-1,1]:
    for y in [-1.53,1.48]:
        x=s*.94
        bpy.ops.object.empty_add(type='PLAIN_AXES',location=(x,y,.39))
        parent=bpy.context.object; parent.name=('Wheel_L' if s<0 else 'Wheel_R')+('_F' if y<0 else '_R')
        parts=[]
        parts.append(cylinder('Performance tire',(x,y,.39),.385,.25,rubber,(1,0,0),56))
        parts.append(cylinder('Alloy rim',(x+s*.133,y,.39),.295,.035,chrome,(1,0,0),48))
        parts.append(cylinder('Brake recess',(x+s*.154,y,.39),.254,.038,black,(1,0,0),40))
        for i in range(5):
            a=i*math.tau/5
            pts=[]
            for r,t in [(.06,a-.3),(.255,a+.11),(.275,a+.45),(.11,a+.35)]:
                pts.append((x+s*.18,y+math.cos(t)*r,.39+math.sin(t)*r))
            parts.append(surface('Swept alloy blade',pts,[(0,1,2,3),(3,2,1,0)],chrome))
        parts.append(cylinder('Hub',(x+s*.19,y,.39),.071,.05,chrome,(1,0,0),24))
        parts.append(cylinder('Hub badge',(x+s*.222,y,.39),.041,.018,paint,(1,0,0),20))
        bpy.context.view_layer.update()
        for ob in parts:
            world=ob.matrix_world.copy(); ob.parent=parent; ob.matrix_world=world
bpy.ops.object.select_all(action='DESELECT')
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ART,'reference-coupe.blend'))
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT,'reference-coupe.glb'),export_format='GLB')
