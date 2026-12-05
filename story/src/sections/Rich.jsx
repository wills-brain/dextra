// Renders copy written as [text, bold] pairs: plain words with the key words in bold.
export function Rich({ parts }) {
  return parts.map(([t, b], i) => (b ? <strong key={i}>{t}</strong> : <span key={i}>{t}</span>));
}
export function Refs({ ids }) {
  return <sup className="refs">{ids.map((id, i) => <a key={id} href={`#src-${id}`} aria-label={`Source ${id}`}>{i ? ',' : ''}{id}</a>)}</sup>;
}
