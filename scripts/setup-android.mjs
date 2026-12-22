/*
 * Run after `tauri android init`. The Android project is generated and not
 * committed, so our own Kotlin files are copied into it. MainActivity.kt
 * replaces the generated one.
 */
import { copyFileSync, existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const tauriDir = join(dirname(fileURLToPath(import.meta.url)), "..", "src-tauri");
const sourceDir = join(tauriDir, "android");
const packageName = readFileSync(join(sourceDir, "MainActivity.kt"), "utf8").match(/^package (\S+)/m)[1];
const targetDir = join(
  tauriDir,
  "gen/android/app/src/main/java",
  ...packageName.split(".")
);

if (!existsSync(join(targetDir, "MainActivity.kt"))) {
  console.error(
    `No generated Android project for ${packageName}. Run "yarn tauri android init" first.\n` +
      "If the app identifier changed, change the package line of the files in src-tauri/android too."
  );
  process.exit(1);
}
for (const file of readdirSync(sourceDir).filter((name) => name.endsWith(".kt"))) {
  copyFileSync(join(sourceDir, file), join(targetDir, file));
  console.log(`Copied ${file} into the Android project.`);
}
