import { useEffect, useMemo } from 'react';
import * as THREE from 'three';

// Lettering on the scanned room's wall that says the room itself is swappable.
// Drawn to a canvas (no font fetch).
const W = 1024, H = 200;

function draw(ctx) {
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(25, 25, 25, 0.88)'; // dark lettering painted on the yellow wall
  ctx.font = '600 140px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('Your 3D OR', W / 2, H / 2 + 6);
}

export function OrSign({ position = [0.75, 1.95, 3.42], rotationY = Math.PI, width = 1.3 }) {
  const { tex, mat } = useMemo(() => {
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const m = new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false, depthWrite: false });
    t.userData.ctx = cv.getContext('2d');
    return { tex: t, mat: m };
  }, []);
  useEffect(() => {
    let live = true;
    const paint = () => { if (!live) return; draw(tex.userData.ctx); tex.needsUpdate = true; };
    paint();
    document.fonts?.load('600 140px Inter').then(paint, () => {});
    return () => { live = false; tex.dispose(); mat.dispose(); };
  }, [tex, mat]);
  return (
    <mesh position={position} rotation-y={rotationY} material={mat} renderOrder={3}>
      <planeGeometry args={[width, (width * H) / W]} />
    </mesh>
  );
}
