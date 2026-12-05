import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import './styles.css';
import App from './App.jsx';
import { scroll } from './scroll.js';
import { DEMO } from './content.js';

if (DEMO) document.documentElement.classList.add('demo'); // shorter problem section, see styles.css

// Smooth scrolling, as on the reference site. Off when the visitor asks for reduced motion.
if (!scroll.reduced) {
  const lenis = new Lenis({ autoRaf: true, lerp: 0.09 });
  window.__lenis = lenis;
}

createRoot(document.getElementById('root')).render(<StrictMode><App /></StrictMode>);
