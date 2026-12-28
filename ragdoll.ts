import * as THREE from 'three';
import { getDriveSurfaceHeight } from './terrain';
import { ammanCollisions } from './collisions';

type Joint = { p: THREE.Vector3; prev: THREE.Vector3 };
type Link = { a: number; b: number; length: number; mesh: THREE.Mesh };

// Verlet joints with distance constraints. The figure is cosmetic and stays local.
export function createRagdoll(scene: THREE.Scene) {
  const root = new THREE.Group(); scene.add(root); root.visible = false;
  const cloth = new THREE.MeshStandardMaterial({ color: 0x326a75, roughness: 0.9 });
  const pants = new THREE.MeshStandardMaterial({ color: 0x303d51, roughness: 0.9 });
  const skin = new THREE.MeshStandardMaterial({ color: 0xb98161, roughness: 0.8 });
  const sphere = new THREE.SphereGeometry(1, 12, 9), cylinder = new THREE.CylinderGeometry(1, 1, 1, 10);
  const joints: Joint[] = [], links: Link[] = [];
  // hip, chest, head, left shoulder/elbow/hand, right shoulder/elbow/hand, knees and feet
  const rest = [[0,0.9,0],[0,1.38,0],[0,1.67,0],[-0.2,1.36,0],[-0.25,1.07,0],[-0.26,0.8,0],
    [0.2,1.36,0],[0.25,1.07,0],[0.26,0.8,0],[-0.11,0.48,0],[-0.11,0.08,0],
    [0.11,0.48,0],[0.11,0.08,0]];
  rest.forEach(([x,y,z]) => { const p = new THREE.Vector3(x,y,z); joints.push({ p, prev: p.clone() }); });
  const definitions: [number, number, number, THREE.Material][] = [
    [0,1,0.18,cloth],[1,2,0.065,skin],[1,3,0.075,cloth],[3,4,0.065,cloth],[4,5,0.05,skin],
    [1,6,0.075,cloth],[6,7,0.065,cloth],[7,8,0.05,skin],
    [0,9,0.085,pants],[9,10,0.065,pants],[0,11,0.085,pants],[11,12,0.065,pants]];
  for (const [a,b,r,mat] of definitions) {
    const mesh = new THREE.Mesh(cylinder, mat); mesh.castShadow = true; root.add(mesh);
    links.push({ a,b,length:joints[a].p.distanceTo(joints[b].p),mesh });
    mesh.userData.radius = r;
  }
  const constraints = links.map(l => ({ a:l.a,b:l.b,length:l.length }));
  for (const [a,b] of [[3,6],[0,3],[0,6],[9,11],[0,12],[0,10]]) {
    constraints.push({ a,b,length:joints[a].p.distanceTo(joints[b].p) });
  }
  const caps = joints.map((_,i) => {
    const m = new THREE.Mesh(sphere, i === 2 || i === 5 || i === 8 ? skin : i < 9 ? cloth : pants);
    const r = i === 2 ? 0.13 : i === 0 ? 0.15 : i === 1 ? 0.19 : 0.065;
    m.scale.set(r, i === 1 ? r * 1.3 : r, r * 0.8); m.castShadow = true; root.add(m); return m;
  });
  const d = new THREE.Vector3(), old = new THREE.Vector3(), up = new THREE.Vector3(0,1,0);
  let life = 0, cooldown = 0, accumulator = 0;
  function render() {
    caps.forEach((m,i) => m.position.copy(joints[i].p));
    links.forEach(l => {
      const a = joints[l.a].p, b = joints[l.b].p;
      d.subVectors(b,a); const len = d.length();
      l.mesh.position.copy(a).addScaledVector(d,0.5);
      l.mesh.quaternion.setFromUnitVectors(up,d.normalize());
      l.mesh.scale.set(l.mesh.userData.radius,len,l.mesh.userData.radius);
    });
  }
  return {
    spawn(x:number,y:number,z:number,yaw:number,vx:number,vz:number) {
      if (cooldown > 0) return;
      const c = Math.cos(yaw), s = Math.sin(yaw);
      rest.forEach(([rx,ry,rz],i) => {
        const j = joints[i]; j.p.set(x + rx*c + rz*s,y + ry,z - rx*s + rz*c);
        j.prev.copy(j.p).addScaledVector(d.set(vx,2.4,vz),-1/90);
      });
      life = 8; cooldown = 3; accumulator = 0; root.visible = true; render();
    },
    update(dt:number) {
      cooldown = Math.max(0,cooldown-dt);
      if (life <= 0) return;
      life -= dt; if (life <= 0) { root.visible = false; return; }
      accumulator += Math.min(dt,0.055);
      const h = 1/90;
      while (accumulator >= h) {
        accumulator -= h;
        for (const j of joints) {
          old.copy(j.p); d.subVectors(j.p,j.prev).multiplyScalar(0.992);
          j.p.add(d); j.p.y -= 9.81*h*h; j.prev.copy(old);
        }
        for (let k=0;k<5;k++) for (const c of constraints) {
          const a = joints[c.a].p, b = joints[c.b].p;
          d.subVectors(b,a); const len = d.length(); if (len < 0.00001) continue;
          d.multiplyScalar((len-c.length)/(2*len)); a.add(d); b.sub(d);
        }
        for (const j of joints) {
          const floor = getDriveSurfaceHeight(j.p.x,j.p.z,j.p.y) + 0.065;
          if (j.p.y < floor) { j.p.y = floor; j.prev.x += (j.p.x-j.prev.x)*0.72; j.prev.z += (j.p.z-j.prev.z)*0.72; }
          const hit = ammanCollisions.resolveCylinder(j.p.x,j.p.z,0.07,j.p.y-0.05,j.p.y+0.05,false);
          if (hit.hit) { j.p.x=hit.x; j.p.z=hit.z; }
        }
      }
      render();
    },
    dispose() { scene.remove(root); sphere.dispose(); cylinder.dispose(); [cloth,pants,skin].forEach(m=>m.dispose()); },
  };
}
