import * as THREE from 'three';

type Entry = { index: number; matrix: THREE.Matrix4; color?: THREE.Color };
type Chunk = { x: number; z: number; entries: Map<number, Entry[]>; group?: THREE.Group; detail?: boolean };

// Keep the source transforms on the CPU. Allocate GPU instances only near the viewer.
export function createCityStreaming(scene: THREE.Scene, sources: THREE.InstancedMesh[], coarse: number[]) {
  const size = 180, chunks: Chunk[] = [];
  const byKey = new Map<string, Chunk>();
  const matrix = new THREE.Matrix4(), color = new THREE.Color();
  sources.forEach((source, index) => {
    for (let i = 0; i < source.count; i++) {
      source.getMatrixAt(i, matrix);
      if (Math.abs(matrix.determinant()) < 0.000001) continue;
      const x = Math.floor(matrix.elements[12] / size), z = Math.floor(matrix.elements[14] / size);
      const key = `${x},${z}`;
      let chunk = byKey.get(key);
      if (!chunk) { chunk = { x: (x + 0.5) * size, z: (z + 0.5) * size, entries: new Map() }; byKey.set(key, chunk); chunks.push(chunk); }
      let list = chunk.entries.get(index);
      if (!list) { list = []; chunk.entries.set(index, list); }
      if (source.instanceColor) source.getColorAt(i, color);
      list.push({ index: i, matrix: matrix.clone(), color: source.instanceColor ? color.clone() : undefined });
    }
  });
  const coarseSet = new Set(coarse);
  function release(chunk: Chunk) {
    if (!chunk.group) return;
    scene.remove(chunk.group);
    chunk.group.traverse(o => { if (o instanceof THREE.InstancedMesh) o.dispose(); });
    chunk.group = undefined;
  }
  function load(chunk: Chunk, detail: boolean) {
    release(chunk);
    const group = new THREE.Group();
    chunk.entries.forEach((entries, index) => {
      if (!detail && !coarseSet.has(index)) return;
      const source = sources[index];
      const mesh = new THREE.InstancedMesh(source.geometry, source.material, entries.length);
      entries.forEach((entry, i) => { mesh.setMatrixAt(i, entry.matrix); if (entry.color) mesh.setColorAt(i, entry.color); });
      mesh.castShadow = source.castShadow; mesh.receiveShadow = source.receiveShadow;
      mesh.computeBoundingSphere(); group.add(mesh);
    });
    chunk.group = group; chunk.detail = detail; scene.add(group);
  }
  let lastX = Infinity, lastZ = Infinity, pending = true;
  return {
    update(x: number, z: number) {
      if (Math.hypot(x - lastX, z - lastZ) > 22) { lastX = x; lastZ = z; pending = true; }
      if (!pending) return;
      const candidates: { chunk: Chunk; detail: boolean; distance: number }[] = [];
      for (const chunk of chunks) {
        const distance = Math.hypot(chunk.x - x, chunk.z - z);
        if (distance > 2800) { release(chunk); continue; }
        const detail = distance < 320;
        if (!chunk.group || chunk.detail !== detail) candidates.push({ chunk, detail, distance });
      }
      candidates.sort((a, b) => a.distance - b.distance);
      for (const c of candidates.slice(0, 3)) load(c.chunk, c.detail);
      pending = candidates.length > 3;
    },
    dispose() { chunks.forEach(release); },
  };
}
