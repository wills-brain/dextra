import { useEffect, useRef, useState } from 'react';
import { motion, useTransform, useMotionValueEvent } from 'motion/react';
import { mv, onSection, scroll } from '../scroll.js';
import { INSIM } from '../content.js';
import { V1, F0, FW, lift, lerp, teddyGeom, teddyStart } from './dexTiming.js';

const base = import.meta.env.BASE_URL;
const C = INSIM.captions.length;

function useViewport() {
  const get = () => ({ w: window.innerWidth, h: window.innerHeight });
  const [v, setV] = useState(get);
  useEffect(() => { const on = () => setV(get()); window.addEventListener('resize', on); return () => window.removeEventListener('resize', on); }, []);
  return v;
}

// Dex, the teddy mascot (flat animated SVG from the main site, unchanged). One fixed layer across
// the Dex and simulation sections. It opens large in the middle of the Dex scene, then shrinks and
// glides down to the bottom-left corner, beside its speech boxes, and stays there through the simulation.
export function TeddyLayer() {
  const { w, h } = useViewport();
  const g = teddyGeom(w, h);
  const geo = useRef(null);
  geo.current = { g, w, h };
  const st = () => teddyStart(geo.current.w, geo.current.h); // read late: the hello box is measured after mount

  const enter = useTransform([mv.dex, mv.env], ([d, e]) => (e > 0 ? 1 : Math.min(1, Math.max(0, d / 0.05))));
  const at = (d, e) => (e > 0 ? 1 : lift(d));
  const x = useTransform([mv.dex, mv.env], ([d, e]) => lerp(st().x, geo.current.g.x, at(d, e)));
  const y = useTransform([mv.dex, mv.env, enter], ([d, e, en]) => lerp(st().y, geo.current.g.y0, at(d, e)) + 16 * (1 - en));
  const scale = useTransform([mv.dex, mv.env], ([d, e]) => lerp(st().k, 1, at(d, e)));

  // Talking while a speech box is up: the case vignette, Dex's three lines, then each sim caption.
  const [talk, setTalk] = useState(false);
  const [sec, setSec] = useState(scroll.section);
  useEffect(() => onSection(setSec), []);
  const shown = sec === 'dex' || sec === 'env';
  useMotionValueEvent(mv.dex, 'change', (d) => {
    if (mv.env.get() > 0) return;
    if (d < F0) { setTalk(d > 0.04 && d < V1 - 0.02); return; }
    const ph = (d - F0) / FW;
    setTalk(ph < (1 - F0) / FW && ph % 1 < 0.7);
  });
  useMotionValueEvent(mv.env, 'change', (e) => {
    if (e <= 0) return;
    const ph = (e - 0.22) / (0.74 / C);
    setTalk(e > 0.22 && e < 0.96 && ph % 1 < 0.75);
  });

  return (
    <motion.div className="teddy" style={{ x, y, scale, transformOrigin: '0 0', width: g.size, opacity: enter }} aria-hidden="true" data-shown={shown}>
      <img src={`${base}media/teddy.svg`} alt="" style={{ opacity: talk ? 0 : 1 }} />
      <img src={`${base}media/teddy-talking.svg`} alt="" style={{ opacity: talk ? 1 : 0 }} />
    </motion.div>
  );
}
