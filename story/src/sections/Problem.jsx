import { useRef, useState } from 'react';
import { motion, useTransform, useMotionValueEvent, AnimatePresence } from 'motion/react';
import { useSection } from './useSection.js';
import { Rich } from './Rich.jsx';
import { SupplyDemandChart } from './SupplyDemandChart.jsx';
import { PROBLEM, cite } from '../content.js';

// Pinned slides that drift right to left while you scroll and fade at their edges,
// with a dotted progress line at the bottom: the reference site's problem section, shortened.
const N = PROBLEM.length;
const win = (i) => [i / N, (i + 1) / N];

function Slide({ s, i, p }) {
  const [a, b] = win(i), w = b - a;
  const first = i === 0, last = i === N - 1;
  // First slide starts centred and only drifts out; the last drifts in and holds.
  // Drift is short and mostly from the right, so the left-aligned text never runs off screen.
  const amp = window.innerWidth <= 760 ? 0.25 : 1; // phones: the text spans the screen, so barely drift
  const x = useTransform(p, first ? [0, b] : last ? [a, 1] : [a, b], (first ? [0, -60] : last ? [140, 0] : [140, -60]).map((v) => v * amp));
  const opacity = useTransform(p,
    first ? [0, b - w * 0.14, b] : last ? [a, a + w * 0.14, 1] : [a, a + w * 0.14, b - w * 0.14, b],
    first ? [1, 1, 0] : last ? [0, 1, 1] : [0, 1, 1, 0]);
  const draw = useTransform(p, [a + w * 0.08, a + w * 0.5], [0, 1]);
  if (s.chart) return (
    <motion.article className="slide slide-chart" style={{ x, opacity }} aria-label={s.label}>
      <p className="kicker">{s.label}</p>
      <h2 className="display"><Rich parts={s.head} /></h2>
      <SupplyDemandChart draw={draw} callout={s.callout} />
    </motion.article>
  );
  return (
    <motion.article className="slide" style={{ x, opacity }} aria-label={s.label}>
      <p className="kicker">{s.label}</p>
      <p className="big dx-num">{s.big}</p>
      <h2 className="display"><Rich parts={s.head} /></h2>
      <p className="body"><Rich parts={s.body} /></p>
      {s.note && <p className="note"><Rich parts={s.note} /></p>}
      {s.stats && <div className="stats">{s.stats.map((t) => (
        <div key={t.n} className={'stat' + (t.lead ? ' stat-lead' : '')}><span className="dx-num">{t.n}</span><span>{t.t}</span></div>
      ))}</div>}
    </motion.article>
  );
}

export function Problem() {
  const ref = useRef(null);
  const p = useSection('problem', ref, 'light');
  const fill = useTransform(p, [0, 1], ['0%', '100%']);
  const [on, setOn] = useState(0);
  useMotionValueEvent(p, 'change', (v) => setOn(Math.min(N - 1, Math.floor(v * N + 0.02))));
  return (
    <section id="problem" ref={ref} className="sec sec-problem">
      <div className="pin">
        <div className="gridlines" aria-hidden="true">{Array.from({ length: 8 }, (_, i) => <span key={i} />)}</div>
        <div className="slides">{PROBLEM.map((s, i) => <Slide key={i} s={s} i={i} p={p} />)}</div>
        <div className="cites" aria-live="polite">
          <AnimatePresence mode="wait">
            <motion.p key={on} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
              {PROBLEM[on].refs.map((id, j) => { const c = cite(id); return <span key={id}>{j ? ' · ' : ''}<a href={c.url} target="_blank" rel="noreferrer" title={c.text}>{c.cite}</a></span>; })}
            </motion.p>
          </AnimatePresence>
        </div>
        <div className="dots" aria-hidden="true">
          <div className="dots-track"><motion.span className="dots-fill" style={{ width: fill }} /></div>
          {PROBLEM.map((_, i) => <span key={i} className={'dot' + (i <= on ? ' on' : '')} style={{ left: `${(i / (N - 1)) * 100}%` }} />)}
        </div>
      </div>
    </section>
  );
}
