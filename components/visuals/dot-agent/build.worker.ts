/*
 * Builds the dot cloud for the NEVCHUN bust off the main thread.
 *
 * Input: the bust mesh (positions, vertex normals, index) in model units.
 * Output: one dot per entry with world position, normal, a random seed, a part id and two depth
 * values (ridge, thin), ready to upload as buffer attributes.
 *
 * Parts: 0 shell (the bust), 3 visor frame, 4 visor lens, 5 ear modules, 6 crest fins.
 * Follows the point-cloud portrait method: area-weighted surface samples, a voxel cap so dense
 * regions don't swallow the budget, a visor fitted to the face, and per-dot depth from the local
 * neighbourhood. The sprig tucked into the source's hair becomes a glowing crest of fins, and
 * robotic ear modules sit on both sides of the head.
 */

type Msg = { pos: Float32Array; nrm: Float32Array | null; index: Uint32Array | null; total: number; seed: number }

const SCALE = 2.8
const LIFT = -0.68

/* Small seeded PRNG so a build is repeatable. */
function rng(seed: number) {
  let s = seed >>> 0
  return () => {
    s += 0x6d2b79f5
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

self.onmessage = (e: MessageEvent<Msg>) => {
  const { pos, nrm, index, total, seed } = e.data
  const R = rng(seed)
  const t0 = performance.now()

  /* ── 1. Area-weighted surface samples ─────────────────────────────── */
  const triCount = index ? index.length / 3 : pos.length / 9
  const vi = (t: number, k: number) => (index ? index[t * 3 + k] : t * 3 + k)
  const cum = new Float64Array(triCount)
  let area = 0
  for (let t = 0; t < triCount; t++) {
    const a = vi(t, 0) * 3, b = vi(t, 1) * 3, c = vi(t, 2) * 3
    const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2]
    const wx = pos[c] - pos[a], wy = pos[c + 1] - pos[a + 1], wz = pos[c + 2] - pos[a + 2]
    const cx = uy * wz - uz * wy, cy = uz * wx - ux * wz, cz = ux * wy - uy * wx
    area += Math.hypot(cx, cy, cz) * 0.5
    cum[t] = area
  }

  const N = total * 5
  const cp = new Float32Array(N * 3)
  const cn = new Float32Array(N * 3)
  for (let i = 0; i < N; i++) {
    const r = R() * area
    let lo = 0, hi = triCount - 1
    while (lo < hi) {
      const m = (lo + hi) >> 1
      if (cum[m] < r) lo = m + 1
      else hi = m
    }
    const a = vi(lo, 0) * 3, b = vi(lo, 1) * 3, c = vi(lo, 2) * 3
    let u = R(), v = R()
    if (u + v > 1) {
      u = 1 - u
      v = 1 - v
    }
    const w = 1 - u - v
    for (let k = 0; k < 3; k++) cp[i * 3 + k] = pos[a + k] * w + pos[b + k] * u + pos[c + k] * v
    let nx: number, ny: number, nz: number
    if (nrm) {
      nx = nrm[a] * w + nrm[b] * u + nrm[c] * v
      ny = nrm[a + 1] * w + nrm[b + 1] * u + nrm[c + 1] * v
      nz = nrm[a + 2] * w + nrm[b + 2] * u + nrm[c + 2] * v
    } else {
      const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2]
      const wx = pos[c] - pos[a], wy = pos[c + 1] - pos[a + 1], wz = pos[c + 2] - pos[a + 2]
      nx = uy * wz - uz * wy
      ny = uz * wx - ux * wz
      nz = ux * wy - uy * wx
    }
    const l = Math.hypot(nx, ny, nz) || 1
    cn[i * 3] = nx / l
    cn[i * 3 + 1] = ny / l
    cn[i * 3 + 2] = nz / l
  }

  /* Sprig region from the source model, drawn as glowing crest fins (part 6). */
  const isLeaf = (i: number) => {
    const x = cp[i * 3], y = cp[i * 3 + 1], z = cp[i * 3 + 2]
    return x > 0.13 && y > 0.6 && (x - 0.02) ** 2 + (z + 0.06) ** 2 > 0.035
  }

  /* Output buffers (filled part by part, bust last). */
  const P = new Float32Array(total * 3)
  const Nn = new Float32Array(total * 3)
  const part = new Float32Array(total)
  let k = 0
  const push = (x: number, y: number, z: number, nx: number, ny: number, nz: number, p: number) => {
    if (k >= total) return
    P[k * 3] = x
    P[k * 3 + 1] = y
    P[k * 3 + 2] = z
    const l = Math.hypot(nx, ny, nz) || 1
    Nn[k * 3] = nx / l
    Nn[k * 3 + 1] = ny / l
    Nn[k * 3 + 2] = nz / l
    part[k] = p
    k++
  }
  const jit = (s: number) => (R() - 0.5) * s

  /* ── 2. Visor fitted to the face ──────────────────────────────────── */
  const CELL = 0.01
  const GX0 = -0.32, GY0 = 0.2, GW = 64, GH = 25
  const hmap = new Float32Array(GW * GH).fill(-9)
  for (let i = 0; i < N; i++) {
    if (cn[i * 3 + 2] < 0.2) continue
    const x = cp[i * 3], y = cp[i * 3 + 1], z = cp[i * 3 + 2]
    if (x < -0.32 || x >= 0.32 || y < 0.2 || y >= 0.45) continue
    const gx = Math.floor((x - GX0) / CELL), gy = Math.floor((y - GY0) / CELL)
    const id = gy * GW + gx
    if (z > hmap[id]) hmap[id] = z
  }
  const face = (x: number, y: number) => {
    const gx = Math.floor((x - GX0) / CELL), gy = Math.floor((y - GY0) / CELL)
    let m = -9
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        const X = gx + dx, Y = gy + dy
        if (X < 0 || Y < 0 || X >= GW || Y >= GH) continue
        m = Math.max(m, hmap[Y * GW + X])
      }
    return m
  }
  const W = 0.215
  const CLEAR = 0.028
  const top = (x: number) => 0.378 - 0.022 * (x / W) ** 2
  const low = (x: number) => 0.282 + 0.032 * Math.exp(-((x / 0.034) ** 2)) + 0.026 * (x / W) ** 4
  let front = -9
  for (let x = -0.06; x <= 0.06; x += 0.005) for (let y = 0.3; y <= 0.36; y += 0.005) front = Math.max(front, face(x, y))
  front += CLEAR
  let wrap = Infinity
  for (let x = -W; x <= W + 1e-6; x += 0.01) {
    if (Math.abs(x) < 0.05) continue
    let need = -9
    for (let y = low(x); y <= top(x); y += 0.005) need = Math.max(need, face(x, y))
    if (need < -8) continue
    wrap = Math.min(wrap, (front - need - 0.7 * CLEAR) / (x * x))
  }
  if (!Number.isFinite(wrap) || wrap <= 0 || front < -8) wrap = 2.4
  if (front < -8) front = 0.32
  const vz = (x: number) => front - wrap * x * x
  const visor = (x: number, y: number, fwd: number, p: number) => push(x, y, vz(x) + fwd, 2 * wrap * x, 0, 1, p)

  for (let i = 0; i < 950; i++) {
    const x = (R() * 2 - 1) * W
    visor(x + jit(0.002), top(x) - R() * R() * 0.016, 0.004 + jit(0.002), 3)
  }
  for (let i = 0; i < 380; i++) {
    const x = (R() * 2 - 1) * W
    visor(x + jit(0.002), low(x) + jit(0.003), 0.002 + jit(0.002), 3)
  }
  for (const s of [-1, 1])
    for (let i = 0; i < 70; i++) {
      const x = s * W
      const y = low(x) + R() * (top(x) - low(x))
      visor(x + jit(0.004), y, jit(0.002), 3)
    }
  for (let i = 0; i < 1500; i++) {
    const x = (R() * 2 - 1) * W
    const y = low(x) + R() * (top(x) - low(x))
    visor(x, y, jit(0.002), 4)
  }
  for (const s of [-1, 1])
    for (let i = 0; i < 70; i++) {
      const f = R()
      const x = s * (W + 0.03 * f)
      push(x + jit(0.003), top(s * W) - 0.008 + jit(0.004), vz(s * W) - 0.15 * f, s, 0, 0.2, 3)
    }

  /* ── 3. Ear modules: a ring and a core on each side of the head ───── */
  let xmax = -9, xmin = 9, zsum = 0, zn = 0
  for (let i = 0; i < N; i++) {
    const y = cp[i * 3 + 1], z = cp[i * 3 + 2]
    if (y < 0.28 || y > 0.38 || Math.abs(z) > 0.12) continue
    const x = cp[i * 3]
    if (x > xmax) xmax = x
    if (x < xmin) xmin = x
    zsum += z
    zn++
  }
  if (xmax > -8 && xmin < 8 && zn) {
    const ez = zsum / zn - 0.02
    for (const [ex, s] of [
      [xmax + 0.012, 1],
      [xmin - 0.012, -1],
    ] as const) {
      const ey = 0.32
      const ring = (r: number, n: number, out: number) => {
        for (let i = 0; i < n; i++) {
          const a = R() * Math.PI * 2
          push(ex + s * out + jit(0.002), ey + Math.sin(a) * r + jit(0.002), ez + Math.cos(a) * r + jit(0.002), s, 0, 0, 5)
        }
      }
      ring(0.075, 360, 0)
      ring(0.05, 200, 0.008)
      for (let i = 0; i < 140; i++) {
        const a = R() * Math.PI * 2, r = Math.sqrt(R()) * 0.026
        push(ex + s * 0.014, ey + Math.sin(a) * r, ez + Math.cos(a) * r, s, 0, 0, 5)
      }
    }
  }

  /* Fins skip the voxel cap and keep 60% of their samples, so they read crisp and dense. */
  {
    let seen = 0
    for (let i = 0; i < N; i++) {
      if (!isLeaf(i)) continue
      if (seen++ % 5 < 3) push(cp[i * 3], cp[i * 3 + 1], cp[i * 3 + 2], cn[i * 3], cn[i * 3 + 1], cn[i * 3 + 2], 6)
    }
  }

  /* ── 4. Shell: voxel-capped even density for the rest ─────────────── */
  const need = total - k
  const V = 0.022
  const vox = new Map<number, number[]>()
  const key = (x: number, y: number, z: number) =>
    ((Math.floor(x / V) + 512) * 1024 + (Math.floor(y / V) + 512)) * 1024 + (Math.floor(z / V) + 512)
  for (let i = 0; i < N; i++) {
    if (isLeaf(i)) continue
    const id = key(cp[i * 3], cp[i * 3 + 1], cp[i * 3 + 2])
    let a = vox.get(id)
    if (!a) vox.set(id, (a = []))
    a.push(i)
  }
  const counts = Array.from(vox.values(), (a) => a.length)
  const goal = need * 1.8
  let lo = 1, hi = Math.max(...counts)
  while (lo < hi) {
    const m = (lo + hi) >> 1
    let s = 0
    for (const c of counts) s += Math.min(c, m)
    if (s >= goal) hi = m
    else lo = m + 1
  }
  const pool: number[] = []
  for (const a of vox.values()) for (let j = 0; j < Math.min(a.length, lo); j++) pool.push(a[j])
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(R() * (i + 1))
    ;[pool[i], pool[j]] = [pool[j], pool[i]]
  }
  for (let j = 0; j < need && j < pool.length; j++) {
    const i = pool[j]
    push(cp[i * 3], cp[i * 3 + 1], cp[i * 3 + 2], cn[i * 3], cn[i * 3 + 1], cn[i * 3 + 2], 0)
  }
  const count = k

  /* ── 5. Depth: ridge (stands proud vs sits in a crease) and thin ──── */
  const RR = 0.03
  const half = Math.floor(N / 2)
  const grid = new Map<number, number[]>()
  const gkey = (x: number, y: number, z: number) =>
    ((Math.floor(x / RR) + 512) * 1024 + (Math.floor(y / RR) + 512)) * 1024 + (Math.floor(z / RR) + 512)
  for (let i = 0; i < half; i++) {
    const id = gkey(cp[i * 3], cp[i * 3 + 1], cp[i * 3 + 2])
    let a = grid.get(id)
    if (!a) grid.set(id, (a = []))
    a.push(i)
  }
  const ridge = new Float32Array(count)
  const nc = new Float32Array(count)
  for (let d = 0; d < count; d++) {
    const x = P[d * 3], y = P[d * 3 + 1], z = P[d * 3 + 2]
    const gx = Math.floor(x / RR), gy = Math.floor(y / RR), gz = Math.floor(z / RR)
    let sx = 0, sy = 0, sz = 0, n = 0
    for (let a = -1; a <= 1; a++)
      for (let b = -1; b <= 1; b++)
        for (let c = -1; c <= 1; c++) {
          const cell = grid.get(((gx + a + 512) * 1024 + (gy + b + 512)) * 1024 + (gz + c + 512))
          if (!cell) continue
          for (const i of cell) {
            const dx = cp[i * 3] - x, dy = cp[i * 3 + 1] - y, dz = cp[i * 3 + 2] - z
            if (dx * dx + dy * dy + dz * dz > RR * RR) continue
            sx += dx
            sy += dy
            sz += dz
            n++
          }
        }
    nc[d] = n
    if (n) ridge[d] = -((sx / n) * Nn[d * 3] + (sy / n) * Nn[d * 3 + 1] + (sz / n) * Nn[d * 3 + 2]) / RR
  }
  const absR = Array.from(ridge, Math.abs).sort((a, b) => a - b)
  const p90 = absR[Math.floor(absR.length * 0.9)] || 1
  const sortedN = Array.from(nc).sort((a, b) => a - b)
  const median = sortedN[Math.floor(sortedN.length / 2)] || 1
  const shade = new Float32Array(count * 2)
  for (let d = 0; d < count; d++) {
    shade[d * 2] = Math.max(-1, Math.min(1, ridge[d] / p90))
    shade[d * 2 + 1] = Math.max(0, Math.min(1, 1 - nc[d] / (0.55 * median)))
  }

  /* ── 6. World placement, seeds, glint bounds ──────────────────────── */
  const rand = new Float32Array(count)
  let gx0 = 9, gx1 = -9
  for (let d = 0; d < count; d++) {
    P[d * 3] *= SCALE
    P[d * 3 + 1] = P[d * 3 + 1] * SCALE + LIFT
    P[d * 3 + 2] *= SCALE
    rand[d] = R()
    if (part[d] !== 0) {
      gx0 = Math.min(gx0, P[d * 3])
      gx1 = Math.max(gx1, P[d * 3])
    }
  }

  const out = {
    count,
    position: P.slice(0, count * 3),
    normal: Nn.slice(0, count * 3),
    part: part.slice(0, count),
    rand,
    shade,
    glint: [gx0, gx1] as [number, number],
    ms: Math.round(performance.now() - t0),
  }
  ;(self as unknown as Worker).postMessage(out, [out.position.buffer, out.normal.buffer, out.part.buffer, out.rand.buffer, out.shade.buffer])
}

export {}
