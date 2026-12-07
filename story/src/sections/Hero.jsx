import { useLayoutEffect, useRef, useState } from 'react';
import { motion, useTransform, useMotionValueEvent } from 'motion/react';
import { useSection } from './useSection.js';
import { Rich } from './Rich.jsx';
import { HERO } from '../content.js';
import { scroll } from '../scroll.js';

const FLIP_AT = 0.04; // hero progress where the intro line flips to the main line (a slight scroll)
const EASE = [0.22, 1, 0.36, 1];

// Sticky full screen over the 3D flythrough. The card sits bottom-left, as on the reference site.
// It opens on HERO.intro, then flips to HERO.line (the h1 and the focus) after a slight scroll.
export function Hero() {
  const ref = useRef(null);
  const p = useSection('hero', ref, 'dark');
  const hint = useTransform(p, [0, 0.06], [1, 0]);
  const bar = useTransform(p, [0, 1], ['0%', '100%']);

  const [flip, setFlip] = useState(() => p.get() > FLIP_AT);
  useMotionValueEvent(p, 'change', (v) => setFlip(v > FLIP_AT));

  // The box takes the height of whichever line shows, so the card grows as it flips.
  // The main line stays in flow (it sets the card's width); the intro sits on top of it.
  const introRef = useRef(null), lineRef = useRef(null);
  const [h, setH] = useState(null);
  useLayoutEffect(() => {
    const measure = () => setH({ intro: introRef.current.offsetHeight, line: lineRef.current.offsetHeight });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(introRef.current); ro.observe(lineRef.current);
    return () => ro.disconnect();
  }, []);

  const still = scroll.reduced;
  const t = { duration: still ? 0.15 : 0.55, ease: EASE };
  const out = still ? { opacity: 0 } : { opacity: 0, rotateX: 90, y: -6 };
  const into = still ? { opacity: 0 } : { opacity: 0, rotateX: -90, y: 6 };
  const shown = { opacity: 1, rotateX: 0, y: 0 };

  return (
    <section id="top" ref={ref} className="sec sec-hero">
      <div className="pin">
        <div className="glass hero-card">
          <p className="hero-top">{HERO.top}</p>
          <div className="hero-flip" style={{ height: h ? (flip ? h.line : h.intro) : undefined }}>
            <motion.p ref={introRef} className="display hero-line hero-intro" aria-hidden="true"
              initial={false} animate={flip ? out : shown} transition={{ ...t, delay: flip ? 0 : 0.12 }}>
              <Rich parts={HERO.intro} />
            </motion.p>
            <motion.h1 ref={lineRef} className="display hero-line"
              initial={false} animate={flip ? shown : into} transition={{ ...t, delay: flip ? 0.12 : 0 }}>
              <Rich parts={HERO.line} />
            </motion.h1>
          </div>
        </div>
        <motion.div className="scroll-hint" style={{ opacity: hint }} aria-hidden="true">Scroll <span /></motion.div>
        <div className="sec-bar"><motion.span style={{ width: bar }} /></div>
      </div>
    </section>
  );
}
