import { describe, it, expect } from "vitest";
import { emptyCheatsheet, parseCheatsheet, type Cheatsheet, type Container, type Leaf } from "./cheatsheet";
import { buildStandaloneHtml, escapeHtml } from "../export/html";
import { layoutFlow, shortLabel } from "../lib/flow";
import { contrastIssues, contrastRatio } from "../lib/contrast";

/** Put one text block into a fresh page. */
function withText(content: string): Cheatsheet {
  const sheet = emptyCheatsheet("Test");
  const leaf: Leaf = {
    id: "t1", type: "text", role: "paragraph", content,
    style: { color: "#e5e7eb", backgroundColor: "transparent", fontSize: 12, fontWeight: 400, align: "left" },
  };
  const box: Container = {
    id: "c1", type: "container", column: 1, order: 0,
    style: { variant: "glow-card", background: "#161b22", borderColor: "#30363d", borderRadius: 4, padding: 4 },
    children: [leaf],
  };
  sheet.pages[0].blocks.push(box);
  return sheet;
}

describe("parseCheatsheet rejects malformed input", () => {
  it("rejects text that is not JSON", () => {
    expect(() => parseCheatsheet("{not json")).toThrow(/not valid JSON/);
  });

  it("rejects an unknown schema version", () => {
    const raw = { ...emptyCheatsheet(), schemaVersion: "9.9.9" };
    expect(() => parseCheatsheet(JSON.stringify(raw))).toThrow(/schemaVersion/);
  });

  it("rejects a colour that is not #RRGGBB, such as a script URL", () => {
    const sheet = emptyCheatsheet();
    sheet.pages[0].settings.background = "javascript:alert(1)" as unknown as string;
    expect(() => parseCheatsheet(JSON.stringify(sheet))).toThrow();
  });

  it("rejects a flowchart with more nodes than the limit", () => {
    const sheet = emptyCheatsheet();
    const nodes = Array.from({ length: 41 }, (_, i) => ({ id: `n${i}`, kind: "process", label: "x" }));
    const box = {
      id: "c1", type: "container", column: 1, order: 0,
      style: { variant: "x", background: "#161b22", borderColor: "#30363d", borderRadius: 4, padding: 4 },
      children: [{ id: "f1", type: "flowchart", nodes, edges: [], style: { accent: "#38bdf8", fontSize: 11 } }],
    };
    sheet.pages[0].blocks.push(box as unknown as Container);
    expect(() => parseCheatsheet(JSON.stringify(sheet))).toThrow(/nodes/);
  });

  it("does not let a __proto__ key pollute objects", () => {
    const text = JSON.stringify(emptyCheatsheet()).replace('{"schemaVersion"', '{"__proto__":{"polluted":"yes"},"schemaVersion"');
    expect(() => parseCheatsheet(text)).not.toThrow();
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe("HTML export escapes untrusted content", () => {
  const payload = "<img src=x onerror=alert(1)>";

  it("escapes markup in text blocks", () => {
    const html = buildStandaloneHtml(withText(payload));
    expect(html).not.toMatch(/<img/i);
    expect(html).toContain("&lt;img");
    expect(html).not.toMatch(/<[^>]*onerror=/i);
  });

  it("escapes a script tag in the document title", () => {
    const sheet = withText("ok");
    sheet.meta.title = "<script>alert(1)</script>";
    sheet.header.title = "<script>alert(1)</script>";
    const html = buildStandaloneHtml(sheet);
    expect(html).not.toMatch(/<script/i);
    expect(html).toContain("&lt;script&gt;");
  });

  it("escapes flowchart labels", () => {
    const sheet = withText("ok");
    const flow = {
      id: "f1", type: "flowchart",
      nodes: [{ id: "a", kind: "start", label: "<b>bold</b>" }],
      edges: [], style: { accent: "#38bdf8", fontSize: 11 },
    };
    (sheet.pages[0].blocks[0] as Container).children.push(flow as unknown as Leaf);
    const html = buildStandaloneHtml(sheet);
    expect(html).not.toContain("<b>bold</b>");
    expect(html).toContain("&lt;b&gt;bold");
  });

  it("ships the strict Content-Security-Policy with no scripts", () => {
    const html = buildStandaloneHtml(withText("ok"));
    expect(html).toContain("default-src 'none'");
    expect(html).not.toMatch(/<script/i);
  });

  it("escapes quotes and ampersands", () => {
    expect(escapeHtml(`"'&<>`)).toBe("&quot;&#39;&amp;&lt;&gt;");
  });
});

describe("flowchart layout", () => {
  it("skips edges that point at unknown nodes", () => {
    const layout = layoutFlow({
      id: "f", type: "flowchart",
      nodes: [{ id: "a", kind: "start", label: "A" }, { id: "b", kind: "end", label: "B" }],
      edges: [
        { id: "e1", from: "a", to: "b", label: "" },
        { id: "e2", from: "a", to: "missing", label: "" },
      ],
      style: { accent: "#38bdf8", fontSize: 11 },
    });
    expect(layout.nodes).toHaveLength(2);
    expect(layout.edges).toHaveLength(1);
  });

  it("terminates on cycles", () => {
    const layout = layoutFlow({
      id: "f", type: "flowchart",
      nodes: [{ id: "a", kind: "process", label: "A" }, { id: "b", kind: "process", label: "B" }],
      edges: [{ id: "e1", from: "a", to: "b", label: "" }, { id: "e2", from: "b", to: "a", label: "" }],
      style: { accent: "#38bdf8", fontSize: 11 },
    });
    expect(layout.nodes).toHaveLength(2);
    // A back-edge is drawn as a stub pair (":out" and ":in"), so check each connection by its id prefix.
    const drawn = new Set(layout.edges.map((e) => e.id.split(":")[0]));
    expect([...drawn].sort()).toEqual(["e1", "e2"]);
  });

  it("keeps finite dimensions when a back-edge pushes a node down a rank", () => {
    const layout = layoutFlow({
      id: "f", type: "flowchart",
      nodes: [
        { id: "s", kind: "start", label: "S" },
        { id: "c", kind: "decision", label: "C" },
        { id: "w", kind: "process", label: "W" },
        { id: "e", kind: "end", label: "E" },
      ],
      edges: [
        { id: "1", from: "s", to: "c", label: "" },
        { id: "2", from: "c", to: "w", label: "" },
        { id: "3", from: "w", to: "s", label: "" },
      ],
      style: { accent: "#38bdf8", fontSize: 11 },
    });
    expect(Number.isFinite(layout.width)).toBe(true);
    expect(Number.isFinite(layout.height)).toBe(true);
    expect(layout.nodes.every((n) => Number.isFinite(n.x) && Number.isFinite(n.y))).toBe(true);
  });

  it("keeps labels to one line", () => {
    expect(shortLabel("x".repeat(80)).length).toBeLessThanOrEqual(26);
  });
});

describe("contrast", () => {
  it("gives 21:1 for black on white", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 1);
  });

  it("flags dark grey text on a near-black background", () => {
    const sheet = withText("ok");
    (sheet.pages[0].blocks[0] as Container).style.background = "#111111";
    (sheet.pages[0].blocks[0] as Container).children[0] = {
      ...(sheet.pages[0].blocks[0] as Container).children[0],
      style: { color: "#222222", backgroundColor: "transparent", fontSize: 12, fontWeight: 400, align: "left" },
    } as Leaf;
    expect(contrastIssues(sheet)).toHaveLength(1);
  });

  it("passes light text on a dark background", () => {
    expect(contrastIssues(withText("ok"))).toHaveLength(0);
  });
});
