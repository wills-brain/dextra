import React, { Suspense, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import * as THREE from 'three';
import { Canvas, useThree } from '@react-three/fiber';
import { useGLTF, OrbitControls } from '@react-three/drei';
function Env() {
  const { scene } = useGLTF('/models/environment.glb');
  const { camera } = useThree();
  useEffect(() => {
    scene.updateMatrixWorld(true);
    const out = {};
    scene.traverse((o) => { if (o.isMesh) { const b = new THREE.Box3().setFromObject(o); out[o.name] = [b.min.toArray().map(v=>+v.toFixed(2)), b.max.toArray().map(v=>+v.toFixed(2))]; } });
    window.__envInfo = out;
    window.__envScene = scene;
    window.__look = (pos, tgt, fov = 60) => { camera.position.set(...pos); camera.fov = fov; camera.updateProjectionMatrix(); const c = window.__ctl; if (c) { c.target.set(...tgt); c.update(); } else camera.lookAt(...tgt); };
    scene.traverse((o) => { if (o.isMesh && /Window/.test(o.name)) o.visible = false; });
  }, [scene]);
  return <primitive object={scene} />;
}
function App() {
  return (
    <Canvas camera={{ position: [0, 12, 0.01], fov: 50, near: 0.05, far: 200 }} gl={{ preserveDrawingBuffer: true }}>
      <color attach="background" args={['#202020']} />
      <axesHelper args={[2]} />
      <gridHelper args={[10, 20]} />
      <Suspense fallback={null}><Env /></Suspense>
      <OrbitControls makeDefault ref={(c) => (window.__ctl = c)} />
    </Canvas>
  );
}
createRoot(document.getElementById('root')).render(<App />);
