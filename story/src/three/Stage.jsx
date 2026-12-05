import { Suspense, useEffect, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { Environment, Lightformer, AdaptiveDpr } from '@react-three/drei';
import { EffectComposer, N8AO, SMAA } from '@react-three/postprocessing';
import { OperatingRoom } from './OperatingRoom.jsx';
import { OrSign } from './OrSign.jsx';
import { Cohort } from './Cohort.jsx';
import { Anatomy } from './Anatomy.jsx';
import { LapTools } from './LapTools.jsx';
import { Director } from './Director.jsx';
import { COHORT_POS, ANAT_POS, ANAT_SCALE } from './world.js';
import { scroll, onSection } from '../scroll.js';
import { PROBLEM } from '../content.js';

const cohort = PROBLEM[1].cohort;

// Only draw what the current section needs.
function useVisible() {
  const [sec, setSec] = useState(scroll.section);
  useEffect(() => onSection(setSec), []);
  const room = sec === 'hero' || sec === 'problem' || (sec === 'whatif');
  const lab = sec === 'dex' || sec === 'env' || sec === 'whatif' || sec === 'closing';
  return { sec, room, lab };
}

export function Stage() {
  const team = useRef({ current: 1 }).current, reveal = useRef({ current: 0 }).current;
  const build = useRef({ current: 0 }).current, tools = useRef({ current: 0 }).current;
  const keyLight = useRef();
  const { sec, room, lab } = useVisible();
  const lap = sec === 'env' || sec === 'closing';
  return (
    <Canvas className="stage" shadows dpr={[1, 1.5]} aria-hidden="true"
      gl={{ antialias: false, localClippingEnabled: true, powerPreference: 'high-performance' }}
      camera={{ fov: 40, near: 0.03, far: 220, position: [10, 12, -12] }}
      onCreated={({ gl }) => { gl.localClippingEnabled = true; }}>
      <fog attach="fog" args={['#0F0F0F', 15, 48]} />
      <Director team={team} reveal={reveal} build={build} tools={tools} keyLight={keyLight} />
      <hemisphereLight args={['#ffffff', '#8a8a86', 0.55]} />
      <directionalLight ref={keyLight} castShadow intensity={1.6} position={[6, 9, -5]}
        shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004} shadow-normalBias={0.02}
        shadow-camera-left={-9} shadow-camera-right={9} shadow-camera-top={9} shadow-camera-bottom={-9} shadow-camera-near={0.5} shadow-camera-far={40} />
      {/* Local studio lighting for reflections: no network fetch, works offline and under strict CSP */}
      <Environment resolution={256} environmentIntensity={0.55}>
        <Lightformer form="rect" intensity={3} position={[0, 6, 0]} rotation-x={Math.PI / 2} scale={[10, 10, 1]} />
        <Lightformer form="rect" intensity={1.2} position={[-6, 2, 3]} rotation-y={Math.PI / 2} scale={[8, 3, 1]} />
        <Lightformer form="rect" intensity={1.2} position={[6, 2, -3]} rotation-y={-Math.PI / 2} scale={[8, 3, 1]} />
        <Lightformer form="ring" color="#6BD0B8" intensity={0.6} position={[0, 1, -8]} scale={3} />
      </Environment>
      <Suspense fallback={null}>
        <group visible={room}>
          <OperatingRoom team={team} />
          <OrSign />
          <Cohort reveal={reveal} total={cohort.total} seats={cohort.seats} position={COHORT_POS} />
        </group>
        <group visible={lab}>
          <Anatomy build={build} mode={lap ? 'lap' : 'plan'} position={ANAT_POS} scale={ANAT_SCALE} />
          {lap && <LapTools t={tools} position={ANAT_POS} scale={ANAT_SCALE} />}
          <pointLight position={[ANAT_POS[0] - 2, ANAT_POS[1] + 2, ANAT_POS[2] - 3]} intensity={18} distance={12} />
          <pointLight position={[ANAT_POS[0] + 2.5, ANAT_POS[1] + 1, ANAT_POS[2] + 2.5]} intensity={10} distance={12} color="#9fd8ff" />
        </group>
      </Suspense>
      <EffectComposer multisampling={0} renderPriority={1}>
        <N8AO aoRadius={0.6} distanceFalloff={1} intensity={room ? 2 : 0.0001} halfRes />
        <SMAA />
      </EffectComposer>
      <AdaptiveDpr pixelated={false} />
    </Canvas>
  );
}
