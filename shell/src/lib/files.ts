import { invoke } from "@tauri-apps/api/core";
import { open, save } from "@tauri-apps/plugin-dialog";
import { parseCheatsheet, type Cheatsheet, buildStandaloneHtml } from "@aionic/cheatsheet";

const PROJECT_EXT = ".csheet.json";

/** Ask for a path with a native dialog, then let the backend validate and read it. */
export async function openProject(): Promise<{ path: string; sheet: Cheatsheet } | null> {
  const picked = await open({ multiple: false, filters: [{ name: "Cheatsheet", extensions: ["json"] }] });
  if (typeof picked !== "string") return null;
  const text = await invoke<string>("load_project", { path: picked });
  return { path: picked, sheet: parseCheatsheet(text) };
}

export async function saveProject(sheet: Cheatsheet, existingPath?: string): Promise<string | null> {
  let path = existingPath ?? (await save({ defaultPath: `untitled${PROJECT_EXT}`, filters: [{ name: "Cheatsheet", extensions: ["json"] }] }));
  if (!path) return null;
  if (!path.toLowerCase().endsWith(PROJECT_EXT)) path += PROJECT_EXT;
  const content = JSON.stringify({ ...sheet, meta: { ...sheet.meta, updatedAt: new Date().toISOString() } }, null, 2);
  await invoke("save_project", { path, content });
  return path;
}

export async function exportHtml(sheet: Cheatsheet): Promise<string | null> {
  let path = await save({ defaultPath: `${sheet.meta.title || "cheatsheet"}.html`, filters: [{ name: "HTML", extensions: ["html"] }] });
  if (!path) return null;
  if (!path.toLowerCase().endsWith(".html")) path += ".html";
  await invoke("export_html", { path, content: buildStandaloneHtml(sheet) });
  return path;
}
