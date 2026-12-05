import { useRef, useState } from 'react';
import { motion, useTransform, useMotionValueEvent, AnimatePresence } from 'motion/react';
import { useSection } from './useSection.js';
import { Rich } from './Rich.jsx';
import { INSIM } from '../content.js';

// Inside the simulation: laparoscopic view behind, Dex shrinks to the bottom-left corner
// (drawn in the 3D canvas) and speaks in captions next to it, like the in-task overlay.
const C = INSIM.captions.length;
export function InSim() {
  const ref = useRef(null);
  const p = useSection('env', ref, 'dark');
  const headO = useTransform(p, [0.05, 0.15, 0.85, 0.95], [0, 1, 1, 0.9]);
  const [i, setI] = useState(-1);
  useMotionValueEvent(p, 'change', (v) => setI(v < 0.22 ? -1 : Math.min(C - 1, Math.floor((v - 0.22) / (0.74 / C)))));
  const cap = i >= 0 ? INSIM.captions[i] : null;
  return (
    <section id="sim" ref={ref} className="sec sec-sim">
      <div className="pin">
        <motion.div className="sim-head" style={{ opacity: headO }}>
          <h2 className="display"><Rich parts={INSIM.head} /></h2>
          <p className="body">{INSIM.sub}</p>
        </motion.div>
        <div className="sim-tag" aria-hidden="true"><span className="rec" /> Practice · Critical view of safety</div>
        <div className="dex-caption-slot" aria-live="polite">
          <AnimatePresence mode="wait">
            {cap && (
              <motion.div key={i} className={'dex-caption' + (cap.kind === 'caution' ? ' caution' : '')}
                initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.25 }}>
                <span className="who">Dex</span>{cap.text}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}
