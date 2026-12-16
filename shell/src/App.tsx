import { useRef, useState } from "react";
import { Editor, createStore, emptyCheatsheet } from "@aionic/cheatsheet";
import { openProject, saveProject, exportHtml } from "./lib/files";

export default function App() {
  const store = useRef(createStore(emptyCheatsheet())).current;
  const [path, setPath] = useState<string | undefined>();
  const [message, setMessage] = useState<string | null>(null);

  const run = async (label: string, fn: () => Promise<void>) => {
    try {
      await fn();
    } catch (err) {
      setMessage(`${label} failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  return (
    <>
      <Editor
        store={store}
        onOpen={() => run("Open", async () => {
          const res = await openProject();
          if (res) { store.replace(res.sheet); setPath(res.path); setMessage(`Opened ${res.path}`); }
        })}
        onSave={() => run("Save", async () => {
          const saved = await saveProject(store.history.state, path);
          if (saved) { setPath(saved); setMessage(`Saved ${saved}`); }
        })}
        onExport={() => run("Export", async () => {
          const out = await exportHtml(store.history.state);
          if (out) setMessage(`Exported ${out}`);
        })}
      />
      {message && (
        <div role="status" style={{ position: "fixed", bottom: 8, left: 8, background: "#161b22", color: "#e5e7eb", padding: "6px 10px", borderRadius: 6, fontSize: 12, border: "1px solid #30363d" }}>
          {message}
        </div>
      )}
    </>
  );
}
