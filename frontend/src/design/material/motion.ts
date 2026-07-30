import type { Variants } from "framer-motion";

/**
 * Shared motion language for the material design (skill: ui-ux-pro-max §7 —
 * motion-consistency). Every scroll/mount reveal across the landing page and
 * its supporting sections pulls from these so the whole design shares one
 * rhythm instead of every component inventing its own durations/easing.
 */

export const EASE_OUT: [number, number, number, number] = [0.16, 1, 0.3, 1];

export const fadeUp: Variants = {
  hidden: { opacity: 0, y: 24 },
  show: { opacity: 1, y: 0, transition: { duration: 0.5, ease: EASE_OUT } },
};

export const fadeIn: Variants = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { duration: 0.5, ease: EASE_OUT } },
};

export const scaleIn: Variants = {
  hidden: { opacity: 0, scale: 0.92 },
  show: { opacity: 1, scale: 1, transition: { duration: 0.45, ease: EASE_OUT } },
};

/** Wrap around a group of fadeUp/scaleIn children to stagger their entrance. */
export function staggerContainer(staggerDelay = 0.08, initialDelay = 0): Variants {
  return {
    hidden: {},
    show: {
      transition: { staggerChildren: staggerDelay, delayChildren: initialDelay },
    },
  };
}

/** Scroll-triggered reveal props — spread onto a motion.* element. */
export const revealOnScroll = {
  initial: "hidden" as const,
  whileInView: "show" as const,
  viewport: { once: true, margin: "-80px" },
};
