import type { Cheatsheet, Page } from "../schema/cheatsheet";

/**
 * A complete look. Applying one restyles the whole document: fonts, colours, title and
 * label layout, paper, box style, and corner rounding.
 */
export interface ThemePreset {
  id: string;
  name: string;
  tag: string;
  preview: { paper: string; heading: string; accent: string };
  theme: Partial<Cheatsheet["themeDefaults"]>;
  page: Pick<Page["settings"], "background" | "paper" | "boxStyle" | "spacing">;
  box: { background: string; borderColor: string; glowColor?: string; radius?: number };
}

export const THEMES: ThemePreset[] = [
  {
    id: "midnight", name: "Midnight Terminal", tag: "Navy · left title · glow",
    preview: { paper: "#0c1322", heading: "#c4d8ff", accent: "#38bdf8" },
    theme: { fontFamily: "Inter", titleFont: "Inter", monoFontFamily: "JetBrains Mono", headingColor: "#c4d8ff", textColor: "#e5e7eb", accentColor: "#38bdf8", highlightColor: "#fbbf24", titleCaps: false, titleUnderline: false, titleAlign: "left", labelStyle: "outline", headerLayout: "rule", lineSpacing: 1.5, justified: false },
    page: { background: "#0c1322", paper: "dots", boxStyle: "glow", spacing: "normal" },
    box: { background: "#152238", borderColor: "#2b4a73", glowColor: "#38bdf8", radius: 10 },
  },
  {
    id: "steel-blue", name: "Steel Blue", tag: "Slate · centred · solid cards",
    preview: { paper: "#1d3a57", heading: "#dbeafe", accent: "#60a5fa" },
    theme: { fontFamily: "Inter", titleFont: "Inter", monoFontFamily: "JetBrains Mono", headingColor: "#dbeafe", textColor: "#e2ecf7", accentColor: "#60a5fa", highlightColor: "#fcd34d", titleCaps: false, titleUnderline: false, titleAlign: "center", labelStyle: "outline", headerLayout: "pill", lineSpacing: 1.5, justified: false },
    page: { background: "#1d3a57", paper: "plain", boxStyle: "solid", spacing: "normal" },
    box: { background: "#244868", borderColor: "#3f6a94", radius: 8 },
  },
  {
    id: "navy-gold", name: "Navy & Gold", tag: "Navy · gold banner · centred",
    preview: { paper: "#17306b", heading: "#ffffff", accent: "#facc15" },
    theme: { fontFamily: "Inter", titleFont: "Inter", monoFontFamily: "JetBrains Mono", headingColor: "#ffffff", textColor: "#e0e7ff", accentColor: "#facc15", highlightColor: "#fde047", titleCaps: false, titleUnderline: false, titleAlign: "center", labelStyle: "banner", headerLayout: "stripe", lineSpacing: 1.5, justified: false },
    page: { background: "#17306b", paper: "plain", boxStyle: "solid", spacing: "normal" },
    box: { background: "#1f3c80", borderColor: "#facc15", radius: 6 },
  },
  {
    id: "sky-blue", name: "Sky Blue", tag: "Light blue · navy text · centred",
    preview: { paper: "#a8c8ea", heading: "#0b2e59", accent: "#1d4ed8" },
    theme: { fontFamily: "IBM Plex Sans", titleFont: "IBM Plex Sans", monoFontFamily: "IBM Plex Mono", headingColor: "#0b2e59", textColor: "#0b1f3a", accentColor: "#1d4ed8", highlightColor: "#fde68a", titleCaps: false, titleUnderline: false, titleAlign: "center", labelStyle: "outline", headerLayout: "pill", lineSpacing: 1.5, justified: false },
    page: { background: "#a8c8ea", paper: "plain", boxStyle: "solid", spacing: "normal" },
    box: { background: "#e8f1fb", borderColor: "#7aa6d6", radius: 8 },
  },
  {
    id: "indigo", name: "Indigo Dark", tag: "Indigo · filled label · sharp",
    preview: { paper: "#1a1b2e", heading: "#f1f5f9", accent: "#a78bfa" },
    theme: { fontFamily: "Inter", titleFont: "Inter", monoFontFamily: "JetBrains Mono", headingColor: "#f1f5f9", textColor: "#d6d8e8", accentColor: "#a78bfa", highlightColor: "#2dd4bf", titleCaps: false, titleUnderline: false, titleAlign: "left", labelStyle: "filled", headerLayout: "minimal", lineSpacing: 1.45, justified: false },
    page: { background: "#1a1b2e", paper: "glow", boxStyle: "solid", spacing: "normal" },
    box: { background: "#24253c", borderColor: "#3c3f66", radius: 4 },
  },
  {
    id: "coral", name: "Coral Sunrise", tag: "Cream · red titles · soft round cards",
    preview: { paper: "#fff4ec", heading: "#dc2626", accent: "#f97316" },
    theme: { fontFamily: "Inter", titleFont: "Space Grotesk", monoFontFamily: "DM Mono", headingColor: "#dc2626", textColor: "#3b2a22", accentColor: "#f97316", highlightColor: "#fde68a", titleCaps: false, titleUnderline: false, titleAlign: "center", labelStyle: "filled", headerLayout: "frame", lineSpacing: 1.55, justified: false },
    page: { background: "#fff4ec", paper: "glow", boxStyle: "solid", spacing: "airy" },
    box: { background: "#ffffff", borderColor: "#fed7aa", radius: 14 },
  },
  {
    id: "clean-modern", name: "Clean Modern", tag: "Off-white · blue pill · rounded",
    preview: { paper: "#f5f7fb", heading: "#0f172a", accent: "#2563eb" },
    theme: { fontFamily: "Inter", titleFont: "Inter", monoFontFamily: "JetBrains Mono", headingColor: "#0f172a", textColor: "#334155", accentColor: "#2563eb", highlightColor: "#fef08a", titleCaps: false, titleUnderline: false, titleAlign: "center", labelStyle: "filled", headerLayout: "pill", lineSpacing: 1.5, justified: false },
    page: { background: "#f5f7fb", paper: "plain", boxStyle: "solid", spacing: "normal" },
    box: { background: "#ffffff", borderColor: "#e2e8f0", radius: 12 },
  },
  {
    id: "pink-ink", name: "Pink Ink", tag: "Light · pink labels · underlined titles",
    preview: { paper: "#fffdfb", heading: "#1f2937", accent: "#be185d" },
    theme: { fontFamily: "IBM Plex Sans", titleFont: "IBM Plex Sans", monoFontFamily: "IBM Plex Mono", headingColor: "#1f2937", textColor: "#374151", accentColor: "#be185d", highlightColor: "#fbcfe8", titleCaps: false, titleUnderline: true, titleAlign: "left", labelStyle: "outline", headerLayout: "rule", lineSpacing: 1.55, justified: false },
    page: { background: "#fffdfb", paper: "plain", boxStyle: "outline", spacing: "normal" },
    box: { background: "transparent", borderColor: "#e5e7eb", radius: 0 },
  },
  {
    id: "notebook", name: "Study Notebook", tag: "Cream · grid paper · blue ink",
    preview: { paper: "#fdfbf4", heading: "#1e3a8a", accent: "#0ea5e9" },
    theme: { fontFamily: "Inter", titleFont: "Space Grotesk", monoFontFamily: "JetBrains Mono", headingColor: "#1e3a8a", textColor: "#1f2937", accentColor: "#0ea5e9", highlightColor: "#fde047", titleCaps: false, titleUnderline: true, titleAlign: "left", labelStyle: "outline", headerLayout: "minimal", lineSpacing: 1.5, justified: false },
    page: { background: "#fdfbf4", paper: "grid", boxStyle: "solid", spacing: "airy" },
    box: { background: "#ffffff", borderColor: "#93c5fd", radius: 4 },
  },
  {
    id: "blood-alert", name: "Blood Alert", tag: "Black · red · caps titles",
    preview: { paper: "#140606", heading: "#ff3b3b", accent: "#f43f5e" },
    theme: { fontFamily: "Space Grotesk", titleFont: "Space Grotesk", monoFontFamily: "IBM Plex Mono", headingColor: "#ff3b3b", textColor: "#fde8e8", accentColor: "#f43f5e", highlightColor: "#fb923c", titleCaps: true, titleUnderline: false, titleAlign: "center", labelStyle: "outline", headerLayout: "stripe", lineSpacing: 1.4, justified: false },
    page: { background: "#140606", paper: "glow", boxStyle: "glow", spacing: "normal" },
    box: { background: "#2a0e10", borderColor: "#7f1d1d", glowColor: "#ef4444", radius: 6 },
  },
  {
    id: "forest-ops", name: "Forest Ops", tag: "Dark green · underlined · dot grid",
    preview: { paper: "#0a120d", heading: "#86efac", accent: "#22c55e" },
    theme: { fontFamily: "Inter", titleFont: "Inter", monoFontFamily: "DM Mono", headingColor: "#86efac", textColor: "#d1fae5", accentColor: "#22c55e", highlightColor: "#facc15", titleCaps: false, titleUnderline: true, titleAlign: "left", labelStyle: "outline", headerLayout: "frame", lineSpacing: 1.45, justified: false },
    page: { background: "#0a120d", paper: "dots", boxStyle: "solid", spacing: "normal" },
    box: { background: "#102016", borderColor: "#166534", radius: 6 },
  },
  {
    id: "violet-night", name: "Violet Night", tag: "Deep purple · starry · airy",
    preview: { paper: "#0f0b1a", heading: "#c4b5fd", accent: "#8b5cf6" },
    theme: { fontFamily: "Inter", titleFont: "Space Grotesk", monoFontFamily: "JetBrains Mono", headingColor: "#c4b5fd", textColor: "#ede9fe", accentColor: "#8b5cf6", highlightColor: "#f472b6", titleCaps: false, titleUnderline: false, titleAlign: "left", labelStyle: "filled", headerLayout: "pill", lineSpacing: 1.5, justified: false },
    page: { background: "#0f0b1a", paper: "starry", boxStyle: "glow", spacing: "airy" },
    box: { background: "#1a1430", borderColor: "#4c1d95", glowColor: "#8b5cf6", radius: 12 },
  },
  {
    id: "cyber-neon", name: "Cyber Neon", tag: "Black · grid · outline · caps",
    preview: { paper: "#05070a", heading: "#22d3ee", accent: "#a3e635" },
    theme: { fontFamily: "Space Grotesk", titleFont: "Space Grotesk", monoFontFamily: "Consolas", headingColor: "#22d3ee", textColor: "#e2e8f0", accentColor: "#a3e635", highlightColor: "#f0abfc", titleCaps: true, titleUnderline: false, titleAlign: "left", labelStyle: "outline", headerLayout: "rule", lineSpacing: 1.4, justified: false },
    page: { background: "#05070a", paper: "grid", boxStyle: "outline", spacing: "compact" },
    box: { background: "transparent", borderColor: "#22d3ee", radius: 0 },
  },
  {
    id: "editorial", name: "Editorial Mono", tag: "White · caps · justified · sharp",
    preview: { paper: "#ffffff", heading: "#000000", accent: "#000000" },
    theme: { fontFamily: "Georgia", titleFont: "Space Grotesk", monoFontFamily: "Consolas", headingColor: "#000000", textColor: "#111111", accentColor: "#000000", highlightColor: "#fef08a", titleCaps: true, titleUnderline: true, titleAlign: "left", labelStyle: "outline", headerLayout: "minimal", lineSpacing: 1.45, justified: true },
    page: { background: "#ffffff", paper: "plain", boxStyle: "outline", spacing: "normal" },
    box: { background: "transparent", borderColor: "#111111", radius: 0 },
  },
  {
    id: "sepia", name: "Warm Sepia", tag: "Cream · lined · serif · centred",
    preview: { paper: "#f5ebd7", heading: "#7c2d12", accent: "#b45309" },
    theme: { fontFamily: "Georgia", titleFont: "Georgia", monoFontFamily: "IBM Plex Mono", headingColor: "#7c2d12", textColor: "#3f2d1d", accentColor: "#b45309", highlightColor: "#fcd34d", titleCaps: false, titleUnderline: true, titleAlign: "center", labelStyle: "outline", headerLayout: "pill", lineSpacing: 1.55, justified: false },
    page: { background: "#f5ebd7", paper: "lined", boxStyle: "solid", spacing: "normal" },
    box: { background: "#fbf3e2", borderColor: "#b45309", radius: 6 },
  },
  {
    id: "paper-classic", name: "Paper Classic", tag: "Light · serif · justified",
    preview: { paper: "#fdf6e3", heading: "#111827", accent: "#2563eb" },
    theme: { fontFamily: "Georgia", titleFont: "Georgia", monoFontFamily: "IBM Plex Mono", headingColor: "#111827", textColor: "#1f2937", accentColor: "#2563eb", highlightColor: "#fde68a", titleCaps: false, titleUnderline: false, titleAlign: "left", labelStyle: "outline", headerLayout: "rule", lineSpacing: 1.55, justified: true },
    page: { background: "#fdf6e3", paper: "lined", boxStyle: "solid", spacing: "normal" },
    box: { background: "#fffdf5", borderColor: "#d6c9a8", radius: 2 },
  },
  {
    id: "mint-notes", name: "Mint Notes", tag: "Mint · stripes · filled label",
    preview: { paper: "#f0fdf4", heading: "#065f46", accent: "#10b981" },
    theme: { fontFamily: "Inter", titleFont: "Space Grotesk", monoFontFamily: "DM Mono", headingColor: "#065f46", textColor: "#14532d", accentColor: "#10b981", highlightColor: "#fde047", titleCaps: false, titleUnderline: false, titleAlign: "center", labelStyle: "filled", headerLayout: "stripe", lineSpacing: 1.5, justified: false },
    page: { background: "#f0fdf4", paper: "stripes", boxStyle: "solid", spacing: "normal" },
    box: { background: "#ffffff", borderColor: "#6ee7b7", radius: 10 },
  },
];
