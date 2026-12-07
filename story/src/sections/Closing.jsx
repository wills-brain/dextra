import { Rich } from './Rich.jsx';
import { useRef } from 'react';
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
        <a className="btn btn-primary" href={CLOSING.cta.href}>{CLOSING.cta.label}</a>
      </div>
    </section>
  );
}
