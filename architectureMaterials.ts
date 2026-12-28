import * as THREE from 'three';

// Tileable surface maps at a consistent scale for the district buildings.
export function makeArchitectureMap(kind: 'wood'|'stone'|'roof'|'plaster') {
  const canvas=document.createElement('canvas'); canvas.width=canvas.height=1024;
  const c=canvas.getContext('2d')!;
  let seed=3741;
  function random() { seed=(seed*1664525+1013904223)>>>0; return seed/4294967296; }
  c.fillStyle=kind==='roof'?'#c8c8c8':'#e4e4e4'; c.fillRect(0,0,1024,1024);
  if(kind==='wood') {
    for(let y=0;y<1024;y+=64) {
      const v=205+Math.floor(random()*29); c.fillStyle=`rgb(${v},${v},${v})`; c.fillRect(0,y,1024,63);
      c.fillStyle='#999'; c.fillRect(0,y+62,1024,2);
      for(let j=0;j<95;j++) {
        const x=random()*1024, yy=y+random()*60;
        c.strokeStyle=`rgba(92,92,92,${0.04+random()*0.14})`; c.lineWidth=0.5+random()*1.4;
        c.beginPath(); c.moveTo(x,yy); c.bezierCurveTo(x+20,yy-2,x+55,yy+2,x+100,yy); c.stroke();
      }
    }
  } else if(kind==='stone'||kind==='roof') {
    const h=kind==='roof'?48:128, w=kind==='roof'?64:256;
    for(let row=0;row<Math.ceil(1024/h);row++) for(let x=-w;x<1024;x+=w) {
      const xx=x+(row%2)*w/2, y=row*h, v=190+Math.floor(random()*44);
      c.fillStyle=`rgb(${v},${v},${v})`; c.fillRect(xx+2,y+2,w-4,h-4);
      c.fillStyle='rgba(255,255,255,0.26)'; c.fillRect(xx+3,y+3,w-6,2);
      c.fillStyle='rgba(55,55,55,0.24)'; c.fillRect(xx+3,y+h-5,w-6,3);
    }
  }
  for(let i=0;i<110000;i++) {
    const v=random()>0.5?255:70; c.fillStyle=`rgba(${v},${v},${v},${random()*0.13})`;
    c.fillRect(random()*1024,random()*1024,1+random()*2,1+random()*2);
  }
  const t=new THREE.CanvasTexture(canvas); t.wrapS=t.wrapT=THREE.RepeatWrapping; t.anisotropy=8;
  return t;
}

export function applyArchitectureMap(material: THREE.MeshStandardMaterial, map: THREE.Texture, scale: number) {
  material.onBeforeCompile=shader=>{
    shader.uniforms.archMap={value:map}; shader.uniforms.archScale={value:scale};
    shader.vertexShader=shader.vertexShader.replace('#include <common>',`#include <common>
      varying vec3 archPosition; varying vec3 archNormal;`)
      .replace('#include <begin_vertex>',`#include <begin_vertex>
      archPosition=position; archNormal=normal;`);
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
      uniform sampler2D archMap; uniform float archScale; varying vec3 archPosition; varying vec3 archNormal;`)
      .replace('#include <color_fragment>',`#include <color_fragment>
      vec3 an=abs(normalize(archNormal)); vec2 auv;
      if(an.y>an.x && an.y>an.z) auv=archPosition.xz;
      else if(an.x>an.z) auv=archPosition.zy; else auv=archPosition.xy;
      vec3 detail=texture2D(archMap,auv/archScale).rgb;
      diffuseColor.rgb *= 0.48 + detail*0.64;`);
  };
  material.customProgramCacheKey=()=>`architecture-${scale}`;
}
