import type { Block, Container, Leaf, TextBlock, CodeBlock, TableBlock, CalloutBlock, StepsBlock, FlowchartBlock } from "../schema/cheatsheet";
import { newId } from "./ids";

/** Factories for new blocks. Defaults match the theme in emptyCheatsheet(). */
export const makeContainer = (column: number, order: number): Container => ({
  id: newId("ctr"), type: "container", column, order,
  style: { variant: "glow-card", background: "#161b22", borderColor: "#30363d", glowColor: "#38bdf8", borderRadius: 10, padding: 14 },
  children: [],
});

export const makeLeaf = {
  text: (role: TextBlock["role"] = "paragraph"): TextBlock => ({
    id: newId("txt"), type: "text", role, content: role === "list" ? "First point\nSecond point" : "New text",
    style: { color: "#e5e7eb", backgroundColor: "transparent", fontSize: 12, fontWeight: 400, align: "left" },
  }),
  code: (): CodeBlock => ({
    id: newId("code"), type: "code", language: "bash", content: "echo hello",
    style: { theme: "tokyo-night", fontSize: 11, showLineNumbers: false },
  }),
  table: (): TableBlock => ({
    id: newId("tbl"), type: "table", headers: ["Item", "Meaning"], rows: [["-sn", "Ping scan only"], ["-Pn", "Skip host discovery"]],
    style: { headerBg: "#1f2937", headerColor: "#38bdf8", stripeBg: "#111827", borderColor: "#374151", fontSize: 11 },
  }),
  callout: (): CalloutBlock => ({
    id: newId("call"), type: "callout", variant: "warning", title: "Heads up", content: "Write the warning here.",
    style: { background: "#2b1d12", borderColor: "#f59e0b", textColor: "#fef3c7" },
  }),
  flowchart: (): FlowchartBlock => {
    const start = newId("n");
    const check = newId("n");
    const work = newId("n");
    const end = newId("n");
    return {
      id: newId("flow"), type: "flowchart",
      nodes: [
        { id: start, kind: "start", label: "Start" },
        { id: check, kind: "decision", label: "Condition met?" },
        { id: work, kind: "process", label: "Run next step" },
        { id: end, kind: "end", label: "Done" },
      ],
      edges: [
        { id: newId("e"), from: start, to: check, label: "" },
        { id: newId("e"), from: check, to: work, label: "Yes" },
        { id: newId("e"), from: check, to: end, label: "No" },
      ],
      style: { accent: "#38bdf8", fontSize: 11 },
    };
  },
  steps: (): StepsBlock => ({
    id: newId("steps"), type: "steps", items: ["First step", "Second step", "Third step"],
    style: { color: "#e5e7eb", fontSize: 12 },
  }),
};

export type LeafKind = "text" | "list" | "code" | "table" | "steps" | "callout" | "flowchart";

export function makeByKind(kind: LeafKind): Leaf {
  switch (kind) {
    case "text": return makeLeaf.text("paragraph");
    case "list": return makeLeaf.text("list");
    case "code": return makeLeaf.code();
    case "table": return makeLeaf.table();
    case "steps": return makeLeaf.steps();
    case "callout": return makeLeaf.callout();
    case "flowchart": return makeLeaf.flowchart();
  }
}

/** Put a block's style back to its defaults. Text takes the document's heading and text colours. */
export function resetBlockStyle(b: Block, theme: { accentColor: string; textColor: string }): Block {
  switch (b.type) {
    case "container":
      return { ...b, style: { ...b.style, background: "#161b22", borderColor: "#30363d", glowColor: theme.accentColor, borderRadius: 10, padding: 14 } };
    case "text": {
      const heading = b.role === "heading";
      return { ...b, style: { color: heading ? "#e5e7eb" : theme.textColor, backgroundColor: "transparent",
        fontSize: heading ? 14 : 12, fontWeight: heading ? 700 : 400, align: "left" } };
    }
    case "code": return { ...b, style: { theme: "tokyo-night", fontSize: 11, showLineNumbers: false } };
    case "table": return { ...b, style: makeLeaf.table().style };
    case "callout": return { ...b, style: makeLeaf.callout().style };
    case "steps": return { ...b, style: { color: theme.textColor, fontSize: 12 } };
    case "flowchart": return { ...b, style: { accent: theme.accentColor, fontSize: 11 } };
  }
}
