#!/usr/bin/env node
// Stop hook: reads Claude's end-of-turn summary aloud (macOS `say`, or the built-in Windows voice via say.ps1).
// Speaks the wrap_up recap + question when there is one, else the final message (trimmed).
// Mode in ~/.claude/voice/mode: auto (speak now), open (hold for the in-app bar), off. Settings: ~/.claude/voice/config.json
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";

const DIR = path.join(os.homedir(), ".claude/voice");
const PIDFILE = path.join(DIR, "say.pid");
const cfg = { voice: "Samantha", rate: 195, maxChars: 700, quietStart: 23, quietEnd: 8 };
try { Object.assign(cfg, JSON.parse(fs.readFileSync(path.join(DIR, "config.json"), "utf8"))); } catch {}

function done() { process.exit(0); }
let mode = "auto";
try { mode = fs.readFileSync(path.join(DIR, "mode"), "utf8").trim() || "auto"; } catch {}

const h = new Date().getHours();
const quiet = cfg.quietStart != null && (cfg.quietStart > cfg.quietEnd ? (h >= cfg.quietStart || h < cfg.quietEnd) : (h >= cfg.quietStart && h < cfg.quietEnd));

let input = "";
process.stdin.on("data", (d) => (input += d));
process.stdin.on("end", () => {
  let hook;
  try { hook = JSON.parse(input); } catch { done(); }
  if (!hook?.transcript_path) done();
  let lines;
  try { lines = fs.readFileSync(hook.transcript_path, "utf8").trim().split("\n"); } catch { done(); }

  // Walk back to the last real user message; collect this turn's assistant output.
  const texts = [];
  let wrap = null;
  for (let i = lines.length - 1; i >= 0; i--) {
    let e; try { e = JSON.parse(lines[i]); } catch { continue; }
    if (e.isSidechain) continue;
    if (e.type === "user") {
      const c = e.message?.content;
      const isToolResult = Array.isArray(c) && c.some((b) => b.type === "tool_result");
      if (!isToolResult && !e.isMeta) break;
      continue;
    }
    if (e.type !== "assistant") continue;
    for (const b of [...(e.message?.content || [])].reverse()) {
      if (b.type === "text" && b.text?.trim()) texts.unshift(b.text);
      if (!wrap && b.type === "tool_use" && /wrap_up$/.test(b.name)) wrap = b.input;
    }
  }

  let speech = "";
  const finalText = texts.length ? texts[texts.length - 1] : "";
  if (wrap?.recap) {
    speech = wrap.recap + (wrap.ask ? " Question for you: " + wrap.ask : "");
  } else {
    speech = finalText;
  }
  speech = clean(speech);
  if (!speech) done();
  if (speech.length > cfg.maxChars) {
    const cut = speech.slice(0, cfg.maxChars);
    speech = cut.slice(0, Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("? ")) + 1 || cfg.maxChars) + " More on screen.";
  }

  // Always keep the latest summary per session so the in-app Play button can read it.
  const sid = hook.session_id || path.basename(hook.transcript_path, ".jsonl");
  fs.mkdirSync(path.join(DIR, "last"), { recursive: true });
  fs.mkdirSync(path.join(DIR, "pending"), { recursive: true });
  fs.writeFileSync(path.join(DIR, "last", sid + ".txt"), speech);
  if (mode === "open") { fs.writeFileSync(path.join(DIR, "pending", sid + ".txt"), speech); done(); }
  if (mode !== "auto" || quiet) done();

  // Stop anything still talking from a previous turn, then speak detached.
  try { process.kill(Number(fs.readFileSync(PIDFILE, "utf8")), "SIGTERM"); } catch {}
  const lastFile = path.join(DIR, "last", sid + ".txt");
  let p;
  if (process.platform === "win32") {
    p = spawn("powershell.exe", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-WindowStyle", "Hidden", "-File", path.join(DIR, "say.ps1"), lastFile], { detached: true, stdio: "ignore", windowsHide: true });
  } else if (process.platform === "darwin") {
    p = spawn("/usr/bin/say", ["-v", cfg.voice, "-r", String(cfg.rate), speech], { detached: true, stdio: "ignore" });
  } else {
    // Linux: espeak-ng (or espeak). Voice is a language/variant like "en-us", rate in words per minute.
    const bin = which("espeak-ng") || which("espeak");
    if (!bin) done();
    p = spawn(bin, ["-v", cfg.voice || "en-us", "-s", String(cfg.rate || 175), "-f", lastFile], { detached: true, stdio: "ignore" });
  }
  fs.writeFileSync(PIDFILE, String(p.pid));
  p.unref();
  done();
});

function which(name) {
  for (const d of (process.env.PATH || "").split(path.delimiter)) {
    const f = path.join(d, name);
    try { fs.accessSync(f, fs.constants.X_OK); return f; } catch {}
  }
  return null;
}

function clean(s) {
  return s
    .replace(/```[\s\S]*?```/g, " (code on screen) ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/https?:\/\/\S+/g, "a link")
    .replace(/^\s*[#>|-]+\s*/gm, "")
    .replace(/[*_~]+/g, "")
    .replace(/(\/[\w.-]+){2,}/g, (m) => path.posix.basename(m))
    .replace(/([A-Za-z]:)?(\\[\w.-]+){2,}/g, (m) => path.win32.basename(m))
    .replace(/\s+/g, " ")
    .trim();
}
