import type { Command } from "@aionic/core";
import { transformCommand } from "../commands/edit";
import type { Cheatsheet, Container, Leaf, Page } from "../schema/cheatsheet";
import { layoutFlow } from "./flow";
import { newId } from "./ids";
import { PAGE_SIZES } from "./theme";

/**
 * Page flow: boxes that do not fit on an Auto-grow page move to a new page after it, in the same
 * column. Heights are estimated from the content, so the flow is deterministic and works without
 * a browser layout pass. Fixed pages are never changed.
 */

/** Space the page header takes, in CSS px (estimate). */
const HEADER_EST = 130;
/** Average glyph width as a fraction of font size, for proportional and monospace text. */
const CHAR = 0.55;
const CODE_CHAR = 0.6;
/** Vertical gap after each box. */
const BOX_GAP = 12;

interface Metrics { colW: number; lh: number; scale: number }

/** Lines needed for `text` when each line holds `charW * fontSize` per glyph across `width` px. */
function wrapLines(text: string, fontSize: number, charW: number, width: number): number {
  const perLine = Math.max(1, Math.floor(width / (fontSize * charW)));
  return text.split("\n").reduce((n, line) => n + Math.max(1, Math.ceil(line.length / perLine)), 0);
}

function leafHeight(b: Leaf, m: Metrics): number {
  switch (b.type) {
    case "text": {
      const fs = b.style.fontSize * m.scale;
      return wrapLines(b.content, fs, CHAR, m.colW) * fs * m.lh + 6;
    }
    case "code": {
      const fs = b.style.fontSize;
      return wrapLines(b.content, fs, CODE_CHAR, m.colW - 20) * fs * 1.5 + 16;
    }
    case "table": {
      const fs = b.style.fontSize * m.scale;
      return (1 + b.rows.length) * fs * 2.1 + 8;
    }
    case "callout": {
      const fs = 12 * m.scale;
      const title = b.title ? fs * 1.5 : 0;
      return title + wrapLines(b.content, fs, CHAR, m.colW - 16) * fs * 1.5 + 16;
    }
    case "steps": {
      const fs = b.style.fontSize * m.scale;
      return b.items.reduce((h, item) => h + wrapLines(item, fs, CHAR, m.colW - 22) * fs * 1.5, 0) + 8;
    }
    case "flowchart": {
      const L = layoutFlow(b);
      if (L.width === 0) return 0;
      // The diagram scales down to the column width, never up.
      return L.height * Math.min(1, m.colW / L.width) + 8;
    }
  }
}

function boxHeight(c: Container, m: Metrics): number {
  const inner = c.children.reduce((h, k) => h + (k.type === "container" ? boxHeight(k, m) : leafHeight(k, m)), 0);
  return inner + c.style.padding * 2 + BOX_GAP;
}

/** Page size in CSS px, after orientation. */
function pageSize(page: Page): [number, number] {
  const [w, h] = PAGE_SIZES[page.settings.size];
  return page.settings.orientation === "landscape" ? [h, w] : [w, h];
}

/** Split one page into the boxes that stay and the boxes that spill, column by column. */
function splitPage(sheet: Cheatsheet, page: Page): { keep: Container[]; rest: Container[] } {
  const st = page.settings;
  const [pw, ph] = pageSize(page);
  const usable = ph - st.margins * 2 - (sheet.header.show ? HEADER_EST : 0);
  const gap = st.columnGap;
  const colW = (pw - st.margins * 2 - gap * (st.columns - 1)) / st.columns;
  const m: Metrics = { colW, lh: sheet.themeDefaults.lineSpacing, scale: sheet.themeDefaults.textScale };

  const keep: Container[] = [];
  const rest: Container[] = [];
  for (let col = 1; col <= st.columns; col++) {
    const boxes = page.blocks.filter((b) => b.column === col).sort((a, b) => a.order - b.order);
    let used = 0;
    let spilled = false;
    let order = 0;
    for (const box of boxes) {
      const h = boxHeight(box, m);
      // The first box always stays, so a box taller than the page cannot loop forever.
      if (!spilled && (used === 0 || used + h <= usable)) {
        used += h;
        keep.push(box);
      } else {
        spilled = true;
        rest.push({ ...box, order: order++ });
      }
    }
  }
  return { keep, rest };
}

/** Flow every Auto-grow page so nothing runs past its bottom edge. Returns a new document. */
export function flowPages(sheet: Cheatsheet): Cheatsheet {
  const pages: Page[] = [];
  for (const page of sheet.pages) {
    let current = page;
    for (let guard = 0; guard < 100 && current.settings.overflow === "grow"; guard++) {
      const { keep, rest } = splitPage(sheet, current);
      if (rest.length === 0) break;
      pages.push({ ...current, blocks: keep });
      current = { id: newId("page"), settings: { ...current.settings }, blocks: rest };
    }
    pages.push(current);
  }
  return { ...sheet, pages };
}

/** Undoable command: flow the whole document. Undo restores the document from before. */
export function flowPagesCommand(): Command<Cheatsheet> {
  return transformCommand("Flow pages", flowPages);
}
