import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

let dragonAsset:Promise<THREE.Group>|undefined;

// A continuous body and neck, articulated wings, legs and a tapering tail.
export function createDragon(tint=0x263f54) {
  const root=new THREE.Group();
  const hide=new THREE.MeshStandardMaterial({color:tint,roughness:0.72,side:THREE.DoubleSide});
  const ridge=new THREE.MeshStandardMaterial({color:0x527b85,roughness:0.78});
  const membrane=new THREE.MeshStandardMaterial({color:0x527789,roughness:0.85,side:THREE.DoubleSide});
  const horn=new THREE.MeshStandardMaterial({color:0xb9ac84,roughness:0.68});
  const belly=new THREE.MeshStandardMaterial({color:0x899b9e,roughness:0.8});
  const eye=new THREE.MeshStandardMaterial({color:0xffc352,emissive:0x8c450b,emissiveIntensity:0.6});
  function add(p:THREE.Group,g:THREE.BufferGeometry,m:THREE.Material,x=0,y=0,z=0) {
    const o=new THREE.Mesh(g,m); o.position.set(x,y,z); o.castShadow=true; p.add(o); return o;
  }
  function oval(p:THREE.Group,m:THREE.Material,x:number,y:number,z:number,a:number,b:number,c:number) {
    const o=add(p,new THREE.SphereGeometry(1,18,12),m,x,y,z); o.scale.set(a,b,c); return o;
  }
  function taper(p:THREE.Group,m:THREE.Material,pts:number[][],radii:number[],flat=1) {
    const curve=new THREE.CatmullRomCurve3(pts.map(([x,y,z])=>new THREE.Vector3(x,y,z)));
    const n=24, sides=10, frames=curve.computeFrenetFrames(n,false), v:number[]=[], ix:number[]=[];
    for(let i=0;i<=n;i++) {
      const t=i/n, q=curve.getPointAt(t), u=t*(radii.length-1), k=Math.min(radii.length-2,Math.floor(u));
      const r=THREE.MathUtils.lerp(radii[k],radii[k+1],u-k);
      for(let j=0;j<sides;j++) {
        const a=j/sides*Math.PI*2;
        const vtx=q.clone().addScaledVector(frames.normals[i],Math.cos(a)*r)
          .addScaledVector(frames.binormals[i],Math.sin(a)*r*flat);
        v.push(vtx.x,vtx.y,vtx.z);
      }
    }
    for(let i=0;i<n;i++) for(let j=0;j<sides;j++) {
      const a=i*sides+j,b=i*sides+(j+1)%sides,c=(i+1)*sides+j,d=(i+1)*sides+(j+1)%sides;
      ix.push(a,b,c,b,d,c);
    }
    const g=new THREE.BufferGeometry(); g.setIndex(ix); g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));
    g.computeVertexNormals(); return add(p,g,m);
  }
  // Elliptical sections give the shoulders, chest and neck one continuous silhouette.
  const sections=[[-5,0,0.5,0.55],[-3.8,0,1.25,1.15],[-1.8,0.05,1.65,1.4],
    [0.5,0.12,1.7,1.5],[2.6,0.28,1.4,1.35],[4.2,0.7,0.98,1.03],
    [5.6,1.3,0.76,0.82],[6.9,1.85,0.66,0.68],[7.6,1.95,0.57,0.53]];
  const verts:number[]=[],idx:number[]=[],n=20;
  for(const [z,y,w,h] of sections) for(let j=0;j<n;j++) {
    const a=j/n*Math.PI*2; verts.push(Math.cos(a)*w,y+Math.sin(a)*h,z);
  }
  for(let i=0;i<sections.length-1;i++) for(let j=0;j<n;j++) {
    const a=i*n+j,b=i*n+(j+1)%n,c=(i+1)*n+j,d=(i+1)*n+(j+1)%n;
    idx.push(a,b,c,b,d,c);
  }
  const body=new THREE.BufferGeometry(); body.setIndex(idx);
  body.setAttribute('position',new THREE.Float32BufferAttribute(verts,3)); body.computeVertexNormals(); add(root,body,hide);
  oval(root,belly,0,-0.95,0.1,1.05,0.45,2.7);
  const head=new THREE.Group(); head.position.set(0,1.95,7.1); root.add(head);
  oval(head,hide,0,0,0.35,0.83,0.73,1.10);
  oval(head,hide,0,-0.10,1.13,0.67,0.46,0.93);
  const jaw=new THREE.Group(); jaw.position.set(0,-0.4,0.5); head.add(jaw);
  oval(jaw,belly,0,-0.08,0.64,0.57,0.24,0.98);
  for(const s of [-1,1]) {
    oval(head,eye,s*0.70,0.18,0.66,0.16,0.21,0.23);
    oval(head,new THREE.MeshStandardMaterial({color:0x17242b}),s*0.83,0.19,0.69,0.038,0.14,0.075);
    oval(head,hide,s*0.67,0.40,0.60,0.24,0.14,0.49);
    oval(head,ridge,s*0.32,0.06,1.79,0.15,0.095,0.14);
    taper(head,horn,[[s*0.51,0.40,0.03],[s*0.83,0.78,-0.55],[s*1.02,1.02,-1.14]],[0.23,0.16,0.01]);
    for(let j=0;j<3;j++) {
      const tooth=add(head,new THREE.ConeGeometry(0.075,0.22,8),horn,s*(0.49-j*0.035),-0.38,0.8+j*0.38);
      tooth.rotation.z=Math.PI;
    }
  }
  const tail=new THREE.Group(); tail.position.z=-4.3; root.add(tail);
  taper(tail,hide,[[0,0,0],[0,-0.15,-3.2],[0.8,-0.4,-6.4],[1.4,0,-9.5],[2.2,0.6,-12]],
    [0.85,0.65,0.43,0.24,0.025]);
  for(let z=-4;z<6.5;z+=0.9) {
    const y=z>3 ? 1.55+(z-3)*0.18 : 1.35;
    const spine=add(root,new THREE.ConeGeometry(0.23,0.76,6),ridge,0,y+0.17,z);
    spine.rotation.x=-0.22;
  }
  for(let z=-2;z>=-10;z-=1.4) {
    const spine=add(tail,new THREE.ConeGeometry(0.18,0.56,6),ridge,-z*0.12,0.62+z*0.035,z);
    spine.rotation.x=-0.3;
  }
  const legs:THREE.Group[]=[];
  for(const s of [-1,1]) for(const z of [-2.7,1.8]) {
    const leg=new THREE.Group(); leg.position.set(s*1.14,-0.38,z); root.add(leg); legs.push(leg);
    oval(leg,hide,s*0.12,-0.45,0,0.60,0.88,0.71);
    taper(leg,hide,[[s*0.12,-0.5,0],[s*0.18,-1.18,-0.34],[s*0.14,-1.85,0.08]],[0.46,0.37,0.24]);
    oval(leg,hide,s*0.14,-1.9,0.23,0.38,0.23,0.59);
    for(let j=-1;j<=1;j++) {
      const claw=add(leg,new THREE.ConeGeometry(0.11,0.40,7),horn,s*0.14+j*0.19,-1.91,0.69);
      claw.rotation.x=Math.PI/2;
    }
  }
  const wings:THREE.Group[]=[];
  for(const s of [-1,1]) {
    const wing=new THREE.Group(); wing.position.set(s*0.92,0.72,0.2); root.add(wing); wings.push(wing);
    const v:number[]=[],ix:number[]=[],nu=28,nv=8;
    for(let i=0;i<=nu;i++) for(let j=0;j<=nv;j++) {
      const u=i/nu,t=j/nv;
      const lead=1.55+Math.sin(u*Math.PI)*1.5-u*u*4.8;
      const width=(6.2*(1-u)+0.08)*(0.88+0.12*Math.cos(u*Math.PI*8));
      v.push(s*u*14.8,Math.sin(u*Math.PI)*1.4+Math.sin(t*Math.PI)*(1-u)*0.40,lead-t*width);
    }
    for(let i=0;i<nu;i++) for(let j=0;j<nv;j++) {
      const a=i*(nv+1)+j,b=a+nv+1; ix.push(a,b,a+1,b,b+1,a+1);
    }
    const g=new THREE.BufferGeometry(); g.setIndex(ix); g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));
    g.computeVertexNormals(); add(wing,g,membrane);
    taper(wing,hide,[[0,0,1.55],[s*4,1.25,2.6],[s*9,1.2,0.7],[s*14.8,0,-3.25]],[0.39,0.32,0.19,0.035]);
    for(const u of [0.24,0.48,0.72]) {
      const x=s*u*14.8, y=Math.sin(u*Math.PI)*1.4;
      taper(wing,ridge,[[0,0,1.55],[x*0.65,y,0.1],[x,y*0.8,1.55+Math.sin(u*Math.PI)*1.5-u*u*4.8-6.2*(1-u)]],
        [0.16,0.11,0.022]);
    }
  }
  // Overlapping scales follow the flanks, using one instanced draw.
  const scales=new THREE.InstancedMesh(new THREE.SphereGeometry(1,7,5),ridge,120);
  const dummy=new THREE.Object3D(); let k=0;
  for(const s of [-1,1]) for(let row=0;row<3;row++) for(let j=0;j<20;j++) {
    const z=-3.8+j*0.39, a=0.22+row*0.35;
    dummy.position.set(s*(1.52*Math.cos(a)),0.12+1.39*Math.sin(a),z);
    dummy.rotation.set(0,0,s*a); dummy.scale.set(0.10,0.13,0.23); dummy.updateMatrix();
    scales.setMatrixAt(k++,dummy.matrix);
  }
  root.add(scales);
  const fire=new THREE.Group(); fire.position.set(0,-0.35,2.0); head.add(fire);
  const fireMat=new THREE.MeshBasicMaterial({color:0xff7c19,transparent:true,opacity:0.65,depthWrite:false,blending:THREE.AdditiveBlending});
  const coreMat=new THREE.MeshBasicMaterial({color:0xffdd66,transparent:true,opacity:0.85,depthWrite:false,blending:THREE.AdditiveBlending});
  for(let i=0;i<9;i++) {
    const r=0.23+Math.sin(i/9*Math.PI)*0.8;
    const f=oval(fire,fireMat,Math.sin(i*2)*0.16,Math.cos(i*2)*0.14,i*0.85,r,r,1.25);
    f.castShadow=false;
    const c=oval(fire,coreMat,0,0,i*0.85,r*0.48,r*0.48,0.87); c.castShadow=false;
  }
  const light=new THREE.PointLight(0xff771f,0,20,2); light.position.z=3; fire.add(light);
  const joints=new Map<string,THREE.Object3D>();
  let imported=false;
  dragonAsset??=new GLTFLoader().loadAsync('/assets/dragon.glb').then(g=>g.scene);
  void dragonAsset.then(asset=>{
    const model=asset.clone(true), materials=new Map<THREE.Material,THREE.Material>();
    model.traverse(o=>{
      joints.set(o.name,o);
      if(o instanceof THREE.Mesh) {
        o.castShadow=true;
        const original=o.material as THREE.MeshStandardMaterial;
        let m=materials.get(original) as THREE.MeshStandardMaterial|undefined;
        if(!m) {
          m=original.clone();
          if(original.name==='Hide') m.color.setHex(tint);
          if(original.name==='Membrane') m.color.setHex(tint).lerp(new THREE.Color(0x91aa9d),0.38);
          materials.set(original,m);
        }
        o.material=m;
      }
    });
    const importedHead=joints.get('Head');
    if(!importedHead) return;
    for(const child of root.children) child.visible=false;
    importedHead.add(fire); root.add(model); imported=true;
  }).catch(()=>{});
  return {root, update(time:number,perched:boolean,breath:number) {
    const flap=Math.sin(time*1.65)*0.42;
    wings.forEach((w,i)=>{
      const s=i===0 ? -1 : 1;
      w.rotation.z=perched ? s*0.14 : s*flap;
      w.rotation.y=perched ? s*1.12 : 0;
    });
    tail.rotation.y=Math.sin(time*1.4)*0.13;
    head.rotation.y=Math.sin(time*0.7)*0.10;
    jaw.rotation.x=breath*0.24;
    legs.forEach((l,i)=>{l.rotation.x=perched ? 0 : Math.sin(time*1.65+i)*0.10;});
    if(imported) {
      joints.get('Wing_L')?.rotation.copy(wings[0].rotation);
      joints.get('Wing_R')?.rotation.copy(wings[1].rotation);
      joints.get('Tail')?.rotation.copy(tail.rotation);
      joints.get('Head')?.rotation.copy(head.rotation);
      joints.get('Jaw')?.rotation.copy(jaw.rotation);
      legs.forEach((leg,i)=>joints.get('Leg_'+i)?.rotation.copy(leg.rotation));
    }
    fire.visible=breath>0.035; fire.scale.set(0.65+breath*0.35,0.65+breath*0.35,Math.max(0.01,breath));
    light.intensity=breath*30;
  }};
}
