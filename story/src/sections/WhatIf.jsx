import { useRef } from 'react';
import { motion, useTransform } from 'motion/react';
import { useSection } from './useSection.js';
import { Rich } from './Rich.jsx';
import { WHATIF } from '../content.js';

// White panel over the 3D: "What if…" shows, then the question comes into focus from a blur.
export function WhatIf() {
  const ref = useRef(null);
  const p = useSection('whatif', ref, 'light');
  const leadO = useTransform(p, [0, 0.12, 0.5, 0.75], [0.3, 1, 1, 0.25]);
  const blur = useTransform(p, [0.1, 0.8], [10, 0]);
  const filter = useTransform(blur, (b) => `blur(${b.toFixed(2)}px)`);
  const lineO = useTransform(p, [0.1, 0.8], [0.3, 1]);
  const y = useTransform(p, [0.1, 0.8], [16, 0]);
  return (
    <section ref={ref} className="sec sec-whatif">
      <div className="pin center">
        <div className="whatif">
          <motion.p className="whatif-lead" style={{ opacity: leadO }}>{WHATIF.lead}</motion.p>
          <motion.h2 className="whatif-line" style={{ filter, opacity: lineO, y }}><Rich parts={WHATIF.line} /></motion.h2>
        </div>
      </div>
    </section>
  );
}
