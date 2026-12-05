// Shared look for every 3D scene. Change values here, not inside scenes.
// Clay style (operating room, figures, Dex body): matte white "clay" lit softly,
// in the manner of an architectural clay render. Anatomy keeps its colours.
export const CLAY = {
  white: '#F2F2F0',      // main clay surface
  light: '#E6E6E3',      // secondary clay (walls, floor tiles)
  mid: '#C9C9C5',        // equipment accents
  dark: '#2A2A2A',       // screens, rubber, visor glass
  steel: '#BFC3C6',      // instruments, table steel
  roughness: 0.85,
};
// Design-system colours (Dextra tokens). Brand teal is the only accent.
export const DS = {
  brand: '#0B6459',      // light theme teal
  brandBright: '#6BD0B8',// teal on dark, used for emissive LEDs and highlights
  scene: '#1B2B2F',      // dark background behind anatomy
  night: '#0F0F0F',      // dark page background
  frame: '#F7F7F7',      // light page background
  critical: '#A8431E',
  caution: '#7A5A12',
};
// Anatomy colours, in the manner of a surgical planning render: translucent organs, vivid tubes.
export const ANATOMY = {
  liver: '#B5655A',
  gallbladder: '#5E8F4E',
  duct: '#D9B44A',        // cystic, common bile and common hepatic ducts
  artery: '#C8372D',      // cystic and right hepatic arteries
  vein: '#3D6FB6',        // portal and splenic vein
  bowel: '#D8A890',       // stomach, duodenum, colon
  pancreas: '#D9B98C',
  fat: '#E8D9A8',
};
