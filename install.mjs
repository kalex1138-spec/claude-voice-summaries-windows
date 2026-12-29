#!/usr/bin/env node
// Installs spoken turn summaries for Claude Code on Windows.
// Copies the scripts to ~/.claude/voice, sets the mode to auto, and adds the Stop hook to
// ~/.claude/settings.json (backing it up first, leaving your other hooks alone).
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const win = process.platform === "win32";
if (process.platform !== "win32") { console.error("This is the Windows version. Grab the repo for your OS instead."); process.exit(1); }

const claudeDir = path.join(os.homedir(), ".claude");
const dest = path.join(claudeDir, "voice");
fs.mkdirSync(dest, { recursive: true });

const copy = (from, to, mode) => { fs.copyFileSync(path.join(here, from), path.join(dest, to)); if (mode) fs.chmodSync(path.join(dest, to), mode); };
copy("voice/speak-hook.mjs", "speak-hook.mjs");
copy("voice/voice.ps1", "voice.ps1"); copy("voice/say.ps1", "say.ps1");
if (!fs.existsSync(path.join(dest, "config.json"))) copy("voice/config.json", "config.json");
if (!fs.existsSync(path.join(dest, "mode"))) fs.writeFileSync(path.join(dest, "mode"), "auto\n");

const settingsPath = path.join(claudeDir, "settings.json");
let settings = {};
if (fs.existsSync(settingsPath)) {
  settings = JSON.parse(fs.readFileSync(settingsPath, "utf8"));
  fs.copyFileSync(settingsPath, settingsPath + ".bak-voice");
}
const hookScript = path.join(dest, "speak-hook.mjs").replace(/\\/g, "/");
const command = `"${process.execPath.replace(/\\/g, "/")}" "${hookScript}"`;
settings.hooks ??= {};
settings.hooks.Stop ??= [];
const already = JSON.stringify(settings.hooks.Stop).includes("speak-hook.mjs");
if (!already) settings.hooks.Stop.push({ hooks: [{ type: "command", command, timeout: 5 }] });
const tmp = settingsPath + ".tmp";
fs.writeFileSync(tmp, JSON.stringify(settings, null, 2) + "\n");
fs.renameSync(tmp, settingsPath);

console.log(`Voice scripts installed in ${dest}`);
console.log(already ? "Stop hook was already in settings.json; left it as is." : `Added the Stop hook to ${settingsPath} (backup: settings.json.bak-voice).`);
console.log(win
  ? `Test it:  powershell -ExecutionPolicy Bypass -File "${path.join(dest, "voice.ps1")}" test`
  : `Test it:  ~/.claude/voice/voice test`);
