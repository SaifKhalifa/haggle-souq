import { createTheme, type Theme } from "@mui/material/styles";
import type { ShopAccent } from "../../data/types";

/**
 * Same hex values as the Tailwind tokens in frontend/src/index.css, so the
 * Material design looks like the same brand, not a different product.
 */
export const ACCENT_HEX: Record<ShopAccent, { main: string; dark: string; light: string }> = {
  rust: { main: "#c1502e", dark: "#85321b", light: "#e08a6e" },
  gold: { main: "#e3b23c", dark: "#cb9a2a", light: "#f0cd7a" },
  teal: { main: "#1f6f6b", dark: "#185855", light: "#5aa4a0" },
  plum: { main: "#7a3b69", dark: "#602e52", light: "#a86d99" },
};

/** Warm gradients used across the material design's hero/CTA surfaces. */
export const GRADIENTS = {
  hero: `linear-gradient(135deg, ${ACCENT_HEX.rust.main} 0%, ${ACCENT_HEX.gold.main} 100%)`,
  cta: `linear-gradient(120deg, ${ACCENT_HEX.rust.dark} 0%, ${ACCENT_HEX.rust.main} 50%, ${ACCENT_HEX.gold.main} 100%)`,
};

function warmShadow(y: number, blur: number, alpha: number): string {
  return `0 ${y}px ${blur}px rgba(133, 50, 27, ${alpha})`;
}

const WARM_SHADOWS = [
  "none",
  warmShadow(2, 8, 0.06),
  warmShadow(3, 10, 0.07),
  warmShadow(4, 14, 0.08),
  warmShadow(6, 18, 0.09),
  warmShadow(8, 22, 0.1),
  warmShadow(10, 26, 0.11),
  warmShadow(12, 30, 0.12),
  warmShadow(14, 34, 0.13),
  warmShadow(16, 38, 0.14),
  warmShadow(18, 42, 0.15),
  warmShadow(20, 46, 0.16),
  warmShadow(22, 50, 0.17),
  warmShadow(24, 54, 0.18),
  warmShadow(26, 58, 0.19),
  warmShadow(28, 62, 0.2),
  warmShadow(30, 66, 0.21),
  warmShadow(32, 70, 0.22),
  warmShadow(34, 74, 0.23),
  warmShadow(36, 78, 0.24),
  warmShadow(38, 82, 0.25),
  warmShadow(40, 86, 0.26),
  warmShadow(42, 90, 0.27),
  warmShadow(44, 94, 0.28),
  warmShadow(46, 98, 0.29),
] as Theme["shadows"];

export function createAppTheme(mode: "light" | "dark"): Theme {
  return createTheme({
    palette: {
      mode,
      primary: { main: ACCENT_HEX.rust.main, dark: ACCENT_HEX.rust.dark, light: ACCENT_HEX.rust.light },
      secondary: { main: ACCENT_HEX.gold.main, dark: ACCENT_HEX.gold.dark, light: ACCENT_HEX.gold.light },
      background:
        mode === "light"
          ? { default: "#faf6ef", paper: "#ffffff" }
          : { default: "#16100b", paper: "#241a12" },
    },
    shadows: WARM_SHADOWS,
    typography: {
      fontFamily: '"Inter", system-ui, sans-serif',
      h1: { fontFamily: '"Fraunces", "Georgia", serif', fontWeight: 900, letterSpacing: "-0.03em" },
      h2: { fontFamily: '"Fraunces", "Georgia", serif', fontWeight: 700, letterSpacing: "-0.02em" },
      h3: { fontFamily: '"Fraunces", "Georgia", serif', fontWeight: 600 },
      h4: { fontFamily: '"Fraunces", "Georgia", serif', fontWeight: 600 },
    },
    shape: {
      borderRadius: 16,
    },
    components: {
      MuiButton: {
        styleOverrides: {
          root: {
            textTransform: "none",
            fontWeight: 600,
            transition: "transform 200ms ease, box-shadow 200ms ease",
          },
          sizeLarge: {
            paddingLeft: 32,
            paddingRight: 32,
            paddingTop: 12,
            paddingBottom: 12,
          },
          contained: {
            "&:hover": {
              transform: "translateY(-2px)",
            },
          },
        },
      },
      MuiCard: {
        styleOverrides: {
          root: {
            transition: "transform 250ms ease, box-shadow 250ms ease",
          },
        },
      },
      MuiChip: {
        styleOverrides: {
          root: {
            fontWeight: 500,
          },
        },
      },
    },
  });
}
