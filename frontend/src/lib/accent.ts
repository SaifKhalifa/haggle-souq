import type { ShopAccent } from "../data/types";

// Tailwind scans for literal class strings, so accent classes must be spelled
// out in full here rather than built with template interpolation.
export const ACCENT_CLASSES: Record<
  ShopAccent,
  { bg: string; text: string; border: string; ring: string }
> = {
  rust: {
    bg: "bg-souq-rust-500",
    text: "text-souq-rust-600",
    border: "border-souq-rust-500",
    ring: "ring-souq-rust-500",
  },
  gold: {
    bg: "bg-souq-gold-400",
    text: "text-souq-gold-500",
    border: "border-souq-gold-400",
    ring: "ring-souq-gold-400",
  },
  teal: {
    bg: "bg-souq-teal-500",
    text: "text-souq-teal-600",
    border: "border-souq-teal-500",
    ring: "ring-souq-teal-500",
  },
  plum: {
    bg: "bg-souq-plum-500",
    text: "text-souq-plum-600",
    border: "border-souq-plum-500",
    ring: "ring-souq-plum-500",
  },
};
