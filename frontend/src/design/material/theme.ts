import { createTheme, type Theme } from "@mui/material/styles";
import type { ShopAccent } from "../../data/types";

/**
 * Same hex values as the Tailwind tokens in frontend/src/index.css, so the
 * Material design looks like the same brand, not a different product.
 */
export const ACCENT_HEX: Record<ShopAccent, { main: string; dark: string }> = {
  rust: { main: "#c1502e", dark: "#85321b" },
  gold: { main: "#e3b23c", dark: "#cb9a2a" },
  teal: { main: "#1f6f6b", dark: "#185855" },
  plum: { main: "#7a3b69", dark: "#602e52" },
};

export function createAppTheme(mode: "light" | "dark"): Theme {
  return createTheme({
    palette: {
      mode,
      primary: { main: ACCENT_HEX.rust.main, dark: ACCENT_HEX.rust.dark },
      background:
        mode === "light"
          ? { default: "#faf6ef", paper: "#ffffff" }
          : { default: "#16100b", paper: "#241a12" },
    },
    typography: {
      fontFamily: '"Inter", system-ui, sans-serif',
      h1: { fontFamily: '"Fraunces", "Georgia", serif' },
      h2: { fontFamily: '"Fraunces", "Georgia", serif' },
      h3: { fontFamily: '"Fraunces", "Georgia", serif' },
      h4: { fontFamily: '"Fraunces", "Georgia", serif' },
    },
    shape: {
      borderRadius: 16,
    },
  });
}
