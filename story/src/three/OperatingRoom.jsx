// Clay operating room: table, draped patient, lamps, boom, anesthesia cart, back table, team.
// World units are meters, +Y up, floor at y = 0, table centred on the origin, long axis on Z,
// patient's head toward +Z. Patient supine, so the patient's right is +X: the surgeon stands at +X.
// Open sides (no wall) are -Z and +X; walls stand at +Z (head) and -X. No ceiling.
import React, { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { CLAY, DS } from './style.js';

const TABLE_URL = `${import.meta.env.BASE_URL}models/operating_table.glb`;
// The repo's operating room: a photogrammetric scan, "Charité University Hospital - Operating Room"
// by Digital Surgery, CC BY-NC 4.0 (non-commercial; credit shown on the page). Metres, +Y up,
// origin on the floor at the table column; unlit materials with the lighting baked into the photos.
const SCAN_URL = `${import.meta.env.BASE_URL}models/environment.glb`;
const SCAN_YAW = 0;   // turn the scan about Y so its table column lines up with our tabletop (long axis Z)
// The CC0 tabletop is 1.75 m wide; a real OR table is ~0.6 m. Narrow it on X only.
const TABLE_SX = 0.36;
const TOP_Y = 0.797;                 // top of the table pads
const HALF_W = 0.875 * TABLE_SX;     // half width of the narrowed table (~0.315 m)
const ROOM = { x: 3.5, z: 3.5, h: 3.2, wall: 0.15 };
const FIELD = [0.04, 1.02, 0.12];    // centre of the operative field on the draped abdomen

export const OR_CAMS = {
  aerial: { pos: [-1.6, 8.6, -9.4], target: [0.15, 0.5, 0.45], fov: 36 },
  room: { pos: [-1.1, 1.68, -5.6], target: [0.15, 1.05, 0.35], fov: 40 },
  overShoulder: { pos: [1.3, 2.1, -0.5], target: [0.0, 1.0, 0.16], fov: 42 },
  top: { pos: [0.1, 6.0, -0.75], target: [0.0, 0.8, 0.0], fov: 38 },
};

// ---------- shared geometry (module level, built once) ----------
const geoCache = new Map();
const cached = (key, make) => {
  let g = geoCache.get(key);
  if (!g) { g = make(); geoCache.set(key, g); }
  return g;
};
const rbox = (w, h, d, r = 0.02, s = 2) =>
  cached(`rb:${w}:${h}:${d}:${r}:${s}`, () => new RoundedBoxGeometry(w, h, d, s, Math.min(r, Math.min(w, h, d) / 2 - 1e-4)));
const plane = (w, h) => cached(`pl:${w}:${h}`, () => new THREE.PlaneGeometry(w, h));
const UNIT_CYL = new THREE.CylinderGeometry(1, 1, 1, 18, 1);
const UNIT_SPH = new THREE.SphereGeometry(1, 18, 12);
const lathe = (pts, seg = 28) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);

// Figure parts (height ~1.76 m). Skirt is the gown below the hip pivot, torso above it.
const HIP = 0.95;
const SKIRT = lathe([[0.001, 0.2], [0.235, 0.2], [0.248, 0.23], [0.238, 0.32], [0.22, 0.52], [0.198, 0.76], [0.182, 0.97], [0.17, 1.0]], 28);
const TORSO = (() => {
  const g = lathe([[0.17, -0.06], [0.18, 0.08], [0.2, 0.26], [0.21, 0.38], [0.2, 0.45], [0.16, 0.5], [0.09, 0.535], [0.045, 0.55], [0.001, 0.555]], 28);
  g.scale(1, 1, 0.72);
  return g;
})();
const CAP = new THREE.SphereGeometry(1, 24, 10, 0, Math.PI * 2, 0, Math.PI * 0.56);
const LAMP_HOUSING = lathe([[0.001, 0.05], [0.12, 0.048], [0.24, 0.035], [0.3, 0.012], [0.315, -0.012], [0.3, -0.03], [0.001, -0.03]], 40);
const LAMP_FACE = new THREE.CircleGeometry(0.27, 40).rotateX(Math.PI / 2); // faces -Y
const BOWL = lathe([[0.001, 0.0], [0.07, 0.002], [0.1, 0.025], [0.115, 0.05], [0.108, 0.052], [0.093, 0.028], [0.06, 0.012], [0.001, 0.012]], 24);
const TORUS_RING = new THREE.TorusGeometry(0.012, 0.0035, 4, 10);

// Flat polyline strip in the XY plane (for screen traces).
function stripGeometry(pts, w) {
  const pos = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
    const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1;
    const nx = (-dy / l) * w * 0.5, ny = (dx / l) * w * 0.5;
    const ex = (dx / l) * w * 0.5, ey = (dy / l) * w * 0.5;
    const a = [x0 - ex + nx, y0 - ey + ny], b = [x0 - ex - nx, y0 - ey - ny];
    const c = [x1 + ex - nx, y1 + ey - ny], d = [x1 + ex + nx, y1 + ey + ny];
    pos.push(...a, 0, ...b, 0, ...c, 0, ...a, 0, ...c, 0, ...d, 0);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}
// ECG-like trace across a screen of width w, height h.
function ecgPoints(w, h, beats = 3) {
  const p = [];
  const amp = h * 0.32;
  for (let b = 0; b < beats; b++) {
    const x0 = (b / beats) * w;
    const u = w / beats;
    p.push([x0, 0], [x0 + u * 0.18, 0], [x0 + u * 0.24, amp * 0.12], [x0 + u * 0.3, 0], [x0 + u * 0.38, 0],
      [x0 + u * 0.42, -amp * 0.2], [x0 + u * 0.47, amp], [x0 + u * 0.52, -amp * 0.35], [x0 + u * 0.56, 0],
      [x0 + u * 0.68, 0], [x0 + u * 0.76, amp * 0.22], [x0 + u * 0.84, 0]);
  }
  p.push([w, 0]);
  return p.map(([x, y]) => [x - w / 2, y]);
}
const ECG_WALL = stripGeometry(ecgPoints(0.9, 0.28, 3), 0.007);
const ECG_SMALL = stripGeometry(ecgPoints(0.36, 0.12, 2), 0.004);

// ---------- helpers ----------
const UP = new THREE.Vector3(0, 1, 0);
function rodXform(a, b) {
  const A = new THREE.Vector3().fromArray(a), B = new THREE.Vector3().fromArray(b);
  const dir = new THREE.Vector3().subVectors(B, A);
  const len = dir.length() || 1e-4;
  dir.divideScalar(len);
  return { position: A.add(B).multiplyScalar(0.5), quaternion: new THREE.Quaternion().setFromUnitVectors(UP, dir), len };
}
function Rod({ a, b, r = 0.02, m, cast = false, ends = false, er }) {
  const x = rodXform(a, b);
  return (
    <>
      <mesh geometry={UNIT_CYL} material={m} position={x.position} quaternion={x.quaternion} scale={[r, x.len, r]} castShadow={cast} receiveShadow />
      {ends && (
        <>
          <mesh geometry={UNIT_SPH} material={m} position={a} scale={er ?? r} castShadow={cast} />
          <mesh geometry={UNIT_SPH} material={m} position={b} scale={er ?? r} castShadow={cast} />
        </>
      )}
    </>
  );
}
function Box({ s, p, r = 0.02, m, rot, cast = false }) {
  return <mesh geometry={rbox(s[0], s[1], s[2], r)} material={m} position={p} rotation={rot} castShadow={cast} receiveShadow />;
}

function useMaterials() {
  const mats = useMemo(() => {
    const std = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: CLAY.roughness, metalness: 0, ...extra });
    return {
      white: std(CLAY.white),
      light: std(CLAY.light),
      mid: std(CLAY.mid),
      grout: std('#BEBEB9'),
      dark: std(CLAY.dark, { roughness: 0.5 }),
      steel: std(CLAY.steel, { roughness: 0.55 }),
      screen: std('#151717', { roughness: 0.32, emissive: DS.brandBright, emissiveIntensity: 0.035 }),
      teal: new THREE.MeshBasicMaterial({ color: DS.brandBright, toneMapped: false }),
      lampFace: std('#FFF7EC', { emissive: '#FFE6C2', emissiveIntensity: 1.25 }),
    };
  }, []);
  useEffect(() => () => Object.values(mats).forEach((m) => m.dispose()), [mats]);
  return mats;
}
// Team materials fade with `team`. Opaque at 1, transparent below.
function useTeamMaterials() {
  const mats = useMemo(() => {
    const std = (color) => new THREE.MeshStandardMaterial({ color, roughness: CLAY.roughness, metalness: 0 });
    return { gown: std(CLAY.white), cap: std(CLAY.light), glove: std(CLAY.mid), shoe: std(CLAY.mid), steel: std(CLAY.steel) };
  }, []);
  useEffect(() => () => Object.values(mats).forEach((m) => m.dispose()), [mats]);
  return mats;
}

// ---------- room ----------
// The scanned room. look 'scan' keeps the photo textures; 'clay' swaps in matte off-white so it
// reads like an architectural clay render. The stray 'Window_Door' sliver is hidden.
function ScanRoom({ look }) {
  const { scene } = useGLTF(SCAN_URL);
  const clay = useMemo(() => new THREE.MeshStandardMaterial({ color: CLAY.light, roughness: CLAY.roughness, metalness: 0 }), []);
  const room = useMemo(() => {
    const s = scene.clone(true);
    s.traverse((o) => {
      if (!o.isMesh) return;
      if (/window_door/i.test(o.name)) { o.visible = false; return; }
      o.userData.photo = o.userData.photo || o.material;
      o.receiveShadow = look === 'clay';
    });
    return s;
  }, [scene, look]);
  useEffect(() => { room.traverse((o) => { if (o.isMesh && o.userData.photo) o.material = look === 'clay' ? clay : o.userData.photo; }); }, [room, look, clay]);
  useEffect(() => () => clay.dispose(), [clay]);
  return <primitive object={room} rotation-y={SCAN_YAW} />;
}

function Floor({ mats }) {
  const ref = useRef();
  const tile = 0.7, gap = 0.008, n = Math.round((ROOM.x * 2) / tile);
  const geo = useMemo(() => new THREE.BoxGeometry(tile - gap, 0.02, tile - gap), []);
  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    let i = 0;
    for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) {
      m.makeTranslation(-ROOM.x + tile * (a + 0.5), -0.01, -ROOM.z + tile * (b + 0.5));
      ref.current.setMatrixAt(i++, m);
    }
    ref.current.instanceMatrix.needsUpdate = true;
    ref.current.computeBoundingSphere();
  }, []);
  useEffect(() => () => geo.dispose(), [geo]);
  return (
    <group>
      <instancedMesh ref={ref} args={[geo, mats.light, n * n]} receiveShadow />
      {/* slab under the tiles: shows as grout in the seams and as the cut edge on the open sides */}
      <mesh geometry={rbox(ROOM.x * 2, 0.16, ROOM.z * 2, 0.01)} material={mats.grout} position={[0, -0.084, 0]} receiveShadow />
    </group>
  );
}

function Walls({ mats }) {
  const { x, z, h, wall } = ROOM;
  return (
    <group>
      {/* head wall (+Z) and left wall (-X); -Z and +X stay open */}
      <mesh geometry={rbox(x * 2 + wall, h, wall, 0.01)} material={mats.white} position={[-wall / 2, h / 2 - 0.004, z + wall / 2]} receiveShadow />
      <mesh geometry={rbox(wall, h, z * 2, 0.01)} material={mats.white} position={[-x - wall / 2, h / 2 - 0.004, 0]} receiveShadow />
      {/* coved skirting */}
      <Box s={[x * 2, 0.1, 0.03]} p={[0, 0.05, z - 0.015]} r={0.01} m={mats.light} />
      <Box s={[0.03, 0.1, z * 2]} p={[-x + 0.015, 0.05, 0]} r={0.01} m={mats.light} />
      {/* door with a vision panel on the head wall */}
      <Box s={[1.5, 2.25, 0.04]} p={[2.35, 1.125, z - 0.02]} r={0.015} m={mats.light} />
      <Box s={[0.7, 2.12, 0.03]} p={[2.0, 1.08, z - 0.045]} r={0.012} m={mats.white} />
      <Box s={[0.7, 2.12, 0.03]} p={[2.72, 1.08, z - 0.045]} r={0.012} m={mats.white} />
      <Box s={[0.26, 0.36, 0.02]} p={[2.0, 1.55, z - 0.06]} r={0.01} m={mats.dark} />
      <Box s={[0.26, 0.36, 0.02]} p={[2.72, 1.55, z - 0.06]} r={0.01} m={mats.dark} />
      {/* storage: wall cabinets and counter on the head wall */}
      <Box s={[1.9, 0.95, 0.62]} p={[-2.25, 0.475, z - 0.31]} r={0.02} m={mats.white} cast />
      <Box s={[1.94, 0.04, 0.66]} p={[-2.25, 0.97, z - 0.33]} r={0.01} m={mats.light} />
      <Box s={[1.9, 0.8, 0.36]} p={[-2.25, 2.05, z - 0.18]} r={0.02} m={mats.white} />
      {[-2.72, -2.25, -1.78].map((cx) => (
        <Box key={cx} s={[0.44, 0.7, 0.012]} p={[cx, 2.05, z - 0.365]} r={0.004} m={mats.light} />
      ))}
      {/* wall screen on the left wall, facing the surgeon */}
      <group position={[-x + 0.04, 1.72, 0.1]} rotation={[0, Math.PI / 2, 0]}>
        <Box s={[1.36, 0.8, 0.06]} p={[0, 0, 0]} r={0.02} m={mats.mid} />
        <mesh geometry={plane(1.26, 0.7)} material={mats.screen} position={[0, 0, 0.031]} />
        <mesh geometry={ECG_WALL} material={mats.teal} position={[-0.08, 0.06, 0.033]} />
        <mesh geometry={plane(0.5, 0.006)} material={mats.teal} position={[-0.28, -0.22, 0.033]} />
        <mesh geometry={plane(0.22, 0.006)} material={mats.teal} position={[0.36, -0.22, 0.033]} />
      </group>
      {/* small panel and a second wall display */}
      <group position={[-x + 0.03, 1.55, -1.75]} rotation={[0, Math.PI / 2, 0]}>
        <Box s={[0.7, 0.5, 0.05]} p={[0, 0, 0]} r={0.02} m={mats.light} />
        <mesh geometry={plane(0.6, 0.4)} material={mats.screen} position={[0, 0, 0.026]} />
        <mesh geometry={plane(0.3, 0.005)} material={mats.teal} position={[-0.1, -0.12, 0.028]} />
      </group>
    </group>
  );
}

// ---------- table and patient ----------
function Table({ mats }) {
  const { scene } = useGLTF(TABLE_URL);
  const table = useMemo(() => {
    const s = scene.clone(true);
    s.traverse((o) => {
      if (o.isMesh) {
        o.material = /pad/i.test(o.name) ? mats.white : mats.mid;
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    return s;
  }, [scene, mats]);
  return (
    <group>
      <primitive object={table} scale={[TABLE_SX, 1, 1]} />
      {/* column and base */}
      <Box s={[0.62, 0.07, 0.95]} p={[0, 0.035, -0.12]} r={0.03} m={mats.light} cast />
      <Box s={[0.26, 0.62, 0.36]} p={[0, 0.38, -0.05]} r={0.04} m={mats.white} cast />
      <Box s={[0.36, 0.06, 0.6]} p={[0, 0.665, -0.05]} r={0.02} m={mats.mid} />
    </group>
  );
}

function Patient({ mats }) {
  const tube = useMemo(() => {
    const c = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.93, 0.86), new THREE.Vector3(0.02, 1.02, 1.02),
      new THREE.Vector3(0.12, 1.05, 1.32), new THREE.Vector3(0.3, 1.02, 1.55),
    ]);
    return new THREE.TubeGeometry(c, 24, 0.012, 6, false);
  }, []);
  useEffect(() => () => tube.dispose(), [tube]);
  const y = TOP_Y;
  return (
    <group>
      {/* draped body: torso and leg mounds, sheet, side flaps */}
      <Box s={[0.5, 0.22, 0.72]} p={[0, y + 0.1, 0.12]} r={0.1} m={mats.white} cast />
      <Box s={[0.42, 0.15, 0.9]} p={[0, y + 0.07, -0.52]} r={0.07} m={mats.white} cast />
      <Box s={[0.2, 0.16, 0.12]} p={[0, y + 0.13, -0.86]} r={0.05} m={mats.white} cast />
      <Box s={[0.8, 0.025, 1.86]} p={[0, y + 0.012, -0.12]} r={0.012} m={mats.white} />
      <Box s={[0.02, 0.32, 1.86]} p={[-0.4, y - 0.15, -0.12]} r={0.009} m={mats.white} cast />
      <Box s={[0.02, 0.32, 1.86]} p={[0.4, y - 0.15, -0.12]} r={0.009} m={mats.white} cast />
      {/* operative field window and three ports */}
      <Box s={[0.24, 0.006, 0.3]} p={[FIELD[0], y + 0.212, FIELD[2]]} r={0.002} m={mats.light} />
      {[[0.1, 0.2], [0.0, 0.02], [-0.08, 0.16]].map(([px, pz]) => (
        <mesh key={px} geometry={UNIT_CYL} material={mats.mid} position={[px, y + 0.235, pz]} scale={[0.011, 0.045, 0.011]} />
      ))}
      {/* anesthesia screen across the chest */}
      <Box s={[0.92, 0.5, 0.025]} p={[0, y + 0.31, 0.5]} r={0.012} m={mats.white} cast />
      <Rod a={[-0.47, y + 0.58, 0.5]} b={[0.47, y + 0.58, 0.5]} r={0.012} m={mats.mid} />
      <Rod a={[-0.47, y - 0.1, 0.5]} b={[-0.47, y + 0.58, 0.5]} r={0.012} m={mats.mid} />
      <Rod a={[0.47, y - 0.1, 0.5]} b={[0.47, y + 0.58, 0.5]} r={0.012} m={mats.mid} />
      {/* head on a pillow, cap, breathing tube to the machine */}
      <Box s={[0.32, 0.06, 0.26]} p={[0, y + 0.03, 0.78]} r={0.03} m={mats.light} />
      <mesh geometry={UNIT_SPH} material={mats.white} position={[0, y + 0.13, 0.79]} scale={[0.085, 0.095, 0.1]} castShadow />
      <mesh geometry={CAP} material={mats.light} position={[0, y + 0.13, 0.81]} rotation={[Math.PI / 2 + 0.3, 0, 0]} scale={[0.092, 0.1, 0.1]} />
      <mesh geometry={tube} material={mats.mid} />
    </group>
  );
}

// ---------- equipment ----------
const LAMP_TARGET = [0.03, 1.0, 0.1];
function SurgicalLights({ mats }) {
  const hub = [0.0, ROOM.h, 1.05];
  const drop = [0.0, 2.9, 1.05];
  const lamps = useMemo(() => {
    const T = new THREE.Vector3(...LAMP_TARGET);
    return [
      { elbow: [0.95, 2.88, 1.2], head: [0.98, 2.2, 0.62], cast: true, intensity: 4 },
      { elbow: [-0.95, 2.86, 1.25], head: [-1.0, 2.24, 0.7], cast: false, intensity: 3 },
    ].map((l) => {
      const H = new THREE.Vector3(...l.head);
      const dir = new THREE.Vector3().subVectors(T, H).normalize();
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir);
      const yoke = H.clone().add(new THREE.Vector3(0, 0.2, 0));
      const target = new THREE.Object3D();
      target.position.copy(T);
      return { ...l, q, yoke: yoke.toArray(), lightPos: H.clone().addScaledVector(dir, 0.06).toArray(), target };
    });
  }, []);
  return (
    <group>
      <mesh geometry={UNIT_CYL} material={mats.light} position={[hub[0], ROOM.h - 0.015, hub[2]]} scale={[0.13, 0.03, 0.13]} />
      <Rod a={hub} b={drop} r={0.045} m={mats.white} />
      {lamps.map((l, i) => (
        <group key={i}>
          <Rod a={drop} b={l.elbow} r={0.032} m={mats.white} ends er={0.045} />
          <Rod a={l.elbow} b={l.yoke} r={0.026} m={mats.white} ends er={0.034} />
          <Rod a={l.yoke} b={l.head} r={0.018} m={mats.mid} />
          <group position={l.head} quaternion={l.q}>
            <mesh geometry={LAMP_HOUSING} material={mats.white} castShadow={false} receiveShadow />
            <mesh geometry={LAMP_FACE} material={mats.lampFace} position={[0, -0.031, 0]} />
            <mesh geometry={UNIT_CYL} material={mats.mid} position={[0, -0.07, 0]} scale={[0.022, 0.08, 0.022]} />
          </group>
          <primitive object={l.target} />
          <spotLight
            position={l.lightPos}
            target={l.target}
            color="#FFE8C8"
            intensity={l.intensity}
            angle={0.5}
            penumbra={0.9}
            decay={1.6}
            distance={9}
            castShadow={l.cast}
            shadow-mapSize={[2048, 2048]}
            shadow-bias={-0.0004}
            shadow-normalBias={0.025}
            shadow-camera-near={0.3}
            shadow-camera-far={6}
          />
        </group>
      ))}
    </group>
  );
}

function Screen({ w, h, mats }) {
  return (
    <group>
      <Box s={[w + 0.05, h + 0.05, 0.05]} p={[0, 0, 0]} r={0.015} m={mats.mid} cast />
      <mesh geometry={plane(w, h)} material={mats.screen} position={[0, 0, 0.026]} />
      <mesh geometry={ECG_SMALL} material={mats.teal} position={[-w * 0.08, h * 0.08, 0.028]} scale={w / 0.5} />
      <mesh geometry={plane(w * 0.5, 0.005)} material={mats.teal} position={[-w * 0.18, -h * 0.32, 0.028]} />
    </group>
  );
}

function MonitorBoom({ mats }) {
  const canopy = [-1.45, ROOM.h, 0.95];
  const drop = [-1.45, 2.62, 0.95];
  const elbow = [-1.0, 2.56, 0.48];
  const down = [-1.0, 2.1, 0.48];
  // screens face the surgeon at +X
  const face = Math.atan2(0.7 - -1.0, 0.0 - 0.48);
  return (
    <group>
      <mesh geometry={UNIT_CYL} material={mats.light} position={[canopy[0], ROOM.h - 0.015, canopy[2]]} scale={[0.12, 0.03, 0.12]} />
      <Rod a={canopy} b={drop} r={0.05} m={mats.white} />
      <Rod a={drop} b={elbow} r={0.04} m={mats.white} ends er={0.055} />
      <Rod a={elbow} b={down} r={0.03} m={mats.white} ends er={0.04} />
      <group position={[-1.0, 1.86, 0.48]} rotation={[0, face, 0]}>
        <Box s={[0.7, 0.05, 0.06]} p={[0, 0.25, -0.06]} r={0.02} m={mats.white} />
        <group position={[-0.34, 0, 0]} rotation={[-0.08, 0.12, 0]}>
          <Screen w={0.6} h={0.36} mats={mats} />
        </group>
        <group position={[0.34, 0, 0]} rotation={[-0.08, -0.12, 0]}>
          <Screen w={0.6} h={0.36} mats={mats} />
        </group>
      </group>
    </group>
  );
}

function AnesthesiaMachine({ mats }) {
  // at the head end, front panel facing the patient (-Z)
  return (
    <group position={[0.42, 0, 1.78]} rotation={[0, Math.PI + 0.25, 0]}>
      <Box s={[0.74, 0.08, 0.6]} p={[0, 0.1, 0]} r={0.03} m={mats.mid} cast />
      {[[-0.3, -0.24], [0.3, -0.24], [-0.3, 0.24], [0.3, 0.24]].map(([wx, wz]) => (
        <mesh key={`${wx}${wz}`} geometry={UNIT_CYL} material={mats.dark} position={[wx, 0.035, wz]} rotation={[0, 0, Math.PI / 2]} scale={[0.035, 0.03, 0.035]} />
      ))}
      <Box s={[0.7, 0.92, 0.55]} p={[0, 0.6, 0]} r={0.04} m={mats.white} cast />
      <Box s={[0.74, 0.035, 0.6]} p={[0, 1.075, 0.01]} r={0.012} m={mats.light} />
      <Box s={[0.62, 0.012, 0.3]} p={[0, 0.78, 0.28]} r={0.004} m={mats.light} />
      {[0.42, 0.56].map((dy) => <Box key={dy} s={[0.62, 0.14, 0.02]} p={[0, dy, 0.28]} r={0.01} m={mats.light} />)}
      {/* vaporizers and bellows */}
      <Box s={[0.1, 0.22, 0.14]} p={[-0.2, 1.2, 0.12]} r={0.03} m={mats.mid} />
      <Box s={[0.1, 0.22, 0.14]} p={[-0.07, 1.2, 0.12]} r={0.03} m={mats.mid} />
      <mesh geometry={UNIT_CYL} material={mats.light} position={[0.2, 1.21, 0.1]} scale={[0.09, 0.24, 0.09]} castShadow />
      {/* monitor on a short arm */}
      <Rod a={[0.0, 1.09, -0.12]} b={[0.0, 1.5, -0.12]} r={0.022} m={mats.white} />
      <group position={[0.0, 1.62, -0.05]} rotation={[-0.15, 0, 0]}>
        <Screen w={0.46} h={0.3} mats={mats} />
      </group>
    </group>
  );
}

function BackTable({ mats }) {
  const top = 0.92;
  const legs = [[-0.56, -0.26], [0.56, -0.26], [-0.56, 0.26], [0.56, 0.26]];
  return (
    <group position={[1.55, 0, -1.72]}>
      <Box s={[1.3, 0.035, 0.64]} p={[0, top, 0]} r={0.012} m={mats.white} cast />
      {legs.map(([lx, lz]) => (
        <Rod key={`${lx}${lz}`} a={[lx, 0.05, lz]} b={[lx, top - 0.02, lz]} r={0.014} m={mats.mid} />
      ))}
      <Box s={[1.18, 0.015, 0.52]} p={[0, 0.25, 0]} r={0.005} m={mats.light} />
      {/* tray of instruments, a bowl and folded towels */}
      <Box s={[0.62, 0.02, 0.38]} p={[-0.25, top + 0.027, 0.02]} r={0.008} m={mats.mid} />
      {[-0.13, -0.07, -0.01, 0.05, 0.11].map((iz, i) => (
        <group key={iz} position={[-0.25, top + 0.042, iz]}>
          <mesh geometry={UNIT_CYL} material={mats.steel} position={[0.04, 0, 0]} rotation={[0, 0, Math.PI / 2]} scale={[0.0045, 0.32 - i * 0.02, 0.0045]} />
          <mesh geometry={TORUS_RING} material={mats.steel} position={[-0.135 + i * 0.01, 0, 0.012]} rotation={[Math.PI / 2, 0, 0]} />
          <mesh geometry={TORUS_RING} material={mats.steel} position={[-0.135 + i * 0.01, 0, -0.012]} rotation={[Math.PI / 2, 0, 0]} />
        </group>
      ))}
      <mesh geometry={BOWL} material={mats.steel} position={[0.25, top + 0.018, 0.1]} scale={1.1} castShadow />
      <Box s={[0.3, 0.05, 0.22]} p={[0.36, top + 0.042, -0.15]} r={0.02} m={mats.white} />
      <Box s={[0.28, 0.04, 0.2]} p={[0.36, top + 0.085, -0.15]} r={0.018} m={mats.white} />
      {/* Mayo stand over the patient's legs */}
      <group position={[-0.82, 0, 1.0]}>
        <Box s={[0.48, 0.02, 0.34]} p={[-0.2, 1.07, 0]} r={0.006} m={mats.mid} cast />
        <Rod a={[0.04, 0.05, 0]} b={[0.04, 1.06, 0]} r={0.016} m={mats.white} />
        <Box s={[0.08, 0.03, 0.08]} p={[0.04, 1.06, 0]} r={0.01} m={mats.white} />
        <Box s={[0.5, 0.03, 0.46]} p={[0.04, 0.03, 0]} r={0.012} m={mats.light} />
        {[-0.06, 0.04].map((iz) => (
          <mesh key={iz} geometry={UNIT_CYL} material={mats.steel} position={[-0.22, 1.088, iz]} rotation={[0, 0, Math.PI / 2]} scale={[0.004, 0.26, 0.004]} />
        ))}
      </group>
    </group>
  );
}

function IVPole({ mats }) {
  const base = [-0.62, 0, 1.25];
  const line = useMemo(() => {
    const c = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.62 + 0.12, 1.7, 1.25), new THREE.Vector3(-0.5, 1.25, 1.12),
      new THREE.Vector3(-0.42, 0.95, 0.85), new THREE.Vector3(-0.3, 0.86, 0.62),
    ]);
    return new THREE.TubeGeometry(c, 20, 0.004, 5, false);
  }, []);
  useEffect(() => () => line.dispose(), [line]);
  return (
    <group>
      {[0, 1, 2, 3, 4].map((k) => {
        const a = (k / 5) * Math.PI * 2;
        return <Rod key={k} a={[base[0], 0.06, base[2]]} b={[base[0] + Math.cos(a) * 0.26, 0.04, base[2] + Math.sin(a) * 0.26]} r={0.012} m={mats.mid} />;
      })}
      <Rod a={[base[0], 0.06, base[2]]} b={[base[0], 2.0, base[2]]} r={0.011} m={mats.white} cast />
      <Rod a={[base[0] - 0.14, 1.98, base[2]]} b={[base[0] + 0.14, 1.98, base[2]]} r={0.007} m={mats.white} />
      <Box s={[0.11, 0.18, 0.04]} p={[base[0] + 0.12, 1.84, base[2]]} r={0.018} m={mats.white} cast />
      <Box s={[0.09, 0.15, 0.035]} p={[base[0] - 0.12, 1.86, base[2]]} r={0.016} m={mats.light} />
      <mesh geometry={line} material={mats.mid} />
    </group>
  );
}

// ---------- team ----------
const _S = new THREE.Vector3(), _H = new THREE.Vector3(), _D = new THREE.Vector3(), _P = new THREE.Vector3();
function solveArm(S, H, a, b, pole) {
  _S.fromArray(S); _H.fromArray(H);
  _D.subVectors(_H, _S);
  const L0 = _D.length() || 1e-4;
  _D.divideScalar(L0);
  const L = Math.min(L0, a + b - 1e-3);
  const x = (a * a - b * b + L * L) / (2 * L);
  const h = Math.sqrt(Math.max(0, a * a - x * x));
  _P.fromArray(pole).addScaledVector(_D, -_P.fromArray(pole).dot(_D)).normalize();
  const elbow = _S.clone().addScaledVector(_D, x).addScaledVector(_P, h);
  const hand = _S.clone().addScaledVector(_D, L);
  return { elbow: elbow.toArray(), hand: hand.toArray() };
}

// at: [x, z] feet; face: [x, z] point to face; hands and tool tips in world meters.
function Figure({ at, face, lean = 0.3, hands, tools = [], mats, scale = 1 }) {
  const rotY = Math.atan2(face[0] - at[0], face[1] - at[1]);
  const parts = useMemo(() => {
    const c = Math.cos(-rotY), s = Math.sin(-rotY);
    const toLocal = (p) => {
      const dx = (p[0] - at[0]) / scale, dz = (p[2] - at[1]) / scale;
      return [dx * c + dz * s, p[1] / scale, -dx * s + dz * c];
    };
    const sh = (side) => [side * 0.2, HIP + 0.46 * Math.cos(lean), 0.46 * Math.sin(lean)];
    // each hand goes to the shoulder on its own side, so arms never cross
    const local = hands.map(toLocal);
    const order = local[0][0] <= local[1][0] ? [0, 1] : [1, 0];
    const arms = [-1, 1].map((side, k) => {
      const S = sh(side);
      const { elbow, hand } = solveArm(S, local[order[k]], 0.3, 0.29, [side * 0.7, -0.6, -0.5]);
      return { S, elbow, hand };
    });
    const armOf = [order.indexOf(0), order.indexOf(1)];
    const tl = tools.map(({ hand, tip }) => ({ from: arms[armOf[hand]].hand, to: toLocal(tip) }));
    return { arms, tools: tl };
  }, [at[0], at[1], rotY, lean, scale]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <group position={[at[0], 0, at[1]]} rotation={[0, rotY, 0]} scale={scale}>
      {/* legs and shoe covers below the gown */}
      {[-1, 1].map((sd) => (
        <group key={sd}>
          <mesh geometry={UNIT_CYL} material={mats.gown} position={[sd * 0.09, 0.17, 0]} scale={[0.058, 0.26, 0.058]} castShadow />
          <mesh geometry={rbox(0.11, 0.07, 0.25, 0.034)} material={mats.shoe} position={[sd * 0.09, 0.035, 0.04]} castShadow />
        </group>
      ))}
      <mesh geometry={SKIRT} material={mats.gown} castShadow receiveShadow />
      <group position={[0, HIP, 0]} rotation={[lean, 0, 0]}>
        <mesh geometry={TORSO} material={mats.gown} castShadow receiveShadow />
        <mesh geometry={UNIT_CYL} material={mats.gown} position={[0, 0.6, 0.01]} scale={[0.048, 0.12, 0.048]} />
        <mesh geometry={UNIT_SPH} material={mats.gown} position={[0, 0.7, 0.025]} scale={[0.084, 0.1, 0.094]} castShadow />
        <mesh geometry={CAP} material={mats.cap} position={[0, 0.712, 0.012]} rotation={[-0.35, 0, 0]} scale={[0.092, 0.098, 0.106]} castShadow />
      </group>
      {parts.arms.map(({ S, elbow, hand }, i) => (
        <group key={i}>
          <mesh geometry={UNIT_SPH} material={mats.gown} position={S} scale={0.052} castShadow />
          <Rod a={S} b={elbow} r={0.047} m={mats.gown} cast />
          <mesh geometry={UNIT_SPH} material={mats.gown} position={elbow} scale={0.045} />
          <Rod a={elbow} b={hand} r={0.04} m={mats.gown} cast />
          <mesh geometry={UNIT_SPH} material={mats.glove} position={hand} scale={[0.04, 0.035, 0.05]} castShadow />
        </group>
      ))}
      {parts.tools.map(({ from, to }, i) => (
        <group key={i}>
          <Rod a={from} b={to} r={0.0055} m={mats.steel} />
          <mesh geometry={rbox(0.03, 0.06, 0.03, 0.01)} material={mats.steel} position={from} />
        </group>
      ))}
    </group>
  );
}

function Team({ team, mats }) {
  const group = useRef();
  const last = useRef(-1);
  useFrame(() => {
    const v = team ? Math.min(1, Math.max(0, team.current ?? 1)) : 1;
    if (v === last.current) return;
    last.current = v;
    const g = group.current;
    if (!g) return;
    g.visible = v > 0.002;
    g.position.y = -(1 - v) * 0.1;
    const fade = v < 0.999;
    for (const m of Object.values(mats)) {
      m.opacity = v;
      if (m.transparent !== fade) { m.transparent = fade; m.depthWrite = true; m.needsUpdate = true; }
    }
  });
  const y = FIELD[1];
  return (
    <group ref={group}>
      {/* surgeon at the patient's right (+X), leaning over the field, two laparoscopic instruments */}
      <Figure
        at={[0.74, 0.08]} face={[0, 0.1]} lean={0.32} mats={mats}
        hands={[[0.4, 1.16, 0.28], [0.4, 1.14, -0.08]]}
        tools={[{ hand: 0, tip: [0.08, y - 0.05, 0.19] }, { hand: 1, tip: [0.0, y - 0.05, 0.03] }]}
      />
      {/* assistant across the table holding the camera */}
      <Figure
        at={[-0.74, -0.02]} face={[0, 0.04]} lean={0.24} mats={mats} scale={0.97}
        hands={[[-0.38, 1.14, 0.0], [-0.4, 1.12, 0.24]]}
        tools={[{ hand: 1, tip: [-0.08, y - 0.04, 0.16] }]}
      />
      {/* scrub nurse at the foot, beside the Mayo stand and back table */}
      <Figure
        at={[1.12, -0.96]} face={[0.4, -0.55]} lean={0.18} mats={mats} scale={0.96}
        hands={[[0.86, 1.09, -0.62], [0.9, 1.1, -0.82]]}
      />
    </group>
  );
}

// room 'scan' (default): the repo's scanned operating room, with our clay table, patient and team.
// room 'built': the clay room made from primitives here, free of licence limits, for commercial use.
export function OperatingRoom({ team, room = 'scan', look = 'scan' }) {
  const mats = useMaterials();
  const teamMats = useTeamMaterials();
  return (
    <group>
      {room === 'scan' ? <ScanRoom look={look} /> : (<>
        <Floor mats={mats} />
        <Walls mats={mats} />
        <SurgicalLights mats={mats} />
        <MonitorBoom mats={mats} />
        <AnesthesiaMachine mats={mats} />
        <BackTable mats={mats} />
        <IVPole mats={mats} />
      </>)}
      <Table mats={mats} />
      <Patient mats={mats} />
      <Team team={team} mats={teamMats} />
    </group>
  );
}

useGLTF.preload(TABLE_URL);
useGLTF.preload(SCAN_URL);
