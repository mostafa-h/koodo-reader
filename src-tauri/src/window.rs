//! The main window. It is described in tauri.conf.json ("create": false) and
//! built here, because the frame and the permission answers depend on the
//! platform.

use tauri::{App, WebviewWindowBuilder};

pub fn create_main(app: &App) -> tauri::Result<()> {
  let config = &app.config().app.windows[0];
  let builder = WebviewWindowBuilder::from_config(app, config)?;

  #[cfg(desktop)]
  let builder = builder.on_permission_request(|_, kind| answer(kind));

  // The page draws the title bar (src/components/titleBar). The flag tells it
  // so; the shadow in the config keeps the native edges, corners and snapping.
  // macOS keeps its own title bar.
  #[cfg(any(windows, target_os = "linux"))]
  let builder = builder
    .decorations(false)
    .initialization_script("window.__EBUCK_CUSTOM_TITLE_BAR__ = true;");

  let is_glass = crate::glass::is_on(app);
  let builder = builder.initialization_script(crate::glass::page_script(is_glass));
  #[cfg(windows)]
  let builder = if is_glass { builder.transparent(true) } else { builder };

  builder.build()?;
  Ok(())
}

/// Answers the webview's permission requests, which would otherwise show a
/// prompt naming "http://tauri.localhost". What the app uses is allowed: it
/// asks in its own words first (src/utils/desktop/permissions.ts), or the
/// user has just picked the folder or pressed the button. The rest is refused.
#[cfg(desktop)]
fn answer(kind: tauri::webview::PermissionKind) -> tauri::webview::PermissionResponse {
  use tauri::webview::{PermissionKind, PermissionResponse};
  match kind {
    PermissionKind::LocalFonts
    | PermissionKind::FileSystemAccess
    | PermissionKind::ClipboardRead
    | PermissionKind::AutomaticDownloads
    | PermissionKind::Autoplay => PermissionResponse::Allow,
    _ => PermissionResponse::Deny,
  }
}
