import * as THREE from 'three';

// Short lived visual effects for severe vehicle impacts.
export function createCrashEffects(scene:THREE.Scene) {
  const root=new THREE.Group(); scene.add(root);
  const canvas=document.createElement('canvas'); canvas.width=canvas.height=64;
  const ctx=canvas.getContext('2d')!;
  const gradient=ctx.createRadialGradient(32,32,1,32,32,31);
  gradient.addColorStop(0,'rgba(255,255,255,0.95)');
  gradient.addColorStop(0.45,'rgba(255,255,255,0.55)');
  gradient.addColorStop(1,'rgba(255,255,255,0)');
  ctx.fillStyle=gradient; ctx.fillRect(0,0,64,64);
  const tex=new THREE.CanvasTexture(canvas);
  const active:{group:THREE.Group; age:number; pos:THREE.Vector3; strength:number;
    flame:THREE.Sprite[]; smoke:THREE.Sprite[]; sparks:THREE.Mesh[]; light:THREE.PointLight}[]=[];
  const sparkGeo=new THREE.SphereGeometry(1,7,5);
  function sprite(color:number,additive:boolean) {
    return new THREE.Sprite(new THREE.SpriteMaterial({
      map:tex,color,transparent:true,depthWrite:false,
      blending:additive ? THREE.AdditiveBlending : THREE.NormalBlending
    }));
  }
  function clearOne(index:number) {
    const a=active[index];
    a.group.traverse(o=>{
      if(o instanceof THREE.Sprite) o.material.dispose();
      if(o instanceof THREE.Mesh) (o.material as THREE.Material).dispose();
    });
    root.remove(a.group); active.splice(index,1);
  }
  let cooldown=0;
  return {
    trigger(x:number,y:number,z:number,strength:number) {
      if(cooldown>0) return;
      cooldown=0.55;
      if(active.length>=3) clearOne(0);
      const group=new THREE.Group(); root.add(group); group.position.set(x,y,z);
      const flame=Array.from({length:9},(_,i)=>{const s=sprite(i%2 ? 0xffa126 : 0xff4910,true); group.add(s); return s;});
      const smoke=Array.from({length:12},()=>{const s=sprite(0x51433d,false); group.add(s); return s;});
      const sparks=Array.from({length:16},()=>{
        const m=new THREE.Mesh(sparkGeo,new THREE.MeshBasicMaterial({color:0xffa62b,transparent:true}));
        group.add(m); return m;
      });
      const light=new THREE.PointLight(0xff6d1a,0,22,2); group.add(light);
      active.push({group,age:0,pos:new THREE.Vector3(x,y,z),strength,flame,smoke,sparks,light});
    },
    update(dt:number) {
      cooldown=Math.max(0,cooldown-dt);
      for(let k=active.length-1;k>=0;k--) {
        const a=active[k]; a.age+=dt;
        if(a.age>3.8) { clearOne(k); continue; }
        const burst=Math.max(0,a.age-0.8);
        const flash=burst>0 ? Math.exp(-burst*5) : 0;
        const fade=Math.max(0,1-a.age/3.8);
        a.light.intensity=(12*fade+100*flash)*a.strength;
        a.flame.forEach((s,i)=>{
          const angle=i*2.399+a.age*4, spread=(0.35+burst*2.8)*(i%3)/2;
          s.position.set(Math.cos(angle)*spread,0.2+i*0.06+a.age*0.55,Math.sin(angle)*spread);
          const size=(0.8+0.3*Math.sin(a.age*17+i)+flash*5)*fade*(0.7+a.strength);
          s.scale.set(size,size*1.5,1); s.material.opacity=Math.min(1,fade+flash);
        });
        a.smoke.forEach((s,i)=>{
          const angle=i*2.399, spread=(0.5+a.age*0.7)*(i%4)/3;
          s.position.set(Math.cos(angle)*spread+a.age*0.45,0.6+a.age*(0.9+i*0.075),Math.sin(angle)*spread);
          const size=(0.8+a.age*0.95)*(0.75+i%3*0.12);
          s.scale.set(size,size,1); s.material.opacity=fade*0.48;
        });
        a.sparks.forEach((m,i)=>{
          m.visible=burst>0 && burst<1.2;
          const angle=i*2.399;
          m.position.set(Math.cos(angle)*burst*(2+i%4),burst*(3+i%5)-4.9*burst*burst,Math.sin(angle)*burst*(2+i%4));
          m.scale.setScalar(Math.max(0.015,0.11*(1-burst/1.2)));
          (m.material as THREE.MeshBasicMaterial).opacity=Math.max(0,1-burst/1.2);
        });
      }
    },
    dispose() { while(active.length) clearOne(0); sparkGeo.dispose(); tex.dispose(); scene.remove(root); }
  };
}
