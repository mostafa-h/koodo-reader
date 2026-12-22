mod glass;
mod window;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  tauri::Builder::default()
    // Native HTTP for Discover: OPDS catalogs rarely send CORS headers,
    // which the webview would otherwise enforce.
    .plugin(tauri_plugin_http::init())
    // Web and mail links open in the user's own browser.
    .plugin(tauri_plugin_opener::init())
    .invoke_handler(tauri::generate_handler![glass::set_glass, glass::tint_glass])
    .setup(|app| {
      if cfg!(debug_assertions) {
        app.handle().plugin(
          tauri_plugin_log::Builder::default()
            .level(log::LevelFilter::Info)
            .build(),
        )?;
      }
      window::create_main(app)?;
      Ok(())
    })
    .run(tauri::generate_context!())
    .expect("error while building tauri application");
}
