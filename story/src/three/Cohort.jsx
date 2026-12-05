// Cohort projection: `total` clay figures on a grid on a low plinth. As `reveal` goes 0 -> 1 the
// `seats` figures in the front rows (-Z side, toward the cameras) stay white and rise a little, the rest fade to grey,
// go translucent and sink, in a wave from the seated block toward the back. A thin teal outline
// draws around the seated block. Instanced: one draw call per figure part.
import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { CLAY, DS } from './style.js';
import { range, smooth } from '../scroll.js';

const GRID_W = 8;           // meters across the widest row
const BASE_SPACING = 0.42;  // figure geometry is authored for this spacing, scaled to fit
const PLINTH_H = 0.06;
const LINE_W = 0.022;
const FADE_TO = new THREE.Color('#9A9A96');
const WHITE = new THREE.Color(CLAY.white);

export const COHORT_CAMS = {
  wide: { pos: [-4.6, 5.6, -8.4], target: [0.2, 0.1, -0.2], fov: 36 },
  low: { pos: [-4.3, 0.55, -3.7], target: [1.1, 0.28, -0.85], fov: 34 },
};
export function cohortCams([x, y, z] = [0, 0, 0]) {
  const off = (p) => [p[0] + x, p[1] + y, p[2] + z];
  return Object.fromEntries(Object.entries(COHORT_CAMS).map(([k, c]) => [k, { pos: off(c.pos), target: off(c.target), fov: c.fov }]));
}

// Figure parts in figure space (feet at y = 0), ~0.34 m tall at base spacing.
function bodyGeometry() {
  const pts = [[0.001, 0], [0.078, 0.004], [0.07, 0.06], [0.061, 0.15], [0.069, 0.212], [0.05, 0.243], [0.001, 0.252]]
    .map(([r, y]) => new THREE.Vector2(r, y));
  const g = new THREE.LatheGeometry(pts, 12);
  g.scale(1, 1, 0.78);
  return g;
}
function headGeometry() {
  const g = new THREE.SphereGeometry(0.05, 11, 8);
  g.translate(0, 0.3, 0);
  return g;
}

// Per-instance alpha: an instanced float attribute multiplied into the fragment alpha.
function makeFigureMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: CLAY.roughness, metalness: 0, transparent: true });
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float instanceAlpha;\nvarying float vInstAlpha;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvInstAlpha = instanceAlpha;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vInstAlpha;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.a *= vInstAlpha;');
  };
  m.customProgramCacheKey = () => 'cohort-instance-alpha';
  return m;
}

const hash = (i) => {
  const s = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

function buildLayout(total, seats) {
  total = Math.max(1, Math.floor(total));
  seats = Math.max(0, Math.min(total, Math.floor(seats)));
  const cols = Math.max(1, Math.round(Math.sqrt(total * 2)));
  const rows = Math.ceil(total / cols);
  const spacing = cols > 1 ? GRID_W / (cols - 1) : BASE_SPACING;
  const scale = spacing / BASE_SPACING;
  const zFront = -((rows - 1) / 2) * spacing; // front row at -Z
  const rowCount = (r) => (r < rows - 1 ? cols : total - cols * (rows - 1));
  const rowX0 = (r) => -((rowCount(r) - 1) / 2) * spacing;

  // Figures listed back row first so translucent ones blend correctly from the front cameras.
  const n = total;
  const x = new Float32Array(n), z = new Float32Array(n), s = new Float32Array(n), delay = new Float32Array(n);
  const seat = new Uint8Array(n);
  const F = Math.floor(seats / cols), p = seats % cols; // full seated rows, seats in the next row
  const blockRows = F + (p > 0 ? 1 : 0);
  let i = 0;
  for (let r = rows - 1; r >= 0; r--) {
    const cnt = rowCount(r);
    for (let c = 0; c < cnt; c++) {
      const idx = r * cols + c; // order from the front-left
      x[i] = rowX0(r) + c * spacing + (hash(idx) - 0.5) * spacing * 0.08;
      z[i] = zFront + r * spacing + (hash(idx + 91) - 0.5) * spacing * 0.08;
      s[i] = scale * (0.93 + hash(idx + 7) * 0.12);
      seat[i] = idx < seats ? 1 : 0;
      const cx = Math.abs(c - (cnt - 1) / 2) / Math.max(1, cnt / 2);
      if (seat[i]) delay[i] = 0.04 + 0.12 * (r / Math.max(1, blockRows));
      else delay[i] = 0.08 + 0.4 * Math.min(1, (r - F) / Math.max(1, rows - F)) + 0.06 * cx + 0.03 * hash(idx + 3);
      i++;
    }
  }

  // Outline of the seated block, half a spacing outside the figures.
  const half = spacing / 2;
  const xL = -((cols - 1) / 2) * spacing - half, xR = -xL;
  const zE = (r) => zFront - half + r * spacing;
  let poly = [];
  if (seats > 0) {
    const rowL = rowX0(F) - half, stepX = rowL + p * spacing;
    if (F === 0) poly = [[rowL, zE(0)], [stepX, zE(0)], [stepX, zE(1)], [rowL, zE(1)]];
    else if (p === 0) poly = [[xL, zE(0)], [xR, zE(0)], [xR, zE(F)], [xL, zE(F)]];
    else poly = [[xL, zE(0)], [xR, zE(0)], [xR, zE(F)], [stepX, zE(F)], [stepX, zE(F + 1)], [rowL, zE(F + 1)], [rowL, zE(F)], [xL, zE(F)]];
    poly = poly.filter((q, k) => {
      const prev = poly[(k + poly.length - 1) % poly.length];
      return Math.hypot(q[0] - prev[0], q[1] - prev[1]) > 1e-6;
    });
  }
  const width = xR - xL, depth = rows * spacing;
  return { n, x, z, s, delay, seat, poly, width, depth, spacing };
}

// Flat ribbon on the floor along a closed polyline, split into short quads so it can draw in.
function outlineGeometry(poly, y) {
  const pos = [];
  const step = 0.05;
  for (let k = 0; k < poly.length; k++) {
    const [x0, z0] = poly[k], [x1, z1] = poly[(k + 1) % poly.length];
    const dx = x1 - x0, dz = z1 - z0, len = Math.hypot(dx, dz);
    const ux = dx / len, uz = dz / len, nx = -uz * LINE_W * 0.5, nz = ux * LINE_W * 0.5;
    const segs = Math.max(1, Math.ceil(len / step));
    for (let q = 0; q < segs; q++) {
      // extend the first and last piece by half the line width so corners close
      const a = (q / segs) * len - (q === 0 ? LINE_W * 0.5 : 0);
      const b = ((q + 1) / segs) * len + (q === segs - 1 ? LINE_W * 0.5 : 0);
      const ax = x0 + ux * a, az = z0 + uz * a, bx = x0 + ux * b, bz = z0 + uz * b;
      pos.push(ax + nx, y, az + nz, bx - nx, y, bz - nz, ax - nx, y, az - nz);
      pos.push(ax + nx, y, az + nz, bx + nx, y, bz + nz, bx - nx, y, bz - nz);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(pos.length).fill(0).map((_, j) => (j % 3 === 1 ? 1 : 0)), 3));
  g.userData.vertexCount = pos.length / 3;
  g.setDrawRange(0, 0);
  return g;
}

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();

export function Cohort({ reveal, total = 200, seats = 100, position = [0, 0, 0], plinth = true }) {
  const L = useMemo(() => buildLayout(total, seats), [total, seats]);
  const body = useRef(), head = useRef();
  const last = useRef(-1);

  const { bodyGeo, headGeo, alpha } = useMemo(() => {
    const bodyGeo = bodyGeometry(), headGeo = headGeometry();
    const alpha = new THREE.InstancedBufferAttribute(new Float32Array(L.n).fill(1), 1);
    alpha.setUsage(THREE.DynamicDrawUsage);
    bodyGeo.setAttribute('instanceAlpha', alpha);
    headGeo.setAttribute('instanceAlpha', alpha);
    return { bodyGeo, headGeo, alpha };
  }, [L]);
  const mat = useMemo(makeFigureMaterial, []);
  const lineMat = useMemo(() => new THREE.MeshBasicMaterial({ color: DS.brandBright, toneMapped: false, transparent: true, opacity: 0.95, depthWrite: false, side: THREE.DoubleSide }), []);
  const plinthMat = useMemo(() => new THREE.MeshStandardMaterial({ color: CLAY.light, roughness: CLAY.roughness, metalness: 0 }), []);
  const baseY = plinth ? PLINTH_H : 0;
  const lineGeo = useMemo(() => (L.poly.length ? outlineGeometry(L.poly, baseY + 0.003) : null), [L, baseY]);
  const plinthGeo = useMemo(
    () => new RoundedBoxGeometry(L.width + 1.0, PLINTH_H, L.depth + 1.0, 2, 0.025),
    [L],
  );

  useEffect(() => () => { bodyGeo.dispose(); headGeo.dispose(); }, [bodyGeo, headGeo]);
  useEffect(() => () => lineGeo?.dispose(), [lineGeo]);
  useEffect(() => () => plinthGeo.dispose(), [plinthGeo]);
  useEffect(() => () => { mat.dispose(); lineMat.dispose(); plinthMat.dispose(); }, [mat, lineMat, plinthMat]);

  // Share the instance buffers between body and head.
  useEffect(() => {
    const b = body.current, h = head.current;
    if (!b || !h) return;
    b.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(L.n * 3).fill(1), 3);
    b.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    b.instanceColor.setUsage(THREE.DynamicDrawUsage);
    h.instanceMatrix = b.instanceMatrix;
    h.instanceColor = b.instanceColor;
    last.current = -1;
  }, [L]);

  useFrame(() => {
    const b = body.current, h = head.current;
    if (!b || !h || !b.instanceColor) return;
    const v = reveal ? Math.min(1, Math.max(0, reveal.current ?? 0)) : 0;
    if (v === last.current) return;
    const first = last.current < 0;
    last.current = v;
    for (let i = 0; i < L.n; i++) {
      const t = smooth(range(v, L.delay[i], L.delay[i] + 0.4));
      const sc = L.s[i];
      let y, a;
      if (L.seat[i]) {
        y = 0.022 * sc * t;
        a = 1;
        _c.copy(WHITE);
      } else {
        y = -0.05 * sc * t;
        a = 1 - 0.6 * t;
        _c.copy(WHITE).lerp(FADE_TO, t);
      }
      _p.set(L.x[i], baseY + y, L.z[i]);
      _s.setScalar(sc);
      _m.compose(_p, _q, _s);
      b.setMatrixAt(i, _m);
      b.setColorAt(i, _c);
      alpha.array[i] = a;
    }
    b.instanceMatrix.needsUpdate = true;
    b.instanceColor.needsUpdate = true;
    alpha.needsUpdate = true;
    if (first) { b.computeBoundingSphere(); h.computeBoundingSphere(); }
    if (lineGeo) {
      const k = smooth(range(v, 0.12, 0.85));
      const quads = Math.round((lineGeo.userData.vertexCount / 6) * k);
      lineGeo.setDrawRange(0, quads * 6);
    }
  });

  return (
    <group position={position}>
      {plinth && <mesh geometry={plinthGeo} material={plinthMat} position={[0, PLINTH_H / 2, 0]} receiveShadow />}
      <instancedMesh key={`b${L.n}`} ref={body} args={[bodyGeo, mat, L.n]} frustumCulled={false} />
      <instancedMesh key={`h${L.n}`} ref={head} args={[headGeo, mat, L.n]} frustumCulled={false} />
      {lineGeo && <mesh geometry={lineGeo} material={lineMat} renderOrder={2} frustumCulled={false} />}
    </group>
  );
}
