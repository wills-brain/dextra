import { range, smooth } from '../scroll.js';
import { DEX } from '../content.js';

// One timeline for the Dex section (0..1 progress), shared by the text (MeetDex) and the mascot
// (TeddyLayer). The 3D keys in world.js and Director.jsx follow the same marks.
// Opening: the mascot, large, in the middle of the screen, its box beside it saying "Hi, I'm Dex!"
// Then, slowly, the mascot and box shrink and glide down to the bottom-left corner while the hello
// gives way to the case and "Introducing Dex" and the intro line fade in.
export const LIFT = [0.1, 0.34];   // mascot and box glide from the middle to the corner
export const NAME = [0.12, 0.28];  // "Introducing Dex" fades in on the way down
export const LINE = [0.2, 0.34];   // intro line fades in
export const V0 = 0, V1 = 0.38;    // the hello and the case vignette
export const F0 = 0.4;             // Dex's short lines start
export const FW = (1 - F0) / DEX.features.length;
export const lift = (d) => smooth(range(d, LIFT[0], LIFT[1])); // 0 in the middle, 1 in the corner
export const lerp = (a, b, t) => a + (b - a) * t;

// Mascot in the corner, in px from the viewport's top-left.
export function teddyGeom(w, h) {
  const phone = w <= 760;
  const size = phone ? 80 : 112;
  const x = phone ? 12 : 28;
  const y0 = h - (phone ? 20 : 32) - size * (280 / 260);
  return { phone, size, x, y0 };
}

// Width of the hello box (unscaled px), measured by MeetDex, so the pair can be centered.
export const opening = { helloW: 0 };

// Mascot at the opening: scaled up by k, top-left at (x, y). Wide screens: mascot and its hello box
// side by side, the pair centered. Phones: mascot centered, its box above its head.
export function teddyStart(w, h) {
  const g = teddyGeom(w, h);
  const tall = g.size * (280 / 260);
  if (g.phone) {
    const k = 1.6;
    return { k, boxK: 1.4, x: (w - g.size * k) / 2, y: h * 0.58 - (tall * k) / 2, tw: g.size * k, th: tall * k };
  }
  const k = 1.4, gap = 16 * k;
  const font = Math.min(22, Math.max(16, 0.0156 * w));
  const hello = opening.helloW || 6.2 * font + 44; // the hello box, or a close guess before it is measured
  const total = g.size * k + gap + hello * k;
  return { k, boxK: k, gap, x: (w - total) / 2, y: h * 0.5 - (tall * k) / 2, tw: g.size * k, th: tall * k };
}
