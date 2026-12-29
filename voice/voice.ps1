# voice.ps1 auto | open | off | mode | play <sid> | play-pending <sid> | stop | test | voices
param([string]$Cmd = 'mode', [string]$Arg = '')
$D = Join-Path $env:USERPROFILE '.claude\voice'
New-Item -ItemType Directory -Force -Path (Join-Path $D 'last'), (Join-Path $D 'pending') | Out-Null
$pidFile = Join-Path $D 'say.pid'
function Stop-Speech { if (Test-Path $pidFile) { try { Stop-Process -Id ([int](Get-Content $pidFile)) -Force -ErrorAction Stop } catch {} } }
function Speak([string]$f) {
  Stop-Speech
  $p = Start-Process powershell.exe -WindowStyle Hidden -PassThru -ArgumentList @('-NoProfile','-ExecutionPolicy','Bypass','-File',"`"$(Join-Path $D 'say.ps1')`"","`"$f`"")
  Set-Content -Path $pidFile -Value $p.Id
}
switch ($Cmd) {
  { $_ -in 'auto','on' } { Set-Content (Join-Path $D 'mode') 'auto'; 'auto' }
  'open' { Set-Content (Join-Path $D 'mode') 'open'; 'open' }
  'off'  { Set-Content (Join-Path $D 'mode') 'off'; Stop-Speech; Remove-Item (Join-Path $D 'pending\*') -ErrorAction SilentlyContinue; 'off' }
  'stop' { Stop-Speech; 'stopped' }
  'play' { $f = Join-Path $D "last\$Arg.txt"; if (Test-Path $f) { Remove-Item (Join-Path $D "pending\$Arg.txt") -ErrorAction SilentlyContinue; Speak $f; 'playing' } else { 'none' } }
  'play-pending' {
    $f = Join-Path $D "pending\$Arg.txt"
    for ($i = 0; $i -lt 20 -and -not (Test-Path $f); $i++) { Start-Sleep -Milliseconds 250 }
    if (Test-Path $f) { $t = Join-Path $D 'pending\.playing.txt'; Move-Item -Force $f $t; Speak $t; 'playing' } else { 'none' }
  }
  'test' { & (Join-Path $D 'say.ps1') 'Voice summaries are working.' }
  'voices' { Add-Type -AssemblyName System.Speech; (New-Object System.Speech.Synthesis.SpeechSynthesizer).GetInstalledVoices() | ForEach-Object { $_.VoiceInfo.Name } }
  default { $m = Join-Path $D 'mode'; if (Test-Path $m) { (Get-Content $m).Trim() } else { 'auto' } }
}
