export const GLASS_PASSAGE={x:2080,z:300,floor:-12,halfWidth:2.9,halfLength:36} as const;
export function insideGlassPassage(x:number,z:number) {
  const p=GLASS_PASSAGE;
  return Math.abs(x-p.x)<p.halfWidth && Math.abs(z-p.z)<p.halfLength;
}
