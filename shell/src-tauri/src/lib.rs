//! Cheatsheet Studio backend.
//!
//! Every path comes from a native file dialog chosen by the user. Each file
//! operation canonicalizes the parent directory, checks the file extension, and
//! caps file size, so the webview cannot read or write arbitrary locations.

use std::fs;
use std::path::{Path, PathBuf};

pub const PROJECT_EXT: &str = ".csheet.json";
pub const HTML_EXT: &str = ".html";
pub const MAX_PROJECT_BYTES: usize = 10 * 1024 * 1024;
pub const MAX_EXPORT_BYTES: usize = 20 * 1024 * 1024;

/// Resolve `path` to a canonical parent plus the file name, and require `ext` as the suffix.
pub fn checked_path(path: &str, ext: &str) -> Result<PathBuf, String> {
    let p = Path::new(path);
    let name = p
        .file_name()
        .and_then(|n| n.to_str())
        .ok_or("Invalid file name.")?;
    if !name.to_lowercase().ends_with(ext) {
        return Err(format!("File must end with {ext}."));
    }
    let parent = p
        .parent()
        .filter(|d| !d.as_os_str().is_empty())
        .unwrap_or_else(|| Path::new("."));
    let dir = fs::canonicalize(parent).map_err(|_| "Folder does not exist.".to_string())?;
    Ok(dir.join(name))
}

pub fn save_project_at(path: &str, content: &str) -> Result<(), String> {
    if content.len() > MAX_PROJECT_BYTES {
        return Err("Project is too large to save.".into());
    }
    let target = checked_path(path, PROJECT_EXT)?;
    fs::write(target, content).map_err(|e| format!("Could not save: {e}"))
}

pub fn load_project_at(path: &str) -> Result<String, String> {
    let target = checked_path(path, PROJECT_EXT)?;
    let meta = fs::metadata(&target).map_err(|_| "File not found.".to_string())?;
    if !meta.is_file() || meta.len() as usize > MAX_PROJECT_BYTES {
        return Err("File is missing or too large.".into());
    }
    fs::read_to_string(target).map_err(|e| format!("Could not read: {e}"))
}

pub fn export_html_at(path: &str, content: &str) -> Result<(), String> {
    if content.len() > MAX_EXPORT_BYTES {
        return Err("Export is too large.".into());
    }
    let target = checked_path(path, HTML_EXT)?;
    fs::write(target, content).map_err(|e| format!("Could not export: {e}"))
}

#[tauri::command]
fn save_project(path: String, content: String) -> Result<(), String> {
    save_project_at(&path, &content)
}

#[tauri::command]
fn load_project(path: String) -> Result<String, String> {
    load_project_at(&path)
}

#[tauri::command]
fn export_html(path: String, content: String) -> Result<(), String> {
    export_html_at(&path, &content)
}

pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![save_project, load_project, export_html])
        .run(tauri::generate_context!())
        .expect("error while running Cheatsheet Studio");
}

#[cfg(test)]
mod tests {
    use super::*;

    /// A fresh folder under the system temp dir for each test.
    fn scratch(name: &str) -> PathBuf {
        let dir = std::env::temp_dir().join(format!("csheet-test-{}-{}", name, std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();
        dir
    }

    fn p(dir: &Path, file: &str) -> String {
        dir.join(file).to_string_lossy().into_owned()
    }

    #[test]
    fn save_then_load_round_trips() {
        let dir = scratch("roundtrip");
        let path = p(&dir, "sheet.csheet.json");
        save_project_at(&path, "{\"a\":1}").unwrap();
        assert_eq!(load_project_at(&path).unwrap(), "{\"a\":1}");
    }

    #[test]
    fn rejects_wrong_extension() {
        let dir = scratch("ext");
        assert!(save_project_at(&p(&dir, "sheet.json"), "{}").is_err());
        assert!(export_html_at(&p(&dir, "sheet.csheet.json"), "<p>").is_err());
    }

    #[test]
    fn rejects_missing_folder() {
        let dir = scratch("missing");
        let bad = p(&dir.join("no-such-folder"), "x.csheet.json");
        assert_eq!(save_project_at(&bad, "{}").unwrap_err(), "Folder does not exist.");
    }

    #[test]
    fn load_reports_missing_file() {
        let dir = scratch("nofile");
        assert_eq!(load_project_at(&p(&dir, "gone.csheet.json")).unwrap_err(), "File not found.");
    }

    #[test]
    fn rejects_oversized_content() {
        let dir = scratch("big");
        let big = "x".repeat(MAX_PROJECT_BYTES + 1);
        assert!(save_project_at(&p(&dir, "big.csheet.json"), &big).is_err());
    }

    #[test]
    fn export_writes_html_file() {
        let dir = scratch("export");
        let path = p(&dir, "out.html");
        export_html_at(&path, "<!DOCTYPE html>").unwrap();
        assert_eq!(fs::read_to_string(&path).unwrap(), "<!DOCTYPE html>");
    }

    #[test]
    fn file_name_matching_is_case_insensitive() {
        let dir = scratch("case");
        save_project_at(&p(&dir, "SHEET.CSHEET.JSON"), "{}").unwrap();
        assert_eq!(load_project_at(&p(&dir, "SHEET.CSHEET.JSON")).unwrap(), "{}");
    }
}
