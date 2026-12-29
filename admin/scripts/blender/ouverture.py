"""Scène 3D Flowin Event (Blender sans interface, moteur Cycles).
Installation : python3.13 -m venv bl && bl/bin/pip install bpy==5.3.1
Rendu : bl/bin/python admin/scripts/blender/ouverture.py <échantillons> <largeur> <hauteur> <sortie.png>
Exemple : ... ouverture.py 72 1920 1080 flowin-3d.png (brouillon : 20 960 540)."""
import bpy,math,sys,addon_utils
addon_utils.enable('cycles')
from mathutils import Vector
import os
R=os.path.abspath(os.path.join(os.path.dirname(__file__),'..','..','public'))
S=R+'/presentation-organisateur/'
bpy.ops.wm.read_factory_settings(use_empty=True); addon_utils.enable('cycles')
sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.device='CPU'; sc.cycles.samples=int(sys.argv[1]); sc.cycles.use_denoising=True
sc.render.resolution_x,sc.render.resolution_y=int(sys.argv[2]),int(sys.argv[3]); sc.view_settings.view_transform='Standard'
def lin(h):
    c=[int(h[i:i+2],16)/255 for i in (0,2,4)]; return tuple(x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4 for x in c)+(1,)
def mat(n,h,r=.35,m=0,coat=0,em=0):
    M=bpy.data.materials.new(n);M.use_nodes=True;b=M.node_tree.nodes['Principled BSDF'];b.inputs['Base Color'].default_value=lin(h);b.inputs['Roughness'].default_value=r;b.inputs['Metallic'].default_value=m;b.inputs['Coat Weight'].default_value=coat
    if em:b.inputs['Emission Color'].default_value=lin(h);b.inputs['Emission Strength'].default_value=em
    return M
def ecran(f):
    M=bpy.data.materials.new(f);M.use_nodes=True;t=M.node_tree;t.nodes.clear();i=t.nodes.new('ShaderNodeTexImage');i.image=bpy.data.images.load(S+f);e=t.nodes.new('ShaderNodeEmission');e.inputs[1].default_value=.95;o=t.nodes.new('ShaderNodeOutputMaterial');t.links.new(i.outputs[0],e.inputs[0]);t.links.new(e.outputs[0],o.inputs[0]);return M
def plaque(w,h,r,d,M,bev=.03):
    c=bpy.data.curves.new('p','CURVE');c.dimensions='2D';c.fill_mode='BOTH';c.extrude=d/2;c.bevel_depth=bev;c.bevel_resolution=4;s=c.splines.new('POLY');P=[]
    for cx,cy,a in((w/2-r,h/2-r,0),(-w/2+r,h/2-r,90),(-w/2+r,-h/2+r,180),(w/2-r,-h/2+r,270)):
        for k in range(13):
            t=math.radians(a+k*7.5);P.append((cx+r*math.cos(t),cy+r*math.sin(t)))
    s.points.add(len(P)-1)
    for q,(x,y) in zip(s.points,P):q.co=(x,y,0,1)
    s.use_cyclic_u=True;o=bpy.data.objects.new('p',c);sc.collection.objects.link(o);o.data.materials.append(M);return o
def tel(f,loc,rot):
    e=bpy.data.objects.new('tel',None);sc.collection.objects.link(e)
    a=plaque(1.62,2.8,.24,.1,mat('coque','0E1B30',.22,.7,.6));a.parent=e
    w,h,r=1.5,2.616,.17;me=bpy.data.meshes.new('e');V=[]
    for cx,cy,an in((w/2-r,h/2-r,0),(-w/2+r,h/2-r,90),(-w/2+r,-h/2+r,180),(w/2-r,-h/2+r,270)):
        for k in range(13):
            t=math.radians(an+k*7.5);V.append((cx+r*math.cos(t),cy+r*math.sin(t),.088))
    me.from_pydata(V,[],[list(range(len(V)))]);uv=me.uv_layers.new()
    for l in me.loops:
        v=V[l.vertex_index];uv.data[l.index].uv=(v[0]/w+.5,v[1]/h+.5)
    o=bpy.data.objects.new('e',me);sc.collection.objects.link(o);me.materials.append(ecran(f));o.parent=e
    e.location=loc;e.rotation_euler=[math.radians(x) for x in rot];return e
tel('accueil.webp',(2.15,-.35,1.62),(82,0,-14)); tel('carte.webp',(.75,.75,1.55),(84,0,16)); tel('quiz-ok.webp',(3.75,.7,1.55),(84,0,-30))
sol=mat('sol','2C4DB4',.28,0,.4);bpy.ops.mesh.primitive_plane_add(size=60);bpy.context.object.data.materials.append(sol)
bpy.ops.mesh.primitive_plane_add(size=60,location=(0,9,0),rotation=(math.pi/2,0,0));bpy.context.object.data.materials.append(mat('mur','24439F',.6))
F=bpy.data.fonts.load(R+'/nds/visuels-src/fonts/Manrope-var.ttf')
def txt(t,loc,s,M,ex=.09):
    c=bpy.data.curves.new('t','FONT');c.body=t;c.font=F;c.size=s;c.extrude=ex;c.bevel_depth=.012;c.offset=.012;c.space_character=1.06;o=bpy.data.objects.new('t',c);sc.collection.objects.link(o);o.data.materials.append(M);o.location=loc;o.rotation_euler=(math.pi/2,0,0);bpy.context.view_layer.update();return o
bl=mat('blanc','FFFFFF',.3,0,.5,.25);bc=mat('bleu','8DA2EC',.3,0,.5,.3);orr=mat('or','F5A100',.25,.35,.5,.12);mg=mat('mag','E0218A',.3,0,.6,.1)
a=txt('Flow',(-4.25,.2,1.75),1.0,bl);b=txt('in',(-4.25+a.dimensions.x+.13,.2,1.75),1.0,bc);txt('Event',(-4.25,.2,.78),1.0,bl)
import random;random.seed(4)
def ticket(loc,rot,M,k=1):
    o=plaque(.62*k,.34*k,.06*k,.05,M,.012);o.location=loc;o.rotation_euler=[math.radians(x) for x in rot]
for l,r,m,k in(((-1.2,-1.9,.3),(40,15,20),orr,.9),((-3.9,-1.3,.3),(20,5,-25),mg,1),((-.7,.6,3.1),(80,20,15),mg,.9),((4.6,-.7,.4),(35,-10,30),orr,1),((2.6,1.2,3.45),(75,-25,-10),orr,.9),((-2.2,1.4,3.2),(70,30,-15),bl,.7),((.3,-1.9,.12),(4,3,40),bl,1)):ticket(l,r,m,k)
for l,r,m in(((-4.9,-.6,.24),.24,orr),((-.1,-1.2,.2),.2,mg),((3.1,-1.5,.17),.17,bc),((-1.1,3.2,.75),.75,mg),((5.6,2.8,.9),.9,orr)):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r,location=l,segments=48,ring_count=24);bpy.ops.object.shade_smooth();bpy.context.object.data.materials.append(m)
def lum(loc,e,s,h,cible=(0,0,1.4)):
    d=bpy.data.lights.new('l','AREA');d.energy=e;d.size=s;d.color=lin(h)[:3];o=bpy.data.objects.new('l',d);sc.collection.objects.link(o);o.location=loc;o.rotation_euler=(Vector(cible)-Vector(loc)).to_track_quat('-Z','Y').to_euler()
lum((-4,-6,7),620,4,'FFFFFF');lum((7,-3,5),330,3,'FF9FD2');lum((-7,3,5),300,3,'9DB4FF');lum((1,6,7),380,5,'FFD08A',(1,0,1))
w=bpy.data.worlds.new('w');sc.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=lin('6F8BDD');w.node_tree.nodes['Background'].inputs[1].default_value=.45
c=bpy.data.cameras.new('c');c.lens=38;c.dof.use_dof=True;c.dof.focus_distance=9.6;c.dof.aperture_fstop=2.4;o=bpy.data.objects.new('c',c);sc.collection.objects.link(o);o.location=(.1,-10.6,2.35);o.rotation_euler=(Vector((.1,0,1.62))-o.location).to_track_quat('-Z','Y').to_euler();sc.camera=o
sc.render.filepath=os.path.abspath(sys.argv[4]);bpy.ops.render.render(write_still=True)
