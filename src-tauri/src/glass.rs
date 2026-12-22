//! Frosted glass: an optional window whose sidebar and library background let
//! the blurred desktop through. Windows only; no other system Tauri supports
//! here blurs what is behind a window.
//!
//! The window has to be created see-through, so the choice is kept in a small
//! file next to the app's settings and changing it restarts the app. With
//! glass off the window is exactly the solid one.

use serde::Serialize;
use std::{fs, path::PathBuf};
use tauri::{AppHandle, Manager, Runtime, WebviewWindow};

#[derive(Serialize, Clone, Copy, PartialEq)]
#[cfg_attr(not(windows), allow(dead_code))]
#[serde(rename_all = "lowercase")]
pub enum Support {
  /// Windows 11 22H2 and later: drawn by the system.
  Full,
  /// Windows 10 (1809+) and early Windows 11: works, but moving is slower.
  Slow,
  None,
}

pub fn support() -> Support {
  #[cfg(windows)]
  return match windows_version::OsVersion::current().build {
    22523.. => Support::Full,
    17763.. => Support::Slow,
    _ => Support::None,
  };
  #[cfg(not(windows))]
  Support::None
}

fn marker<R: Runtime>(app: &impl Manager<R>) -> Option<PathBuf> {
  Some(app.path().app_config_dir().ok()?.join("frosted-glass"))
}

pub fn is_on<R: Runtime>(app: &impl Manager<R>) -> bool {
  support() != Support::None && marker(app).is_some_and(|file| file.exists())
}

/// Tells the page, before it draws anything.
pub fn page_script(on: bool) -> String {
  let support = serde_json::to_string(&support()).unwrap_or_default();
  format!("window.__EBUCK_GLASS__ = {{ support: {support}, on: {on} }};")
}

#[tauri::command]
pub fn set_glass(app: AppHandle, on: bool) -> Result<(), String> {
  let file = marker(&app).ok_or("no settings folder")?;
  if on {
    if let Some(folder) = file.parent() {
      fs::create_dir_all(folder).map_err(|e| e.to_string())?;
    }
    fs::write(&file, "").map_err(|e| e.to_string())?;
  } else if file.exists() {
    fs::remove_file(&file).map_err(|e| e.to_string())?;
  }
  app.request_restart();
  Ok(())
}

/// Matches the glass to the app's light or dark look.
#[tauri::command]
pub fn tint_glass(window: WebviewWindow, dark: bool) -> Result<(), String> {
  if !is_on(&window) {
    return Ok(());
  }
  #[cfg(windows)]
  {
    use tauri::window::{Color, Effect, EffectsBuilder};
    // Acrylic takes its shade from the window's dark flag, which only the
    // "tabbed" effects set; acrylic then replaces their backdrop.
    let shade = if dark { Effect::TabbedDark } else { Effect::TabbedLight };
    // Used by Windows 10 only.
    let color = if dark { Color(31, 28, 24, 150) } else { Color(246, 241, 231, 150) };
    for effects in [
      EffectsBuilder::new().effect(shade).build(),
      EffectsBuilder::new().effect(Effect::Acrylic).color(color).build(),
    ] {
      window.set_effects(effects).map_err(|e| e.to_string())?;
    }
  }
  #[cfg(not(windows))]
  let _ = dark;
  Ok(())
}
