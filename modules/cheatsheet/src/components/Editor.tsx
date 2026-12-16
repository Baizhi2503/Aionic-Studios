import { useEffect, useRef, useState, type ReactNode } from "react";

import { Undo2, Redo2, Trash2, Eye, Save, FolderOpen, FileDown, ZoomIn, ZoomOut, Type, List, Table2, Code2, ListOrdered, AlertTriangle, Box, X, LayoutGrid, SlidersHorizontal, MousePointer2, ArrowUp, ArrowDown, Plus, Copy, ChevronLeft, ChevronRight, GitBranch, Layers } from "lucide-react";
import { useStore, type Store } from "../lib/store";
import * as edit from "../commands/edit";
import { findBlock, findPageOf } from "../commands/edit";
import { makeByKind, makeContainer, makeLeaf, type LeafKind } from "../lib/blocks";
import { buildStandaloneHtml } from "../export/html";
import { TEMPLATES, buildTemplate } from "../lib/templates";
import { contrastIssues } from "../lib/contrast";
import { flowPages, flowPagesCommand } from "../lib/paginate";
import type { Block, Cheatsheet, FlowchartBlock, Leaf } from "../schema/cheatsheet";
import { FlowActions } from "./FlowCanvas";
import { FlowEditor } from "./FlowEditor";
import { pageVars } from "../lib/theme";
import { Canvas, type Selection } from "./Canvas";
import { Inspector } from "./Inspector";
import { Design } from "./Design";
import { HeaderPanel } from "./HeaderPanel";
import "../styles/editor.css";

export interface EditorProps {
  store: Store;
  onOpen(): void;
  onSave(): void;
  onExport(): void;
}

type Tab = "content" | "design" | "selected";

const BLOCKS: { kind: LeafKind; label: string; hint: string; icon: ReactNode }[] = [
  { kind: "text", label: "Text", hint: "Heading or paragraph", icon: <Type size={16} /> },
  { kind: "list", label: "List", hint: "Bulleted points", icon: <List size={16} /> },
  { kind: "table", label: "Table", hint: "Rows and columns", icon: <Table2 size={16} /> },
  { kind: "code", label: "Code", hint: "Snippet with line numbers", icon: <Code2 size={16} /> },
  { kind: "steps", label: "Steps", hint: "Numbered sequence", icon: <ListOrdered size={16} /> },
  { kind: "callout", label: "Callout", hint: "Tip, warning, danger", icon: <AlertTriangle size={16} /> },
  { kind: "flowchart", label: "Flowchart", hint: "Decision diagram", icon: <GitBranch size={16} /> },
];

const countWords = (sheet: Cheatsheet): number => {
  const text: string[] = [];
  const walk = (blocks: Block[]) => {
    for (const b of blocks) {
      switch (b.type) {
        case "container": walk(b.children); break;
        case "text":
        case "code": text.push(b.content); break;
        case "callout": text.push(b.title, b.content); break;
        case "steps": text.push(...b.items); break;
        case "table": text.push(...b.headers, ...b.rows.flat()); break;
        case "flowchart": text.push(...b.nodes.map((n) => n.label), ...b.edges.map((e) => e.label)); break;
      }
    }
  };
  sheet.pages.forEach((p) => walk(p.blocks));
  text.push(sheet.header.title, sheet.header.intro);
  return text.join(" ").split(/\s+/).filter(Boolean).length;
};

/** The cheatsheet editor. All pages flow in one scroll; a counter shows which page you are on. */
export function Editor({ store, onOpen, onSave, onExport }: EditorProps) {
  const history = useStore(store);
  const sheet = history.state;
  const [activeId, setActiveId] = useState(sheet.pages[0]?.id ?? "");
  const [selection, setSelection] = useState<Selection>({ kind: "page", pageId: activeId });
  const [tab, setTab] = useState<Tab>("content");
  const [zoom, setZoom] = useState(0.8);
  const [preview, setPreview] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const pageRefs = useRef(new Map<string, HTMLDivElement>());
  const [scrollTarget, setScrollTarget] = useState<string | null>(null);

  // Automatic flow: 600 ms after the last change, flow any Auto-grow page that overflows.
  // Undo and redo skip one check, so undoing a flow is not immediately undone by another flow.
  const skipAutoFlow = useRef(false);
  const latestSheet = useRef(sheet);
  latestSheet.current = sheet;
  useEffect(() => {
    if (skipAutoFlow.current) {
      skipAutoFlow.current = false;
      return;
    }
    if (!sheet.autoFlow || flowPages(sheet).pages.length === sheet.pages.length) return;
    const timer = window.setTimeout(() => {
      const now = latestSheet.current;
      if (now.autoFlow && flowPages(now).pages.length !== now.pages.length) store.dispatch(flowPagesCommand());
    }, 600);
    return () => window.clearTimeout(timer);
  }, [sheet, store]);

  const activePage = sheet.pages.find((p) => p.id === activeId) ?? sheet.pages[0];
  const activeIndex = Math.max(0, sheet.pages.findIndex((p) => p.id === activePage?.id));
  const selectedBlock = selection.kind === "block" ? findBlock(sheet, selection.id) : undefined;
  const contrastWarnings = contrastIssues(sheet).length;

  /** Select something: blocks switch the sidebar to Selected and make their page active. */
  const select = (sel: Selection) => {
    setSelection(sel);
    if (sel.kind === "block") {
      setTab("selected");
      const owner = findPageOf(sheet, sel.id);
      if (owner) setActiveId(owner);
    } else {
      setActiveId(sel.pageId);
    }
  };

  // Track which page is at the top of the viewport to drive the counter.
  const onScroll = () => {
    const stage = stageRef.current;
    if (!stage) return;
    const top = stage.getBoundingClientRect().top + 120;
    let current = sheet.pages[0]?.id;
    for (const p of sheet.pages) {
      const el = pageRefs.current.get(p.id);
      if (el && el.getBoundingClientRect().top <= top) current = p.id;
    }
    if (current && current !== activeId) setActiveId(current);
  };

  // After adding a page, scroll it into view.
  useEffect(() => {
    if (!scrollTarget) return;
    pageRefs.current.get(scrollTarget)?.scrollIntoView({ behavior: "smooth", block: "start" });
    setScrollTarget(null);
  }, [scrollTarget, sheet.pages]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      const key = e.key.toLowerCase();
      const typing = (e.target as HTMLElement)?.matches?.("input, textarea, select");
      if (typing || modalOpen.current) return;
      if (key === "z" && !e.shiftKey) { e.preventDefault(); skipAutoFlow.current = true; store.undo(); }
      if (key === "y" || (key === "z" && e.shiftKey)) { e.preventDefault(); skipAutoFlow.current = true; store.redo(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [store]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  const addContainer = (): string => {
    const order = activePage.blocks.filter((b) => b.column === 1).length;
    const c = makeContainer(1, order);
    store.dispatch(edit.addContainerCommand(activePage.id, c));
    select({ kind: "block", id: c.id });
    return c.id;
  };

  /** Put a block into the selected container (or its parent), otherwise into a new container. */
  const placeLeaf = (leaf: Leaf) => {
    let parentId: string | undefined;
    if (selectedBlock) {
      parentId = selectedBlock.type === "container" ? selectedBlock.id : edit.findParentContainerId(sheet, selectedBlock.id);
    }
    parentId ??= addContainer();
    const owner = findPageOf(sheet, parentId) ?? activePage.id;
    store.dispatch(edit.addChildCommand(owner, parentId, leaf));
    select({ kind: "block", id: leaf.id });
  };

  const addLeaf = (kind: LeafKind) => placeLeaf(makeByKind(kind));

  /** Flowchart editor and right-click menu state. */
  const [flowEditor, setFlowEditor] = useState<{ mode: "new" | "edit"; block: FlowchartBlock } | null>(null);
  const [menu, setMenu] = useState<{ x: number; y: number; flowId?: string } | null>(null);
  const modalOpen = useRef(false);
  modalOpen.current = flowEditor !== null;

  const openNewFlow = () => { setMenu(null); setFlowEditor({ mode: "new", block: makeLeaf.flowchart() }); };
  const openEditFlow = (id: string) => {
    const block = findBlock(sheet, id);
    setMenu(null);
    if (block?.type === "flowchart") setFlowEditor({ mode: "edit", block });
  };
  const openMenu = (x: number, y: number, flowId?: string) => setMenu({ x, y, flowId });

  /** Edited flowcharts replace the old one. New ones go into the selected container, as one undo step. */
  const finishFlow = (block: FlowchartBlock) => {
    if (flowEditor?.mode === "edit") commitFlow(block);
    else placeLeaf(block);
    setFlowEditor(null);
  };

  const deleteSelected = () => {
    if (!selectedBlock) return;
    const owner = findPageOf(sheet, selectedBlock.id);
    if (!owner) return;
    store.dispatch(edit.removeBlockCommand(owner, selectedBlock, sheet.pages.find((p) => p.id === owner)!));
    setSelection({ kind: "page", pageId: owner });
    setTab("content");
  };

  const addPage = () => {
    const id = `page-${Date.now().toString(36)}`;
    store.dispatch(edit.addPageCommand(activePage.id, id));
    setActiveId(id);
    setSelection({ kind: "page", pageId: id });
    setScrollTarget(id);
  };

  const deletePage = (pageId: string) => {
    if (sheet.pages.length <= 1) return;
    const index = sheet.pages.findIndex((p) => p.id === pageId);
    const next = sheet.pages[index + 1] ?? sheet.pages[index - 1];
    store.dispatch(edit.removePageCommand(pageId));
    setActiveId(next.id);
    setSelection({ kind: "page", pageId: next.id });
  };

  /** Save a flowchart edited on the canvas. Each drag or link is one undo step. */
  const commitFlow = (next: FlowchartBlock) => {
    const before = findBlock(sheet, next.id);
    const pageId = findPageOf(sheet, next.id);
    if (!before || !pageId) return;
    store.dispatch(edit.replaceBlockCommand(pageId, before, next));
  };

  /** Replace the document with a starter template. It is one undo step, so Ctrl+Z brings the old work back. */
  const useTemplate = (id: string) => {
    const def = TEMPLATES.find((t) => t.id === id);
    if (!def) return;
    const doc = buildTemplate(def);
    store.dispatch(edit.applyTemplateCommand(doc));
    const first = doc.pages[0].id;
    setActiveId(first);
    setSelection({ kind: "page", pageId: first });
    setTab("content");
    stageRef.current?.scrollTo({ top: 0 });
    setToast(`${def.name} loaded. Ctrl+Z brings your previous work back.`);
  };

  const outline = [...activePage.blocks].sort((a, b) => a.column - b.column || a.order - b.order);

  return (
    <div className="ed-root">
      <header className="ed-top">
        <div className="ed-brand"><span className="ed-logo">CS</span>Cheatsheet Studio</div>
        <input className="ed-doc-title" aria-label="Document title" value={sheet.meta.title}
          onChange={(e) => store.dispatch(edit.updateMetaCommand(sheet.meta, { title: e.target.value }), "meta:title")} />
        <div className="ed-spacer" />
        <button className="ed-btn ed-icon" title="Undo (Ctrl+Z)" disabled={!history.canUndo} onClick={() => { skipAutoFlow.current = true; store.undo(); }}><Undo2 size={15} /></button>
        <button className="ed-btn ed-icon" title="Redo (Ctrl+Y)" disabled={!history.canRedo} onClick={() => { skipAutoFlow.current = true; store.redo(); }}><Redo2 size={15} /></button>
        <button className="ed-btn ed-icon ed-btn--danger" title="Delete selected block" disabled={!selectedBlock} onClick={deleteSelected}><Trash2 size={15} /></button>
        <span className="ed-sep" />
        <button className="ed-btn" onClick={onOpen}><FolderOpen size={15} />Open</button>
        <button className="ed-btn" onClick={onSave}><Save size={15} />Save</button>
        <button className="ed-btn" onClick={() => setPreview(true)}><Eye size={15} />Preview</button>
        <button className="ed-btn ed-btn--primary" onClick={onExport}><FileDown size={15} />Export HTML</button>
      </header>

      <div className="ed-body">
        <aside className="ed-side">
          <div className="ed-tabs" role="tablist">
            <button role="tab" className="ed-tab" aria-selected={tab === "content"} onClick={() => setTab("content")}><LayoutGrid size={14} style={{ verticalAlign: -2, marginRight: 6 }} />Content</button>
            <button role="tab" className="ed-tab" aria-selected={tab === "design"} onClick={() => setTab("design")}><SlidersHorizontal size={14} style={{ verticalAlign: -2, marginRight: 6 }} />Design</button>
            <button role="tab" className="ed-tab" aria-selected={tab === "selected"} onClick={() => setTab("selected")}><MousePointer2 size={14} style={{ verticalAlign: -2, marginRight: 6 }} />Selected</button>
          </div>

          <div className="ed-side-body">
            {tab === "content" && (
              <>
                <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, marginBottom: 14, cursor: "pointer" }}>
                  <input type="checkbox" checked={sheet.autoFlow} onChange={(e) => store.dispatch(edit.setAutoFlowCommand(e.target.checked))} />
                  Flow content onto new pages automatically
                </label>

                <div className="ed-section-title">Start from a template</div>
                <div className="ed-palette" style={{ marginBottom: 14 }}>
                  {TEMPLATES.map((t) => (
                    <button key={t.id} className="ed-card" title={`Replace the document with ${t.name}`} onClick={() => useTemplate(t.id)}>
                      <span className="ed-card-label">{t.name}</span>
                      <span className="ed-card-hint">{t.tag}</span>
                    </button>
                  ))}
                </div>

                <div className="ed-section-title">Page header · every page</div>
                <HeaderPanel sheet={sheet} store={store} />

                <div className="ed-section-title">Outline · page {activeIndex + 1}</div>
                <div style={{ display: "grid", gap: 6, marginBottom: 14 }}>
                  {outline.length === 0 && <div className="ed-hint">No boxes yet. Add one below.</div>}
                  {outline.map((b, i) => (
                    <div key={b.id} className="ed-card" role="button" tabIndex={0}
                      style={{ flexDirection: "row", alignItems: "center", padding: "7px 8px", borderColor: selection.kind === "block" && selection.id === b.id ? "var(--accent)" : undefined }}
                      onClick={() => select({ kind: "block", id: b.id })}>
                      <span className="ed-card-label" style={{ flex: 1 }}>{i + 1}. Box · {b.type === "container" ? b.children.length : 0} item{b.type === "container" && b.children.length === 1 ? "" : "s"}</span>
                      <button className="ed-btn ed-btn--ghost ed-icon" title="Move up" onClick={(e) => { e.stopPropagation(); store.dispatch(edit.moveBoxCommand(activePage.id, b.id, -1)); }}><ArrowUp size={13} /></button>
                      <button className="ed-btn ed-btn--ghost ed-icon" title="Move down" onClick={(e) => { e.stopPropagation(); store.dispatch(edit.moveBoxCommand(activePage.id, b.id, 1)); }}><ArrowDown size={13} /></button>
                    </div>
                  ))}
                </div>

                <div className="ed-section-title">Blocks</div>
                <div className="ed-palette">
                  {BLOCKS.map((b) => (
                    <button key={b.kind} className="ed-card" onClick={() => (b.kind === "flowchart" ? openNewFlow() : addLeaf(b.kind))}>
                      <span className="ed-card-icon">{b.icon}</span>
                      <span className="ed-card-label">{b.label}</span>
                      <span className="ed-card-hint">{b.hint}</span>
                    </button>
                  ))}
                  <button className="ed-card" onClick={addContainer}>
                    <span className="ed-card-icon"><Box size={16} /></span>
                    <span className="ed-card-label">Container</span>
                    <span className="ed-card-hint">Box to group blocks</span>
                  </button>
                </div>
                <div className="ed-hint">
                  Blocks go into the selected box. With nothing selected, a new box is created. Shortcuts: <kbd>Ctrl</kbd>+<kbd>Z</kbd> undo, <kbd>Ctrl</kbd>+<kbd>Y</kbd> redo.
                </div>
              </>
            )}

            {tab === "design" && <Design sheet={sheet} page={activePage} store={store} />}

            {tab === "selected" && (
              selection.kind === "block" && !selectedBlock
                ? <div className="ed-hint">Nothing selected. Click a box or block on the page.</div>
                : <Inspector sheet={sheet} selection={selection} store={store} />
            )}
          </div>
        </aside>

        <main className="ed-main">
          <div className="ed-pagebar">
            <span className="ed-counter">Page <strong>{activeIndex + 1}</strong> of {sheet.pages.length}</span>
            <span className="ed-spacer" />
            <button className="ed-btn ed-btn--ghost ed-icon" title="Move page earlier" disabled={activeIndex === 0}
              onClick={() => store.dispatch(edit.movePageCommand(activePage.id, -1))}><ChevronLeft size={14} /></button>
            <button className="ed-btn ed-btn--ghost ed-icon" title="Move page later" disabled={activeIndex >= sheet.pages.length - 1}
              onClick={() => store.dispatch(edit.movePageCommand(activePage.id, 1))}><ChevronRight size={14} /></button>
            <button className="ed-btn ed-btn--ghost ed-icon" title="Flow content onto new pages where Auto-grow pages overflow"
              onClick={() => {
                const added = flowPages(sheet).pages.length - sheet.pages.length;
                if (added <= 0) { setToast("Nothing to flow. Every page fits its content."); return; }
                store.dispatch(flowPagesCommand());
                setToast(`Flowed content onto ${added} new page${added === 1 ? "" : "s"}. Ctrl+Z undoes it.`);
              }}><Layers size={14} /></button>
            <button className="ed-btn ed-btn--ghost ed-icon" title="Duplicate page" onClick={addPage}><Copy size={14} /></button>
            <button className="ed-btn ed-btn--ghost ed-icon ed-btn--danger" title="Delete this page" disabled={sheet.pages.length <= 1} onClick={() => deletePage(activePage.id)}><Trash2 size={14} /></button>
            <span style={{ fontSize: 12, color: "var(--muted)", marginLeft: 8 }}>{sheet.meta.code || "No code"} · {sheet.meta.category || "Uncategorised"}</span>
          </div>

          <div className="ed-stage" ref={stageRef} onScroll={onScroll}
            onContextMenu={(e) => { e.preventDefault(); openMenu(e.clientX, e.clientY); }}>
            <FlowActions.Provider value={{ commit: commitFlow, menu: openMenu, edit: openEditFlow }}>
            {sheet.pages.map((p, i) => (
              <div key={p.id} ref={(el) => { if (el) pageRefs.current.set(p.id, el); else pageRefs.current.delete(p.id); }}>
                <Canvas sheet={sheet} page={p} selection={selection} onSelect={select} zoom={zoom}
                  pageNumber={sheet.header.firstNumber + i} />
              </div>
            ))}
            </FlowActions.Provider>
            <div style={{ textAlign: "center", padding: "0 0 40px" }}>
              <button className="ed-btn" onClick={addPage}><Plus size={14} />Add a page</button>
            </div>
          </div>

          <div className="ed-zoom">
            <button className="ed-btn ed-btn--ghost ed-icon" title="Zoom out" onClick={() => setZoom((z) => Math.max(0.4, +(z - 0.1).toFixed(2)))}><ZoomOut size={15} /></button>
            <span>{Math.round(zoom * 100)}%</span>
            <button className="ed-btn ed-btn--ghost ed-icon" title="Zoom in" onClick={() => setZoom((z) => Math.min(1.5, +(z + 0.1).toFixed(2)))}><ZoomIn size={15} /></button>
          </div>
        </main>
      </div>

      <footer className="ed-status">
        <span><span className="ed-dot" />Page {activeIndex + 1} of {sheet.pages.length}</span>
        <span>{countWords(sheet)} words</span>
        {contrastWarnings > 0 && <span style={{ color: "#fca5a5" }}>{contrastWarnings} contrast warning{contrastWarnings === 1 ? "" : "s"}</span>}
        <span style={{ marginLeft: "auto" }}>Schema {sheet.schemaVersion}</span>
      </footer>

      {menu && (
        <div style={{ position: "fixed", inset: 0, zIndex: 55 }} onMouseDown={() => setMenu(null)}
          onContextMenu={(e) => { e.preventDefault(); setMenu(null); }}>
          <div role="menu" onMouseDown={(e) => e.stopPropagation()}
            style={{ position: "fixed", left: menu.x, top: menu.y, minWidth: 190, padding: 4, background: "var(--panel-2)",
              border: "1px solid var(--border)", borderRadius: 8, boxShadow: "0 10px 30px rgba(0,0,0,.45)" }}>
            {menu.flowId && (
              <button role="menuitem" className="ed-btn ed-btn--ghost" style={{ width: "100%", justifyContent: "flex-start" }}
                onClick={() => openEditFlow(menu.flowId!)}>Edit flowchart</button>
            )}
            <button role="menuitem" className="ed-btn ed-btn--ghost" style={{ width: "100%", justifyContent: "flex-start" }} onClick={openNewFlow}>
              New flowchart
            </button>
          </div>
        </div>
      )}

      {flowEditor && (
        <FlowEditor initial={flowEditor.block} mode={flowEditor.mode} vars={pageVars(sheet, activePage)} paper={activePage.settings.background}
          onCancel={() => setFlowEditor(null)} onSave={finishFlow} />
      )}

      {toast && <div className="ed-toast" role="status">{toast}</div>}

      {preview && (
        <div className="ed-modal" role="dialog" aria-label="Preview">
          <div className="ed-modal-bar">
            <span>Preview · scripts disabled</span>
            <button className="ed-btn" onClick={() => setPreview(false)}><X size={14} />Close</button>
          </div>
          {/* Scripts are blocked: the sandbox attribute is empty and the document CSP allows no scripts. */}
          <iframe title="Cheatsheet preview" sandbox="" srcDoc={buildStandaloneHtml(sheet)} style={{ flex: 1, border: 0, background: "#111", margin: "0 14px 14px", borderRadius: 10 }} />
        </div>
      )}
    </div>
  );
}
