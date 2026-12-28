import * as THREE from 'three';
import { getDriveSurfaceHeight } from './terrain';
import { ammanCollisions } from './collisions';

export const FUEL_STATIONS = [
  { x: -210, z: -80, kind: 'car' as const, name: 'محطة الكورنيش' },
  { x: 1070, z: 1075, kind: 'air' as const, name: 'وقود المطار' },
];

export function buildFuelStations(scene: THREE.Scene) {
  const steel = new THREE.MeshStandardMaterial({ color: 0x596674, metalness: 0.45, roughness: 0.4 });
  const white = new THREE.MeshStandardMaterial({ color: 0xe2e0d7, roughness: 0.65 });
  const green = new THREE.MeshStandardMaterial({ color: 0x167c70, roughness: 0.5 });
  const black = new THREE.MeshStandardMaterial({ color: 0x20252a, roughness: 0.8 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x294353, emissive: 0x10303c, roughness: 0.2 });
  function box(g: THREE.Group, mat: THREE.Material, x:number,y:number,z:number,w:number,h:number,d:number) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat); m.position.set(x,y,z); m.castShadow=true; m.receiveShadow=true; g.add(m);
  }
  for (const station of FUEL_STATIONS) {
    const g = new THREE.Group(), y = getDriveSurfaceHeight(station.x,station.z);
    g.position.set(station.x,y,station.z); scene.add(g);
    box(g,black,0,0.03,0,27,0.06,19);
    box(g,white,0,5.1,0,25,0.45,13); box(g,green,0,4.85,0,25.2,0.32,13.2);
    for (const x of [-9,9]) for (const z of [-4.5,4.5]) {
      box(g,steel,x,2.45,z,0.35,4.9,0.35);
      ammanCollisions.addCircle(station.x+x,station.z+z,0.35,y,y+5,{tag:'fuel_post'});
    }
    for (const x of [-5,5]) {
      box(g,white,x,0.12,0,2.5,0.24,4); box(g,green,x,1.1,0,1.15,2,1.2);
      box(g,glass,x,1.55,0.62,0.85,0.65,0.08); box(g,black,x+0.68,1,0,0.16,1.4,0.25);
    }
    const canvas=document.createElement('canvas'); canvas.width=2048; canvas.height=512;
    const ctx=canvas.getContext('2d')!; ctx.scale(4,4); ctx.fillStyle='#126b61'; ctx.fillRect(0,0,512,128);
    ctx.fillStyle='#fff4d9'; ctx.font='bold 45px sans-serif'; ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.fillText(station.name,256,64);
    const tex=new THREE.CanvasTexture(canvas); tex.colorSpace=THREE.SRGBColorSpace; tex.anisotropy=16;
    const sign=new THREE.Mesh(new THREE.PlaneGeometry(11,2.75),new THREE.MeshBasicMaterial({map:tex,side:THREE.DoubleSide}));
    sign.position.set(0,5.7,6.7); g.add(sign);
  }
}
