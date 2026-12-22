/*
 * Run after `tauri android init`. The Android project is generated and not
 * committed, so our own MainActivity is copied over the generated one.
 */
import { copyFileSync, existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const tauriDir = join(dirname(fileURLToPath(import.meta.url)), "..", "src-tauri");
const source = join(tauriDir, "android", "MainActivity.kt");
const packageName = readFileSync(source, "utf8").match(/^package (\S+)/m)[1];
const target = join(
  tauriDir,
  "gen/android/app/src/main/java",
  ...packageName.split("."),
  "MainActivity.kt"
);

if (!existsSync(target)) {
  console.error(
    `No generated Android project for ${packageName}. Run "yarn tauri android init" first.\n` +
      "If the app identifier changed, change the package line in src-tauri/android/MainActivity.kt too."
  );
  process.exit(1);
}
copyFileSync(source, target);
console.log("Copied MainActivity.kt into the Android project.");
