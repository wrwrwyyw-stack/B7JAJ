import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { FootState } from './character';

// A jointed figure built from tapered anatomical profiles.
type Ring = [y:number, width:number, depth:number, z?:number];
export function createCharacter(kind:'player'|'companion'='player') {
  const root=new THREE.Group(), torso=new THREE.Group();
  root.add(torso);
  const cloth=new THREE.MeshStandardMaterial({color:0x326a75,roughness:0.91});
  const seam=new THREE.MeshStandardMaterial({color:0x214851,roughness:0.92});
  const trousers=new THREE.MeshStandardMaterial({color:0x303d51,roughness:0.94});
  const skin=new THREE.MeshStandardMaterial({color:0xb98161,roughness:0.78});
  const hair=new THREE.MeshStandardMaterial({color:0x28201c,roughness:0.97});
  const hairHi=new THREE.MeshStandardMaterial({color:0x3b2a22,roughness:0.95});
  const shoe=new THREE.MeshStandardMaterial({color:0xd1c4ac,roughness:0.88});
  const rubber=new THREE.MeshStandardMaterial({color:0x3b4047,roughness:0.95});
  const bag=new THREE.MeshStandardMaterial({color:0x795b43,roughness:0.9});
  const metal=new THREE.MeshStandardMaterial({color:0xb6a37a,roughness:0.5,metalness:0.25});
  const lip=new THREE.MeshStandardMaterial({color:0x825044,roughness:0.9});
  function mesh(parent:THREE.Group,g:THREE.BufferGeometry,m:THREE.Material) {
    const o=new THREE.Mesh(g,m); o.castShadow=true; o.receiveShadow=true; parent.add(o); return o;
  }
  function oval(p:THREE.Group,m:THREE.Material,x:number,y:number,z:number,a:number,b:number,c:number) {
    const o=mesh(p,new THREE.SphereGeometry(1,16,12),m);
    o.position.set(x,y,z); o.scale.set(a,b,c); return o;
  }
  function loft(p:THREE.Group,m:THREE.Material,rings:Ring[]) {
    const v:number[]=[], ix:number[]=[], n=20;
    for(const [y,w,d,z=0] of rings) for(let j=0;j<n;j++) {
      const a=j/n*Math.PI*2; v.push(Math.cos(a)*w,y,z+Math.sin(a)*d);
    }
    for(let i=0;i<rings.length-1;i++) for(let j=0;j<n;j++) {
      const a=i*n+j,b=i*n+(j+1)%n,c=(i+1)*n+j,d=(i+1)*n+(j+1)%n;
      ix.push(a,c,d,a,d,b);
    }
    const g=new THREE.BufferGeometry(); g.setIndex(ix);
    g.setAttribute('position',new THREE.Float32BufferAttribute(v,3)); g.computeVertexNormals();
    return mesh(p,g,m);
  }
  function line(p:THREE.Group,m:THREE.Material,points:number[][],r:number) {
    const curve=new THREE.CatmullRomCurve3(points.map(([x,y,z])=>new THREE.Vector3(x,y,z)));
    return mesh(p,new THREE.TubeGeometry(curve,16,r,7,false),m);
  }
  loft(torso,trousers,[[-0.15,0.13,0.095],[-0.08,0.19,0.12],[0.05,0.18,0.115]]);
  loft(torso,cloth,[[0.0,0.185,0.12],[0.10,0.17,0.115],[0.26,0.19,0.13],
    [0.39,0.218,0.135],[0.46,0.224,0.12],[0.51,0.15,0.095],[0.54,0.085,0.075]]);
  oval(torso,skin,0,0.55,0,0.073,0.12,0.073);
  loft(torso,skin,[[0.60,0.06,0.075,0.015],[0.63,0.088,0.105,0.025],
    [0.69,0.106,0.119,0.012],[0.77,0.111,0.122,0.004],[0.84,0.096,0.105,-0.004],[0.88,0.025,0.03,-0.01]]);
  oval(torso,skin,0,0.714,0.127,0.029,0.04,0.033);
  oval(torso,lip,0,0.658,0.115,0.039,0.009,0.012);
  for(const s of [-1,1]) {
    oval(torso,skin,s*0.107,0.715,-0.009,0.027,0.047,0.03);
    oval(torso,shoe,s*0.044,0.739,0.111,0.029,0.013,0.014);
    oval(torso,hair,s*0.044,0.739,0.121,0.012,0.012,0.008);
    line(torso,hair,[[s*0.02,0.765,0.12],[s*0.046,0.772,0.114],[s*0.07,0.765,0.1]],0.009);
  }
  // A shaped scalp with an uneven hairline and swept locks.
  loft(torso,hair,[[0.742,0.113,0.115,-0.025],[0.79,0.119,0.132,-0.019],
    [0.845,0.105,0.113,-0.018],[0.878,0.073,0.079,-0.014],[0.895,0.012,0.015,-0.01]]);
  for(let j=0;j<11;j++) {
    const a=j/11*Math.PI*2;
    line(torso,hairHi,[
      [Math.cos(a)*0.10,0.81,Math.sin(a)*0.10-0.018],
      [Math.cos(a+0.32)*0.086,0.857,Math.sin(a+0.32)*0.09-0.016],
      [Math.cos(a+0.7)*0.035,0.888,Math.sin(a+0.7)*0.038-0.01]
    ],0.006);
  }
  line(torso,seam,[[0,0.04,0.12],[0,0.25,0.137],[0,0.43,0.127],[0,0.52,0.083]],0.012);
  oval(torso,metal,0,0.46,0.12,0.014,0.024,0.012);
  // Backpack sits behind the jacket; straps follow the shoulders.
  oval(torso,bag,0,0.255,-0.139,0.157,0.223,0.086);
  oval(torso,seam,0,0.19,-0.208,0.119,0.115,0.052);
  for(const s of [-1,1]) {
    line(torso,bag,[[s*0.13,0.08,-0.13],[s*0.155,0.36,-0.15],
      [s*0.16,0.49,-0.05],[s*0.15,0.45,0.102],[s*0.13,0.13,0.12]],0.024);
  }
  const legs:{hip:THREE.Group;knee:THREE.Group;ankle:THREE.Group}[]=[];
  const arms:{shoulder:THREE.Group;elbow:THREE.Group}[]=[];
  for(const s of [-1,1]) {
    const hip=new THREE.Group(); root.add(hip);
    loft(hip,trousers,[[-0.43,0.073,0.079],[-0.35,0.083,0.09],[-0.15,0.096,0.108],[0,0.091,0.103],[0.055,0.067,0.078]]);
    const knee=new THREE.Group(); knee.position.y=-0.43; hip.add(knee);
    oval(knee,trousers,0,0,0,0.074,0.078,0.082);
    loft(knee,trousers,[[-0.40,0.052,0.058],[-0.29,0.058,0.067],[-0.15,0.078,0.088],[0,0.073,0.079]]);
    const ankle=new THREE.Group(); ankle.position.y=-0.40; knee.add(ankle);
    oval(ankle,rubber,0,-0.057,0.065,0.078,0.028,0.167);
    oval(ankle,shoe,0,-0.025,0.064,0.073,0.053,0.159);
    oval(ankle,shoe,0,0.01,-0.012,0.064,0.071,0.079);
    for(let j=0;j<3;j++) line(ankle,rubber,[[-0.04,0.014,0.045+j*0.035],[0,0.025,0.05+j*0.035],[0.04,0.014,0.045+j*0.035]],0.006);
    legs.push({hip,knee,ankle});
    const shoulder=new THREE.Group(); shoulder.position.set(s*0.198,0.439,0); torso.add(shoulder);
    oval(shoulder,cloth,0,-0.025,0,0.082,0.09,0.089);
    loft(shoulder,cloth,[[-0.29,0.061,0.065],[-0.19,0.071,0.075],[-0.06,0.082,0.084],[0.025,0.063,0.068]]);
    const elbow=new THREE.Group(); elbow.position.y=-0.29; shoulder.add(elbow);
    oval(elbow,cloth,0,0,0,0.061,0.067,0.064);
    loft(elbow,cloth,[[-0.25,0.047,0.051],[-0.15,0.061,0.067],[0,0.06,0.064]]);
    oval(elbow,seam,0,-0.242,0,0.05,0.035,0.054);
    oval(elbow,skin,0,-0.294,0,0.045,0.069,0.044);
    oval(elbow,skin,-s*0.037,-0.283,0.017,0.018,0.042,0.024);
    arms.push({shoulder,elbow});
  }
  const shadow=new THREE.Mesh(new THREE.CircleGeometry(0.39,24),new THREE.MeshBasicMaterial({
    color:0x141b20,transparent:true,opacity:0.22,depthWrite:false
  }));
  shadow.rotation.x=-Math.PI/2; shadow.position.y=0.016; shadow.scale.y=0.66; root.add(shadow);
  let rig:THREE.Group|null=null;
  const joints=new Map<string,THREE.Object3D>();
  const styles=new Map<boolean,Promise<THREE.Group>>();
  let styleRequest=0;
  function setStreetStyle(street:boolean) {
    const request=++styleRequest;
    let asset=styles.get(street);
    if(!asset) {
      asset=new GLTFLoader().loadAsync('/assets/character-'+kind+(street?'-street':'')+'.glb').then(g=>g.scene);
      styles.set(street,asset);
    }
    void asset.then(model=>{
      if(request!==styleRequest) return;
      if(rig) root.remove(rig);
      rig=model; joints.clear();
      for(const child of root.children) if(child!==shadow) child.visible=false;
      rig.traverse(o=>{
        joints.set(o.name,o);
        if(o instanceof THREE.Mesh){o.castShadow=true;o.receiveShadow=true;}
      });
      root.add(rig);
    }).catch(()=>{styles.delete(street);});
  }
  setStreetStyle(false);
  return {root, setStreetStyle, update(p:FootState,_dt:number) {
    root.position.set(p.x,p.y+(p.swimming ? 0.5 : 0),p.z);
    root.rotation.set(p.swimming ? 1.12 : 0,p.yaw,0,'YXZ');
    const amount=Math.min(1,p.speed/2.65), run=Math.max(0,Math.min(1,(p.speed-2.65)/3.45));
    const bob=p.grounded ? Math.abs(Math.cos(p.phase*2))*0.012*amount : 0;
    const hipY=0.892+bob;
    torso.position.set(0,hipY,0);
    torso.rotation.x=(0.08+run*0.28)*amount;
    torso.rotation.z=Math.sin(p.phase)*(0.045+run*0.055)*amount;
    legs.forEach(({hip,knee,ankle},i)=>{
      const phase=p.phase+i*Math.PI;
      const z=Math.sin(phase)*(0.33+run*0.18)*amount+(i ? -0.025 : 0.025)*(1-amount);
      const lift=Math.max(0,Math.cos(phase))*(0.13+run*0.12)*amount;
      hip.position.set(i ? 0.102 : -0.102,hipY,0);
      const down=hipY-(0.085+lift), d=Math.min(0.829,Math.hypot(down,z));
      const a=Math.acos(THREE.MathUtils.clamp((0.43**2+d*d-0.4**2)/(2*0.43*d),-1,1));
      const bend=Math.PI-Math.acos(THREE.MathUtils.clamp((0.43**2+0.4**2-d*d)/(2*0.43*0.4),-1,1));
      hip.rotation.x=-Math.atan2(z,down)-a;
      knee.rotation.x=bend;
      ankle.rotation.x=-(hip.rotation.x+bend)+Math.max(0,Math.cos(phase))*0.12*amount;
      arms[i].shoulder.rotation.x=p.swimming ? -0.8+Math.sin(phase)*0.9 : Math.sin(phase)*(0.48+run*0.32)*amount;
      arms[i].shoulder.rotation.z=(i ? 1 : -1)*0.055;
      arms[i].elbow.rotation.x=-0.23-run*0.55;
    });
    if(rig) {
      rig.position.y=bob;
      joints.get('Torso')?.rotation.copy(torso.rotation);
      for(let i=0;i<2;i++) {
        const side=i?'R':'L';
        joints.get('Hip_'+side)?.rotation.copy(legs[i].hip.rotation);
        joints.get('Knee_'+side)?.rotation.copy(legs[i].knee.rotation);
        joints.get('Ankle_'+side)?.rotation.copy(legs[i].ankle.rotation);
        joints.get('Shoulder_'+side)?.rotation.copy(arms[i].shoulder.rotation);
        joints.get('Elbow_'+side)?.rotation.copy(arms[i].elbow.rotation);
      }
    }
    shadow.visible=!p.swimming && (!p.underground || p.grounded);
  }};
}
