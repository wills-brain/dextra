// Where each scene sits in the one shared 3D world, and the camera keyframes per section.
import { OR_CAMS } from './OperatingRoom.jsx';
import { cohortCams } from './Cohort.jsx';
import { anatomyCams } from './Anatomy.jsx';
import { DEMO } from '../content.js';

export const COHORT_POS = [30, 0, 0];
export const ANAT_POS = [60, 1.4, 0];
export const ANAT_SCALE = 5;              // the 0.3 m case shown at 1.5 m, so fog and lights read like the room

const C = cohortCams(COHORT_POS);
const at = (v) => [v[0] + COHORT_POS[0], v[1] + COHORT_POS[1], v[2] + COHORT_POS[2]];
// Framed so the crowd sits right of centre, leaving the left for the slide text.
// Seen from -Z, +X is screen-left, so a target on the +X side pushes the crowd right.
const crowdWide = { pos: at([-3.0, 8.6, -14.5]), target: at([3.4, -0.4, 0.6]), fov: 30 };
const crowdLow = { pos: at([-4.2, 2.2, -10.5]), target: at([2.8, 0.1, 0.4]), fov: 30 };
const A = anatomyCams(ANAT_POS, ANAT_SCALE);

// Keys: [progress, camera preset]. Between keys the camera eases (smoothstep), then lags a little.
export const KEYS = {
  hero: [[0, OR_CAMS.aerial], [0.55, OR_CAMS.room], [1, OR_CAMS.overShoulder]],
  // Five slides, 0.2 each: learned on patients, seats run out, shortage, supply vs demand, liability
  // Demo (?demo), two slides, half each: learned on patients, liability. Rise to the aerial between them.
  problem: DEMO
    ? [[0, OR_CAMS.overShoulder], [0.3, OR_CAMS.overShoulder], [0.56, OR_CAMS.aerial], [1, OR_CAMS.aerial]]
    : [[0, OR_CAMS.overShoulder], [0.12, OR_CAMS.overShoulder], [0.23, crowdWide], [0.35, crowdLow], [0.46, OR_CAMS.top], [0.55, OR_CAMS.top], [0.67, OR_CAMS.aerial], [1, OR_CAMS.aerial]],
  // Dex: the CT slice holds through the opening and the case (sections/dexTiming.js), then builds up.
  dex: [[0, A.slice], [0.39, A.slice], [0.62, A.stack], [0.85, A.plan], [1, A.plan]],
  env: [[0, A.plan], [0.22, A.lap], [1, A.lap]],
};
// The closing panel scrolls over the last shot; hold it.
export const HOLD = { closing: ['env', 1] };

export const BG = { night: '#0F0F0F', frame: '#F7F7F7', scene: '#172D54' }; // scene: Dex's cap navy, a little darker
