// Authoritative 2D/3D spatial collision engine for Amman 3D
// Prevents ANY car, helicopter, airplane, or drone from clipping through buildings,
// landmarks, fountains, trees, bridge pylons, traffic vehicles, or snow-capped mountains.

export interface BoxCollider {
  kind: 'box';
  x: number;
  z: number;
  halfW: number;
  halfD: number;
  cosR: number;
  sinR: number;
  minY: number;
  maxY: number;
  era2040Only?: boolean;
  tag?: string;
}

export interface CircleCollider {
  kind: 'circle';
  x: number;
  z: number;
  radius: number;
  minY: number;
  maxY: number;
  slopeCone?: boolean; // If true, radius tapers linearly from base at minY to 0 at maxY (mountains!)
  era2040Only?: boolean;
  tag?: string;
}

export type StaticCollider = BoxCollider | CircleCollider;

export interface PushResult {
  hit: boolean;
  x: number;
  z: number;
  nx: number;
  nz: number;
  penetration: number;
  tag?: string;
}

const CELL_SIZE = 72;

function cellKey(cx: number, cz: number): number {
  // Pack signed cell indices safely (-64..63) into a fast integer key
  return ((cx + 512) << 12) | (cz + 512);
}

export class CollisionWorld {
  public colliders: StaticCollider[] = [];
  private grid = new Map<number, StaticCollider[]>();

  clear() {
    this.colliders.length = 0;
    this.grid.clear();
  }

  private insert(c: StaticCollider, minX: number, maxX: number, minZ: number, maxZ: number) {
    this.colliders.push(c);
    const x0 = Math.floor(minX / CELL_SIZE);
    const x1 = Math.floor(maxX / CELL_SIZE);
    const z0 = Math.floor(minZ / CELL_SIZE);
    const z1 = Math.floor(maxZ / CELL_SIZE);
    for (let cx = x0; cx <= x1; cx++) {
      for (let cz = z0; cz <= z1; cz++) {
        const key = cellKey(cx, cz);
        let bucket = this.grid.get(key);
        if (!bucket) {
          bucket = [];
          this.grid.set(key, bucket);
        }
        bucket.push(c);
      }
    }
  }

  addBox(
    x: number,
    z: number,
    width: number,
    depth: number,
    minY: number,
    maxY: number,
    rotY = 0,
    era2040Only = false,
    tag?: string
  ) {
    const halfW = width * 0.5;
    const halfD = depth * 0.5;
    const cosR = Math.cos(rotY);
    const sinR = Math.sin(rotY);
    const boundX = Math.abs(halfW * cosR) + Math.abs(halfD * sinR);
    const boundZ = Math.abs(halfW * sinR) + Math.abs(halfD * cosR);
    this.insert(
      { kind: 'box', x, z, halfW, halfD, cosR, sinR, minY, maxY, era2040Only, tag },
      x - boundX,
      x + boundX,
      z - boundZ,
      z + boundZ
    );
  }

  addCircle(
    x: number,
    z: number,
    radius: number,
    minY: number,
    maxY: number,
    options?: { slopeCone?: boolean; era2040Only?: boolean; tag?: string }
  ) {
    this.insert(
      {
        kind: 'circle',
        x,
        z,
        radius,
        minY,
        maxY,
        slopeCone: options?.slopeCone,
        era2040Only: options?.era2040Only,
        tag: options?.tag,
      },
      x - radius,
      x + radius,
      z - radius,
      z + radius
    );
  }

  /**
   * Resolves a moving horizontal circle (car/plane/helicopter/drone) against all static colliders
   * overlapping the vertical interval [yBottom, yTop]. Performs 2 relaxation passes so corners never tunnel.
   */
  resolveCylinder(
    x: number,
    z: number,
    radius: number,
    yBottom: number,
    yTop: number,
    era2040Active: boolean,
    out?: PushResult
  ): PushResult {
    let curX = x;
    let curZ = z;
    let anyHit = false;
    let bestNx = 0;
    let bestNz = 0;
    let totalPen = 0;
    let hitTag: string | undefined;

    for (let pass = 0; pass < 2; pass++) {
      const x0 = Math.floor((curX - radius) / CELL_SIZE);
      const x1 = Math.floor((curX + radius) / CELL_SIZE);
      const z0 = Math.floor((curZ - radius) / CELL_SIZE);
      const z1 = Math.floor((curZ + radius) / CELL_SIZE);

      let passHit = false;
      for (let cx = x0; cx <= x1; cx++) {
        for (let cz = z0; cz <= z1; cz++) {
          const bucket = this.grid.get(cellKey(cx, cz));
          if (!bucket) continue;
          for (let i = 0; i < bucket.length; i++) {
            const c = bucket[i];
            if (c.era2040Only && !era2040Active) continue;
            if (yTop < c.minY || yBottom > c.maxY) continue;

            if (c.kind === 'circle') {
              let effR = c.radius;
              if (c.slopeCone) {
                const h = Math.max(0.01, c.maxY - c.minY);
                const t = Math.max(0, Math.min(1, (yBottom - c.minY) / h));
                effR = c.radius * (1 - t * 0.94);
              }
              const dx = curX - c.x;
              const dz = curZ - c.z;
              const minD = effR + radius;
              const dSq = dx * dx + dz * dz;
              if (dSq < minD * minD) {
                const d = Math.sqrt(dSq);
                const nx = d > 1e-4 ? dx / d : 1;
                const nz = d > 1e-4 ? dz / d : 0;
                const pen = minD - d;
                curX += nx * pen;
                curZ += nz * pen;
                anyHit = true;
                passHit = true;
                if (pen > totalPen) {
                  totalPen = pen;
                  bestNx = nx;
                  bestNz = nz;
                  hitTag = c.tag;
                }
              }
            } else {
              // Oriented box in local coordinates (inverse of Three.js Y rotation!)
              // Three.js rotation.y = theta maps local (lx, lz) -> (lx*cos + lz*sin, -lx*sin + lz*cos)
              // So inverse maps world (dx, dz) -> (dx*cos - dz*sin, dx*sin + dz*cos)
              const dx = curX - c.x;
              const dz = curZ - c.z;
              const lx = dx * c.cosR - dz * c.sinR;
              const lz = dx * c.sinR + dz * c.cosR;

              const clx = Math.max(-c.halfW, Math.min(c.halfW, lx));
              const clz = Math.max(-c.halfD, Math.min(c.halfD, lz));
              const ox = lx - clx;
              const oz = lz - clz;
              const dSq = ox * ox + oz * oz;

              if (dSq < radius * radius) {
                let nLx = 0;
                let nLz = 0;
                let pen = 0;
                if (dSq > 1e-6) {
                  const d = Math.sqrt(dSq);
                  nLx = ox / d;
                  nLz = oz / d;
                  pen = radius - d;
                } else {
                  // Center is strictly inside box — push out nearest face!
                  const penX = c.halfW - Math.abs(lx);
                  const penZ = c.halfD - Math.abs(lz);
                  if (penX < penZ) {
                    nLx = lx >= 0 ? 1 : -1;
                    pen = penX + radius;
                  } else {
                    nLz = lz >= 0 ? 1 : -1;
                    pen = penZ + radius;
                  }
                }
                // Rotate normal back to world space
                const wNx = nLx * c.cosR + nLz * c.sinR;
                const wNz = -nLx * c.sinR + nLz * c.cosR;
                curX += wNx * pen;
                curZ += wNz * pen;
                anyHit = true;
                passHit = true;
                if (pen > totalPen) {
                  totalPen = pen;
                  bestNx = wNx;
                  bestNz = wNz;
                  hitTag = c.tag;
                }
              }
            }
          }
        }
      }
      if (!passHit) break;
    }

    if (out) {
      out.hit = anyHit;
      out.x = curX;
      out.z = curZ;
      out.nx = bestNx;
      out.nz = bestNz;
      out.penetration = totalPen;
      out.tag = hitTag;
      return out;
    }
    return { hit: anyHit, x: curX, z: curZ, nx: bestNx, nz: bestNz, penetration: totalPen, tag: hitTag };
  }
}

export const ammanCollisions = new CollisionWorld();
