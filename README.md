# Spoken summaries for Claude Code (Windows)

When a Claude Code turn ends, your computer reads out the short recap and any question waiting
for you, so you can follow along without reading every output. It uses the built-in Windows voice (System.Speech, no download). No API keys,
no paid voice service.

A bar above the message box switches modes:

**Voice: ● Auto · On open · Off · ▶ Play last · ■ Stop**

| Mode | What happens |
| --- | --- |
| Auto | Reads each summary as soon as the turn ends. |
| On open | Holds the summary and reads it the next time that chat is on screen. |
| Off | Silent. **Play last** reads the chat's latest summary when you ask. |

**Stop** cuts off whatever is playing. Quiet hours (11pm to 8am by default) keep it silent overnight.

**Untested on a real Windows machine so far.** The scripts parse cleanly and the mod passes Claude Code's validator, but nobody has heard it play on Windows yet. Issues and fixes welcome.

## What it reads

In the Claude desktop app, each turn ends with a short "next step" recap and, sometimes, a question.
It reads that. Everywhere else it reads Claude's final message, with code blocks, links and file
paths stripped out and cut to about 700 characters ("More on screen" when cut).

## Requirements

Windows 10 or 11, Node 18+, and Windows PowerShell (built in). The mode bar needs a Claude Code build with plugin hook modules (mods). Without that,
the spoken summaries still work and you switch modes from the command line.

## Install

### Option A: let Claude Code do it

Paste this into Claude Code:

> Install https://github.com/kalex1138-spec/claude-voice-summaries-windows for me: clone it, read install.mjs and
> the scripts before running anything, run `node install.mjs`, then install the mode bar with
> `claude plugin marketplace add kalex1138-spec/claude-voice-summaries-windows` and
> `claude plugin install voice-mode@voice-summaries-windows`. Play the test line and tell me to run
> `/reload-plugins`.

### Option B: by hand

```powershell
git clone https://github.com/kalex1138-spec/claude-voice-summaries-windows
cd claude-voice-summaries-windows
node install.mjs
claude plugin marketplace add kalex1138-spec/claude-voice-summaries-windows
claude plugin install voice-mode@voice-summaries-windows
```

Then run `/reload-plugins` in an open Claude Code session, or start a new one. Test the voice:

```powershell
powershell -ExecutionPolicy Bypass -File "$env:USERPROFILE\.claude\voice\voice.ps1" test
```

`install.mjs` copies the scripts into your `.claude/voice` folder, sets the mode to Auto, and adds
one Stop hook to your Claude Code `settings.json`. It backs that file up first, as
`settings.json.bak-voice`, and leaves your other hooks alone. Running it twice doesn't add a second hook.

## Settings and controls

Run the helper with `voices` to list installed voices (for example `Microsoft Zira Desktop`), then set `voice` and `rate` (-10 to 10, default 1) in `%USERPROFILE%\.claude\voice\config.json`. Set `quietStart` to `null` to turn quiet hours off.

Command line, if you'd rather not use the bar:

```powershell
powershell -ExecutionPolicy Bypass -File "$env:USERPROFILE\.claude\voice\voice.ps1" auto   # or open, off, stop, test, voices
```

## How it works

- `voice/speak-hook.mjs` is a Claude Code **Stop hook**. When a turn ends, it reads the session
  transcript, pulls out the recap (or the final message), saves it, and speaks it if the mode is
  Auto.
- `voice/voice.ps1` is the helper that switches modes and plays or stops speech.
- `voice-mode/` is the mod that draws the bar. It calls the helper when you press a button. In On
  open mode, it plays the held summary the next time Claude Code draws that chat's bar.

## Known limits

- In Auto mode, background or scheduled Claude Code sessions speak too. Quiet hours cover overnight runs.
- On open plays when Claude Code draws that chat's bar. If your client also draws chats running in
  the background, it behaves like Auto.
- If `claude plugin` reports errors like `Unrecognized key: "types"`, your `claude` command is older
  than the app's. Update Claude Code (`claude update`) and try again.

## Uninstall

Delete the `.claude/voice` folder, remove the `speak-hook.mjs` entry from `hooks.Stop` in your Claude
Code `settings.json`, and run `claude plugin uninstall voice-mode@voice-summaries-windows`.

## License

MIT
