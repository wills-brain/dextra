import { useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { scroll, range, smooth } from '../scroll.js';
import { KEYS, HOLD, BG } from './world.js';
import { DEMO } from '../content.js';

// Scroll ranges in the problem section where the OR team fades and the cohort reveals.
// Demo (2 slides): the team fades as the camera rises, so the 53% shot matches the full site's; no cohort.
const TEAM = DEMO ? [0.34, 0.5] : [0.44, 0.54];
const REVEAL = DEMO ? null : [0.22, 0.36];

const v = new THREE.Vector3(), t = new THREE.Vector3(), c1 = new THREE.Color(), c2 = new THREE.Color();
const col = Object.fromEntries(Object.entries(BG).map(([k, h]) => [k, new THREE.Color(h)]));

function sample(keys, p, outPos, outTarget) {
  let i = 0;
  while (i < keys.length - 2 && p > keys[i + 1][0]) i++;
  const [pa, a] = keys[i], [pb, b] = keys[Math.min(i + 1, keys.length - 1)];
  const k = pb > pa ? smooth(range(p, pa, pb)) : 0;
  outPos.set(...a.pos).lerp(t.set(...b.pos), k);
  const ax = a.target, bx = b.target;
  outTarget.set(ax[0] + (bx[0] - ax[0]) * k, ax[1] + (bx[1] - ax[1]) * k, ax[2] + (bx[2] - ax[2]) * k);
  return (a.fov ?? 40) + ((b.fov ?? 40) - (a.fov ?? 40)) * k;
}

// Drives the one camera through every scene from scroll, with the reference site's slight lag,
// and sets background, fog and the horizontal framing offset that leaves room for text on the left.
export function Director({ team, reveal, build, tools, keyLight }) {
  const { camera, scene, size } = useThree();
  const cur = useRef({ pos: new THREE.Vector3(), target: new THREE.Vector3(), fov: 40, off: 0, offY: 0, init: false, last: '' });
  const goalPos = useRef(new THREE.Vector3()).current, goalTarget = useRef(new THREE.Vector3()).current;

  useFrame((_, dt) => {
    let sec = scroll.section, p = scroll[sec] ?? 0;
    // Behind the opaque "What if" panel: hold the problem's last shot until the panel covers the
    // screen, then cut (no visible flight) to the first Dex shot.
    const covered = sec === 'whatif' && scroll.whatif > 0.02;
    if (sec === 'whatif') { [sec, p] = covered ? ['dex', 0] : ['problem', 1]; }
    else if (HOLD[sec]) { [sec, p] = HOLD[sec]; }
    if (!KEYS[sec]) { sec = 'hero'; p = 0; }
    const fov0 = sample(KEYS[sec], p, goalPos, goalTarget);
    const fov = size.width <= 760 && sec === 'dex' ? fov0 * 1.3 : fov0; // phones: smaller, under the intro text

    // Scene state from scroll
    team.current = 1 - smooth(range(scroll.problem, ...TEAM));
    reveal.current = REVEAL ? smooth(range(scroll.problem, ...REVEAL)) : 0;
    build.current = range(scroll.dex, 0.28, 0.92);
    tools.current = range(scroll.env, 0.12, 0.6);

    // Background and fog: dark room at night, light studio for the problem, navy behind Dex
    if (sec === 'hero') c1.copy(col.night).lerp(col.frame, smooth(range(scroll.hero, 0.8, 1)));
    else if (sec === 'problem') c1.copy(col.frame);
    else c1.copy(col.scene); // navy behind Dex from the first frame of its section
    if (!scene.background) scene.background = new THREE.Color();
    scene.background.copy(c1);
    if (scene.fog) { scene.fog.color.copy(c1); const far = sec === 'dex' || sec === 'env' ? 26 : 48; scene.fog.near = far * 0.35; scene.fog.far = far; }

    // Framing: subject to the right of centre where text sits on the left (desktop), higher on phones
    const wide = size.width > 760;
    const offGoal = wide && (sec === 'problem' || sec === 'dex') ? 0.17 : 0;
    const offYGoal = wide ? 0 : sec === 'dex' ? -0.05 : sec === 'problem' || sec === 'env' ? 0.14 : 0;

    const c = cur.current;
    const k = scroll.reduced || !c.init || covered ? 1 : 1 - Math.exp(-dt * 5);
    c.pos.lerp(goalPos, k); c.target.lerp(goalTarget, k); c.fov += (fov - c.fov) * k;
    c.off += (offGoal - c.off) * k; c.offY += (offYGoal - c.offY) * k;
    c.init = true;

    camera.position.copy(c.pos); camera.lookAt(c.target);
    camera.fov = c.fov;
    const W = size.width, H = size.height;
    if (Math.abs(c.off) > 1e-4 || Math.abs(c.offY) > 1e-4) camera.setViewOffset(W, H, -c.off * W, c.offY * H, W, H);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();

    // Key light follows the subject so every scene gets soft shadows from the same direction
    if (keyLight.current) {
      v.copy(c.target);
      keyLight.current.position.set(v.x + 6, v.y + 9, v.z - 5);
      keyLight.current.target.position.copy(v);
      keyLight.current.target.updateMatrixWorld();
    }
  });
  return null;
}
