import { describe, it, expect } from "vitest";
import { emptyCheatsheet, parseCheatsheet, type Cheatsheet, type Container } from "../schema/cheatsheet";
import { flowPages } from "./paginate";

/** A box holding `paragraphs` long paragraphs, in column 1 at `order`. */
function box(id: string, paragraphs: number, order: number, column = 1): Container {
  const text = "Lorem ipsum dolor sit amet, consectetur adipiscing elit. ".repeat(12);
  return {
    id, type: "container", column, order,
    style: { variant: "glow-card", background: "#161b22", borderColor: "#30363d", borderRadius: 4, padding: 10 },
    children: Array.from({ length: paragraphs }, (_, i) => ({
      id: `${id}-t${i}`, type: "text" as const, role: "paragraph" as const, content: text,
      style: { color: "#e5e7eb", backgroundColor: "transparent", fontSize: 12, fontWeight: 400, align: "left" as const },
    })),
  };
}

function sheetWith(boxes: Container[], overflow: "grow" | "fixed" = "grow"): Cheatsheet {
  const sheet = emptyCheatsheet("Flow");
  sheet.pages[0].settings.columns = 1;
  sheet.pages[0].settings.overflow = overflow;
  sheet.pages[0].blocks = boxes;
  return sheet;
}

describe("automatic flow setting", () => {
  it("is on by default, including for files saved before the setting existed", () => {
    const raw = JSON.parse(JSON.stringify(emptyCheatsheet("Old")));
    delete raw.autoFlow;
    expect(parseCheatsheet(JSON.stringify(raw)).autoFlow).toBe(true);
  });
});

describe("page flow", () => {
  it("leaves a page alone when its content fits", () => {
    const sheet = sheetWith([box("a", 1, 0)]);
    expect(flowPages(sheet).pages).toHaveLength(1);
  });

  it("moves boxes that do not fit onto a new page, keeping every box exactly once", () => {
    const boxes = Array.from({ length: 12 }, (_, i) => box(`b${i}`, 3, i));
    const flowed = flowPages(sheetWith(boxes));
    expect(flowed.pages.length).toBeGreaterThan(1);
    const ids = flowed.pages.flatMap((p) => p.blocks.map((b) => b.id));
    expect(ids.sort()).toEqual(boxes.map((b) => b.id).sort());
  });

  it("gives every new page a unique id", () => {
    const boxes = Array.from({ length: 20 }, (_, i) => box(`b${i}`, 3, i));
    const ids = flowPages(sheetWith(boxes)).pages.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("never changes fixed pages", () => {
    const boxes = Array.from({ length: 12 }, (_, i) => box(`b${i}`, 3, i));
    const flowed = flowPages(sheetWith(boxes, "fixed"));
    expect(flowed.pages).toHaveLength(1);
    expect(flowed.pages[0].blocks).toHaveLength(12);
  });

  it("keeps boxes that spill in their own column", () => {
    const sheet = sheetWith(Array.from({ length: 12 }, (_, i) => box(`b${i}`, 3, i, 2)));
    sheet.pages[0].settings.columns = 2;
    const flowed = flowPages(sheet);
    expect(flowed.pages.length).toBeGreaterThan(1);
    for (const p of flowed.pages) for (const b of p.blocks) expect(b.column).toBe(2);
  });
});
