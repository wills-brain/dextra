import { Stage } from './three/Stage.jsx';
import { Nav } from './sections/Nav.jsx';
import { Hero } from './sections/Hero.jsx';
import { Problem } from './sections/Problem.jsx';
import { WhatIf } from './sections/WhatIf.jsx';
import { MeetDex } from './sections/MeetDex.jsx';
import { InSim } from './sections/InSim.jsx';
import { Closing } from './sections/Closing.jsx';
import { ProgressLine } from './sections/ProgressLine.jsx';
import { TeddyLayer } from './sections/TeddyLayer.jsx';

export default function App() {
  return (
    <>
      <Stage />
      <TeddyLayer />
      <Nav />
      <main>
        <Hero />
        <Problem />
        <WhatIf />
        <MeetDex />
        <InSim />
        <Closing />
      </main>
      <ProgressLine />
    </>
  );
}
