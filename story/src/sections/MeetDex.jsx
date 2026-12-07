import { useLayoutEffect, useRef, useState } from 'react';
import { motion, useTransform, useMotionValue, useMotionValueEvent, AnimatePresence } from 'motion/react';
import { useSection } from './useSection.js';
import { Rich } from './Rich.jsx';
import { DEX } from '../content.js';
import { range, smooth } from '../scroll.js';
import { NAME, LINE, V0, V1, F0, FW, lift, lerp, teddyStart, opening } from './dexTiming.js';

// Sticky navy scene. It opens on the mascot (TeddyLayer), large in the middle, its box beside it
// saying "Hi, I'm Dex!" Scrolling slowly shrinks the mascot and box down to the bottom-left corner
// while the hello gives way to the case and "Introducing Dex" and the intro line fade in. Then Dex's
// short lines play while the scan turns into 3D anatomy behind. From the 'Scrub in' line on, the
// intro line gives way to the later one.
const F = DEX.features.length;
const LATER = DEX.features.findIndex((x) => x.t === DEX.lineLater.from);
const NOTE = 24; // the caption note under the box: 8px gap + 16px line
const phase = (v) => (v < V0 ? -1 : v < V1 ? 'v' : Math.min(F - 1, Math.max(0, Math.floor((v - F0) / FW))));

export function MeetDex() {
  const ref = useRef(null);
  const slot = useRef(null);
  const box = useRef(null);
  const meas = useRef(null);
  const p = useSection('dex', ref, 'dark');
  const introO = useTransform(p, NAME, [0, 1]);
  const introY = useTransform(p, NAME, [12, 0]);
  const lineO = useTransform(p, LINE, [0, 1]);
  const lineY = useTransform(p, LINE, [10, 0]);
  const [k, setK] = useState(() => phase(p.get()));

  // The speech box rides with the mascot. At the opening it hugs "Hi, I'm Dex!" beside the mascot
  // (above it on phones), scaled up like the mascot; on the way down it widens, the hello fades out
  // and the case fades in, and it lands where it always sits in the corner (left 156px, bottom 48px).
  const m = useRef({ pinH: 0, slotW: 0, left: 0, bottom: 0, helloW: 0, lineH: 0 });
  const sx = useMotionValue(0), sy = useMotionValue(0), ss = useMotionValue(1);
  const capW = useMotionValue('auto'), bodyMax = useMotionValue('none'), helloO = useMotionValue(0), restO = useMotionValue(1);
  const place = (d) => {
    const M = m.current;
    if (!M.pinH) return;
    const w = window.innerWidth, h = window.innerHeight, phone = w <= 760;
    const t = lift(d), S = teddyStart(w, h), sc = lerp(S.boxK, 1, t);
    const cw = M.helloW ? lerp(M.helloW, M.slotW, smooth(range(t, phone ? 0.3 : 0.15, 1))) : M.slotW;
    capW.set(cw);
    bodyMax.set(M.lineH ? lerp(M.lineH, M.lineH * 14, range(t, 0.2, 0.95)) : 'none');
    helloO.set(1 - range(t, 0.08, 0.35));
    restO.set(range(t, 0.3, 0.75));
    // Bottom-left corner of the slot (box plus note) at the opening.
    const bx = phone ? (w - cw * sc) / 2 : S.x + S.tw + S.gap;
    const by = (phone ? S.y - 12 : S.y + S.th - 16 * S.k) + NOTE * sc;
    sx.set(lerp(bx - M.left, 0, t));
    sy.set(lerp(by - (M.pinH - M.bottom), 0, t));
    ss.set(sc);
  };
  const measure = () => {
    const el = slot.current;
    if (!el) return;
    const M = m.current;
    M.pinH = el.parentElement.clientHeight;
    M.slotW = el.offsetWidth;
    M.left = el.offsetLeft;
    M.bottom = parseFloat(getComputedStyle(el).bottom);
    if (meas.current && box.current) {
      const b = getComputedStyle(box.current);
      const pad = parseFloat(b.paddingLeft) + parseFloat(b.paddingRight) + parseFloat(b.borderLeftWidth) + parseFloat(b.borderRightWidth);
      M.helloW = Math.ceil(meas.current.offsetWidth + pad + 6);
      opening.helloW = M.helloW;
      M.lineH = parseFloat(getComputedStyle(meas.current).lineHeight);
    }
    place(p.get());
  };
  const measureRef = useRef(measure);
  measureRef.current = measure;
  const onMeas = (el) => { meas.current = el; if (el) measureRef.current(); };
  useLayoutEffect(() => {
    const ro = new ResizeObserver(() => measureRef.current());
    ro.observe(slot.current.parentElement);
    measureRef.current();
    document.fonts?.ready.then(() => measureRef.current()); // the hello's width changes once Inter loads
    return () => ro.disconnect();
  }, []);
  useMotionValueEvent(p, 'change', (v) => { setK(phase(v)); place(v); });

  const f = typeof k === 'number' && k >= 0 ? DEX.features[k] : null;
  const later = typeof k === 'number' && k >= LATER;
  return (
    <section id="dex" ref={ref} className="sec sec-dex">
      <div className="pin">
        <motion.div className="intro" style={{ opacity: introO, y: introY }}>
          <p className="kicker">{DEX.kicker}</p>
          <h2 className="dex-name">{DEX.name}</h2>
          <motion.div className="intro-lines" style={{ opacity: lineO, y: lineY }}>
            <p className="display intro-line" style={{ opacity: later ? 0 : 1 }} aria-hidden={later}><Rich parts={DEX.line} /></p>
            <p className="display intro-line" style={{ opacity: later ? 1 : 0 }} aria-hidden={!later}><Rich parts={DEX.lineLater.parts} /></p>
          </motion.div>
        </motion.div>
        <motion.div ref={slot} className="dex-caption-slot" style={{ x: sx, y: sy, scale: ss, transformOrigin: '0% 100%' }} aria-live="polite">
          <AnimatePresence mode="wait">
            {k === 'v' && (
              <motion.div key="v" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}>
                <motion.div ref={box} className="dex-caption vig" style={{ width: capW }}>
                  <span className="who">Dex</span>
                  <span ref={onMeas} className="vig-measure" aria-hidden="true">{DEX.hello}</span>
                  <motion.div className="vig-body" style={{ maxHeight: bodyMax }}>
                    <motion.p className="vig-hello" style={{ opacity: helloO }}>{DEX.hello}</motion.p>
                    <motion.p style={{ opacity: restO }}>{DEX.vignette}</motion.p>
                  </motion.div>
                </motion.div>
                <motion.p className="caption-note" style={{ opacity: restO }}>{DEX.vignetteNote}</motion.p>
              </motion.div>
            )}
            {f && (
              <motion.div key={k} className="dex-caption" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.25 }}>
                <span className="who">Dex <span className="tag">· {f.t}</span></span>{f.d}
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </div>
    </section>
  );
}
