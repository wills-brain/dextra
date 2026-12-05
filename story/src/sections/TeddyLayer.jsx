import { useEffect, useState } from 'react';
import { motion, useTransform, useMotionValueEvent } from 'motion/react';
import { mv, onSection, scroll } from '../scroll.js';
import { INSIM, DEX } from '../content.js';

const base = import.meta.env.BASE_URL;
const C = INSIM.captions.length, F = DEX.features.length;

function useViewport() {
  const get = () => ({ w: window.innerWidth, h: window.innerHeight });
  const [v, setV] = useState(get);
  useEffect(() => { const on = () => setV(get()); window.addEventListener('resize', on); return () => window.removeEventListener('resize', on); }, []);
  return v;
}

// Dex, the teddy mascot (flat animated SVG from the main site, unchanged). One fixed layer across
// the Dex and simulation sections, always in the bottom-left corner, beside its speech boxes.
export function TeddyLayer() {
  const { w, h } = useViewport();
  const phone = w <= 760;
  const size = phone ? 80 : 112;
  const x = phone ? 12 : 28, y0 = h - (phone ? 20 : 32) - size * (280 / 260);

  const enter = useTransform([mv.dex, mv.env], ([d, e]) => (e > 0 ? 1 : Math.min(1, Math.max(0, d / 0.05))));
  const y = useTransform(enter, (e) => y0 + 16 * (1 - e));

  // Talking while a speech box is up: the case vignette, Dex's three lines, then each sim caption.
  const [talk, setTalk] = useState(false);
  const [sec, setSec] = useState(scroll.section);
  useEffect(() => onSection(setSec), []);
  const shown = sec === 'dex' || sec === 'env';
  useMotionValueEvent(mv.dex, 'change', (d) => {
    if (mv.env.get() > 0) return;
    if (d < 0.31) { setTalk(d > 0.04 && d < 0.27); return; }
    const ph = (d - 0.31) / 0.23;
    setTalk(ph < F && ph % 1 < 0.7);
  });
  useMotionValueEvent(mv.env, 'change', (e) => {
    if (e <= 0) return;
    const ph = (e - 0.22) / (0.74 / C);
    setTalk(e > 0.22 && e < 0.96 && ph % 1 < 0.75);
  });

  return (
    <motion.div className="teddy" style={{ x, y, width: size, opacity: enter }} aria-hidden="true" data-shown={shown}>
      <img src={`${base}media/teddy.svg`} alt="" style={{ opacity: talk ? 0 : 1 }} />
      <img src={`${base}media/teddy-talking.svg`} alt="" style={{ opacity: talk ? 1 : 0 }} />
    </motion.div>
  );
}
