import bpy, math, os, sys
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from create_cars import material, cube, cylinder, tube, loft, bevel
root=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def reset(): bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
def save(n):
    bpy.ops.object.select_all(action='DESELECT')
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(root,'art',n+'.blend'))
    bpy.ops.export_scene.gltf(filepath=os.path.join(root,'public','assets',n+'.glb'),export_format='GLB')
def panel(n,v,f,m):
    d=bpy.data.meshes.new(n); d.from_pydata(v,[],f); d.update()
    o=bpy.data.objects.new(n,d); bpy.context.collection.objects.link(o); o.data.materials.append(m); return o
def wheel(x,y,z,r,width,rubber,alloy):
    bpy.ops.object.empty_add(type='PLAIN_AXES',location=(x,y,z)); p=bpy.context.object
    p.name='Wheel_'+('L' if x<0 else 'R')+('_F' if y<0 else '_R')
    parts=[cylinder('Tire',(x,y,z),r,width,rubber,(1,0,0),40),
      cylinder('Rim',(x+math.copysign(width*.52,x or 1),y,z),r*.73,.035,alloy,(1,0,0),32)]
    for i in range(8):
        a=i*math.tau/8; xx=x+math.copysign(width*.56,x or 1)
        parts.append(tube('Spoke',(xx,y+math.cos(a)*r*.12,z+math.sin(a)*r*.12),
          (xx,y+math.cos(a)*r*.65,z+math.sin(a)*r*.65),r*.035,alloy))
    bpy.context.view_layer.update()
    for o in parts:
        w=o.matrix_world.copy(); o.parent=p; o.matrix_world=w
reset()
white=material('Paint Pearl',(.82,.85,.86),.53,.23); red=material('Oxblood leather',(.32,.018,.024),.05,.73)
fabric=material('Burgundy fabric',(.22,.012,.018),.02,.93); chrome=material('Chrome',(.65,.70,.72),.87,.2)
rubber=material('Rubber',(.018,.02,.024),.02,.89); glass=material('Glass',(.13,.21,.24),.42,.14)
lamp=material('Lamp',(.84,.88,.78),.2,.25,.5); tail=material('Tail',(.45,.012,.008),.1,.3,.4)
body=loft('Lower coachwork',[(-2.35,[(-.72,.28),(-.88,.46),(-.85,.63),(.85,.63),(.88,.46),(.72,.28)]),
  (-1.6,[(-.85,.26),(-.99,.43),(-.95,.66),(.95,.66),(.99,.43),(.85,.26)]),
  (0,[(-.84,.26),(-.95,.43),(-.92,.63),(.92,.63),(.95,.43),(.84,.26)]),
  (1.65,[(-.85,.26),(-.99,.43),(-.95,.66),(.95,.66),(.99,.43),(.85,.26)]),
  (2.25,[(-.72,.29),(-.87,.44),(-.85,.65),(.85,.65),(.87,.44),(.72,.29)])],white)
for x in [-.93,.93]:
    for y in [-1.49,1.46]:
        bpy.ops.mesh.primitive_cylinder_add(vertices=40,radius=.39,depth=.65,location=(x,y,.34),rotation=(0,math.pi/2,0))
        cut=bpy.context.object; bpy.context.view_layer.objects.active=body
        mod=body.modifiers.new('Wheel arch','BOOLEAN'); mod.object=cut
        bpy.ops.object.modifier_apply(modifier=mod.name); bpy.data.objects.remove(cut,do_unlink=True)
bevel(body,.035)
cube('Hood',(0,-1.47,.77),(1.84,1.65,.27),white,.10)
cube('Rear deck',(0,1.74,.78),(1.85,.93,.30),white,.10)
for s in [-1,1]:
    cube('Door',(s*.88,.04,.74),(.15,1.94,.37),white,.05)
    cube('Door card',(s*.785,.04,.78),(.07,1.83,.34),red,.045)
    cube('Door handle',(s*.965,.52,.86),(.055,.22,.045),chrome)
    cube('Mirror',(s*1.03,-.74,1.00),(.22,.24,.13),white,.04)
    tube('Windshield pillar',(s*.84,-.91,.91),(s*.74,-.53,1.48),.042,chrome)
    tube('Roof rail',(s*.74,-.53,1.48),(s*.77,1.05,1.42),.04,fabric)
    tube('Rear pillar',(s*.77,1.05,1.42),(s*.87,1.48,.93),.075,fabric)
    cube('Seat cushion',(s*.42,.13,.72),(.59,.62,.16),red,.07)
    cube('Seat back',(s*.42,.47,1.00),(.59,.18,.57),red,.07)
    cube('Headrest',(s*.42,.49,1.30),(.36,.15,.18),red,.06)
    for y in [-1.49,1.46]: wheel(s*.91,y,.34,.335,.23,rubber,chrome)
panel('Windshield',[(-.83,-.91,.93),(.83,-.91,.93),(.74,-.53,1.48),(-.74,-.53,1.48)],[(0,1,2,3)],glass)
cube('Soft top',(0,.26,1.48),(1.53,1.64,.12),fabric,.055)
panel('Rear fabric window surround',[(-.77,1.05,1.46),(.77,1.05,1.46),(.87,1.48,.93),(-.87,1.48,.93)],[(0,1,2,3)],fabric)
cube('Dashboard',(0,-.70,.94),(1.55,.26,.22),red,.06)
cube('Console',(0,.10,.72),(.23,1.15,.19),red,.04)
tube('Gear lever',(0,-.12,.79),(0,-.15,.98),.025,chrome)
bpy.ops.mesh.primitive_torus_add(major_radius=.18,minor_radius=.022,location=(-.42,-.50,1.04),rotation=(math.pi/2,0,0))
bpy.context.object.data.materials.append(red)
for s in [-1,1]:
    cube('Headlight',(s*.62,-2.34,.70),(.42,.09,.18),lamp)
    cube('Tail lamp',(s*.63,2.24,.70),(.40,.09,.17),tail)
for y in [-2.37,2.26]: cube('Chrome bumper',(0,y,.45),(1.75,.14,.13),chrome)
save('classic-convertible')
reset()
carbon=material('Paint Carbon',(.019,.03,.033),.6,.31); stripe=material('Turquoise trim',(.014,.57,.50),.45,.3)
rubber=material('Slick rubber',(.015,.016,.018),.01,.91); alloy=material('Alloy',(.27,.30,.31),.8,.28)
cube('Floor',(0,0,.29),(1.5,3.5,.10),carbon)
loft('Nose cone',[(-2.65,[(-.13,.23),(-.18,.34),(.18,.34),(.13,.23)]),(-1.35,[(-.27,.30),(-.30,.61),(.30,.61),(.27,.30)]),
  (-.45,[(-.37,.34),(-.40,.77),(.40,.77),(.37,.34)])],carbon)
cube('Front wing',(0,-2.38,.23),(2.03,.55,.10),carbon)
cube('Front wing stripe',(0,-2.57,.29),(1.94,.08,.025),stripe)
cube('Rear wing',(0,2.14,1.02),(1.88,.53,.15),carbon)
for s in [-1,1]:
    cube('Wing endplate',(s*.94,2.14,.93),(.08,.61,.47),stripe)
    cube('Front endplate',(s*1.0,-2.36,.28),(.06,.58,.25),carbon)
    cube('Sidepod',(s*.55,.46,.54),(.57,1.82,.48),carbon,.15)
    cube('Sidepod accent',(s*.84,.43,.62),(.025,1.45,.09),stripe)
    tube('Rear wing support',(s*.31,1.82,.35),(s*.31,2.15,1),.05,alloy)
    for y in [-1.63,1.58]:
        tube('Suspension',(s*.30,y*.84,.43),(s*.93,y,.38),.045,alloy)
        wheel(s*.94,y,.37,.365,.35 if y>0 else .28,rubber,alloy)
cube('Cockpit seat',(0,.28,.63),(.46,.8,.14),rubber)
cube('Seat back',(0,.63,.80),(.46,.14,.44),rubber)
cube('Air intake',(0,.89,1.0),(.40,.46,.47),carbon,.12)
save('formula-racer')
reset()
body=material('Paint Graphite',(.027,.034,.04),.58,.28); accent=material('White fairing',(.75,.78,.77),.26,.35)
rubber=material('Tire rubber',(.016,.018,.02),.02,.9); alloy=material('Alloy',(.48,.52,.54),.8,.24)
cube('Frame',(0,.04,.64),(.32,1.48,.34),body,.1)
cube('Fuel tank',(0,-.17,.94),(.46,.77,.32),body,.14)
cube('Seat',(0,.50,.94),(.40,.69,.13),rubber,.06)
cube('Tail fairing',(0,.82,.87),(.40,.43,.18),accent,.06)
cube('Engine',(0,.05,.57),(.44,.49,.40),alloy,.07)
for s in [-1,1]:
    tube('Fork',(s*.12,-.55,1.12),(s*.12,-.94,.35),.047,alloy)
    tube('Swing arm',(s*.16,.24,.51),(s*.16,.91,.35),.055,alloy)
    cube('Fairing',(s*.22,-.43,.77),(.10,.56,.36),accent,.07)
    tube('Handlebar',(0,-.57,1.13),(s*.39,-.52,1.16),.025,alloy)
wheel(0,-.94,.34,.335,.15,rubber,alloy)
wheel(0,.91,.34,.335,.17,rubber,alloy)
cube('Headlight',(0,-.75,.98),(.29,.12,.16),accent)
# A helmeted rider, seated over the frame.
gear=material('Rider jacket',(.045,.05,.058),.02,.85)
denim=material('Rider trousers',(.08,.11,.15),.01,.9)
def egg(n,p,scale,m):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=16,ring_count=10,location=p)
    o=bpy.context.object; o.name=n; o.scale=scale; o.data.materials.append(m)
    for f in o.data.polygons: f.use_smooth=True
    return o
egg('Rider torso',(0,.21,1.34),(.24,.23,.36),gear)
egg('Helmet',(0,-.05,1.78),(.18,.21,.20),accent)
egg('Visor',(0,-.205,1.79),(.16,.075,.10),rubber)
for s in [-1,1]:
    tube('Upper arm',(s*.20,.12,1.53),(s*.30,-.21,1.35),.085,gear)
    tube('Forearm',(s*.30,-.21,1.35),(s*.37,-.52,1.17),.067,gear)
    egg('Glove',(s*.37,-.52,1.17),(.07,.08,.06),rubber)
    tube('Thigh',(s*.13,.38,1.08),(s*.25,-.10,.77),.105,denim)
    tube('Shin',(s*.25,-.10,.77),(s*.24,.24,.43),.078,denim)
    egg('Boot',(s*.24,.16,.42),(.08,.17,.075),rubber)
save('street-bike')
