import { useEffect, useMemo, useState, type CSSProperties } from "react";
import type { FlowchartBlock } from "../schema/cheatsheet";
import { FlowActions, FlowView } from "./FlowCanvas";
import { FlowInspector } from "./Inspector";
import { FLOW_TEXT_EXAMPLE, flowToText, parseFlowText, type FlowTextError } from "../lib/flowText";

interface Props {
  /** The flowchart to start from. "new" is not yet in the document; "edit" is. */
  initial: FlowchartBlock;
  mode: "new" | "edit";
  /** The page's theme variables, so the diagram draws in the same colours as the page. */
  vars: Record<string, string>;
  /** The page background colour. */
  paper: string;
  onCancel(): void;
  /** Called with the finished copy. The editor decides where it goes. */
  onSave(block: FlowchartBlock): void;
}

type View = "text" | "fields";

const button = { padding: "6px 12px" } as const;
const toggleBtn = (on: boolean) => ({
  padding: "5px 12px", border: "none", cursor: "pointer", fontSize: 12,
  background: on ? "var(--accent, #38bdf8)" : "transparent",
  color: on ? "#0a0d13" : "var(--muted)",
}) as const;

/**
 * Flowchart editor. It works on a copy: nothing reaches the document until Save or
 * Add to container. Two ways to edit, switched by the toggle: text (the default) and fields.
 */
export function FlowEditor({ initial, mode, vars, paper, onCancel, onSave }: Props) {
  const [draft, setDraft] = useState<FlowchartBlock>(initial);
  const [view, setView] = useState<View>("text");
  const [text, setText] = useState(() => flowToText(initial) || FLOW_TEXT_EXAMPLE);
  const [errors, setErrors] = useState<FlowTextError[]>([]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);

  /** Text edits: a valid parse updates the canvas. An invalid one shows its errors and keeps the last good diagram. */
  const onText = (next: string) => {
    setText(next);
    const r = parseFlowText(next, draft);
    if (r.ok) {
      setDraft(r.block);
      setErrors([]);
    } else {
      setErrors(r.errors);
    }
  };

  /** Canvas drags and links edit the draft; the text follows so the two stay in step. */
  const actions = useMemo(
    () => ({
      commit: (next: FlowchartBlock) => {
        setDraft(next);
        setText(flowToText(next));
        setErrors([]);
      },
      menu: () => {},
      edit: () => {},
    }),
    [],
  );

  const switchView = (v: View) => {
    if (v === "fields" && errors.length) return; // fields show the diagram, so only switch when the text is valid
    setView(v);
  };

  return (
    <div role="dialog" aria-label="Flowchart editor"
      style={{ position: "fixed", inset: 0, zIndex: 60, background: "rgba(4, 6, 10, 0.85)", display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
      <div style={{ width: "min(1240px, 100%)", height: "min(840px, 100%)", background: "var(--panel)", border: "1px solid var(--border)",
        borderRadius: 12, display: "flex", flexDirection: "column", overflow: "hidden" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 14px", borderBottom: "1px solid var(--border)" }}>
          <strong style={{ fontSize: 14 }}>{mode === "new" ? "New flowchart" : "Edit flowchart"}</strong>
          <div role="group" aria-label="Editing mode" style={{ display: "flex", border: "1px solid var(--border)", borderRadius: 6, overflow: "hidden", marginLeft: 8 }}>
            <button aria-pressed={view === "text"} style={toggleBtn(view === "text")} onClick={() => switchView("text")}>Text</button>
            <button aria-pressed={view === "fields"} style={toggleBtn(view === "fields")} onClick={() => switchView("fields")}>Fields</button>
          </div>
          <span style={{ fontSize: 12, color: "var(--muted)" }}>Drag nodes on the canvas to move them. Drag a dot under a node onto another to connect.</span>
          <span className="ed-spacer" />
          <button className="ed-btn" style={button} onClick={onCancel}>Cancel</button>
          <button className="ed-btn ed-btn--primary" style={button} disabled={errors.length > 0} onClick={() => onSave(draft)}>
            {mode === "new" ? "Add to container" : "Save changes"}
          </button>
        </div>
        <div style={{ flex: 1, display: "grid", gridTemplateColumns: "1fr 360px", minHeight: 0 }}>
          <div style={{ overflow: "auto", padding: 28, background: "var(--bg)" }}>
            <FlowActions.Provider value={actions}>
              <div style={{ ...(vars as CSSProperties), width: 600, zoom: 1.2, color: "var(--text-color)", background: paper, padding: 16, borderRadius: 8 }}>
                <FlowView b={draft} selected onSelect={() => {}} />
              </div>
            </FlowActions.Provider>
          </div>
          <div style={{ overflow: "auto", padding: 14, borderLeft: "1px solid var(--border)", display: "flex", flexDirection: "column", gap: 8 }}>
            {view === "text" ? (
              <>
                <div style={{ fontSize: 12, color: "var(--muted)" }}>
                  One line per connection, for example <code>(Start) -&gt; [Step] -Yes-&gt; &lt;Decision?&gt;</code>. Brackets: [process] &lt;decision&gt; (start/end) {"{alert}"}. Lines starting with # are comments.
                </div>
                <textarea aria-label="Flowchart text" value={text} onChange={(e) => onText(e.target.value)} spellCheck={false}
                  style={{ flex: 1, minHeight: 300, width: "100%", resize: "none", fontFamily: "Consolas, monospace", fontSize: 13, lineHeight: 1.5,
                    background: "var(--bg)", color: "var(--text-color)", border: `1px solid ${errors.length ? "#f87171" : "var(--border)"}`, borderRadius: 6, padding: 10 }} />
                {errors.length > 0 ? (
                  <ul role="alert" style={{ margin: 0, paddingLeft: 18, color: "#f87171", fontSize: 12 }}>
                    {errors.map((er, i) => <li key={i}>Line {er.line}: {er.message}</li>)}
                  </ul>
                ) : (
                  <div style={{ fontSize: 12, color: "var(--muted)" }}>{draft.nodes.length} nodes · {draft.edges.length} connections</div>
                )}
              </>
            ) : (
              <FlowInspector b={draft} apply={(bl) => { setDraft(bl as FlowchartBlock); setText(flowToText(bl as FlowchartBlock)); }} />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
