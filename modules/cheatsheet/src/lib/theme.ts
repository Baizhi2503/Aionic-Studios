import type { Cheatsheet, Page } from "../schema/cheatsheet";

/** Spacing presets: scales the gap between blocks. */
export const SPACING = { compact: 0.6, normal: 1, airy: 1.6 } as const;
/** Margin presets in CSS px. */
export const MARGINS = { narrow: 12, normal: 24, wide: 40 } as const;
export const PAGE_SIZES = { letter: [816, 1056], a4: [794, 1123], custom: [800, 1000] } as const;

export const FONTS = {
  text: ["Inter", "Space Grotesk", "IBM Plex Sans", "Georgia", "system-ui"],
  code: ["JetBrains Mono", "IBM Plex Mono", "DM Mono", "Consolas", "monospace"],
};

/** Colour presets: each sets heading, accent, highlight, and paper together. */
export const COLOUR_PRESETS = [
  { name: "Midnight", headingColor: "#f8fafc", accentColor: "#38bdf8", highlightColor: "#fbbf24", paper: "#0d1117" },
  { name: "Crimson", headingColor: "#ff3b3b", accentColor: "#f43f5e", highlightColor: "#fb923c", paper: "#12070a" },
  { name: "Forest", headingColor: "#86efac", accentColor: "#22c55e", highlightColor: "#facc15", paper: "#0a120d" },
  { name: "Violet", headingColor: "#c4b5fd", accentColor: "#8b5cf6", highlightColor: "#f472b6", paper: "#0f0b1a" },
  { name: "Paper", headingColor: "#111827", accentColor: "#2563eb", highlightColor: "#fde68a", paper: "#fdf6e3" },
  { name: "Slate", headingColor: "#e2e8f0", accentColor: "#94a3b8", highlightColor: "#67e8f9", paper: "#111827" },
] as const;

/** CSS custom properties for one page. Applied to the canvas and copied into the export. */
export function pageVars(sheet: Cheatsheet, page: Page): Record<string, string> {
  const t = sheet.themeDefaults;
  const s = page.settings;
  return {
    "--text-font": `${t.fontFamily}, system-ui, sans-serif`,
    "--title-font": `${t.titleFont}, system-ui, sans-serif`,
    "--code-font": `${t.monoFontFamily}, monospace`,
    "--text-scale": String(t.textScale),
    "--line-height": String(t.lineSpacing),
    "--space": String(SPACING[s.spacing]),
    "--title-transform": t.titleCaps ? "uppercase" : "none",
    "--title-decoration": t.titleUnderline ? "underline" : "none",
    "--para-align": t.justified ? "justify" : "left",
    "--title-align": t.titleAlign,
    "--heading-color": t.headingColor,
    "--accent": t.accentColor,
    "--highlight": t.highlightColor,
    "--text-color": t.textColor,
  };
}

/** Serialise CSS variables for inline use in exported HTML. */
export const varsToStyle = (vars: Record<string, string>): string =>
  Object.entries(vars).map(([k, v]) => `${k}:${v}`).join(";");
