# Building ebuck readeer with Tauri 2

ebuck readeer ships as a [Tauri 2](https://tauri.app) app, so the same React code runs on
Windows and Android, and can be built for macOS and Linux (not tested yet).

Koodo Reader itself is an Electron app. Its Electron files have been removed from this
repository.

## How it works

- `src-tauri/` holds the Tauri app (Rust). It loads the Vite build from `build/`.
- Inside Tauri the React app runs its **browser path** (the same one the web version
  uses), with books and settings kept in the web view's storage (IndexedDB).
- On Windows and Linux the page draws its own title bar. Web links open in the browser, and
  the web view's permission questions are asked by the app itself (`src-tauri/src/window.rs`).
- Frosted glass (`src-tauri/src/glass.rs`) is a Windows-only option in Settings → Appearance.
- Features that only Koodo's Electron app had (local SQLite, OCR, tray, auto-launch, several
  windows) are not available. See [docs/ROADMAP.md](./docs/ROADMAP.md).

## Develop on your PC

### Web view only (fastest, works on any OS)

Needs: **Node.js 22.12+** and **Git**. The project pins **Yarn 1** in `package.json`; run
`corepack enable` once and Corepack fetches the right Yarn version automatically.

```bash
corepack enable
yarn install
yarn start
```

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
yarn tauri:android:init
yarn tauri:android:dev     # runs on a USB-connected phone or emulator
yarn tauri:android:build
```

If the phone can't reach the dev server, run `yarn tauri android dev --host`.

## Build in the cloud (GitHub Actions)

`.github/workflows/tauri-build.yml` builds the Windows installer (`.exe`) and an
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

Create a keystore once. Keep it and its password safe and out of the repository: every update
must use the same one. `keytool` comes with Java. It asks for one password, which goes into both
password secrets; the alias here is `ebuck`.

```bash
keytool -genkeypair -v -keystore ebuck-release.jks -alias ebuck -keyalg RSA -keysize 2048 -validity 10000
```

Then copy it as text for `ANDROID_KEYSTORE_BASE64`. On Linux:

```bash
base64 -w0 ebuck-release.jks
```

In PowerShell, straight to the clipboard:

```powershell
[Convert]::ToBase64String([IO.File]::ReadAllBytes("$PWD\ebuck-release.jks")) | Set-Clipboard
```

The release app has another identifier than the debug app, so Android installs it beside it and
the library doesn't move along: make a backup in the old app and restore it in the new one.

## The Windows installer

Its artwork and texts are in `src-tauri/tauri.windows.conf.json` and `src-tauri/windows/`. After
a Tauri upgrade, compare `windows/English.nsh` with Tauri's own file: every name has to be there.

The installer isn't signed yet, so SmartScreen may warn about it.
