import { useRef } from 'react';
import { motion, useTransform } from 'motion/react';
import { useSection } from './useSection.js';
import { Rich } from './Rich.jsx';
import { HERO } from '../content.js';

// Sticky full screen over the 3D flythrough. The card sits bottom-left, as on the reference site.
export function Hero() {
  const ref = useRef(null);
  const p = useSection('hero', ref, 'dark');
  const hint = useTransform(p, [0, 0.06], [1, 0]);
  const bar = useTransform(p, [0, 1], ['0%', '100%']);
  return (
    <section id="top" ref={ref} className="sec sec-hero">
      <div className="pin">
        <div className="glass hero-card">
          <p className="hero-top">{HERO.top}</p>
          <h1 className="display hero-line"><Rich parts={HERO.line} /></h1>
        </div>
        <motion.div className="scroll-hint" style={{ opacity: hint }} aria-hidden="true">Scroll <span /></motion.div>
        <div className="sec-bar"><motion.span style={{ width: bar }} /></div>
      </div>
    </section>
  );
}
