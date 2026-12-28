import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { EXPANSION_SITES } from './expansionData';
import { getDriveSurfaceHeight } from './terrain';

export function createHeritageTrees(scene: THREE.Scene) {
  const group = new THREE.Group(); scene.add(group);
  const sites = [EXPANSION_SITES.japan, EXPANSION_SITES.dexter];
  const transforms: THREE.Matrix4[] = [];
  const dummy = new THREE.Object3D();
  for (const site of sites) for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4 + 0.19, r = site.radius * 0.94;
    const x = site.x + Math.cos(a) * r, z = site.z + Math.sin(a) * r;
    dummy.position.set(x, getDriveSurfaceHeight(x, z), z);
    dummy.rotation.y = a; dummy.scale.setScalar(0.85 + (i % 3) * 0.12);
    dummy.updateMatrix(); transforms.push(dummy.matrix.clone());
  }
  new GLTFLoader().load('/assets/tree-small.glb', gltf => {
    gltf.scene.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(gltf.scene);
    const center = bounds.getCenter(new THREE.Vector3());
    const normalize = new THREE.Matrix4().makeTranslation(-center.x, -bounds.min.y, -center.z);
    gltf.scene.traverse(o => {
      if (!(o instanceof THREE.Mesh)) return;
      const inst = new THREE.InstancedMesh(o.geometry, o.material, transforms.length);
      const local = normalize.clone().multiply(o.matrixWorld);
      transforms.forEach((m, i) => inst.setMatrixAt(i, m.clone().multiply(local)));
      inst.castShadow = true; inst.receiveShadow = true; inst.computeBoundingSphere(); group.add(inst);
    });
  }, undefined, () => { /* Existing procedural vegetation remains available. */ });
  return { update(x: number, z: number) { group.visible = sites.some(s => Math.hypot(s.x - x, s.z - z) < 500); } };
}
