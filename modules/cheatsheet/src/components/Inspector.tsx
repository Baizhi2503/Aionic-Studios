import { useContext, useState, type ReactNode } from "react";
import { FlowActions } from "./FlowCanvas";
import type { Cheatsheet, Page, Container, TextBlock, CodeBlock, TableBlock, CalloutBlock, StepsBlock, FlowchartBlock, FlowNodeKind } from "../schema/cheatsheet";
import * as edit from "../commands/edit";
import type { Store } from "../lib/store";
import { findBlock, findPageOf, type Block } from "../commands/edit";
import { resetBlockStyle } from "../lib/blocks";
import { contrastIssues } from "../lib/contrast";
import { newId } from "../lib/ids";
import type { Selection } from "./Canvas";

const row = { display: "grid", gridTemplateColumns: "110px 1fr", gap: 8, alignItems: "center", marginBottom: 8 } as const;

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label style={row}>
      <span style={{ color: "#9ca3af", fontSize: 12 }}>{label}</span>
      {children}
    </label>
  );
}

const input = { background: "#0b0f14", color: "#e5e7eb", border: "1px solid #30363d", borderRadius: 4, padding: "4px 6px", width: "100%" };

function Num({ value, onCommit, min = 0, step = 1 }: { value: number; onCommit(n: number): void; min?: number; step?: number }) {
  return (
    <input type="number" style={input} value={value} min={min} step={step}
      onChange={(e) => { const n = Number(e.target.value); if (!Number.isNaN(n)) onCommit(n); }} />
  );
}

function Color({ value, onCommit }: { value: string; onCommit(v: string): void }) {
  return <input type="color" style={{ ...input, padding: 0, height: 28 }} value={value} onChange={(e) => onCommit(e.target.value)} />;
}

/** Text input that applies live on every keystroke. Rapid keystrokes merge into one undo step. */
function Draft({ value, onCommit, multiline }: { value: string; onCommit(v: string): void; multiline?: boolean }) {
  const [draft, setDraft] = useState(value);
  const [last, setLast] = useState(value);
  if (value !== last) { setLast(value); setDraft(value); }
  const common = {
    style: { ...input, minHeight: multiline ? 80 : undefined, fontFamily: multiline ? "JetBrains Mono, monospace" : undefined },
    value: draft,
    onChange: (e: { target: { value: string } }) => { setDraft(e.target.value); onCommit(e.target.value); },
  };
  return multiline ? <textarea {...common} /> : <input {...common} />;
}

export function Inspector({ sheet, selection, store }: { sheet: Cheatsheet; selection: Selection; store: Store }) {
  const title = <h3 style={{ margin: "0 0 12px", fontSize: 14, color: "#e5e7eb" }}>Inspector</h3>;

  if (selection.kind === "page") return <div>{title}<PageInspector page={sheet.pages.find((p) => p.id === selection.pageId) ?? sheet.pages[0]} store={store} /></div>;

  const block = findBlock(sheet, selection.id);
  const pageId = findPageOf(sheet, selection.id);
  if (!block || !pageId) return <div>{title}<p style={{ color: "#9ca3af" }}>Selection no longer exists.</p></div>;

  const apply = (after: Block) => store.dispatch(edit.replaceBlockCommand(pageId, block, after), `block:${block.id}`);
  return (
    <div>
      {title}
      {block.type === "container" && <ContainerInspector c={block} apply={apply} />}
      {block.type === "text" && <TextInspector b={block} apply={apply} />}
      {block.type === "code" && <CodeInspector b={block} apply={apply} />}
      {block.type === "table" && <TableInspector b={block} apply={apply} />}
      {block.type === "callout" && <CalloutInspector b={block} apply={apply} />}
      {block.type === "steps" && <StepsInspector b={block} apply={apply} />}
      {block.type === "flowchart" && <FlowSummary b={block} />}
      {(() => {
        const issue = contrastIssues(sheet).find((i) => i.blockId === block.id);
        return issue ? (
          <div role="status" style={{ color: "#fca5a5", fontSize: 12, marginTop: 8 }}>
            Contrast {issue.ratio.toFixed(2)}:1 is below the {issue.min}:1 minimum. Raise the text or background colour.
          </div>
        ) : null;
      })()}
      <button style={{ ...input, width: "auto", marginTop: 8, marginRight: 6 }}
        title="Put this block's style back to the defaults"
        onClick={() => store.dispatch(edit.replaceBlockCommand(pageId, block, resetBlockStyle(block, sheet.themeDefaults)), `reset:${block.id}`)}>Reset style</button>
      <button style={{ ...input, width: "auto", marginTop: 8, color: "#f87171" }}
        onClick={() => store.dispatch(edit.removeBlockCommand(pageId, block, sheet.pages.find((p) => p.id === pageId)!))}>Delete {block.type}</button>
    </div>
  );
}

export function PageInspector({ page, store }: { page: Page; store: Store }) {
  const set = (patch: Partial<Page["settings"]>) => store.dispatch(edit.updatePageSettingsCommand(page.id, page.settings, patch), `page:${page.id}`);
  const s = page.settings;
  return (
    <>
      <Field label="Columns"><Num value={s.columns} min={1} onCommit={(n) => set({ columns: Math.min(4, Math.max(1, Math.round(n))) })} /></Field>
      <Field label="Orientation">
        <select style={input} value={s.orientation} onChange={(e) => set({ orientation: e.target.value as Page["settings"]["orientation"] })}>
          <option value="portrait">Portrait</option><option value="landscape">Landscape</option>
        </select>
      </Field>
      <Field label="Column gap"><Num value={s.columnGap} onCommit={(n) => set({ columnGap: n })} /></Field>
      <Field label="Margins"><Num value={s.margins} onCommit={(n) => set({ margins: n })} /></Field>
      <Field label="Background"><Color value={s.background} onCommit={(v) => set({ background: v })} /></Field>
    </>
  );
}

function ContainerInspector({ c, apply }: { c: Container; apply(b: Block): void }) {
  const s = c.style;
  const setStyle = (patch: Partial<Container["style"]>) => apply({ ...c, style: { ...s, ...patch } });
  return (
    <>
      <Field label="Background"><Color value={s.background} onCommit={(v) => setStyle({ background: v })} /></Field>
      <Field label="Border"><Color value={s.borderColor} onCommit={(v) => setStyle({ borderColor: v })} /></Field>
      <Field label="Glow"><Color value={s.glowColor ?? "#38bdf8"} onCommit={(v) => setStyle({ glowColor: v })} /></Field>
      <Field label="Radius"><Num value={s.borderRadius} onCommit={(n) => setStyle({ borderRadius: n })} /></Field>
      <Field label="Padding"><Num value={s.padding} onCommit={(n) => setStyle({ padding: n })} /></Field>
    </>
  );
}

function TextInspector({ b, apply }: { b: TextBlock; apply(bl: Block): void }) {
  const s = b.style;
  const setStyle = (patch: Partial<TextBlock["style"]>) => apply({ ...b, style: { ...s, ...patch } });
  return (
    <>
      <Field label="Role">
        <select style={input} value={b.role} onChange={(e) => apply({ ...b, role: e.target.value as TextBlock["role"] })}>
          <option value="heading">Heading</option><option value="paragraph">Paragraph</option><option value="list">List</option>
        </select>
      </Field>
      <Field label="Text"><Draft multiline value={b.content} onCommit={(v) => apply({ ...b, content: v })} /></Field>
      <Field label="Color"><Color value={s.color} onCommit={(v) => setStyle({ color: v })} /></Field>
      <Field label="Font size"><Num value={s.fontSize} min={6} onCommit={(n) => setStyle({ fontSize: n })} /></Field>
      <Field label="Weight"><Num value={s.fontWeight} min={100} step={100} onCommit={(n) => setStyle({ fontWeight: n })} /></Field>
      <Field label="Align">
        <select style={input} value={s.align} onChange={(e) => setStyle({ align: e.target.value as TextBlock["style"]["align"] })}>
          <option value="left">Left</option><option value="center">Center</option><option value="right">Right</option>
        </select>
      </Field>
    </>
  );
}

function CodeInspector({ b, apply }: { b: CodeBlock; apply(bl: Block): void }) {
  const s = b.style;
  return (
    <>
      <Field label="Language">
        <select style={input} value={b.language} onChange={(e) => apply({ ...b, language: e.target.value as CodeBlock["language"] })}>
          {["bash", "powershell", "python", "sql", "http", "json", "yaml"].map((l) => <option key={l} value={l}>{l}</option>)}
        </select>
      </Field>
      <Field label="Code"><Draft multiline value={b.content} onCommit={(v) => apply({ ...b, content: v })} /></Field>
      <Field label="Font size"><Num value={s.fontSize} min={6} onCommit={(n) => apply({ ...b, style: { ...s, fontSize: n } })} /></Field>
      <Field label="Line numbers">
        <input type="checkbox" checked={s.showLineNumbers} onChange={(e) => apply({ ...b, style: { ...s, showLineNumbers: e.target.checked } })} />
      </Field>
    </>
  );
}

function TableInspector({ b, apply }: { b: TableBlock; apply(bl: Block): void }) {
  const s = b.style;
  // One line per row, cells separated by |. The first line is the header.
  const text = [b.headers, ...b.rows].map((r) => r.join(" | ")).join("\n");
  const commit = (v: string) => {
    const lines = v.split("\n").filter((l) => l.trim()).map((l) => l.split("|").map((c) => c.trim()));
    if (lines.length === 0) return;
    const [headers, ...rows] = lines;
    apply({ ...b, headers, rows });
  };
  return (
    <>
      <Field label="Rows"><Draft multiline value={text} onCommit={commit} /></Field>
      <Field label="Header"><Color value={s.headerBg} onCommit={(v) => apply({ ...b, style: { ...s, headerBg: v } })} /></Field>
      <Field label="Header text"><Color value={s.headerColor} onCommit={(v) => apply({ ...b, style: { ...s, headerColor: v } })} /></Field>
      <Field label="Stripe"><Color value={s.stripeBg} onCommit={(v) => apply({ ...b, style: { ...s, stripeBg: v } })} /></Field>
      <Field label="Border"><Color value={s.borderColor} onCommit={(v) => apply({ ...b, style: { ...s, borderColor: v } })} /></Field>
      <Field label="Font size"><Num value={s.fontSize} min={6} onCommit={(n) => apply({ ...b, style: { ...s, fontSize: n } })} /></Field>
    </>
  );
}

function CalloutInspector({ b, apply }: { b: CalloutBlock; apply(bl: Block): void }) {
  const s = b.style;
  return (
    <>
      <Field label="Variant">
        <select style={input} value={b.variant} onChange={(e) => apply({ ...b, variant: e.target.value as CalloutBlock["variant"] })}>
          <option value="info">Info</option><option value="tip">Tip</option><option value="warning">Warning</option><option value="danger">Danger</option>
        </select>
      </Field>
      <Field label="Title"><Draft value={b.title} onCommit={(v) => apply({ ...b, title: v })} /></Field>
      <Field label="Text"><Draft multiline value={b.content} onCommit={(v) => apply({ ...b, content: v })} /></Field>
      <Field label="Background"><Color value={s.background} onCommit={(v) => apply({ ...b, style: { ...s, background: v } })} /></Field>
      <Field label="Border"><Color value={s.borderColor} onCommit={(v) => apply({ ...b, style: { ...s, borderColor: v } })} /></Field>
      <Field label="Text colour"><Color value={s.textColor} onCommit={(v) => apply({ ...b, style: { ...s, textColor: v } })} /></Field>
    </>
  );
}

/** Sidebar entry for a flowchart. Editing happens in the flowchart editor, which has room for it. */
function FlowSummary({ b }: { b: FlowchartBlock }) {
  const actions = useContext(FlowActions);
  return (
    <>
      <div style={{ color: "#9ca3af", fontSize: 12, marginBottom: 10 }}>{b.nodes.length} nodes · {b.edges.length} connections</div>
      <button style={{ ...input, width: "100%", padding: "8px" }} onClick={() => actions.edit(b.id)}>Edit flowchart…</button>
    </>
  );
}

const FLOW_KINDS: FlowNodeKind[] = ["start", "process", "decision", "alert", "end"];

/** Flowchart controls: size, accent, nodes and connections as rows. Used by the flowchart editor. */
export function FlowInspector({ b, apply }: { b: FlowchartBlock; apply(bl: Block): void }) {
  const s = b.style;
  const label = (text: string) => <div style={{ color: "#9ca3af", fontSize: 12, margin: "12px 0 6px" }}>{text}</div>;
  const nodeName = (id: string) => b.nodes.find((n) => n.id === id)?.label || id;
  const removeNode = (id: string) => apply({ ...b, nodes: b.nodes.filter((n) => n.id !== id), edges: b.edges.filter((e) => e.from !== id && e.to !== id) });
  const addNode = () => apply({ ...b, nodes: [...b.nodes, { id: newId("n"), kind: "process", label: "New step" }] });
  const addEdge = () => {
    const from = b.nodes[0]?.id;
    const to = b.nodes[1]?.id ?? from;
    if (!from || !to) return;
    apply({ ...b, edges: [...b.edges, { id: newId("e"), from, to, label: "" }] });
  };
  return (
    <>
      <Field label="Font size"><Num value={s.fontSize} min={6} onCommit={(n) => apply({ ...b, style: { ...s, fontSize: n } })} /></Field>
      <Field label="Accent"><Color value={s.accent} onCommit={(v) => apply({ ...b, style: { ...s, accent: v } })} /></Field>

      {label("Nodes")}
      {b.nodes.map((n) => (
        <div key={n.id} style={{ display: "grid", gridTemplateColumns: "92px 1fr 26px", gap: 6, marginBottom: 6 }}>
          <select style={input} value={n.kind} onChange={(e) => apply({ ...b, nodes: b.nodes.map((x) => (x.id === n.id ? { ...x, kind: e.target.value as FlowNodeKind } : x)) })}>
            {FLOW_KINDS.map((k) => <option key={k} value={k}>{k}</option>)}
          </select>
          <Draft value={n.label} onCommit={(v) => apply({ ...b, nodes: b.nodes.map((x) => (x.id === n.id ? { ...x, label: v } : x)) })} />
          <button style={{ ...input, padding: 0, color: "#f87171" }} title="Remove node" onClick={() => removeNode(n.id)}>×</button>
        </div>
      ))}
      <button style={{ ...input, width: "auto", marginBottom: 6 }} onClick={addNode}>+ Node</button>

      {label("Connections")}
      {b.edges.map((e) => (
        <div key={e.id} style={{ display: "grid", gridTemplateColumns: "1fr 1fr 26px", gap: 6, marginBottom: 6 }}>
          <select style={input} value={e.from} onChange={(ev) => apply({ ...b, edges: b.edges.map((x) => (x.id === e.id ? { ...x, from: ev.target.value } : x)) })}>
            {b.nodes.map((n) => <option key={n.id} value={n.id}>{nodeName(n.id)}</option>)}
          </select>
          <select style={input} value={e.to} onChange={(ev) => apply({ ...b, edges: b.edges.map((x) => (x.id === e.id ? { ...x, to: ev.target.value } : x)) })}>
            {b.nodes.map((n) => <option key={n.id} value={n.id}>{nodeName(n.id)}</option>)}
          </select>
          <button style={{ ...input, padding: 0, color: "#f87171" }} title="Remove connection"
            onClick={() => apply({ ...b, edges: b.edges.filter((x) => x.id !== e.id) })}>×</button>
          <div style={{ gridColumn: "1 / 3" }}>
            <Draft value={e.label} onCommit={(v) => apply({ ...b, edges: b.edges.map((x) => (x.id === e.id ? { ...x, label: v } : x)) })} />
          </div>
        </div>
      ))}
      <button style={{ ...input, width: "auto" }} onClick={addEdge} disabled={b.nodes.length === 0}>+ Connection</button>
      <div style={{ color: "#9ca3af", fontSize: 12, marginTop: 12 }}>
        Drag a node on the page to move it. Drag from the dot under a node onto another node to connect them.
      </div>
      <button style={{ ...input, width: "auto", marginTop: 8 }} title="Forget saved positions and use the automatic layout"
        onClick={() => apply({ ...b, nodes: b.nodes.map((n) => ({ id: n.id, kind: n.kind, label: n.label })) })}>Reset layout</button>
    </>
  );
}

function StepsInspector({ b, apply }: { b: StepsBlock; apply(bl: Block): void }) {
  const s = b.style;
  return (
    <>
      <Field label="Steps"><Draft multiline value={b.items.join("\n")} onCommit={(v) => apply({ ...b, items: v.split("\n").filter((l) => l.trim()) })} /></Field>
      <Field label="Colour"><Color value={s.color} onCommit={(v) => apply({ ...b, style: { ...s, color: v } })} /></Field>
      <Field label="Font size"><Num value={s.fontSize} min={6} onCommit={(n) => apply({ ...b, style: { ...s, fontSize: n } })} /></Field>
    </>
  );
}
