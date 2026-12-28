import assert from 'node:assert/strict';
import { WebSocket } from 'ws';
import { preview } from 'vite';
const local=process.argv[2]==='--local' ? await preview({preview:{host:'127.0.0.1',port:5199,strictPort:true}}) : null;
const url=local ? 'ws://127.0.0.1:5199/world-sync' : process.argv[2] || 'ws://127.0.0.1:5188/world-sync';
const a=new WebSocket(url), b=new WebSocket(url);
const timeout=setTimeout(()=>{ console.error('Connection timed out'); process.exitCode=1; a.close(); b.close(); },5000);
let received=false;
b.addEventListener('message',e=>{
  const m=JSON.parse(String(e.data));
  if(m.type==='peers' && m.peers.some(p=>p.x===123 && p.mode==='foot')) {
    received=true; clearTimeout(timeout); a.close(); b.close(); console.log('Two clients synchronized');
  }
});
Promise.all([a,b].map(s=>new Promise((resolve,reject)=>{s.addEventListener('open',resolve,{once:true}); s.addEventListener('error',reject,{once:true});})))
  .then(()=>a.send(JSON.stringify({type:'pose',x:123,y:0,z:5,yaw:0,mode:'foot'})))
  .catch(()=>{clearTimeout(timeout); a.close(); b.close(); process.exitCode=1;});
process.on('exit',()=>{if(!received) process.exitCode=1;});
b.addEventListener('close',()=>{ if(local) local.httpServer.close(); });
