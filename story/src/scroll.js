import { motionValue } from 'motion/react';

// One mutable store for scroll state. DOM sections write it; 3D reads it in useFrame
// (no React re-render per scroll tick). Every value is 0..1 progress through that section.
export const scroll = {
  hero: 0,      // sticky OR flythrough
  problem: 0,   // three pinned problem slides
  whatif: 0,    // "What if" blur reveal (canvas hidden behind a white section)
  dex: 0,       // Dex introduction and features
  env: 0,       // inside the simulation, Dex as a small assistant bottom-left
  section: 'hero',
  reduced: typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
};
// Small helpers shared by scenes and the camera director.
export const clamp01 = (v) => Math.min(1, Math.max(0, v));
export const range = (v, a, b) => clamp01((v - a) / (b - a));      // map v in [a,b] to 0..1
export const smooth = (t) => t * t * (3 - 2 * t);                   // smoothstep

// Section changes are rare, so React parts that need them (theme, anatomy mode) subscribe here.
const subs = new Set();
export function onSection(fn) { subs.add(fn); return () => subs.delete(fn); }
export function setSection(name) {
  if (scroll.section === name) return;
  scroll.section = name;
  subs.forEach((fn) => fn(name));
}

// The same progress as motion values, for DOM layers that span sections (the Dex teddy).
export const mv = { dex: motionValue(0), env: motionValue(0) };
