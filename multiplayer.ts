import * as THREE from 'three';
import type { VehicleMode } from './types';

type Pose = { x: number; y: number; z: number; yaw: number; mode: VehicleMode };
type Remote = { root: THREE.Group; person: THREE.Group; vehicle: THREE.Group; target: THREE.Vector3; yaw: number };

export function createMultiplayer(scene: THREE.Scene, onStatus: (s: string) => void) {
  let socket: WebSocket | null = null, id = '', timer = 0;
  const remotes = new Map<string, Remote>();
  const cloth = new THREE.MeshStandardMaterial({ color: 0x62b8ae });
  const dark = new THREE.MeshStandardMaterial({ color: 0x303947 });
  const skin = new THREE.MeshStandardMaterial({ color: 0xb98161 });
  const body = new THREE.MeshStandardMaterial({ color: 0x3a85c6, metalness: 0.35, roughness: 0.24 });
  const geometries: THREE.BufferGeometry[] = [];
  function part(parent: THREE.Group, geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number) {
    geometries.push(geo); const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m);
  }
  function create(): Remote {
    const root = new THREE.Group(), person = new THREE.Group(), vehicle = new THREE.Group(); root.add(person, vehicle);
    part(person, new THREE.CapsuleGeometry(0.19, 0.37, 4, 8), cloth, 0, 1.17, 0);
    part(person, new THREE.SphereGeometry(0.13, 10, 8), skin, 0, 1.62, 0);
    for (const s of [-1, 1]) {
      part(person, new THREE.CapsuleGeometry(0.075, 0.63, 4, 8), dark, s * 0.10, 0.43, 0);
      part(person, new THREE.CapsuleGeometry(0.065, 0.48, 4, 8), cloth, s * 0.25, 1.15, 0);
    }
    part(vehicle, new THREE.BoxGeometry(1.8, 0.63, 4.25), body, 0, 0.59, 0);
    part(vehicle, new THREE.BoxGeometry(1.52, 0.62, 1.9), dark, 0, 1.15, -0.15);
    for (const x of [-0.9, 0.9]) for (const z of [-1.35, 1.35]) {
      const g = new THREE.CylinderGeometry(0.34, 0.34, 0.22, 10); g.rotateZ(Math.PI / 2);
      part(vehicle, g, dark, x, 0.35, z);
    }
    scene.add(root); return { root, person, vehicle, target: new THREE.Vector3(), yaw: 0 };
  }
  function clear() { remotes.forEach(r => scene.remove(r.root)); remotes.clear(); }
  function disconnect() { const s = socket; socket = null; id = ''; if (s) s.close(); clear(); }
  function connect() {
    if (socket) { disconnect(); onStatus('انقطع الاتصال باللاعبين.'); return; }
    const s = new WebSocket(`${location.protocol === 'https:' ? 'wss:' : 'ws:'}//${location.host}/world-sync`);
    socket = s;
    s.onopen = () => { if (socket === s) onStatus('اتصلت بغرفة اللاعبين.'); };
    s.onmessage = e => {
      if (socket !== s) return;
      try {
        const msg = JSON.parse(String(e.data));
        if (msg.type === 'welcome') { id = msg.id; return; }
        if (msg.type !== 'peers' || !Array.isArray(msg.peers)) return;
        const seen = new Set<string>();
        for (const p of msg.peers) {
          if (p.id === id || typeof p.id !== 'string' || ![p.x, p.y, p.z, p.yaw].every(Number.isFinite)) continue;
          seen.add(p.id); let r = remotes.get(p.id);
          if (!r) { r = create(); r.root.position.set(p.x, p.y, p.z); remotes.set(p.id, r); }
          r.target.set(p.x, p.y, p.z); r.yaw = p.yaw;
          r.person.visible = p.mode === 'foot'; r.vehicle.visible = p.mode !== 'foot';
        }
        for (const [key, r] of remotes) if (!seen.has(key)) { scene.remove(r.root); remotes.delete(key); }
      } catch { /* Ignore malformed messages. */ }
    };
    s.onclose = () => { if (socket === s) { socket = null; clear(); onStatus('تعذر الاتصال بغرفة اللاعبين.'); } };
    s.onerror = () => s.close();
  }
  return {
    connect,
    get connected() { return socket !== null; },
    get count() { return remotes.size; },
    update(p: Pose, dt: number) {
      timer += dt;
      if (timer >= 0.12) { timer = 0; if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ type: 'pose', ...p })); }
      const t = 1 - Math.exp(-12 * dt);
      remotes.forEach(r => {
        r.root.position.lerp(r.target, t);
        const d = Math.atan2(Math.sin(r.yaw - r.root.rotation.y), Math.cos(r.yaw - r.root.rotation.y));
        r.root.rotation.y += d * t;
      });
    },
    dispose() { disconnect(); geometries.forEach(g => g.dispose()); [cloth, dark, skin, body].forEach(m => m.dispose()); },
  };
}
