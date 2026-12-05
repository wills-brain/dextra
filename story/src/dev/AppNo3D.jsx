// Dev-only: the page without the 3D stage, to check scroll mechanics on their own.
import { Nav } from '../sections/Nav.jsx';
import { Hero } from '../sections/Hero.jsx';
import { Problem } from '../sections/Problem.jsx';
import { WhatIf } from '../sections/WhatIf.jsx';
import { MeetDex } from '../sections/MeetDex.jsx';
import { InSim } from '../sections/InSim.jsx';
import { Closing } from '../sections/Closing.jsx';
import { ProgressLine } from '../sections/ProgressLine.jsx';
import { useEffect, useState } from 'react';
import { onSection } from '../scroll.js';
import { TeddyLayer } from '../sections/TeddyLayer.jsx';

function FakeStage() {
  const [s, setS] = useState('hero');
  useEffect(() => onSection(setS), []);
  const bg = s === 'problem' || s === 'whatif' ? '#F7F7F7' : s === 'hero' ? '#0F0F0F' : '#1B2B2F';
  return <div className="stage" style={{ background: bg, transition: 'background 400ms' }} />;
}
export default function App() {
  return (<><FakeStage /><TeddyLayer /><Nav /><main><Hero /><Problem /><WhatIf /><MeetDex /><InSim /><Closing /></main><ProgressLine /></>);
}
