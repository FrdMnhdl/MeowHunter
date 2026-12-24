// Fast 2D spatial hash grid on X-Z plane for O(1) nearby enemy queries without per-frame GC churn

export class SpatialGrid {
  constructor(cellSize = 3.5) {
    this.cellSize = cellSize;
    this.invCellSize = 1 / cellSize;
    this.cells = new Map();
    this._bucketPool = [];
  }

  clear() {
    for (const bucket of this.cells.values()) {
      bucket.length = 0;
      this._bucketPool.push(bucket);
    }
    this.cells.clear();
  }

  _key(cx, cz) {
    // Pack signed integer grid coords into single integer key (supports coords up to +/- 32767)
    return ((cx + 32768) << 16) | ((cz + 32768) & 0xffff);
  }

  insert(entity) {
    const cx = Math.floor(entity.x * this.invCellSize);
    const cz = Math.floor(entity.z * this.invCellSize);
    const key = this._key(cx, cz);
    let bucket = this.cells.get(key);
    if (!bucket) {
      bucket = this._bucketPool.length > 0 ? this._bucketPool.pop() : [];
      this.cells.set(key, bucket);
    }
    bucket.push(entity);
  }

  // Writes matching entities into caller-provided `out` array to avoid allocations
  queryRadius(x, z, radius, out) {
    out.length = 0;
    const rSq = radius * radius;
    const minX = Math.floor((x - radius) * this.invCellSize);
    const maxX = Math.floor((x + radius) * this.invCellSize);
    const minZ = Math.floor((z - radius) * this.invCellSize);
    const maxZ = Math.floor((z + radius) * this.invCellSize);

    for (let cx = minX; cx <= maxX; cx++) {
      for (let cz = minZ; cz <= maxZ; cz++) {
        const bucket = this.cells.get(this._key(cx, cz));
        if (!bucket) continue;
        for (let i = 0; i < bucket.length; i++) {
          const e = bucket[i];
          if (!e.active) continue;
          const dx = e.x - x;
          const dz = e.z - z;
          if (dx * dx + dz * dz <= rSq) {
            out.push(e);
          }
        }
      }
    }
    return out;
  }

  findNearest(x, z, maxRange, predicate = null) {
    let best = null;
    let bestDistSq = maxRange * maxRange;
    const minX = Math.floor((x - maxRange) * this.invCellSize);
    const maxX = Math.floor((x + maxRange) * this.invCellSize);
    const minZ = Math.floor((z - maxRange) * this.invCellSize);
    const maxZ = Math.floor((z + maxRange) * this.invCellSize);

    for (let cx = minX; cx <= maxX; cx++) {
      for (let cz = minZ; cz <= maxZ; cz++) {
        const bucket = this.cells.get(this._key(cx, cz));
        if (!bucket) continue;
        for (let i = 0; i < bucket.length; i++) {
          const e = bucket[i];
          if (!e.active) continue;
          if (predicate && !predicate(e)) continue;
          const dx = e.x - x;
          const dz = e.z - z;
          const dSq = dx * dx + dz * dz;
          if (dSq < bestDistSq) {
            bestDistSq = dSq;
            best = e;
          }
        }
      }
    }
    return best;
  }
}
