# Reads a text file aloud with the built-in Windows voice. Usage: say.ps1 <file>
param([string]$File)
$D = Join-Path $env:USERPROFILE '.claude\voice'
$cfg = @{ voice = ''; rate = 1 }
try { $j = Get-Content -Raw (Join-Path $D 'config.json') | ConvertFrom-Json; if ($j.voice) { $cfg.voice = $j.voice }; if ($null -ne $j.rate) { $cfg.rate = [int]$j.rate } } catch {}
Add-Type -AssemblyName System.Speech
$s = New-Object System.Speech.Synthesis.SpeechSynthesizer
if ($cfg.voice) { try { $s.SelectVoice($cfg.voice) } catch {} }
$s.Rate = [Math]::Max(-10, [Math]::Min(10, $cfg.rate))
$text = if ($File -and (Test-Path $File)) { Get-Content -Raw $File } else { $File }
$s.Speak($text)
