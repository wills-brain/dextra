export function Nav() {
  return (
    <header className="nav">
      <div className="nav-pill">
        <a className="wordmark" href="#top" aria-label="Dextra, back to top">Dextra</a>
        <nav aria-label="Sections">
          <a href="#problem">Problem</a>
          <a href="#dex">Dex</a>
          <a href="#sim">Simulation</a>
        </nav>
      </div>
    </header>
  );
}
