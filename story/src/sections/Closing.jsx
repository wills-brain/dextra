import { Rich } from './Rich.jsx';
import { Fragment, useRef } from 'react';
import { useSection } from './useSection.js';
import { CLOSING } from '../content.js';

export function Closing() {
  const ref = useRef(null);
  useSection('closing', ref, 'light');
  return (
    <section ref={ref} className="sec-closing">
      <div className="closing-inner">
        <h2 className="display closing-head"><Rich parts={CLOSING.head} /></h2>
        <p className="closing-meta">
          {CLOSING.specialties.join(' · ')} · <strong>{CLOSING.operations}</strong>
        </p>
        <p className="closing-pitch">{CLOSING.pitch}</p>
        <a className="btn btn-primary" href={CLOSING.cta.href}>{CLOSING.cta.label}</a>
      </div>
      <footer className="site-foot">
        <p className="foot-team">
          <span>Team:</span>{' '}
          {CLOSING.team.map((m, i) => (
            <Fragment key={m.name}>
              {i > 0 && ', '}
              <span className="member">
                <a href={m.href} target="_blank" rel="noopener noreferrer" aria-describedby={`member-tip-${i}`}>{m.name}</a>
                <span className="member-tip" role="tooltip" id={`member-tip-${i}`}>{m.bio}</span>
              </span>
            </Fragment>
          ))}
        </p>
        <div className="marquee" role="img" aria-label={CLOSING.schools.map((x) => x.name).join(', ')}>
          <div className="marquee-track">
            {[0, 1].map((half) => (
              <div className="marquee-half" key={half}>
                {[0, 1, 2, 3].map((r) => CLOSING.schools.map((x) => (
                  <span className="school" key={`${r}-${x.name}`}>
                    <span className={x.mark === x.mark.toUpperCase() ? 'school-mark caps' : 'school-mark'}>{x.mark}</span>
                    {x.sub && <span className="school-sub">{x.sub}</span>}
                  </span>
                )))}
              </div>
            ))}
          </div>
        </div>
      </footer>
    </section>
  );
}
