import { Vector2 } from 'three';

export const VisualFilterShader = {
  uniforms: {
    tDiffuse: { value: null }, resolution: { value: new Vector2(1, 1) }, style: { value: 0 },
  },
  vertexShader: `varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 resolution; uniform float style; varying vec2 vUv;
    float lum(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
    void main() {
      vec4 src = texture2D(tDiffuse, vUv); vec3 c = src.rgb;
      if (style > 0.5 && style < 1.5) {
        vec2 px = 1.0 / resolution;
        float edge = abs(lum(texture2D(tDiffuse, vUv + vec2(px.x,0.0)).rgb) - lum(c))
                   + abs(lum(texture2D(tDiffuse, vUv + vec2(0.0,px.y)).rgb) - lum(c));
        c = floor(c * 12.0 + 0.5) / 12.0;
        c *= 1.0 - smoothstep(0.07, 0.24, edge) * 0.72;
      } else if (style > 1.5) {
        float l = lum(c); c = mix(vec3(l), c, 1.12);
        c *= mix(vec3(0.94,0.98,1.05), vec3(1.05,1.01,0.95), smoothstep(0.18,0.85,l));
        float v = dot(vUv - 0.5, vUv - 0.5); c *= 1.0 - v * 0.19;
      }
      gl_FragColor = vec4(c, src.a);
    }`,
};

export const DetailShader = {
  uniforms: { tDiffuse: { value: null }, resolution: { value: new Vector2(1,1) } },
  vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
  fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 resolution; varying vec2 vUv;
    void main(){
      vec2 px=1.0/resolution; vec4 c=texture2D(tDiffuse,vUv);
      vec3 a=texture2D(tDiffuse,vUv+vec2(px.x,0.0)).rgb;
      vec3 b=texture2D(tDiffuse,vUv-vec2(px.x,0.0)).rgb;
      vec3 d=texture2D(tDiffuse,vUv+vec2(0.0,px.y)).rgb;
      vec3 e=texture2D(tDiffuse,vUv-vec2(0.0,px.y)).rgb;
      vec3 lo=min(c.rgb,min(min(a,b),min(d,e))), hi=max(c.rgb,max(max(a,b),max(d,e)));
      vec3 detail=c.rgb-(a+b+d+e)*0.25;
      gl_FragColor=vec4(clamp(c.rgb+detail*0.28,lo,hi),c.a);
    }`,
};
