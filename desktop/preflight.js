const path = require('node:path');
const { execFileSync } = require('node:child_process');

const inspectInstallation = `
$ErrorActionPreference = 'Stop'
$targets = $env:ANTIGRAVITY_TR_TARGETS | ConvertFrom-Json
foreach ($process in @(Get-Process -Name 'Antigravity' -ErrorAction SilentlyContinue)) {
    if (-not $process.Path -or $targets.executables -contains $process.Path) { exit 9 }
}
foreach ($archive in $targets.archives) {
    if (-not (Test-Path -LiteralPath $archive -PathType Leaf)) { continue }
    try {
        $stream = [System.IO.File]::Open($archive, 'Open', 'Read', 'None')
        $stream.Dispose()
    } catch {
        exit 10
    }
}
`;

function assertStopped(paths) {
  if (process.platform !== 'win32') throw new Error('Bu sürüm yalnızca Windows üzerinde doğrulandı.');
  const executables = [path.join(paths.desktop.appPath, 'Antigravity.exe')];
  const archives = [path.join(paths.desktop.appPath, 'resources', 'app.asar')];
  try {
    execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', inspectInstallation], {
      env: { ...process.env, ANTIGRAVITY_TR_TARGETS: JSON.stringify({ executables, archives }) },
      windowsHide: true, stdio: 'pipe'
    });
  } catch (error) {
    if (error.status === 9) throw new Error('Antigravity’yi sistem tepsisinden tamamen kapatın.');
    if (error.status === 10) throw new Error('Kurulu app.asar kilitli veya okunamıyor. Antigravity’yi kapatıp tekrar deneyin.');
    throw new Error('Çalışan uygulamalar denetlenemedi; hiçbir değişiklik yapılmadı.');
  }
}

module.exports = { assertStopped };
