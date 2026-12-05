// The real case (TotalSegmentator CT s0306, CC BY 4.0) told in four beats as `build` goes 0 -> 1:
// a 2D axial CT slice, the slice becoming a CT volume, the 3D anatomy growing out of the volume,
// and the finished surgical planning render. mode 'lap' shows the same case as wet tissue through a laparoscope.
// The first 2D slice is the case's real CT; the stacked slices behind it are cut from this case's own meshes.
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { ANATOMY, DS } from './style.js';
import { clamp01, range, smooth } from '../scroll.js';

const url = (id) => `${import.meta.env.BASE_URL}models/${id}.glb`;
const IDS = ['liver', 'gallbladder', 'stomach', 'duodenum', 'pancreas', 'colon', 'portal_vein_and_splenic_vein',
  'cystic_duct', 'cystic_artery', 'common_bile_duct', 'common_hepatic_duct', 'right_hepatic_artery',
  'hepatocystic_fat', 'cystic_plate', 'body'];
const URLS = IDS.map(url);
URLS.forEach((u) => useGLTF.preload(u));

// Case space (glTF metres): +X patient's right, +Y superior, -Z anterior. Origin = region-of-interest centroid.
const CX = -0.07, CZ = 0.052;              // centre of the body footprint
const PANEL = 0.45;                        // CT panel edge
const X0 = CX - PANEL / 2, Z0 = CZ - PANEL / 2;
const STACK_N = 40, STACK_Y0 = -0.16, STACK_Y1 = 0.064;
const SLICE_Y = Array.from({ length: STACK_N }, (_, i) => STACK_Y0 + ((STACK_Y1 - STACK_Y0) * i) / (STACK_N - 1));
const HERO_I = SLICE_Y.reduce((b, y, i) => (Math.abs(y) < Math.abs(SLICE_Y[b]) ? i : b), 0);
const Y0 = SLICE_Y[HERO_I];                // the 2D slice cuts through the gallbladder
const SWEEP_Y0 = -0.215, SWEEP_Y1 = 0.072; // clip plane travel
const PIVOT = new THREE.Vector3(-0.035, 0.0, 0.035);
const ATLAS_COLS = 8, ATLAS_ROWS = 5, CELL = 256, HERO_N = 512;

// Camera presets, case space, group at the origin unscaled.
export const ANATOMY_CAMS = {
  slice: { pos: [CX, Y0, CZ - 1.2], target: [CX, Y0, CZ], fov: 35 },
  stack: { pos: [0.47, 0.56, -0.88], target: [CX, -0.05, CZ], fov: 35 },
  plan: { pos: [0.332, 0.045, -0.612], target: [-0.04, -0.02, 0.03], fov: 35 },
  lap: { pos: [0.0635, -0.0355, -0.0706], target: [-0.008, 0.004, 0.012], fov: 64 },
};

// The same presets for a group placed at `position` with uniform `scale`.
export function anatomyCams(position = [0, 0, 0], scale = 1) {
  const p = Array.isArray(position) ? position : [position.x, position.y, position.z];
  const tx = (v) => [p[0] + v[0] * scale, p[1] + v[1] * scale, p[2] + v[2] * scale];
  return Object.fromEntries(Object.entries(ANATOMY_CAMS).map(([k, c]) => [k, { pos: tx(c.pos), target: tx(c.target), fov: c.fov }]));
}

// ---------- CT slices cut from the case meshes ----------

function triangles(geo) {
  const pos = geo.attributes.position, idx = geo.index;
  const n = (idx ? idx.count : pos.count) / 3;
  const t = new Float32Array(n * 9);
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) {
    const v = idx ? idx.getX(i * 3 + k) : i * 3 + k;
    t[i * 9 + k * 3] = pos.getX(v); t[i * 9 + k * 3 + 1] = pos.getY(v); t[i * 9 + k * 3 + 2] = pos.getZ(v);
  }
  return t;
}

// Plane y = const through a triangle soup: flat list of segments [x1, z1, x2, z2].
function section(t, y) {
  const s = [];
  for (let i = 0; i < t.length; i += 9) {
    const a = t[i + 1] - y, b = t[i + 4] - y, c = t[i + 7] - y;
    if ((a > 0 && b > 0 && c > 0) || (a <= 0 && b <= 0 && c <= 0)) continue;
    const e = (p, q, dp, dq) => {
      if ((dp > 0) === (dq > 0)) return;
      const k = dp / (dp - dq);
      s.push(t[p] + (t[q] - t[p]) * k, t[p + 2] + (t[q + 2] - t[p + 2]) * k);
    };
    e(i, i + 3, a, b); e(i + 3, i + 6, b, c); e(i + 6, i, c, a);
  }
  return s;
}

// Even-odd scanline fill of a closed section into an N x N mask over the panel.
function fill(seg, N, mask) {
  const px = PANEL / N, xs = [];
  let zmin = Infinity, zmax = -Infinity;
  for (let i = 1; i < seg.length; i += 2) { zmin = Math.min(zmin, seg[i]); zmax = Math.max(zmax, seg[i]); }
  if (!(zmax > zmin)) return 0;
  const r0 = Math.max(0, Math.floor((zmin - Z0) / px - 0.5)), r1 = Math.min(N - 1, Math.ceil((zmax - Z0) / px - 0.5));
  let count = 0;
  for (let r = r0; r <= r1; r++) {
    const z = Z0 + (r + 0.5) * px;
    xs.length = 0;
    for (let i = 0; i < seg.length; i += 4) {
      const z1 = seg[i + 1], z2 = seg[i + 3];
      if ((z1 > z) !== (z2 > z)) xs.push(seg[i] + ((z - z1) * (seg[i + 2] - seg[i])) / (z2 - z1));
    }
    if (xs.length < 2) continue;
    xs.sort((p, q) => p - q);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const c0 = Math.max(0, Math.ceil((xs[k] - X0) / px - 0.5)), c1 = Math.min(N - 1, Math.floor((xs[k + 1] - X0) / px - 0.5));
      for (let c = c0; c <= c1; c++) { mask[r * N + c] = 1; count++; }
    }
  }
  return count;
}

function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const hash = (x, y, s) => { let h = (x * 374761393 + y * 668265263 + s * 1442695041) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
function vnoise(x, y, s) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = hash(ix, iy, s), b = hash(ix + 1, iy, s), c = hash(ix, iy + 1, s), d = hash(ix + 1, iy + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const srgbBytes = (hex) => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };

// Display intensity in an abdominal window (0 air, ~0.2 fat, ~0.5 muscle, ~0.6 liver, 1 bone).
const ORGANS = [
  ['colon', 0.45, ANATOMY.bowel], ['stomach', 0.5, ANATOMY.bowel], ['duodenum', 0.47, ANATOMY.bowel],
  ['pancreas', 0.54, ANATOMY.pancreas], ['liver', 0.61, ANATOMY.liver], ['gallbladder', 0.33, ANATOMY.gallbladder],
  ['portal_vein_and_splenic_vein', 0.86, ANATOMY.vein], ['common_bile_duct', 0.3, ANATOMY.duct],
  ['common_hepatic_duct', 0.3, ANATOMY.duct], ['cystic_duct', 0.3, ANATOMY.duct],
  ['cystic_artery', 0.95, ANATOMY.artery], ['right_hepatic_artery', 0.95, ANATOMY.artery],
];

function ctSlice(T, y, N, seed) {
  const NN = N * N, px = PANEL / N;
  const F = new Float32Array(NN), lab = new Uint8ClampedArray(NN * 4);
  const body = new Uint8Array(NN);
  if (!fill(section(T.body, y), N, body)) return { F, lab };
  let sc = 0, sr = 0, n = 0, cmin = N, cmax = 0, rmax = 0;
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (body[r * N + c]) { sc += c; sr += r; n++; cmin = Math.min(cmin, c); cmax = Math.max(cmax, c); rmax = Math.max(rmax, r); }
  const gc = sc / n, gr = sr / n;
  const inBody = (c, r, s) => { const qc = Math.round(gc + (c - gc) / s), qr = Math.round(gr + (r - gr) / s); return qc >= 0 && qr >= 0 && qc < N && qr < N && body[qr * N + qc] === 1; };
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
    if (!body[r * N + c]) continue;
    F[r * N + c] = !inBody(c, r, 0.985) ? 0.52 : !inBody(c, r, 0.94) ? 0.17 : !inBody(c, r, 0.905) ? 0.47 : 0.21;
  }
  const wx = (c) => X0 + (c + 0.5) * px, wz = (r) => Z0 + (r + 0.5) * px;
  const xm = wx((cmin + cmax) / 2), zb = wz(rmax);
  // Ellipse in metres, optionally rotated, only inside the body.
  const ell = (x, z, rx, rz, val, rot = 0, any = false) => {
    const rr = Math.max(rx, rz);
    const c0 = Math.max(0, Math.floor((x - rr - X0) / px)), c1 = Math.min(N - 1, Math.ceil((x + rr - X0) / px));
    const r0 = Math.max(0, Math.floor((z - rr - Z0) / px)), r1 = Math.min(N - 1, Math.ceil((z + rr - Z0) / px));
    const co = Math.cos(rot), si = Math.sin(rot);
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
      const dx = wx(c) - x, dz = wz(r) - z, u = (dx * co + dz * si) / rx, v = (-dx * si + dz * co) / rz;
      if (u * u + v * v <= 1 && (any || body[r * N + c])) F[r * N + c] = val;
    }
  };
  // Back: paraspinal muscles, vertebra, psoas
  ell(xm - 0.03, zb - 0.034, 0.027, 0.022, 0.48); ell(xm + 0.03, zb - 0.034, 0.027, 0.022, 0.48);
  ell(xm, zb - 0.062, 0.013, 0.012, 0.95); ell(xm, zb - 0.062, 0.0075, 0.0068, 0.33);
  ell(xm, zb - 0.036, 0.0045, 0.014, 0.93);
  ell(xm - 0.021, zb - 0.07, 0.013, 0.0045, 0.9, -0.25); ell(xm + 0.021, zb - 0.07, 0.013, 0.0045, 0.9, 0.25);
  ell(xm, zb - 0.09, 0.021, 0.018, 0.98); ell(xm, zb - 0.09, 0.0175, 0.0145, 0.68);
  if (y < -0.06) { const k = smooth(range(-y, 0.06, 0.16)); ell(xm - 0.036, zb - 0.088, 0.009 + 0.008 * k, 0.01 + 0.007 * k, 0.48); ell(xm + 0.036, zb - 0.088, 0.009 + 0.008 * k, 0.01 + 0.007 * k, 0.48); }
  // Kidneys (right one lower), cortex bright, hilum darker
  const kid = (x, lo, hi, rot) => { if (y < lo || y > hi) return; const p = Math.pow(Math.sin((Math.PI * (y - lo)) / (hi - lo)), 0.6); ell(x, zb - 0.078, 0.03 * p, 0.021 * p, 0.76, rot); ell(x + Math.sign(xm - x) * 0.008 * p, zb - 0.08, 0.012 * p, 0.009 * p, 0.42, rot); };
  kid(xm + 0.078, -0.15, -0.015, 0.55); kid(xm - 0.078, -0.13, 0.005, -0.55);
  // Ribs near the wall on the upper slices
  if (y > -0.1) {
    const rx = (wx(cmax) - wx(cmin)) / 2 * 0.9, rz = (zb - wz(Math.round(gr - (rmax - gr)))) / 2 * 0.9, cz0 = zb - rz / 0.9 - 0.002;
    const angs = [10, 32, 55, 125, 148, 170, 192, 212, 328, 348];
    for (const a0 of angs) { const a = ((a0 + y * 260) * Math.PI) / 180; ell(xm + Math.cos(a) * rx, cz0 + Math.sin(a) * rz, 0.0055, 0.004, 0.94, a); }
  }
  // CT table under the back
  for (let c = 0; c < N; c++) {
    const x = wx(c), d = x - xm; if (Math.abs(d) > 0.19) continue;
    const zt = zb + 0.017 - 1.1 * d * d;
    for (let r = 0; r < N; r++) {
      if (body[r * N + c]) continue;
      const z = wz(r);
      if (Math.abs(z - zt) < 0.0028) F[r * N + c] = 0.55; else if (Math.abs(z - zt - 0.012) < 0.0018) F[r * N + c] = 0.34;
    }
  }
  // Organs from the meshes
  const rand = rng(seed);
  const m = new Uint8Array(NN);
  for (const [id, val, hex] of ORGANS) {
    m.fill(0);
    if (!T[id] || !fill(section(T[id], y), N, m)) continue;
    const [lr, lg, lb] = srgbBytes(hex);
    let oc = 0, or = 0, on = 0, ormin = N, ormax = 0;
    for (let i = 0; i < NN; i++) if (m[i]) { oc += i % N; or += (i / N) | 0; on++; ormin = Math.min(ormin, (i / N) | 0); ormax = Math.max(ormax, (i / N) | 0); }
    oc /= on; or /= on;
    const inOrg = (c, r, s) => { const qc = Math.round(oc + (c - oc) / s), qr = Math.round(or + (r - or) / s); return qc >= 0 && qr >= 0 && qc < N && qr < N && m[qr * N + qc] === 1; };
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
      const i = r * N + c; if (!m[i]) continue;
      let v = val;
      const nx = (wx(c) / 0.012), nz = (wz(r) / 0.012);
      if (id === 'colon') v = vnoise(nx, nz, seed) > 0.58 ? 0.03 : val + 0.04 * (vnoise(nx * 3, nz * 3, 7) - 0.5);
      else if (id === 'stomach' || id === 'duodenum') { if (inOrg(c, r, 0.82)) v = r < ormin + 0.3 * (ormax - ormin) && id === 'stomach' ? 0.02 : 0.37; }
      else if (id === 'liver') v = val + 0.05 * (vnoise(nx * 1.5, nz * 1.5, 3) - 0.5);
      F[i] = v;
      lab[i * 4] = lr; lab[i * 4 + 1] = lg; lab[i * 4 + 2] = lb; lab[i * 4 + 3] = 255;
    }
    if (id === 'liver') { // portal-phase vessel cross-sections
      for (let k = 0; k < 14; k++) {
        const c = Math.floor(rand() * N), r = Math.floor(rand() * N);
        if (!m[r * N + c]) continue;
        const rr = 0.002 + rand() * 0.0035, x = wx(c), z = wz(r), rp = Math.ceil(rr / px);
        for (let dr = -rp; dr <= rp; dr++) for (let dc = -rp; dc <= rp; dc++) {
          const q = (r + dr) * N + c + dc; if (r + dr < 0 || r + dr >= N || c + dc < 0 || c + dc >= N || !m[q]) continue;
          if ((dr * px) ** 2 + (dc * px) ** 2 <= rr * rr) F[q] = 0.82;
        }
      }
    }
  }
  // Great vessels in front of the spine (drawn over organs)
  ell(xm - 0.014, zb - 0.122, 0.0115, 0.011, 0.92);
  if (y < 0.05) ell(xm + 0.024, zb - 0.118, 0.013, 0.0095, 0.74, 0.3);
  // Blur ([1 2 1] twice each way) then noise
  const tmp = new Float32Array(NN);
  for (let pass = 0; pass < 2; pass++) {
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) { const i = r * N + c; tmp[i] = (F[i - (c > 0)] + 2 * F[i] + F[i + (c < N - 1)]) / 4; }
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) { const i = r * N + c; F[i] = (tmp[i - (r > 0) * N] + 2 * tmp[i] + tmp[i + (r < N - 1) * N]) / 4; }
  }
  for (let i = 0; i < NN; i++) if (F[i] > 0.06) F[i] += (rand() + rand() - 1) * 0.045;
  return { F, lab };
}

function blit(ctx, { F, lab }, N, ox, oy, labCtx) {
  const g = ctx.createImageData(N, N), l = labCtx.createImageData(N, N);
  for (let i = 0; i < N * N; i++) {
    const v = Math.max(0, Math.min(255, Math.round(F[i] * 255)));
    g.data[i * 4] = g.data[i * 4 + 1] = g.data[i * 4 + 2] = v; g.data[i * 4 + 3] = 255;
  }
  l.data.set(lab);
  ctx.putImageData(g, ox, oy); labCtx.putImageData(l, ox, oy);
}

function canvasTex(w, h) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const ctx = cv.getContext('2d', { willReadFrequently: false });
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, w, h);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.NoColorSpace; // display values, linearised in the shader
  return { cv, ctx, tex };
}

// The 2D slice the story opens on is this case's real CT: subject s0306, the axial slice with the
// largest gallbladder (pipeline/reference/case_001.png, TotalSegmentator, CC BY 4.0). It is fitted to
// the body outline cut from the meshes at Y0, so the mesh outlines land on the real organs.
const CT_URL = `${import.meta.env.BASE_URL}media/ct_case001.png`;

function bodyBox(Tbody, y, N) {
  const m = new Uint8Array(N * N);
  if (!fill(section(Tbody, y), N, m)) return null;
  let c0 = N, c1 = 0, r0 = N, r1 = 0;
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (m[r * N + c]) { c0 = Math.min(c0, c); c1 = Math.max(c1, c); r0 = Math.min(r0, r); r1 = Math.max(r1, r); }
  return { c0, c1, r0, r1 };
}

function drawRealSlice(ctx, tex, box, N) {
  if (!box) return;
  const img = new Image();
  img.onload = () => {
    const w = img.naturalWidth, h = img.naturalHeight;
    const off = document.createElement('canvas'); off.width = w; off.height = h;
    const o = off.getContext('2d', { willReadFrequently: true });
    // Radiological view puts the patient's right on the left; canvas columns run from the patient's left.
    o.translate(w, 0); o.scale(-1, 1); o.drawImage(img, 0, 0);
    const d = o.getImageData(0, 0, w, h).data;
    // Body = the connected region around the spine, so the table and corner letters are left out.
    let seed = -1, best = 0;
    for (let y = Math.floor(h * 0.3); y < h * 0.8; y++) for (let x = Math.floor(w * 0.35); x < w * 0.65; x++) { const v = d[(y * w + x) * 4]; if (v > best) { best = v; seed = y * w + x; } }
    if (seed < 0) return;
    const seen = new Uint8Array(w * h), stack = [seed];
    let x0 = w, x1 = 0, y0 = h, y1 = 0;
    seen[seed] = 1;
    while (stack.length) {
      const i = stack.pop(), x = i % w, y = (i / w) | 0;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      for (const j of [i - 1, i + 1, i - w, i + w]) {
        if (j < 0 || j >= w * h || seen[j] || Math.abs((j % w) - x) > 1) continue;
        seen[j] = 1;
        if (d[j * 4] > 20) stack.push(j);
      }
    }
    const sx = (box.c1 - box.c0) / Math.max(1, x1 - x0), sy = (box.r1 - box.r0) / Math.max(1, y1 - y0);
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, N, N);
    ctx.drawImage(off, box.c0 - x0 * sx, box.r0 - y0 * sy, w * sx, h * sy);
    tex.needsUpdate = true;
  };
  img.src = CT_URL;
}

function buildCT(T) {
  const atlas = canvasTex(ATLAS_COLS * CELL, ATLAS_ROWS * CELL), atlasLab = canvasTex(ATLAS_COLS * CELL, ATLAS_ROWS * CELL);
  atlasLab.ctx.clearRect(0, 0, atlasLab.cv.width, atlasLab.cv.height);
  SLICE_Y.forEach((y, i) => blit(atlas.ctx, ctSlice(T, y, CELL, 11 + i), CELL, (i % ATLAS_COLS) * CELL, Math.floor(i / ATLAS_COLS) * CELL, atlasLab.ctx));
  const hero = canvasTex(HERO_N, HERO_N), heroLab = canvasTex(HERO_N, HERO_N);
  heroLab.ctx.clearRect(0, 0, HERO_N, HERO_N);
  blit(hero.ctx, ctSlice(T, Y0, HERO_N, 5), HERO_N, 0, 0, heroLab.ctx);
  drawRealSlice(hero.ctx, hero.tex, bodyBox(T.body, Y0, HERO_N), HERO_N); // replaces the drawn slice once loaded
  for (const t of [atlas.tex, atlasLab.tex]) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; }
  hero.tex.anisotropy = heroLab.tex.anisotropy = 4;
  return { atlas: atlas.tex, atlasLab: atlasLab.tex, hero: hero.tex, heroLab: heroLab.tex };
}

// ---------- materials ----------

const SLICE_VERT = /* glsl */`
varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

const SLICE_FRAG = /* glsl */`
uniform sampler2D uCT, uLab;
uniform vec4 uCell; uniform vec2 uTexel;
uniform float uOpacity, uBg, uSeg, uSegFill, uScan, uHi, uFrame, uGlass, uTime, uGain;
uniform vec3 uTeal, uPanel;
varying vec2 vUv;
void main() {
  vec2 uv = uCell.xy + vUv * uCell.zw;
  float g = texture2D(uCT, uv).r;
  vec4 lab = texture2D(uLab, uv);
  vec4 l1 = texture2D(uLab, uv + vec2(uTexel.x, 0.0)), l2 = texture2D(uLab, uv - vec2(uTexel.x, 0.0));
  vec4 l3 = texture2D(uLab, uv + vec2(0.0, uTexel.y)), l4 = texture2D(uLab, uv - vec2(0.0, uTexel.y));
  float edge = clamp((length(l1 - l2) + length(l3 - l4)) * 1.2, 0.0, 1.0);
  vec3 labc = (l1.rgb * l1.a + l2.rgb * l2.a + l3.rgb * l3.a + l4.rgb * l4.a + lab.rgb * lab.a) / max(l1.a + l2.a + l3.a + l4.a + lab.a, 1e-3);
  vec3 col = vec3(g) * vec3(0.94, 0.985, 1.0);
  col = mix(col, mix(col, labc * (0.55 + 0.7 * g), 0.75), uSegFill * lab.a);
  col = mix(col, labc * 1.35 + 0.08, uSeg * edge);
  float a = smoothstep(0.05, 0.3, g) * uGain;
  a = max(a, uSeg * edge * 0.9);
  a = max(a, uSegFill * lab.a * 0.55 * uGain);
  // scan lines and a slow read-out sweep (only on the 2D panel)
  float sl = 0.5 + 0.5 * sin(vUv.y * 1100.0);
  col *= 1.0 - uScan * 0.14 * sl;
  float sw = fract(uTime * 0.16);
  float sweep = exp(-pow((sw - (1.0 - vUv.y)) * 26.0, 2.0)) * uScan;
  col += uTeal * sweep * 0.22 * (0.3 + g);
  // panel, frame with corner brackets, glass
  float d = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
  vec2 q = min(vUv, 1.0 - vUv);
  float corner = step(max(q.x, q.y), 0.09) * step(d, 0.008);
  float line = (1.0 - smoothstep(0.0012, 0.0032, abs(d - 0.004)));
  float frame = max(line * 0.45, corner) * uFrame;
  vec3 outc = mix(uPanel, col, clamp(a + (1.0 - uBg) , 0.0, 1.0));
  float alpha = max(mix(a, 1.0, uBg), uGlass);
  outc = mix(outc, uTeal, frame); alpha = max(alpha, frame);
  outc += uTeal * uHi * (0.35 + 0.9 * a); alpha = max(alpha, uHi * (0.18 + 0.6 * a));
  gl_FragColor = vec4(pow(max(outc, 0.0), vec3(2.2)), clamp(alpha, 0.0, 1.0) * uOpacity);
  #include <colorspace_fragment>
}`;

const SCAN_FRAG = /* glsl */`
uniform vec3 uTeal; uniform float uAmt;
varying vec2 vUv;
void main() {
  float d = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
  float frame = 1.0 - smoothstep(0.0, 0.006, d);
  vec2 gq = abs(fract(vUv * 12.0 - 0.5) - 0.5) / fwidth(vUv * 12.0);
  float grid = 1.0 - min(min(gq.x, gq.y), 1.0);
  float rad = 1.0 - smoothstep(0.15, 0.72, length(vUv - 0.5));
  vec3 c = uTeal * (frame * 1.4 + grid * 0.16 * rad + 0.05 * rad);
  gl_FragColor = vec4(pow(c, vec3(2.2)) * uAmt, 1.0);
  #include <colorspace_fragment>
}`;

const sv = (hex) => { const [r, g, b] = srgbBytes(hex); return new THREE.Vector3(r / 255, g / 255, b / 255); };

// Injects: discard above the clip height (case space), a teal glow band at the cut, and a fresnel rim.
function patch(mat, U, { rim = '#ffffff', amt = 0, pow = 2.5, alpha = 0 } = {}) {
  const own = { uRim: { value: new THREE.Color(rim) }, uRimAmt: { value: amt }, uRimPow: { value: pow }, uRimAlpha: { value: alpha } };
  mat.userData.rim = own;
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U, own);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vCaseY;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCaseY = transformed.y;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vCaseY;\nuniform float uClip, uBand, uGlowAmt, uRimAmt, uRimPow, uRimAlpha;\nuniform vec3 uGlow, uRim;')
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (vCaseY > uClip) discard;')
      .replace('#include <opaque_fragment>', `
        float fres = pow(1.0 - clamp(abs(dot(normalize(vViewPosition), normal)), 0.0, 1.0), uRimPow);
        outgoingLight += uRim * fres * uRimAmt;
        diffuseColor.a = clamp(diffuseColor.a + fres * uRimAlpha, 0.0, 1.0);
        float band = uGlowAmt * (1.0 - smoothstep(0.0, uBand, uClip - vCaseY));
        outgoingLight = mix(outgoingLight, uGlow * 2.2, band);
        diffuseColor.a = max(diffuseColor.a, band * 0.9);
        #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => 'dextra-anatomy-plan';
  return mat;
}

function planMaterials(U) {
  const S = (p, rim) => patch(new THREE.MeshStandardMaterial({ roughness: 0.5, metalness: 0, ...p }), U, rim);
  const faint = (color, opacity) => S({ color, transparent: true, opacity, depthWrite: false, roughness: 0.7, envMapIntensity: 0.4 }, { rim: '#FFE7DA', amt: 0.3, pow: 2.6, alpha: 0.16 });
  const tube = (color) => S({ color, roughness: 0.3, emissive: color, emissiveIntensity: 0.3 }, { rim: '#ffffff', amt: 0.35, pow: 2.0 });
  const artery = tube(ANATOMY.artery), duct = tube(ANATOMY.duct);
  return [
    { id: 'body', order: 9, mat: S({ color: '#000000', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, roughness: 1, envMapIntensity: 0 }, { rim: DS.brandBright, amt: 0.55, pow: 3.2, alpha: 0.5 }) },
    { id: 'colon', order: 1, mat: faint(ANATOMY.bowel, 0.06) },
    { id: 'stomach', order: 1, mat: faint(ANATOMY.bowel, 0.08) },
    { id: 'duodenum', order: 1, mat: faint(ANATOMY.bowel, 0.12) },
    { id: 'pancreas', order: 1, mat: faint(ANATOMY.pancreas, 0.16) },
    { id: 'hepatocystic_fat', order: 2, mat: faint(ANATOMY.fat, 0.1) },
    { id: 'portal_vein_and_splenic_vein', mat: tube(ANATOMY.vein) },
    { id: 'cystic_artery', mat: artery }, { id: 'right_hepatic_artery', mat: artery },
    { id: 'cystic_duct', mat: duct }, { id: 'common_bile_duct', mat: duct }, { id: 'common_hepatic_duct', mat: duct },
    { id: 'gallbladder', order: 3, mat: S({ color: ANATOMY.gallbladder, transparent: true, opacity: 0.82, roughness: 0.38, emissive: ANATOMY.gallbladder, emissiveIntensity: 0.15 }, { rim: '#D8F5C8', amt: 0.5, pow: 2.4, alpha: 0.3 }) },
    { id: 'liver', key: 'liver_back', order: 2, mat: S({ color: ANATOMY.liver, transparent: true, opacity: 0.1, depthWrite: false, side: THREE.BackSide }) },
    { id: 'liver', key: 'liver', order: 4, mat: S({ color: ANATOMY.liver, transparent: true, opacity: 0.3, depthWrite: false, roughness: 0.45, emissive: ANATOMY.liver, emissiveIntensity: 0.06 }, { rim: '#FFC7B5', amt: 0.85, pow: 2.2, alpha: 0.6 }) },
  ];
}

function lapMaterials() {
  const wet = (color, extra = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.45, metalness: 0, clearcoat: 0.6, clearcoatRoughness: 0.22, ...extra });
  const glow = (color) => wet(color, { emissive: color, emissiveIntensity: 0.16, roughness: 0.38 });
  const artery = glow('#B8362C'), duct = glow('#DCC07E');
  return [
    { id: 'colon', mat: wet('#C39A85') }, { id: 'stomach', mat: wet('#C8887C') }, { id: 'duodenum', mat: wet('#C98F7E') },
    { id: 'pancreas', mat: wet('#D2AA76') },
    { id: 'liver', mat: wet('#6A2419', { roughness: 0.4, clearcoat: 0.7 }) },
    { id: 'gallbladder', mat: wet('#6F8466', { roughness: 0.36, clearcoat: 0.75, sheen: 0.4, sheenColor: new THREE.Color('#A9C39A') }) },
    { id: 'portal_vein_and_splenic_vein', mat: glow('#55508C') },
    { id: 'cystic_artery', mat: artery }, { id: 'right_hepatic_artery', mat: artery },
    { id: 'cystic_duct', mat: duct }, { id: 'common_bile_duct', mat: duct }, { id: 'common_hepatic_duct', mat: duct },
    { id: 'hepatocystic_fat', order: 2, mat: wet('#D9B85E', { transparent: true, opacity: 0.55, depthWrite: false, roughness: 0.5 }) },
  ];
}

function firstGeometry(gltf) {
  let g = null;
  gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse((o) => {
    if (g || !o.isMesh) return;
    g = o.matrixWorld.equals(new THREE.Matrix4()) ? o.geometry : o.geometry.clone().applyMatrix4(o.matrixWorld);
  });
  return g;
}

// ---------- component ----------

export function Anatomy({ build, mode = 'plan', ...groupProps }) {
  const gltfs = useGLTF(URLS);
  const geos = useMemo(() => Object.fromEntries(IDS.map((id, i) => [id, firstGeometry(gltfs[i])])), gltfs); // eslint-disable-line react-hooks/exhaustive-deps

  const U = useMemo(() => ({ uClip: { value: 10 }, uBand: { value: 0.0055 }, uGlowAmt: { value: 0 }, uGlow: { value: new THREE.Color(DS.brandBright) } }), []);
  const plan = useMemo(() => planMaterials(U), [U]);
  const lap = useMemo(() => lapMaterials(), []);
  const ct = useMemo(() => buildCT(Object.fromEntries(Object.entries(geos).map(([k, g]) => [k, triangles(g)]))), [geos]);

  const slicePlane = useMemo(() => new THREE.PlaneGeometry(PANEL, PANEL).rotateX(-Math.PI / 2), []);
  const sliceMats = useMemo(() => {
    const base = (map, labMap, cell, texel) => new THREE.ShaderMaterial({
      vertexShader: SLICE_VERT, fragmentShader: SLICE_FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
      uniforms: {
        uCT: { value: map }, uLab: { value: labMap }, uCell: { value: cell }, uTexel: { value: texel },
        uOpacity: { value: 1 }, uBg: { value: 0 }, uSeg: { value: 0 }, uSegFill: { value: 0 }, uScan: { value: 0 }, uHi: { value: 0 },
        uFrame: { value: 0.2 }, uGlass: { value: 0 }, uTime: { value: 0 }, uGain: { value: 1 },
        uTeal: { value: sv(DS.brandBright) }, uPanel: { value: sv('#0B1730') },
      },
    });
    const texel = new THREE.Vector2(1 / (ATLAS_COLS * CELL), 1 / (ATLAS_ROWS * CELL));
    const stack = SLICE_Y.map((_, i) => {
      const cx = i % ATLAS_COLS, cy = Math.floor(i / ATLAS_COLS);
      // CanvasTexture flipY: canvas row 0 is v = 1
      const cell = new THREE.Vector4(cx / ATLAS_COLS + 0.5 / (ATLAS_COLS * CELL), 1 - (cy + 1) / ATLAS_ROWS + 0.5 / (ATLAS_ROWS * CELL), (1 - 1 / CELL) / ATLAS_COLS, (1 - 1 / CELL) / ATLAS_ROWS);
      return base(ct.atlas, ct.atlasLab, cell, texel);
    });
    const hero = base(ct.hero, ct.heroLab, new THREE.Vector4(0, 0, 1, 1), new THREE.Vector2(1 / HERO_N, 1 / HERO_N));
    return { stack, hero };
  }, [ct]);
  const scanMat = useMemo(() => new THREE.ShaderMaterial({
    vertexShader: SLICE_VERT, fragmentShader: SCAN_FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
    blending: THREE.AdditiveBlending, uniforms: { uTeal: { value: sv(DS.brandBright) }, uAmt: { value: 0 } },
  }), []);
  const scanPlane = useMemo(() => new THREE.PlaneGeometry(PANEL * 1.06, PANEL * 1.06).rotateX(-Math.PI / 2), []);

  const root = useRef(), spin = useRef(), planG = useRef(), lapG = useRef(), slicesG = useRef(), hero = useRef(), scan = useRef();
  const stackRefs = useRef([]);
  const light = useRef(), lightTarget = useRef();
  const tmp = useMemo(() => ({ v: new THREE.Vector3(), d: new THREE.Vector3(), s: new THREE.Vector3() }), []);

  useEffect(() => { if (light.current && lightTarget.current) light.current.target = lightTarget.current; }, []);
  useEffect(() => () => {
    [...plan, ...lap].forEach((p) => p.mat.dispose());
    [...sliceMats.stack, sliceMats.hero, scanMat].forEach((m) => m.dispose());
    Object.values(ct).forEach((t) => t.dispose());
  }, [plan, lap, sliceMats, scanMat, ct]);

  useFrame((state) => {
    const isLap = mode === 'lap';
    const b = isLap ? 1 : clamp01(build?.current ?? 1);
    const time = state.clock.elapsedTime;
    planG.current.visible = !isLap && b >= 0.55;
    lapG.current.visible = isLap;
    slicesG.current.visible = !isLap && b < 0.86;

    // Laparoscope light rides on the camera (intensity 0 in plan mode keeps the light count fixed)
    root.current.getWorldScale(tmp.s);
    if (isLap) {
      root.current.worldToLocal(tmp.v.copy(state.camera.position));
      light.current.position.copy(tmp.v);
      state.camera.getWorldDirection(tmp.d);
      root.current.worldToLocal(tmp.d.multiplyScalar(0.2 * tmp.s.x).add(state.camera.position));
      lightTarget.current.position.copy(tmp.d);
      light.current.intensity = 0.02 * tmp.s.x * tmp.s.x;
    } else light.current.intensity = 0;

    // Planning render: clip sweep, glow band, slow turn at the end
    const sweep = smooth(range(b, 0.55, 0.85));
    const clipY = isLap ? 10 : b < 0.55 ? -10 : b >= 0.85 ? 10 : SWEEP_Y0 + (SWEEP_Y1 - SWEEP_Y0) * sweep;
    U.uClip.value = clipY;
    U.uGlowAmt.value = isLap ? 0 : range(b, 0.55, 0.58) * (1 - range(b, 0.82, 0.85));
    const fin = smooth(range(b, 0.82, 1));
    spin.current.rotation.y = isLap ? 0 : Math.sin(time * 0.3) * 0.055 * fin;
    const liver = plan.find((p) => p.key === 'liver').mat;
    liver.opacity = 0.34 - 0.13 * fin;

    if (isLap || b >= 0.86) return;
    // 2D slice -> volume
    const flat = smooth(range(b, 0.25, 0.42));
    const theta = (Math.PI / 2) * (1 - flat);
    const h = sliceMats.hero.uniforms;
    hero.current.rotation.x = theta;
    hero.current.visible = b < 0.5;
    h.uOpacity.value = 1 - smooth(range(b, 0.4, 0.5));
    h.uBg.value = 1 - smooth(range(b, 0.26, 0.4));
    h.uScan.value = h.uBg.value;
    h.uFrame.value = 0.9 - 0.6 * flat;
    h.uSeg.value = smooth(range(b, 0.12, 0.24));
    h.uSegFill.value = 0;
    h.uTime.value = time;

    const segFill = smooth(range(b, 0.45, 0.6)), segLine = smooth(range(b, 0.42, 0.52));
    const maxD = Math.max(HERO_I, STACK_N - 1 - HERO_I);
    for (let i = 0; i < STACK_N; i++) {
      const m = stackRefs.current[i]; if (!m) continue;
      const u = sliceMats.stack[i].uniforms;
      const dd = Math.abs(i - HERO_I) / maxD;
      const k = smooth(range(b, 0.3 + 0.07 * dd, 0.46 + 0.09 * dd));
      const y = Y0 + (SLICE_Y[i] - Y0) * k;
      m.position.set(CX, y, CZ);
      m.rotation.x = theta;
      const appear = i === HERO_I ? smooth(range(b, 0.38, 0.48)) : smooth(range(k, 0.0, 0.3));
      const cut = b < 0.55 ? 1 : smooth(range(SLICE_Y[i] - clipY, -0.002, 0.012));
      u.uOpacity.value = appear * cut * (1 - smooth(range(b, 0.8, 0.86)));
      m.visible = u.uOpacity.value > 0.002;
      u.uGain.value = 0.42;
      u.uSeg.value = segLine; u.uSegFill.value = segFill;
      u.uFrame.value = 0.1; u.uGlass.value = 0.006;
      u.uHi.value = b >= 0.55 ? Math.exp(-(((SLICE_Y[i] - clipY) / 0.006) ** 2)) : 0;
    }
    scan.current.visible = b > 0.55 && b < 0.85;
    scan.current.position.set(CX, clipY, CZ);
    scanMat.uniforms.uAmt.value = range(b, 0.55, 0.58) * (1 - range(b, 0.82, 0.85));
  });

  return (
    <group ref={root} {...groupProps}>
      <group ref={spin} position={PIVOT}>
        <group position={[-PIVOT.x, -PIVOT.y, -PIVOT.z]}>
          <group ref={planG}>
            {plan.map((p) => <mesh key={p.key ?? p.id} geometry={geos[p.id]} material={p.mat} renderOrder={p.order ?? 0} />)}
          </group>
          <group ref={lapG} visible={false}>
            {lap.map((p) => <mesh key={p.id} geometry={geos[p.id]} material={p.mat} renderOrder={p.order ?? 0} />)}
          </group>
        </group>
      </group>
      <group ref={slicesG}>
        <mesh ref={hero} geometry={slicePlane} material={sliceMats.hero} position={[CX, Y0, CZ]} renderOrder={12} />
        {sliceMats.stack.map((m, i) => (
          <mesh key={i} ref={(el) => { stackRefs.current[i] = el; }} geometry={slicePlane} material={m} position={[CX, Y0, CZ]} renderOrder={10} visible={false} />
        ))}
        <mesh ref={scan} geometry={scanPlane} material={scanMat} renderOrder={11} visible={false} />
      </group>
      <spotLight ref={light} intensity={0} angle={0.8} penumbra={0.85} decay={2} distance={0} color="#FFF6EC" />
      <object3D ref={lightTarget} />
    </group>
  );
}
