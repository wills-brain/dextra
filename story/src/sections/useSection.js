import { useEffect } from 'react';
import { useScroll, useMotionValueEvent } from 'motion/react';
import { scroll, setSection, mv } from '../scroll.js';

// Progress 0..1 while a tall section's sticky child is pinned (top of section at top of viewport
// to bottom of section at bottom of viewport), the way the reference site drives each scene.
export function useSection(name, ref, theme) {
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] });
  useMotionValueEvent(scrollYProgress, 'change', (v) => { scroll[name] = v; if (mv[name]) mv[name].set(v); });
  useEffect(() => {
    const el = ref.current;
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { setSection(name); if (theme) document.body.dataset.theme = theme; }
    }, { rootMargin: '-50% 0px -50% 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, [name, ref, theme]);
  return scrollYProgress;
}
