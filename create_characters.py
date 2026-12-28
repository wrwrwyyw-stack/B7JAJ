import bpy, math, os
from mathutils import Vector
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ART=os.path.join(ROOT,'art');OUT=os.path.join(ROOT,'public','assets')
def mat(name,c,r=.75,metal=0):
    m=bpy.data.materials.new(name);m.use_nodes=True;p=m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value=(*c,1);p.inputs['Roughness'].default_value=r;p.inputs['Metallic'].default_value=metal
    return m
def parent_world(o,p):
    bpy.context.view_layer.update();w=o.matrix_world.copy();o.parent=p;o.matrix_world=w
def pivot(name,loc,parent=None):
    o=bpy.data.objects.new(name,None);bpy.context.collection.objects.link(o);o.location=loc
    if parent:parent_world(o,parent)
    return o
def oval(name,loc,scale,m,parent=None):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=18,ring_count=12,location=loc)
    o=bpy.context.object;o.name=name;o.scale=scale;o.data.materials.append(m)
    for f in o.data.polygons:f.use_smooth=True
    if parent:parent_world(o,parent)
    return o
def loft(name,rings,m,parent=None):
    v=[];f=[];n=20
    for z,xr,yr,cy in rings:
        for i in range(n):
            a=math.tau*i/n;v.append((math.cos(a)*xr,cy+math.sin(a)*yr,z))
    for j in range(len(rings)-1):
        for i in range(n):
            a=j*n+i;b=j*n+(i+1)%n;f.append((a,b,b+n,a+n))
    f.extend([tuple(range(n-1,-1,-1)),tuple(range((len(rings)-1)*n,len(rings)*n))])
    me=bpy.data.meshes.new(name);me.from_pydata(v,[],f);me.update()
    o=bpy.data.objects.new(name,me);bpy.context.collection.objects.link(o);o.data.materials.append(m)
    for p in me.polygons:p.use_smooth=True
    if parent:parent_world(o,parent)
    return o
def stroke(name,pts,r,m,parent):
    cu=bpy.data.curves.new(name,'CURVE');cu.dimensions='3D';cu.bevel_depth=r;cu.bevel_resolution=2;cu.resolution_u=10
    sp=cu.splines.new('BEZIER');sp.bezier_points.add(len(pts)-1)
    for b,co in zip(sp.bezier_points,pts):b.co=co;b.handle_left_type='AUTO';b.handle_right_type='AUTO'
    o=bpy.data.objects.new(name,cu);bpy.context.collection.objects.link(o);o.data.materials.append(m)
    bpy.context.view_layer.update()
    dg=bpy.context.evaluated_depsgraph_get();me=bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    bpy.data.objects.remove(o,do_unlink=True)
    o=bpy.data.objects.new(name,me);bpy.context.collection.objects.link(o);parent_world(o,parent)
def create(female,street=False):
    bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
    skin=mat('Skin',(.48,.25,.15) if female else (.66,.39,.27),.78)
    hair=mat('Hair',(.028,.018,.014) if female else (.105,.063,.036),.83)
    hair2=mat('Hair highlights',(.055,.033,.023) if female else (.16,.095,.052),.85)
    cloth=mat('Top',((.13,.065,.22) if female else (.18,.21,.12)) if street else ((.032,.036,.043) if female else (.67,.66,.60)),.94)
    trim=mat('Jacket trim',(.065,.070,.079),.91)
    pants=mat('Denim',(.055,.072,.095),.94)
    apron=mat('Apron',(.026,.023,.019),.92)
    shoe=mat('Shoes',(.06,.045,.032),.82)
    gold=mat('Jewelry',(.66,.44,.17),.3,.7)
    eye=mat('Eyes',(.032,.044,.042),.3)
    white=mat('Eye whites',(.76,.70,.63),.55)
    root=pivot('Rig',(0,0,0));torso=pivot('Torso',(0,0,.9),root)
    w=.205 if female else .265
    loft('Torso form',[(.83,.18,.115,0),(.94,.17,.11,0),(1.10,.15 if female else .19,.12,0),
      (1.31,w*.94,.14,0),(1.43,w,.125,0),(1.48,w*.55,.09,0)],cloth,torso)
    oval('Neck',(0,0,1.49),(.071,.073,.12),skin,torso)
    loft('Face',[(1.53,.055,.075,-.025),(1.57,.085,.095,-.025),(1.65,.108,.113,-.02),
      (1.73,.114,.12,-.012),(1.81,.10,.11,0),(1.85,.055,.065,0)],skin,torso)
    oval('Nose',(0,-.135,1.66),(.026,.038,.043),skin,torso)
    stroke('Mouth',[(-.038,-.121,1.605),(0,-.131,1.6),(.038,-.121,1.605)],.009,hair2,torso)
    for s in [-1,1]:
        oval('Ear',(s*.11,0,1.66),(.026,.041,.055),skin,torso)
        oval('Eye white',(s*.049,-.123,1.697),(.037,.013,.018),white,torso)
        oval('Iris',(s*.049,-.135,1.698),(.014,.009,.017),eye,torso)
        stroke('Brow',[(s*.018,-.127,1.732),(s*.054,-.126,1.741),(s*.083,-.111,1.733)],.012,hair,torso)
        if female:
            bpy.ops.mesh.primitive_torus_add(major_radius=.058,minor_radius=.009,major_segments=24,minor_segments=8,
              location=(s*.13,-.01,1.59),rotation=(math.pi/2,0,0))
            o=bpy.context.object;o.name='Hoop earring';o.data.materials.append(gold);parent_world(o,torso)
    oval('Hair cap',(0,.015,1.79),(.125,.135,.10),hair,torso)
    for i in range(12):
        a=i*math.tau/12
        oval('Hair lock',(math.cos(a)*.105,math.sin(a)*.115+.015,1.78+math.sin(a)*.035),
          (.038,.042,.085),hair2 if i%4==0 else hair,torso)
    if female:
        # A lowered hood, stitched zip and front pockets on the street jacket.
        oval('Folded hood',(0,.105,1.46),(.16,.12,.115),cloth,torso)
        oval('Hood lining',(0,.115,1.50),(.12,.095,.064),trim,torso)
        oval('Neck gaiter',(0,0,1.50),(.085,.085,.052),trim,torso)
        stroke('Jacket zip',[(0,-.118,.95),(0,-.137,1.18),(0,-.143,1.34),(0,-.087,1.47)],.009,trim,torso)
        oval('Zip pull',(0,-.143,1.34),(.014,.012,.022),gold,torso)
        for s in [-1,1]:
            stroke('Hood drawstring',[(s*.065,-.078,1.48),(s*.074,-.141,1.35),(s*.071,-.145,1.24)],.006,trim,torso)
            stroke('Pocket seam',[(s*.04,-.12,1.05),(s*.10,-.118,1.10),(s*.15,-.088,1.14)],.008,trim,torso)
        oval('Ponytail tie',(0,.14,1.82),(.09,.09,.08),gold,torso)
        for i in range(5):
            oval('Ponytail',(math.sin(i*1.4)*.035,.17+i*.018,1.80-i*.055),(.105-i*.009,.10-i*.008,.12),hair,torso)
        stroke('Necklace',[(-.10,-.06,1.46),(0,-.145,1.37),(.10,-.06,1.46)],.008,gold,torso)
    elif street:
        oval('Beard',(0,-.061,1.586),(.083,.077,.065),hair,torso)
        stroke('Jacket zip',[(0,-.118,.95),(0,-.14,1.22),(0,-.13,1.40)],.012,gold,torso)
        for s in [-1,1]:
            stroke('Lapel',[(s*.02,-.13,1.30),(s*.10,-.12,1.44),(s*.15,-.06,1.46)],.033,cloth,torso)
            stroke('Pocket seam',[(s*.09,-.12,1.04),(s*.17,-.09,1.13)],.012,trim,torso)
        stroke('Chain',[(-.10,-.06,1.47),(0,-.14,1.38),(.10,-.06,1.47)],.008,gold,torso)
    else:
        oval('Beard',(0,-.061,1.586),(.083,.077,.065),hair,torso)
        oval('Cap',(0,.012,1.84),(.13,.14,.08),apron,torso)
        oval('Backwards brim',(0,.16,1.81),(.12,.15,.025),apron,torso)
        # Apron front, shoulder straps and waist tie.
        oval('Apron panel',(0,-.126,1.14),(.17,.036,.30),apron,torso)
        for s in [-1,1]:
            stroke('Apron strap',[(s*.12,-.12,1.27),(s*.13,-.08,1.46),(s*.12,.06,1.46)],.024,apron,torso)
    if street:
        lens=mat('Sunglass lenses',(.022,.029,.034),.19,.25)
        for s in [-1,1]:
            oval('Sunglass lens',(s*.052,-.14,1.707),(.046,.016,.030),lens,torso)
            stroke('Glasses arm',[(s*.089,-.14,1.71),(s*.119,-.04,1.71),(s*.12,.01,1.69)],.008,apron,torso)
        stroke('Glasses bridge',[(-.015,-.15,1.708),(0,-.155,1.715),(.015,-.15,1.708)],.008,apron,torso)
    for s in [-1,1]:
        side='L' if s<0 else 'R'
        hip=pivot('Hip_'+side,(s*.095,0,.9),root)
        oval('Thigh',(s*.095,0,.69),(.092,.105,.25),pants,hip)
        knee=pivot('Knee_'+side,(s*.095,0,.46),hip)
        oval('Shin',(s*.095,0,.265),(.071,.081,.23),pants,knee)
        ankle=pivot('Ankle_'+side,(s*.095,0,.085),knee)
        oval('Shoe',(s*.095,-.06,.075),(.079,.16,.07),shoe,ankle)
        shoulder=pivot('Shoulder_'+side,(s*w*.90,0,1.40),torso)
        oval('Upper sleeve',(s*w,0,1.28),(.088,.095,.19),cloth,shoulder)
        elbow=pivot('Elbow_'+side,(s*w,0,1.12),shoulder)
        oval('Forearm',(s*w,0,1.0),(.067,.076,.15),cloth if female else skin,elbow)
        oval('Hand',(s*w,-.01,.87),(.054,.05,.09),skin,elbow)
    bpy.ops.object.select_all(action='DESELECT')
    name=('character-companion' if female else 'character-player')+('-street' if street else '')
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ART,name+'.blend'))
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT,name+'.glb'),export_format='GLB')
create(False);create(True);create(False,True);create(True,True)
