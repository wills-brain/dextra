import { useRef, useState } from 'react';
import { motion, useTransform, useMotionValueEvent, AnimatePresence } from 'motion/react';
import { useSection } from './useSection.js';
import { Rich } from './Rich.jsx';
import { DEX } from '../content.js';

// Sticky navy scene. Intro top-left; Dex sits bottom-left (TeddyLayer) and speaks in a quiet
// text box beside it: first the case, while its real CT is on screen, then three short lines
// while the scan turns into 3D anatomy behind.
const F = DEX.features.length;
const V0 = 0.03, V1 = 0.29, F0 = 0.31, FW = 0.23;
const phase = (v) => (v < V0 ? -1 : v < V1 ? 'v' : Math.min(F - 1, Math.max(0, Math.floor((v - F0) / FW))));

export function MeetDex() {
  const ref = useRef(null);
  const p = useSection('dex', ref, 'dark');
  const introO = useTransform(p, [0, 0.06], [0, 1]);
  const introY = useTransform(p, [0, 0.06], [20, 0]);
  const [k, setK] = useState(-1);
  useMotionValueEvent(p, 'change', (v) => setK(phase(v)));
  const f = typeof k === 'number' && k >= 0 ? DEX.features[k] : null;
  return (
    <section id="dex" ref={ref} className="sec sec-dex">
      <div className="pin">
        <motion.div className="intro" style={{ opacity: introO, y: introY }}>
          <p className="kicker">{DEX.kicker}</p>
          <h2 className="dex-name">{DEX.name}</h2>
          <p className="display intro-line"><Rich parts={DEX.line} /></p>
        </motion.div>
        <div className="dex-caption-slot" aria-live="polite">
          <AnimatePresence mode="wait">
            {k === 'v' && (
              <motion.div key="v" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.25 }}>
                <div className="dex-caption"><span className="who">Dex</span>{DEX.vignette}</div>
                <p className="caption-note">{DEX.vignetteNote}</p>
              </motion.div>
            )}
            {f && (
              <motion.div key={k} className="dex-caption" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.25 }}>
                <span className="who">Dex <span className="tag">· {f.t}</span></span>{f.d}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}
