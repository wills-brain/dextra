import { motion, useScroll } from 'motion/react';
// Thin page progress line pinned to the bottom edge, in the brand teal.
export function ProgressLine() {
  const { scrollYProgress } = useScroll();
  return <motion.div className="page-progress" style={{ scaleX: scrollYProgress }} aria-hidden="true" />;
}
