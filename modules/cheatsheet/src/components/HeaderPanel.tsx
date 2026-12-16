import type { Store } from "../lib/store";
import * as edit from "../commands/edit";
import type { Cheatsheet } from "../schema/cheatsheet";

const row = { display: "grid", gap: 4, marginBottom: 10 } as const;
const lab = { fontSize: 12, color: "var(--muted)" } as const;
const inp = { background: "var(--panel-2)", color: "var(--text)", border: "1px solid var(--border)", borderRadius: 7, padding: "6px 8px", width: "100%" } as const;

/** Edits the header that is printed at the top of every page. */
export function HeaderPanel({ sheet, store }: { sheet: Cheatsheet; store: Store }) {
  const h = sheet.header;
  const set = (patch: Partial<Cheatsheet["header"]>, key: string) => store.dispatch(edit.updateHeaderCommand(patch), `header:${key}`);
  return (
    <div style={{ marginBottom: 18 }}>
      <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, marginBottom: 10 }}>
        <input type="checkbox" checked={h.show} onChange={(e) => set({ show: e.target.checked }, "show")} />
        Show header on every page
      </label>
      <div style={row}>
        <span style={lab}>Page label · {"{n}"} = page number</span>
        <input style={inp} value={h.label} onChange={(e) => set({ label: e.target.value }, "label")} />
      </div>
      <div style={row}>
        <span style={lab}>Title</span>
        <input style={inp} value={h.title} onChange={(e) => set({ title: e.target.value }, "title")} />
      </div>
      <div style={row}>
        <span style={lab}>Intro line (optional)</span>
        <input style={inp} value={h.intro} onChange={(e) => set({ intro: e.target.value }, "intro")} />
      </div>
      <div style={row}>
        <span style={lab}>First page number</span>
        <input type="number" style={inp} min={0} value={h.firstNumber} onChange={(e) => set({ firstNumber: Math.max(0, Math.round(Number(e.target.value) || 0)) }, "first")} />
      </div>
    </div>
  );
}
