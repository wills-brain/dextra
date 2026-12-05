// Dev-only preview for the anatomy scene. Slider drives build (or tool progress in lap mode).
// Keys: 1 slice, 2 stack, 3 plan, 4 lap camera, 0 auto camera (follows build), L lap mode with tools.
// Lighting mirrors src/three/Stage.jsx (group at scale 5, same lights and environment).
import React, { Suspense, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Canvas, useFrame } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import { EffectComposer, N8AO, SMAA } from '@react-three/postprocessing';
import * as THREE from 'three';
import { Anatomy, anatomyCams } from '../three/Anatomy.jsx';
import { LapTools } from '../three/LapTools.jsx';
import { DS } from '../three/style.js';
import { range, smooth } from '../scroll.js';

const POS = [0, 1.4, 0], SCALE = 5;
const CAMS = anatomyCams(POS, SCALE);
const NAMES = ['slice', 'stack', 'plan', 'lap'];
const build = { current: 0 }, tools = { current: 0 };
const ctl = { pin: null, lap: false };

const P = new THREE.Vector3(), T = new THREE.Vector3(), Q = new THREE.Vector3();
function blend(a, b, k) {
  P.set(...a.pos).lerp(Q.set(...b.pos), k);
  T.set(...a.target).lerp(Q.set(...b.target), k);
  return a.fov + (b.fov - a.fov) * k;
}

// Auto camera: hold the 2D slice, swing to the stack while it forms, settle on the plan view.
function Rig() {
  useFrame(({ camera }) => {
    let fov;
    const b = build.current;
    if (ctl.lap && !ctl.pin) fov = blend(CAMS.lap, CAMS.lap, 0);
    else if (ctl.pin) fov = blend(CAMS[ctl.pin], CAMS[ctl.pin], 0);
    else if (b < 0.5) fov = blend(CAMS.slice, CAMS.stack, smooth(range(b, 0.22, 0.5)));
    else fov = blend(CAMS.stack, CAMS.plan, smooth(range(b, 0.55, 0.9)));
    camera.position.copy(P); camera.lookAt(T);
    if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
  });
  return null;
}

function Scene({ lap }) {
  return (
    <>
      <color attach="background" args={[DS.scene]} />
      <fog attach="fog" args={[DS.scene, 9.1, 26]} />
      <Rig />
      <hemisphereLight args={['#ffffff', '#8a8a86', 0.55]} />
      <directionalLight intensity={1.6} position={[POS[0] + 6, POS[1] + 9, POS[2] - 5]} />
      <Environment resolution={256} environmentIntensity={0.55}>
        <Lightformer form="rect" intensity={3} position={[0, 6, 0]} rotation-x={Math.PI / 2} scale={[10, 10, 1]} />
        <Lightformer form="rect" intensity={1.2} position={[-6, 2, 3]} rotation-y={Math.PI / 2} scale={[8, 3, 1]} />
        <Lightformer form="rect" intensity={1.2} position={[6, 2, -3]} rotation-y={-Math.PI / 2} scale={[8, 3, 1]} />
        <Lightformer form="ring" color="#6BD0B8" intensity={0.6} position={[0, 1, -8]} scale={3} />
      </Environment>
      <pointLight position={[POS[0] - 2, POS[1] + 2, POS[2] - 3]} intensity={18} distance={12} />
      <pointLight position={[POS[0] + 2.5, POS[1] + 1, POS[2] + 2.5]} intensity={10} distance={12} color="#9fd8ff" />
      <Suspense fallback={null}>
        <Anatomy build={build} mode={lap ? 'lap' : 'plan'} position={POS} scale={SCALE} />
        {lap && <LapTools t={tools} position={POS} scale={SCALE} />}
      </Suspense>
      <EffectComposer multisampling={0}>
        <N8AO aoRadius={0.6} distanceFalloff={1} intensity={0.0001} halfRes />
        <SMAA />
      </EffectComposer>
    </>
  );
}

function App() {
  const [lap, setLap] = useState(false);
  const [val, setVal] = useState(0);
  const [pin, setPin] = useState(null);
  const canvas = useRef();
  useEffect(() => { ctl.lap = lap; (lap ? tools : build).current = val; }, [lap, val]);
  useEffect(() => { ctl.pin = pin; }, [pin]);
  useEffect(() => {
    const key = (e) => {
      if (e.key >= '1' && e.key <= '4') setPin(NAMES[+e.key - 1]);
      if (e.key === '0') setPin(null);
      if (e.key === 'l' || e.key === 'L') setLap((v) => { setVal(v ? 1 : 0); return !v; });
    };
    window.addEventListener('keydown', key);
    // Hooks for scripted checks
    window.__anat = {
      set: ({ build: b, t, lap: l, cam } = {}) => {
        if (l !== undefined) setLap(l);
        if (cam !== undefined) setPin(cam);
        if (b !== undefined) { build.current = b; if (!l) setVal(b); }
        if (t !== undefined) { tools.current = t; if (l) setVal(t); }
      },
      shot: async (name) => {
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        const url = document.querySelector('canvas').toDataURL('image/png');
        const res = await fetch(`http://127.0.0.1:5199/save?name=${encodeURIComponent(name)}`, { method: 'POST', body: url });
        return res.text();
      },
    };
    return () => window.removeEventListener('keydown', key);
  }, []);
  return (
    <>
      <Canvas ref={canvas} dpr={[1, 1.5]} gl={{ antialias: false, localClippingEnabled: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' }}
        camera={{ fov: 35, near: 0.03, far: 220, position: CAMS.slice.pos }}
        onCreated={({ gl }) => { gl.localClippingEnabled = true; }}>
        <Scene lap={lap} />
      </Canvas>
      <div style={{ position: 'fixed', left: 16, right: 16, bottom: 14, display: 'flex', gap: 12, alignItems: 'center' }}>
        <span style={{ minWidth: 150 }}>{lap ? 'lap tools t' : 'build'} {val.toFixed(2)} · cam {pin ?? (lap ? 'lap' : 'auto')}</span>
        <input type="range" min={0} max={1} step={0.001} value={val} style={{ flex: 1 }}
          onChange={(e) => { const v = +e.target.value; setVal(v); }} />
        <span style={{ opacity: 0.6 }}>1-4 cams · 0 auto · L lap</span>
      </div>
    </>
  );
}

const el = document.getElementById('root');
(el.__root ??= createRoot(el)).render(<App />);
