import bpy, math, os
from mathutils import Vector
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ART=os.path.join(ROOT,'art'); OUT=os.path.join(ROOT,'public','assets')
def material(n,c,r=.7):
    m=bpy.data.materials.new(n);m.use_nodes=True;p=m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value=(*c,1);p.inputs['Roughness'].default_value=r;return m
def oval(n,loc,scale,mat):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=16,ring_count=10,location=loc)
    o=bpy.context.object;o.name=n;o.scale=scale;o.data.materials.append(mat)
    for p in o.data.polygons:p.use_smooth=True
    return o
def rod(n,a,b,r1,r2,mat):
    a,b=Vector(a),Vector(b);d=b-a
    bpy.ops.mesh.primitive_cone_add(vertices=10,radius1=r1,radius2=r2,depth=d.length,location=(a+b)/2)
    o=bpy.context.object;o.name=n;o.rotation_euler=d.to_track_quat('Z','Y').to_euler();o.data.materials.append(mat);return o
def create(kind):
    bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
    body=material('Body plumage',(.28,.29,.28) if kind=='crow' else (.48,.51,.52) if kind=='pigeon' else (.78,.80,.77))
    dark=material('Flight feathers',(.026,.033,.039) if kind=='crow' else (.17,.21,.25),.65)
    head=material('Head plumage',(.019,.025,.03) if kind=='crow' else (.09,.16,.18),.56)
    beak=material('Beak and feet',(.036,.040,.042) if kind=='crow' else (.39,.24,.12))
    eye=material('Eyes',(.009,.01,.012),.15)
    oval('Body',(0,0,.37),(.16,.28,.17),body)
    oval('Neck',(0,-.18,.45),(.13,.15,.14),head)
    oval('Head',(0,-.25,.51),(.125,.14,.13),head)
    rod('Beak',(0,-.34,.51),(0,-.51,.48),.075,.012,beak)
    for s in [-1,1]:
        oval('Eye',(s*.11,-.30,.54),(.026,.026,.027),eye)
        rod('Leg',(s*.075,.01,.27),(s*.075,-.015,.055),.022,.015,beak)
        for t in [-1,0,1]:
            rod('Toe',(s*.075,-.015,.055),(s*.075+t*.045,-.105,.018),.012,.006,beak)
    for j in range(-2,3):
        o=oval('Tail feather',(j*.043,.30,.34),(.047,.23,.025),dark);o.rotation_euler.z=-j*.08
    for s in [-1,1]:
        bpy.ops.object.empty_add(type='PLAIN_AXES',location=(s*.10,0,.42))
        pivot=bpy.context.object;pivot.name='Wing_R' if s>0 else 'Wing_L'
        feathers=[]
        o=oval('Wing coverts',(s*.28,.035,.43),(.27,.15,.075),dark);feathers.append(o)
        for j in range(6):
            o=oval('Primary feather',(s*(.36+j*.035),.02+j*.045,.42-j*.004),(.22-j*.018,.046,.025),dark)
            o.rotation_euler.z=s*(.20+j*.13);feathers.append(o)
        bpy.context.view_layer.update()
        for o in feathers:
            world=o.matrix_world.copy();o.parent=pivot;o.matrix_world=world
    bpy.ops.object.select_all(action='DESELECT')
    name='bird-'+kind
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ART,name+'.blend'))
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT,name+'.glb'),export_format='GLB')
for kind in ['crow','pigeon','gull']:create(kind)
