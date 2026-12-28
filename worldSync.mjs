import { WebSocketServer, WebSocket } from 'ws';
import { randomUUID } from 'node:crypto';

// The same server hosts the game and its local multiplayer room.
export function worldSyncPlugin() {
  function attach(server) {
    if (!server) return;
    const room = new WebSocketServer({ noServer: true, maxPayload: 1024 });
    const peers = new Map();
    const send = () => {
      const data = JSON.stringify({ type: 'peers', peers: [...peers.values()].filter(p => p.pose).map(p => ({ id: p.id, ...p.pose })) });
      for (const p of peers.values()) if (p.socket.readyState === WebSocket.OPEN && p.socket.bufferedAmount < 8192) p.socket.send(data);
    };
    server.on('upgrade', (req, socket, head) => {
      if (req.url?.split('?')[0] !== '/world-sync') return;
      if (peers.size >= 16) { socket.destroy(); return; }
      room.handleUpgrade(req, socket, head, ws => room.emit('connection', ws, req));
    });
    room.on('connection', socket => {
      const id = randomUUID(), peer = { id, socket, pose: null, last: 0 };
      peers.set(id, peer);
      socket.send(JSON.stringify({ type: 'welcome', id }));
      socket.on('message', raw => {
        const now = Date.now();
        if (now - peer.last < 60) return;
        try {
          const p = JSON.parse(raw.toString());
          if (p.type !== 'pose' || ![p.x, p.y, p.z, p.yaw].every(Number.isFinite) ||
            Math.abs(p.x) > 3500 || Math.abs(p.z) > 3500 || Math.abs(p.y) > 3000 ||
            !['foot', 'car', 'boat', 'plane', 'helicopter', 'drone'].includes(p.mode)) return;
          peer.last = now; peer.pose = { x: p.x, y: p.y, z: p.z, yaw: p.yaw, mode: p.mode }; send();
        } catch { /* Ignore invalid packets. */ }
      });
      socket.on('close', () => { peers.delete(id); send(); });
      socket.on('error', () => socket.close());
    });
    server.on('close', () => { for (const p of peers.values()) p.socket.close(); room.close(); });
  }
  return { name: 'amman-world-sync', configureServer(s) { attach(s.httpServer); }, configurePreviewServer(s) { attach(s.httpServer); } };
}
