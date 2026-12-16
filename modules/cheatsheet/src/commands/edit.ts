import type { Command } from "@aionic/core";
import type { Cheatsheet, Container, Page, Leaf, Block } from "../schema/cheatsheet";
export type { Block };


/** Immutable helpers. Each command stores what it needs to reverse itself. */
const withPage = (s: Cheatsheet, pageId: string, fn: (p: Page) => Page): Cheatsheet => ({
  ...s,
  meta: { ...s.meta, updatedAt: new Date().toISOString() },
  pages: s.pages.map((p) => (p.id === pageId ? fn(p) : p)),
});

/** Apply `fn` to the block with `id` anywhere in the tree. */
function mapBlocks(blocks: Container["children"] | Page["blocks"], id: string, fn: (b: Block) => Block | null): Block[] {
  const out: Block[] = [];
  for (const b of blocks) {
    if (b.id === id) {
      const next = fn(b);
      if (next) out.push(next);
      continue;
    }
    if (b.type === "container") {
      out.push({ ...b, children: mapBlocks(b.children, id, fn) as Container["children"] });
    } else {
      out.push(b);
    }
  }
  return out as Block[];
}

export function findBlock(s: Cheatsheet, id: string): Block | undefined {
  const walk = (list: Block[]): Block | undefined => {
    for (const b of list) {
      if (b.id === id) return b;
      if (b.type === "container") {
        const hit = walk(b.children);
        if (hit) return hit;
      }
    }
    return undefined;
  };
  for (const p of s.pages) {
    const hit = walk(p.blocks);
    if (hit) return hit;
  }
  return undefined;
}

export function findPageOf(s: Cheatsheet, blockId: string): string | undefined {
  return s.pages.find((p) => findBlock({ ...s, pages: [p] }, blockId))?.id;
}

/** Replace one block (by id) with a new version. */
export function replaceBlockCommand(pageId: string, before: Block, after: Block): Command<Cheatsheet> {
  const swap = (to: Block) => (s: Cheatsheet) =>
    withPage(s, pageId, (p) => ({ ...p, blocks: mapBlocks(p.blocks, to.id, () => to) as Page["blocks"] }));
  return {
    label: `Edit ${after.type}`,
    execute: swap(after),
    undo: swap(before),
  };
}

/** Add a top-level container to a page. */
export function addContainerCommand(pageId: string, container: Container): Command<Cheatsheet> {
  return {
    label: "Add container",
    execute: (s) => withPage(s, pageId, (p) => ({ ...p, blocks: [...p.blocks, container] })),
    undo: (s) => withPage(s, pageId, (p) => ({ ...p, blocks: p.blocks.filter((b) => b.id !== container.id) })),
  };
}

/** Add a text or code child inside a container. */
export function addChildCommand(pageId: string, parentId: string, child: Leaf): Command<Cheatsheet> {
  const update = (fn: (kids: Container["children"]) => Container["children"]) => (s: Cheatsheet) =>
    withPage(s, pageId, (p) => ({
      ...p,
      blocks: mapBlocks(p.blocks, parentId, (b) =>
        b.type === "container" ? { ...b, children: fn(b.children) } : b,
      ) as Page["blocks"],
    }));
  return {
    label: `Add ${child.type}`,
    execute: update((kids) => [...kids, child]),
    undo: update((kids) => kids.filter((k) => k.id !== child.id)),
  };
}

/** Delete a block anywhere on a page. Undo restores the page snapshot taken before deletion, keeping the original position. */
export function removeBlockCommand(pageId: string, block: Block, pageBefore: Page): Command<Cheatsheet> {
  return {
    label: `Delete ${block.type}`,
    execute: (s) => withPage(s, pageId, (p) => ({ ...p, blocks: mapBlocks(p.blocks, block.id, () => null) as Page["blocks"] })),
    undo: (s) => withPage(s, pageId, () => pageBefore),
  };
}

/** Change page settings with a shallow patch. */
export function updatePageSettingsCommand(pageId: string, before: Page["settings"], patch: Partial<Page["settings"]>): Command<Cheatsheet> {
  const after = { ...before, ...patch };
  return {
    label: "Page settings",
    execute: (s) => withPage(s, pageId, (p) => ({ ...p, settings: after })),
    undo: (s) => withPage(s, pageId, (p) => ({ ...p, settings: before })),
  };
}

/** Change document metadata (title etc.). */
export function updateMetaCommand(before: Cheatsheet["meta"], patch: Partial<Cheatsheet["meta"]>): Command<Cheatsheet> {
  const after = { ...before, ...patch };
  const set = (meta: Cheatsheet["meta"]) => (s: Cheatsheet) => ({ ...s, meta: { ...meta, updatedAt: new Date().toISOString() } });
  return { label: "Document properties", execute: set(after), undo: set(before) };
}

/** Id of the container that holds `id`, or undefined for top-level blocks and unknown ids. */
export function findParentContainerId(s: Cheatsheet, id: string): string | undefined {
  const walk = (list: Block[], parent?: string): string | undefined => {
    for (const b of list) {
      if (b.id === id) return parent;
      if (b.type === "container") {
        const hit = walk(b.children, b.id);
        if (hit !== undefined) return hit;
      }
    }
    return undefined;
  };
  for (const p of s.pages) {
    const hit = walk(p.blocks);
    if (hit !== undefined) return hit;
  }
  return undefined;
}

/**
 * Snapshot command: applies `fn` to the whole document. Undo restores the exact state
 * from before the change, so any multi-part edit (themes, apply-to-all) is one undo step.
 */
export function transformCommand(label: string, fn: (s: Cheatsheet) => Cheatsheet): Command<Cheatsheet> {
  let before: Cheatsheet | undefined;
  return {
    label,
    execute: (s) => {
      before = s;
      return fn(s);
    },
    undo: (s) => before ?? s,
  };
}

/** Move a top-level box up or down within its column by swapping order values. */
export function moveBoxCommand(pageId: string, boxId: string, dir: -1 | 1): Command<Cheatsheet> {
  return transformCommand("Move box", (s) => ({
    ...s,
    pages: s.pages.map((p) => {
      if (p.id !== pageId) return p;
      const box = p.blocks.find((b) => b.id === boxId);
      if (!box) return p;
      const column = p.blocks.filter((b) => b.column === box.column).sort((a, b) => a.order - b.order);
      const i = column.findIndex((b) => b.id === boxId);
      const j = i + dir;
      if (j < 0 || j >= column.length) return p;
      const a = column[i];
      const b = column[j];
      return {
        ...p,
        blocks: p.blocks.map((x) => (x.id === a.id ? { ...x, order: b.order } : x.id === b.id ? { ...x, order: a.order } : x)),
      };
    }),
  }));
}

/** Append a new page that copies the layout settings of the page it follows. */
export function addPageCommand(afterPageId: string, newId: string): Command<Cheatsheet> {
  return transformCommand("Add page", (s) => {
    const from = s.pages.find((p) => p.id === afterPageId) ?? s.pages[s.pages.length - 1];
    const page = { id: newId, settings: { ...from.settings }, blocks: [] };
    return { ...s, pages: [...s.pages, page] };
  });
}

/** Set one colour on every text block in the document. */
export function applyTextColorToAll(color: string): Command<Cheatsheet> {
  const mapLeaves = (blocks: Block[]): Block[] =>
    blocks.map((b) => {
      if (b.type === "container") return { ...b, children: mapLeaves(b.children) as Container["children"] };
      if (b.type === "text") return { ...b, style: { ...b.style, color } };
      return b;
    });
  return transformCommand("Apply text colour to all", (s) => ({
    ...s,
    pages: s.pages.map((p) => ({ ...p, blocks: mapLeaves(p.blocks) as Page["blocks"] })),
  }));
}

/** Give every box on the document the same style (glow, solid, or outline). */
export function applyBoxStyleToAll(style: "glow" | "solid" | "outline"): Command<Cheatsheet> {
  return transformCommand("Apply box style to all", (s) => ({
    ...s,
    pages: s.pages.map((p) => ({
      ...p,
      settings: { ...p.settings, boxStyle: style },
      blocks: p.blocks.map((b) => ({
        ...b,
        style: {
          ...b.style,
          background: style === "outline" ? "transparent" : b.style.background,
          glowColor: style === "glow" ? b.style.glowColor ?? s.themeDefaults.accentColor : undefined,
        },
      })),
    })),
  }));
}

/** Move a page one place earlier (-1) or later (1). Undo restores the previous order. */
export function movePageCommand(pageId: string, dir: -1 | 1): Command<Cheatsheet> {
  return transformCommand("Move page", (s) => {
    const i = s.pages.findIndex((p) => p.id === pageId);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= s.pages.length) return s;
    const pages = [...s.pages];
    [pages[i], pages[j]] = [pages[j], pages[i]];
    return { ...s, pages };
  });
}

/** Replace the whole document with a starter template. Undo brings the previous document back. */
export function applyTemplateCommand(template: Cheatsheet): Command<Cheatsheet> {
  return transformCommand(`Template · ${template.meta.title}`, () => template);
}

/** Remove a page. Undo restores the whole document snapshot from before the deletion. */
export function removePageCommand(pageId: string): Command<Cheatsheet> {
  return transformCommand("Delete page", (s) => ({ ...s, pages: s.pages.filter((p) => p.id !== pageId) }));
}

/** Turn automatic page flow on or off for this document. */
export function setAutoFlowCommand(on: boolean): Command<Cheatsheet> {
  return transformCommand("Automatic flow", (s) => ({ ...s, autoFlow: on }));
}

/** Edit one header field. Live edits to the same field merge into one undo step. */
export function updateHeaderCommand(patch: Partial<Cheatsheet["header"]>): Command<Cheatsheet> {
  return transformCommand("Page header", (s) => ({ ...s, header: { ...s.header, ...patch } }));
}

/**
 * Apply a theme preset to the whole document: fonts, colours, paper, box style, and every
 * box and text block's colours. Undo restores the document from before the theme was applied.
 */
export function applyThemeCommand(preset: {
  theme: Partial<Cheatsheet["themeDefaults"]>;
  page: Pick<Page["settings"], "background" | "paper" | "boxStyle" | "spacing">;
  box: { background: string; borderColor: string; glowColor?: string; radius?: number };
}): Command<Cheatsheet> {
  const recolour = (blocks: Block[], headingColor: string, textColor: string): Block[] =>
    blocks.map((b) => {
      if (b.type === "container") {
        return {
          ...b,
          style: { ...b.style, background: preset.box.background, borderColor: preset.box.borderColor, glowColor: preset.box.glowColor, borderRadius: preset.box.radius ?? b.style.borderRadius },
          children: recolour(b.children, headingColor, textColor) as Container["children"],
        };
      }
      if (b.type === "text") return { ...b, style: { ...b.style, color: b.role === "heading" ? headingColor : textColor } };
      return b;
    });
  return transformCommand(`Theme · ${preset.theme.fontFamily ?? "custom"}`, (s) => {
    const themeDefaults = { ...s.themeDefaults, ...preset.theme };
    const headingColor = themeDefaults.headingColor;
    const textColor = themeDefaults.textColor;
    return {
      ...s,
      themeDefaults,
      pages: s.pages.map((p) => ({
        ...p,
        settings: { ...p.settings, ...preset.page },
        blocks: recolour(p.blocks, headingColor, textColor) as Page["blocks"],
      })),
    };
  });
}
