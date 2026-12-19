# ebuck readeer (Koodo Reader fork) on Tauri 2

This branch (`tauri-koodo-reader`) adds a [Tauri 2](https://tauri.app) shell next to the
existing Electron app, so the same React code can ship to Windows, macOS, Linux and Android.
Electron is untouched: `yarn dev` and `yarn release` still work as before.

## How it works

- `src-tauri/` holds the Tauri app (Rust). It loads the Vite build from `build/`.
- Inside Tauri the React app runs its **browser path** (the same one the web/Docker version
  uses), because `isElectron` is false there. Books and settings are kept in the web view's
  storage (IndexedDB), not in the Electron SQLite database.
- Electron-only features (local SQLite, OCR, system TTS voices, Discord status, multi-window
  tabs, tray, auto-launch) are not available yet. They come back one by one through Tauri
  plugins.

## Develop on your PC

### Web view only (fastest, works on any OS)

Needs: **Node.js 22.12+** and **Git**. The project pins **Yarn 1** in `package.json`; run
`corepack enable` once and Corepack fetches the right Yarn version automatically.

```bash
corepack enable
yarn install --ignore-scripts
yarn start
```

`--ignore-scripts` skips the Electron-only native rebuild, which needs Visual Studio.

Open http://127.0.0.1:3000 in Chrome or Edge. Changes reload instantly.

### Tauri desktop window

Also needs:

- **Rust**: https://rustup.rs
- **Windows**: Visual Studio Build Tools with "Desktop development with C++", and WebView2
  (already on Windows 10/11).
- **macOS**: Xcode Command Line Tools (`xcode-select --install`).
- **Linux (Debian/Ubuntu)**:
  `sudo apt install libwebkit2gtk-4.1-dev libgtk-3-dev librsvg2-dev libayatana-appindicator3-dev patchelf`

```bash
yarn tauri:dev     # opens a desktop window with hot reload
yarn tauri:build   # installers in src-tauri/target/release/bundle/
```

### Android (optional)

Also needs Android Studio (SDK + NDK), with `ANDROID_HOME` and `NDK_HOME` set, and:

```bash
rustup target add aarch64-linux-android
yarn tauri android init
yarn tauri:android:dev     # runs on a USB-connected phone or emulator
yarn tauri:android:build
```

If the phone can't reach the dev server, run `yarn tauri android dev --host`.

## Build in the cloud (GitHub Actions)

`.github/workflows/tauri-build.yml` builds the Windows installer (`.msi` + `.exe`) and an
Android APK. It only runs when started by hand:
**Actions → Tauri build → Run workflow**. Download the results from the run's **Artifacts**.

Without signing secrets it builds a **debug APK** (installs fine for personal use).
For a signed release APK, add these repository secrets:

| Secret | Value |
|---|---|
| `ANDROID_KEYSTORE_BASE64` | your keystore file, base64-encoded |
| `ANDROID_KEYSTORE_PASSWORD` | keystore password |
| `ANDROID_KEY_ALIAS` | key alias |
| `ANDROID_KEY_PASSWORD` | key password |

Create a keystore once (keep it safe, every update must use the same one):

```bash
keytool -genkey -v -keystore koodo.keystore -alias koodo -keyalg RSA -keysize 2048 -validity 10000
base64 -w0 koodo.keystore   # paste the output into ANDROID_KEYSTORE_BASE64
```

## Next steps

1. Mobile layout fixes (small screens, touch).
2. Add an `isTauri` check and move features over with plugins: dialog, fs, opener, store, os,
   deep-link, updater.
