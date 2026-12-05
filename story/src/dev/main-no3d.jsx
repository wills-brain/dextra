import { createRoot } from 'react-dom/client';
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import '../styles.css';
import App from './AppNo3D.jsx';
window.__lenis = new Lenis({ autoRaf: true, lerp: 0.09 });
createRoot(document.getElementById('root')).render(<App />);
