import { motion, useTransform } from 'motion/react';

// US physician supply vs demand, 2014–2025, projected. Redrawn from the AAMC 2016 update
// (IHS Inc. for the AAMC), "Projected Total Supply and Demand for Physicians, 2014–2025".
// Values are read off the published figure by eye (thousands of physicians), so they follow
// its trends, not its exact numbers. Six demand scenarios (solid), five supply scenarios (dashed).
const DEMAND = [
  [[2014, 794], [2017.5, 839], [2025, 918]], // + ACA + managed care
  [[2014, 794], [2017.5, 835], [2025, 913]], // + ACA
  [[2014, 794], [2017.5, 827], [2025, 904]], // demographics
  [[2014, 794], [2017.5, 825], [2025, 900]], // + ACA + retail clinics
  [[2014, 794], [2017.5, 824], [2025, 887]], // + ACA + APRN/PA moderate
  [[2014, 794], [2017.2, 818], [2025, 860]], // + ACA + APRN/PA high
];
const SUPPLY = [
  [[2014, 782], [2017.5, 797], [2019.7, 809], [2025, 855]], // retire later +2
  [[2014, 782], [2017.5, 792], [2019.7, 802], [2025, 841]], // GME growth
  [[2014, 782], [2017.5, 791], [2019.7, 800], [2025, 826]], // status quo
  [[2014, 781], [2017.5, 790], [2019.7, 798], [2025, 821]], // millennial hours
  [[2014, 781], [2017.5, 785], [2022.5, 787], [2025, 794]], // retire earlier −2
];
const C_DEMAND = '#B8741A', C_SUPPLY = '#0B8C77'; // validated pair (dataviz validator, light surface)

const W = 580, H = 300, L = 44, R = 548, T = 12, B = 268; // right margin holds the gap bracket
const Y0 = 760, Y1 = 930;
const x = (yr) => L + ((yr - 2014) / 11) * (R - L);
const y = (v) => B - ((v - Y0) / (Y1 - Y0)) * (B - T);
const at = (pts, yr) => { for (let i = 1; i < pts.length; i++) if (yr <= pts[i][0]) { const [a, va] = pts[i - 1], [b, vb] = pts[i]; return va + ((vb - va) * (yr - a)) / (b - a); } return pts[pts.length - 1][1]; };
const line = (pts) => pts.map(([yr, v], i) => `${i ? 'L' : 'M'}${x(yr).toFixed(1)},${y(v).toFixed(1)}`).join('');
// Band between the lowest and highest scenario, sampled across the years
const YEARS = Array.from({ length: 45 }, (_, i) => 2014 + (i * 11) / 44);
const band = (set) => {
  const hi = YEARS.map((yr) => [yr, Math.max(...set.map((p) => at(p, yr)))]);
  const lo = YEARS.map((yr) => [yr, Math.min(...set.map((p) => at(p, yr)))]).reverse();
  return line([...hi, ...lo]) + 'Z';
};

export function SupplyDemandChart({ draw, callout }) {
  // Lines draw in left to right as the slide arrives (a clip that widens with scroll)
  const clipW = useTransform(draw, (d) => Math.max(0, Math.min(1, d)) * (R - L + 8));
  const gapO = useTransform(draw, [0.85, 1], [0, 1]);
  return (
    <figure className="sd-chart">
      <div className="sd-legend" aria-hidden="true">
        <span><svg width="22" height="8"><line x1="1" y1="4" x2="21" y2="4" stroke={C_DEMAND} strokeWidth="2" strokeLinecap="round" /></svg>Demand</span>
        <span><svg width="22" height="8"><line x1="1" y1="4" x2="21" y2="4" stroke={C_SUPPLY} strokeWidth="2" strokeDasharray="4 3" strokeLinecap="round" /></svg>Supply</span>
      </div>
      <div className="sd-row">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="US physicians, projected 2014 to 2025: every demand scenario rises faster than every supply scenario, so the gap widens.">
        <defs><clipPath id="sd-clip"><motion.rect x={L - 4} y={0} height={H} style={{ width: clipW }} /></clipPath></defs>
        {[800, 850, 900].map((v) => (
          <g key={v}>
            <line x1={L} x2={R} y1={y(v)} y2={y(v)} className="sd-grid" />
            <text x={L - 8} y={y(v) + 4} className="sd-tick" textAnchor="end">{v}k</text>
          </g>
        ))}
        <line x1={L} x2={R} y1={B} y2={B} className="sd-axis" />
        <text x={L} y={B + 20} className="sd-tick">2014</text>
        <text x={R} y={B + 20} className="sd-tick" textAnchor="end">2025</text>
        <g clipPath="url(#sd-clip)">
          <path d={band(DEMAND)} fill={C_DEMAND} opacity="0.1" />
          <path d={band(SUPPLY)} fill={C_SUPPLY} opacity="0.1" />
          {DEMAND.map((p, i) => <path key={'d' + i} d={line(p)} fill="none" stroke={C_DEMAND} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" opacity="0.9" />)}
          {SUPPLY.map((p, i) => <path key={'s' + i} d={line(p)} fill="none" stroke={C_SUPPLY} strokeWidth="2" strokeDasharray="5 4" strokeLinecap="round" strokeLinejoin="round" opacity="0.9" />)}
        </g>
        <motion.g style={{ opacity: gapO }}>
          <path d={`M${R + 8},${y(904)}h6V${y(826)}h-6`} fill="none" className="sd-bracket" />
        </motion.g>
      </svg>
      {callout && (
        <motion.div className="sd-callout" style={{ opacity: gapO }}>
          <p className="sd-callout-k">{callout.k}</p>
          <p className="sd-callout-n dx-num">{callout.n}</p>
          <p className="sd-callout-t">{callout.t}</p>
        </motion.div>
      )}
      </div>
    </figure>
  );
}
