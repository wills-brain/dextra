// Dev-only preview for OperatingRoom and Cohort. Open /dev-or.html.
// Keys: 1-4 OR cameras (aerial, room, overShoulder, top), 5-6 cohort (wide, low),
// B toggles dark/light background, T animates team 1<->0, R animates reveal 0<->1.
// URL params: ?cam=aerial&bg=light&team=0.5&reveal=1 (for screenshots).
import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer, OrbitControls } from '@react-three/drei';
import { EffectComposer, N8AO, SMAA } from '@react-three/postprocessing';
import { OperatingRoom, OR_CAMS } from '../three/OperatingRoom.jsx';
import { Cohort, cohortCams } from '../three/Cohort.jsx';

const COHORT_POS = [30, 0, 0];
const C = cohortCams(COHORT_POS);
const CAMS = { aerial: OR_CAMS.aerial, room: OR_CAMS.room, overShoulder: OR_CAMS.overShoulder, top: OR_CAMS.top, wide: C.wide, low: C.low };
const ORDER = ['aerial', 'room', 'overShoulder', 'top', 'wide', 'low'];
const params = new URLSearchParams(location.search);

function Rig({ cam, keyLight, controls }) {
  const { camera } = useThree();
  useEffect(() => {
    const c = CAMS[cam];
    camera.position.set(...c.pos);
    camera.fov = c.fov;
    camera.updateProjectionMatrix();
    camera.lookAt(...c.target);
    if (controls.current) { controls.current.target.set(...c.target); controls.current.update(); }
  }, [cam, camera, controls]);
  useFrame(() => {
    const t = controls.current ? controls.current.target : new THREE.Vector3(...CAMS[cam].target);
    if (keyLight.current) {
      keyLight.current.position.set(t.x + 6, t.y + 9, t.z - 5);
      keyLight.current.target.position.copy(t);
      keyLight.current.target.updateMatrixWorld();
    }
  });
  return null;
}

function Anim({ team, reveal, goals }) {
  useFrame((_, dt) => {
    const k = Math.min(1, dt * 1.2);
    team.current += Math.sign(goals.team - team.current) * Math.min(Math.abs(goals.team - team.current), k * 0.8);
    reveal.current += Math.sign(goals.reveal - reveal.current) * Math.min(Math.abs(goals.reveal - reveal.current), k * 0.5);
  });
  return null;
}

function Info() {
  const { gl, scene } = useThree();
  useEffect(() => {
    window.__scene = scene;
    window.__breakdown = () => {
      const agg = {};
      scene.traverse((o) => {
        if (!o.isMesh || !o.geometry) return;
        let p = o, top = '';
        while (p.parent && p.parent !== scene) { p = p.parent; }
        const g = o.geometry, n = ((g.index ? g.index.count : g.attributes.position.count) / 3) * (o.isInstancedMesh ? o.count : 1);
        const k = (o.position.x > 20 || (o.parent && o.parent.position.x > 20) ? 'cohort:' : '') + g.type;
        agg[k] = Math.round((agg[k] || 0) + n);
      });
      return agg;
    };
    window.__info = () => {
      let tris = 0, meshes = 0;
      scene.traverse((o) => {
        if (!o.isMesh || !o.geometry) return;
        meshes++;
        const g = o.geometry;
        const n = g.index ? g.index.count : g.attributes.position.count;
        tris += (n / 3) * (o.isInstancedMesh ? o.count : 1);
      });
      return { tris: Math.round(tris), meshes, calls: gl.info.render.calls, frameTris: gl.info.render.triangles };
    };
  }, [gl, scene]);
  return null;
}

function App() {
  const [cam, setCam] = useState(params.get('cam') || 'aerial');
  const [light, setLight] = useState(params.get('bg') === 'light');
  const team = useRef({ current: Number(params.get('team') ?? 1) }).current;
  const reveal = useRef({ current: Number(params.get('reveal') ?? 0) }).current;
  const goals = useMemo(() => ({ team: team.current, reveal: reveal.current }), []);
  const keyLight = useRef();
  const controls = useRef();
  const bg = light ? '#F7F7F7' : '#0F0F0F';

  useEffect(() => {
    const onKey = (e) => {
      const i = Number(e.key) - 1;
      if (i >= 0 && i < ORDER.length) setCam(ORDER[i]);
      if (e.key === 'b' || e.key === 'B') setLight((v) => !v);
      if (e.key === 't' || e.key === 'T') goals.team = goals.team > 0.5 ? 0 : 1;
      if (e.key === 'r' || e.key === 'R') goals.reveal = goals.reveal > 0.5 ? 0 : 1;
    };
    window.addEventListener('keydown', onKey);
    window.__set = (o) => {
      if (o.cam) setCam(o.cam);
      if (o.bg) setLight(o.bg === 'light');
      if (o.team != null) { team.current = o.team; goals.team = o.team; }
      if (o.reveal != null) { reveal.current = o.reveal; goals.reveal = o.reveal; }
    };
    return () => window.removeEventListener('keydown', onKey);
  }, [goals, team, reveal]);
  useEffect(() => { document.body.style.background = bg; }, [bg]);

  return (
    <>
      <Canvas shadows dpr={[1, 1.5]} gl={{ antialias: false, preserveDrawingBuffer: true }} camera={{ fov: 40, near: 0.03, far: 220 }}>
        <color attach="background" args={[bg]} />
        <fog attach="fog" args={[bg, 17, 48]} />
        <hemisphereLight args={['#ffffff', '#8a8a86', 0.55]} />
        <directionalLight ref={keyLight} castShadow intensity={1.6} position={[6, 9, -5]}
          shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004} shadow-normalBias={0.02}
          shadow-camera-left={-9} shadow-camera-right={9} shadow-camera-top={9} shadow-camera-bottom={-9} shadow-camera-near={0.5} shadow-camera-far={40} />
        <Environment resolution={256} environmentIntensity={0.55}>
          <Lightformer form="rect" intensity={3} position={[0, 6, 0]} rotation-x={Math.PI / 2} scale={[10, 10, 1]} />
          <Lightformer form="rect" intensity={1.2} position={[-6, 2, 3]} rotation-y={Math.PI / 2} scale={[8, 3, 1]} />
          <Lightformer form="rect" intensity={1.2} position={[6, 2, -3]} rotation-y={-Math.PI / 2} scale={[8, 3, 1]} />
          <Lightformer form="ring" color="#6BD0B8" intensity={0.6} position={[0, 1, -8]} scale={3} />
        </Environment>
        <Suspense fallback={null}>
          <OperatingRoom team={team} />
          <Cohort reveal={reveal} total={200} seats={100} position={COHORT_POS} />
        </Suspense>
        <Rig cam={cam} keyLight={keyLight} controls={controls} />
        <Anim team={team} reveal={reveal} goals={goals} />
        <Info />
        <OrbitControls ref={controls} makeDefault enableDamping={false} />
        <EffectComposer multisampling={0}>
          <N8AO aoRadius={0.6} distanceFalloff={1} intensity={2} halfRes />
          <SMAA />
        </EffectComposer>
      </Canvas>
      <div style={{ position: 'fixed', left: 12, bottom: 10, font: '12px Inter, system-ui', color: light ? '#555' : '#888', pointerEvents: 'none' }}>
        {cam} · 1-6 cameras · B background · T team · R reveal
      </div>
    </>
  );
}

createRoot(document.getElementById('root')).render(<App />);
