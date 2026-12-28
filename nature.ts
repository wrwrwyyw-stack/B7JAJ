import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { EXPANSION_SITES as S } from './expansionData';
import { getDriveSurfaceHeight, getRiverCenterZ, WATER_LEVEL } from './terrain';

export function buildNature(scene: THREE.Scene) {
  const root=new THREE.Group(); scene.add(root);
  const stone=new THREE.MeshStandardMaterial({color:0x8d8272,roughness:0.96,flatShading:true});
  const bone=new THREE.MeshStandardMaterial({color:0xd8c7a3,roughness:0.92});
  const dark=new THREE.MeshStandardMaterial({color:0x292a29,roughness:0.85});
  const fur=new THREE.MeshStandardMaterial({color:0x9c6947,roughness:0.95});
  const cream=new THREE.MeshStandardMaterial({color:0xd5ad7f,roughness:0.95});
  const bikeMat=new THREE.MeshStandardMaterial({color:0x348789,metalness:0.5,roughness:0.35});
  const sphere=new THREE.SphereGeometry(1,10,8), rod=new THREE.CylinderGeometry(1,1,1,8);
  const up=new THREE.Vector3(0,1,0);
  function mesh(g:THREE.Group,geo:THREE.BufferGeometry,mat:THREE.Material,x:number,y:number,z:number) {
    const m=new THREE.Mesh(geo,mat); m.position.set(x,y,z); m.castShadow=true; m.receiveShadow=true; g.add(m); return m;
  }
  function oval(g:THREE.Group,mat:THREE.Material,x:number,y:number,z:number,a:number,b:number,c:number) {
    const m=mesh(g,sphere,mat,x,y,z); m.scale.set(a,b,c); return m;
  }
  function bar(g:THREE.Group,mat:THREE.Material,a:number[],b:number[],r:number) {
    const p=new THREE.Vector3(...a as [number,number,number]), q=new THREE.Vector3(...b as [number,number,number]);
    const d=q.clone().sub(p), m=mesh(g,rod,mat,0,0,0); m.position.copy(p).addScaledVector(d,0.5);
    m.scale.set(r,d.length(),r); m.quaternion.setFromUnitVectors(up,d.normalize()); return m;
  }
  // Rock shelves and two flowing cascades empty into the artificial river.
  const fallMat=new THREE.ShaderMaterial({transparent:true,side:THREE.DoubleSide,depthWrite:false,
    uniforms:{time:{value:0}},vertexShader:`varying vec2 v; void main(){v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
    fragmentShader:`uniform float time; varying vec2 v; void main(){float streak=pow(0.5+0.5*sin(v.x*95.0+sin(v.y*15.0+time*2.0)),5.0);
      float flow=0.5+0.5*sin(v.y*42.0+time*8.0+v.x*15.0); gl_FragColor=vec4(mix(vec3(0.08,0.32,0.39),vec3(0.75,0.92,0.94),streak*0.65+flow*0.22),0.85);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`});
  for (const x of [-505,470]) {
    const rc=getRiverCenterZ(x), group=new THREE.Group(); root.add(group);
    for(let i=0;i<9;i++) {
      const g=new THREE.DodecahedronGeometry(1,1), m=mesh(group,g,stone,x+(i-4)*3.7,5+(i%3)*1.2,rc-33-(i%2)*3);
      m.scale.set(6,12+(i%3)*2,7); m.rotation.y=i*1.7;
    }
    const pos:number[]=[],uv:number[]=[],idx:number[]=[];
    for(let j=0;j<=18;j++) for(let i=0;i<=8;i++) {
      const t=j/18, u=i/8; pos.push(x+(u-0.5)*11, 20*(1-t)*(1-t)+WATER_LEVEL+0.2, rc-32+27*Math.sqrt(t)); uv.push(u,t);
      if(j<18 && i<8) { const n=j*9+i; idx.push(n,n+9,n+1,n+1,n+9,n+10); }
    }
    const g=new THREE.BufferGeometry(); g.setIndex(idx); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2)); g.computeVertexNormals();
    mesh(group,g,fallMat,0,0,0);
    const foam=new THREE.Mesh(new THREE.RingGeometry(3,4.5,32),new THREE.MeshBasicMaterial({color:0xd1e9e8,transparent:true,opacity:0.55,side:THREE.DoubleSide}));
    foam.rotation.x=-Math.PI/2; foam.scale.set(1.8,0.55,1); foam.position.set(x,WATER_LEVEL+0.08,rc-5); group.add(foam);
  }
  // Mountain cave at the northern plateau.
  const cave=new THREE.Group(); cave.position.set(S.alpine.x,S.alpine.height,S.alpine.z); root.add(cave);
  for(let i=0;i<13;i++) {
    const a=i/12*Math.PI, m=mesh(cave,new THREE.DodecahedronGeometry(1,1),stone,Math.cos(a)*8,Math.sin(a)*7,0);
    m.scale.set(3.2,3.5,7); m.rotation.y=i*1.4;
  }
  mesh(cave,new THREE.BoxGeometry(17,0.25,25),stone,0,0.05,-5);
  mesh(cave,new THREE.BoxGeometry(15,8,1),dark,0,4,-17);
  // Deer and mountain goats with articulated legs on the southern plateau.
  const animals:{root:THREE.Group;legs:THREE.Group[]}[]=[];
  for(let i=0;i<8;i++) {
    const g=new THREE.Group(); root.add(g); const legs:THREE.Group[]=[]; const coat=i%3===0 ? cream : fur;
    oval(g,coat,0,1.04,0,0.36,0.46,0.82); oval(g,coat,0,1.4,0.55,0.23,0.45,0.25);
    oval(g,coat,0,1.7,0.76,0.24,0.27,0.37); oval(g,dark,0,1.65,1.04,0.15,0.13,0.13);
    for(const s of [-1,1]) {
      oval(g,coat,s*0.25,1.83,0.69,0.17,0.09,0.1);
      bar(g,bone,[s*0.12,1.9,0.69],[s*0.25,2.24,0.57],0.038);
      bar(g,bone,[s*0.20,2.08,0.63],[s*0.38,2.17,0.61],0.025);
      for(const z of [-0.48,0.45]) {
        const leg=new THREE.Group(); leg.position.set(s*0.22,0.9,z); g.add(leg); legs.push(leg);
        bar(leg,coat,[0,0,0],[0,-0.49,0],0.09); bar(leg,coat,[0,-0.49,0],[0,-0.83,0.05],0.058);
        oval(leg,dark,0,-0.85,0.08,0.08,0.09,0.14);
      }
    }
    oval(g,cream,0,1.15,-0.8,0.12,0.16,0.22); animals.push({root:g,legs});
  }
  // Parked bicycles, built with two wheels and a triangular frame.
  const wheel=new THREE.TorusGeometry(0.34,0.035,7,24);
  for(let i=0;i<5;i++) {
    const g=new THREE.Group(); root.add(g); g.position.set(S.valley.x-12+i*5,S.valley.height+0.05,S.valley.z+14);
    g.rotation.y=0.25;
    for(const z of [-0.62,0.62]) { const w=mesh(g,wheel,dark,0,0.37,z); w.rotation.y=Math.PI/2; }
    const p=[0,0.4,0], seat=[0,0.94,-0.20], front=[0,0.94,0.43], back=[0,0.37,-0.62];
    for(const [a,b] of [[p,seat],[seat,back],[back,p],[seat,front],[front,p],[front,[0,0.37,0.62]]]) bar(g,bikeMat,a,b,0.032);
    bar(g,dark,[-0.26,1.02,0.48],[0.26,1.02,0.48],0.026); oval(g,dark,0,1,-0.24,0.13,0.055,0.22);
  }
  // A fossil skeleton on a raised display in the valley.
  const fossil=new THREE.Group(); fossil.position.set(S.valley.x+32,S.valley.height,S.valley.z-12); root.add(fossil);
  mesh(fossil,new THREE.BoxGeometry(15,0.45,7),stone,0,0.22,0);
  bar(fossil,bone,[-5,2.5,0],[4,2.8,0],0.14);
  for(let i=0;i<9;i++) {
    const x=-2.8+i*0.65;
    oval(fossil,bone,x,2.65,0,0.24,0.21,0.26);
    for(const s of [-1,1]) {
      bar(fossil,bone,[x,2.65,0],[x-0.15,2.3,s*0.85],0.065);
      bar(fossil,bone,[x-0.15,2.3,s*0.85],[x-0.25,1.5,s*0.65],0.065);
    }
  }
  oval(fossil,bone,4.5,2.9,0,0.95,0.5,0.48); oval(fossil,bone,4.9,2.52,0,0.72,0.16,0.39);
  for(const x of [-2,2]) for(const z of [-0.45,0.45]) {
    bar(fossil,bone,[x,2.2,z],[x+0.4,1.25,z*1.5],0.14); bar(fossil,bone,[x+0.4,1.25,z*1.5],[x+0.1,0.5,z*1.5],0.1);
  }
  for(let i=0;i<7;i++) oval(fossil,bone,-5-i*0.25,2.5-i*0.07,0,0.21-i*0.015,0.13,0.13);
  return { update(time:number) {
    fallMat.uniforms.time.value=time;
    animals.forEach((a,i)=>{
      const t=time*0.035+i*0.8, x=S.valley.x-18+Math.cos(t)*(18+i*1.4), z=S.valley.z-22+Math.sin(t)*12;
      a.root.position.set(x,S.valley.height+0.05,z); a.root.rotation.y=Math.atan2(-Math.sin(t)*(18+i*1.4),Math.cos(t)*12);
      a.legs.forEach((l,j)=>l.rotation.x=Math.sin(time*5+j*Math.PI*0.7+i)*0.15);
    });
  } };
}
