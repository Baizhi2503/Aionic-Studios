import type { Cheatsheet, Container, Block } from "../schema/cheatsheet";

/** Colour contrast per WCAG 2.x. Only #RRGGBB colours are checked; anything else returns null. */

function channel(c: number): number {
  const v = c / 255;
  return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
}

export function luminance(hex: string): number | null {
  const m = /^#([0-9a-fA-F]{6})$/.exec(hex);
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
}

/** Ratio from 1 to 21. Null when either colour is not #RRGGBB. */
export function contrastRatio(a: string, b: string): number | null {
  const la = luminance(a);
  const lb = luminance(b);
  if (la === null || lb === null) return null;
  const [hi, lo] = la > lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}

export interface ContrastIssue {
  blockId: string;
  pageId: string;
  ratio: number;
  min: number;
}

/** Text and callout blocks whose colour falls below the document's contrast threshold. */
export function contrastIssues(sheet: Cheatsheet): ContrastIssue[] {
  const min = sheet.themeDefaults.contrastWarningThreshold;
  const issues: ContrastIssue[] = [];
  const check = (blockId: string, pageId: string, fg: string, bg: string) => {
    const ratio = contrastRatio(fg, bg);
    if (ratio !== null && ratio < min) issues.push({ blockId, pageId, ratio, min });
  };
  const walk = (blocks: Array<Container | Block>, pageId: string, bg: string) => {
    for (const b of blocks) {
      if (b.type === "container") {
        // Children sit on this box's background.
        walk(b.children, pageId, b.style.background);
      } else if (b.type === "text") {
        const fg = b.role === "heading" && b.style.color === "#e5e7eb" ? sheet.themeDefaults.headingColor : b.style.color;
        const under = b.style.backgroundColor.startsWith("#") ? b.style.backgroundColor : bg;
        check(b.id, pageId, fg, under);
      } else if (b.type === "callout") {
        check(b.id, pageId, b.style.textColor, b.style.background);
      }
    }
  };
  for (const p of sheet.pages) walk(p.blocks, p.id, p.settings.background);
  return issues;
}
