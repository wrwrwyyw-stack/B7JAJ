import bpy, math, os, sys
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from create_cars import material,assign,bevel,cube,cylinder,tube,loft
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ART=os.path.join(ROOT,'art'); OUT=os.path.join(ROOT,'public','assets')
def reset():
    bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
def save(name):
    bpy.ops.object.select_all(action='DESELECT')
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ART,name+'.blend'))
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT,name+'.glb'),export_format='GLB')
def panel(name,pts,faces,mat):
    me=bpy.data.meshes.new(name);me.from_pydata(pts,[],faces);me.update()
    ob=bpy.data.objects.new(name,me);bpy.context.collection.objects.link(ob);assign(ob,mat);return ob
def car(hyper):
    reset()
    paint=material('Paint Orange' if hyper else 'Paint Muscle',(.82,.12,.012) if hyper else (.55,.018,.012),.6,.21)
    black=material('Carbon',(.018,.021,.026),.48,.41)
    glass=material('Glazing',(.025,.047,.065),.66,.13)
    alloy=material('Alloy',(.61,.65,.69),.85,.22)
    rubber=material('Rubber',(.018,.019,.021),0,.88)
    light=material('Lights',(.76,.86,.88),.25,.23,.75)
    sections=[]
    dims=[(-2.3,.72,.57),(-2.14,.89,.69),(-1.5,1.0,.85),(-.65,.93,.9),(.45,.94,.88),(1.35,1,.91),(2.05,.91,.75),(2.2,.76,.66)] if hyper else [
      (-2.3,.82,.84),(-2.18,.96,.95),(-1.4,1,.99),(-.6,.98,.99),(.45,.98,.99),(1.4,1.02,1),(2.1,.96,.89),(2.25,.8,.79)]
    for y,w,h in dims:
        sections.append((y,[(-w*.75,.28),(-w,.43),(-w,.61),(-w*.9,h),(-w*.5,h+.025),
          (w*.5,h+.025),(w*.9,h),(w,.61),(w,.43),(w*.75,.28)]))
    body=loft('Body shell',sections,paint)
    for x in [-.94,.94]:
        for y in [-1.42,1.4]:
            bpy.ops.mesh.primitive_cylinder_add(vertices=48,radius=.41,depth=.7,location=(x,y,.38),rotation=(0,math.pi/2,0))
            cutter=bpy.context.object;bpy.context.view_layer.objects.active=body
            mod=body.modifiers.new('Wheel opening','BOOLEAN');mod.object=cutter
            bpy.ops.object.modifier_apply(modifier=mod.name);bpy.data.objects.remove(cutter,do_unlink=True)
    bevel(body,.04)
    if hyper:
        cabin=[(-.9,[(-.68,.91),(-.55,1.10),(-.32,1.34),(.32,1.34),(.55,1.10),(.68,.91)]),
          (-.22,[(-.71,.91),(-.57,1.32),(-.35,1.44),(.35,1.44),(.57,1.32),(.71,.91)]),
          (.58,[(-.71,.91),(-.56,1.3),(-.34,1.43),(.34,1.43),(.56,1.3),(.71,.91)]),
          (1.28,[(-.73,.93),(-.58,1.05),(-.33,1.16),(.33,1.16),(.58,1.05),(.73,.93)])]
    else:
        cabin=[(-.62,[(-.77,1),(-.68,1.2),(-.4,1.42),(.4,1.42),(.68,1.2),(.77,1)]),
          (-.18,[(-.79,1),(-.68,1.4),(-.43,1.55),(.43,1.55),(.68,1.4),(.79,1)]),
          (.68,[(-.79,1),(-.68,1.4),(-.43,1.55),(.43,1.55),(.68,1.4),(.79,1)]),
          (1.55,[(-.78,1),(-.65,1.14),(-.41,1.22),(.41,1.22),(.65,1.14),(.78,1)])]
    cab=loft('Cabin glazing',cabin,glass);bevel(cab,.025)
    cube('Roof',(0,.2,1.445 if hyper else 1.55),(.74,.75 if hyper else .91,.06),paint)
    for s in [-1,1]:
        tube('Window pillar',(s*.76,.55,.98 if not hyper else .92),(s*.48,.58,1.52 if not hyper else 1.42),.035,paint)
        cube('Mirror',(s*1.0,-.48,1.10 if not hyper else 1.02),(.23,.27,.12),paint)
        cube('Side sill',(s*.96,0,.36),(.13,2.1,.12),black if hyper else paint)
        if hyper:
            panel('Side intake',[(s*1.005,.3,.55),(s*1.005,1.1,.56),(s*.99,.88,.87),(s*.96,.45,.81)],[(0,1,2,3),(3,2,1,0)],black)
            panel('Headlamp',[(s*.49,-2.16,.70),(s*.83,-2.1,.74),(s*.94,-1.5,.88),(s*.68,-1.7,.86)],[(0,1,2,3),(3,2,1,0)],light)
            cube('Wing support',(s*.57,1.75,1.01),(.12,.24,.43),black)
        else:
            for x in [.57,.78]:
                cylinder('Round lamp',(s*x,-2.24,.77),.125,.13,alloy,(0,1,0))
                cylinder('Lens',(s*x,-2.315,.77),.095,.035,light,(0,1,0))
            cube('Hood scoop',(s*.19,-1.31,1.025),(.22,.66,.10),paint)
    cube('Front intake',(0,-2.27,.49),(1.33,.14,.25),black,.05)
    if hyper: cube('Rear wing',(0,1.82,1.24),(2.18,.42,.12),black)
    for s in [-1,1]:
      for y in [-1.42,1.4]:
        x=s*.94
        bpy.ops.object.empty_add(type='PLAIN_AXES',location=(x,y,.38));p=bpy.context.object
        p.name=('Wheel_L' if s<0 else 'Wheel_R')+('_F' if y<0 else '_R')
        parts=[cylinder('Tire',(x,y,.38),.37,.24,rubber,(1,0,0),40),
          cylinder('Rim',(x+s*.13,y,.38),.255,.04,alloy,(1,0,0)),
          cylinder('Hub',(x+s*.155,y,.38),.20,.04,black,(1,0,0))]
        for j in range(5):
            a=j*math.tau/5
            parts.append(tube('Spoke',(x+s*.18,y+math.cos(a)*.05,.38+math.sin(a)*.05),
              (x+s*.18,y+math.cos(a+.2)*.23,.38+math.sin(a+.2)*.23),.028,alloy))
        bpy.context.view_layer.update()
        for o in parts:
            world=o.matrix_world.copy();o.parent=p;o.matrix_world=world
    save('hyper-sport' if hyper else 'muscle-coupe')
car(True);car(False)
reset()
body=material('Utility enamel',(.20,.24,.18),.43,.53)
dark=material('Track rubber',(.045,.047,.044),.15,.85)
steel=material('Steel wheels',(.21,.23,.19),.6,.52)
glass=material('Cab glazing',(.04,.075,.08),.5,.22)
cube('Utility hull',(0,0,1.05),(2.1,4.2,.85),body,.22)
cube('Cabin',(0,-.72,1.82),(1.7,1.7,.85),body,.18)
cube('Cab windows',(0,-1.52,1.97),(1.48,.08,.43),glass)
cube('Cargo enclosure',(0,1.0,1.78),(1.7,1.7,.65),body,.12)
for s in [-1,1]:
    cube('Track belt',(s*1.1,0,.55),(.48,4.4,.72),dark,.3)
    for y in [-1.7,-1.0,-.3,.4,1.1,1.8]:
        cylinder('Road wheel',(s*1.36,y,.55),.29,.10,steel,(1,0,0),24)
    for y in range(-10,11):
        cube('Tread',(s*1.12,y*.2,.19),(.52,.12,.10),steel,.025)
save('tracked-utility')
