// Two laparoscopic graspers for the lap view of the case, in the anatomy group's frame (place with the same
// position and scale as <Anatomy>). t: { current: 0..1 }: 0..0.4 the tools slide in through their ports,
// then the fundus grasper pushes the fundus cephalad while the infundibulum grasper pulls laterally.
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { CLAY } from './style.js';
import { clamp01, range, smooth } from '../scroll.js';
import { ANATOMY_CAMS } from './Anatomy.jsx';

const GRASPER = `${import.meta.env.BASE_URL}models/grasper_closed.glb`;
const GALLBLADDER = `${import.meta.env.BASE_URL}models/gallbladder.glb`;
useGLTF.preload(GRASPER);

const TIP = 0.3532;          // tip_ref_closed along +Z from the root
const UP = new THREE.Vector3(0, 1, 0);

// Surface point of the gallbladder at a fraction along its long axis (0 fundus, 1 neck), on the side facing `from`.
function gbPoint(geo, along, from) {
  const p = geo.attributes.position, n = p.count, c = new THREE.Vector3(), v = new THREE.Vector3();
  for (let i = 0; i < n; i++) c.add(v.fromBufferAttribute(p, i));
  c.divideScalar(n);
  // principal axis by power iteration
  const C = [0, 0, 0, 0, 0, 0, 0, 0, 0];
  for (let i = 0; i < n; i++) { v.fromBufferAttribute(p, i).sub(c); const a = [v.x, v.y, v.z]; for (let r = 0; r < 3; r++) for (let s = 0; s < 3; s++) C[r * 3 + s] += a[r] * a[s]; }
  let ax = new THREE.Vector3(1, 1, 1).normalize();
  for (let k = 0; k < 60; k++) ax = new THREE.Vector3(C[0] * ax.x + C[1] * ax.y + C[2] * ax.z, C[3] * ax.x + C[4] * ax.y + C[5] * ax.z, C[6] * ax.x + C[7] * ax.y + C[8] * ax.z).normalize();
  if (ax.y < 0) ax.negate(); // the neck lies superior to the fundus
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < n; i++) { const t = v.fromBufferAttribute(p, i).sub(c).dot(ax); lo = Math.min(lo, t); hi = Math.max(hi, t); }
  const tt = lo + (hi - lo) * along, band = (hi - lo) * 0.06;
  let best = null, bd = Infinity;
  for (let i = 0; i < n; i++) {
    v.fromBufferAttribute(p, i);
    if (Math.abs(v.clone().sub(c).dot(ax) - tt) > band) continue;
    const d = v.distanceToSquared(from);
    if (d < bd) { bd = d; best = v.clone(); }
  }
  return best ? best.add(best.clone().sub(c).normalize().multiplyScalar(0.0012)) : c;
}

function rig() {
  const cam = ANATOMY_CAMS.lap;
  const P = new THREE.Vector3(...cam.pos), T = new THREE.Vector3(...cam.target);
  const f = T.clone().sub(P).normalize(), r = f.clone().cross(UP).normalize(), u = r.clone().cross(f);
  // ports: just outside the lower corners of the lap view
  const entryL = P.clone().addScaledVector(r, -0.085).addScaledVector(u, -0.06).addScaledVector(f, 0.01);
  const entryR = P.clone().addScaledVector(r, 0.085).addScaledVector(u, -0.06).addScaledVector(f, 0.01);
  return { f, r, u, entryL, entryR };
}

export function LapTools({ t, ...groupProps }) {
  const { scene } = useGLTF(GRASPER);
  const gb = useGLTF(GALLBLADDER);
  const steel = useMemo(() => new THREE.MeshStandardMaterial({ color: CLAY.steel, metalness: 0.8, roughness: 0.3 }), []);
  const tools = useMemo(() => [0, 1].map(() => {
    const g = scene.clone(true);
    g.traverse((o) => { if (o.isMesh) { o.material = steel; o.castShadow = false; o.receiveShadow = false; } });
    return g;
  }), [scene, steel]);
  const plan = useMemo(() => {
    const R = rig();
    let geo = null; gb.scene.traverse((o) => { if (!geo && o.isMesh) geo = o.geometry; });
    const fundus = gbPoint(geo, 0.06, R.entryL), infund = gbPoint(geo, 0.78, R.entryR);
    return {
      ...R,
      // left tool on the fundus pushes it cephalad over the liver; right tool on the infundibulum pulls laterally
      a: { entry: R.entryL, tip: fundus, pull: new THREE.Vector3(0.001, 0.011, 0.005) },
      b: { entry: R.entryR, tip: infund, pull: new THREE.Vector3(0.008, -0.004, -0.003) },
    };
  }, [gb]);

  const refs = [useRef(), useRef()];
  const tmp = useMemo(() => ({ tip: new THREE.Vector3(), dir: new THREE.Vector3(), root: new THREE.Vector3(), m: new THREE.Matrix4() }), []);

  useFrame((state) => {
    const p = clamp01(t?.current ?? 1), time = state.clock.elapsedTime;
    const kIn = smooth(range(p, 0, 0.4)), kPull = smooth(range(p, 0.45, 0.85));
    [plan.a, plan.b].forEach((s, i) => {
      const g = refs[i].current; if (!g) return;
      const lag = i === 0 ? 0 : 0.12;                      // second tool a beat later
      const ins = smooth(range(p, lag * 0.4, 0.4));
      tmp.tip.copy(s.tip).addScaledVector(s.pull, i === 0 ? kPull : smooth(range(p, 0.5, 0.9)));
      tmp.tip.y += Math.sin(time * 1.3 + i * 2) * 0.0004 * kIn;  // hand tremor, barely there
      tmp.dir.copy(tmp.tip).sub(s.entry).normalize();         // pivot about the port
      tmp.root.copy(tmp.tip).addScaledVector(tmp.dir, -TIP - (1 - ins) * 0.2);
      g.position.copy(tmp.root);
      tmp.m.lookAt(tmp.tip, tmp.root, plan.u);
      g.quaternion.setFromRotationMatrix(tmp.m);
      g.visible = ins > 0.001;
    });
  });

  return (
    <group {...groupProps}>
      {tools.map((obj, i) => <group key={i} ref={refs[i]}><primitive object={obj} /></group>)}
    </group>
  );
}
