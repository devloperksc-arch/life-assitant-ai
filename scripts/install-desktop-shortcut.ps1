# Creates a "TADASHI LifeOS" Desktop shortcut on Windows that launches TADASHI with zero terminal windows.
$ErrorActionPreference = 'Stop'

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$rootDir = Split-Path -Parent $scriptDir
$vbsPath = Join-Path $scriptDir 'launch-tadashi-pc.vbs'

if (-not (Test-Path $vbsPath)) {
  throw "Launcher script not found: $vbsPath"
}

$desktopDir = [Environment]::GetFolderPath('Desktop')
$shortcutPath = Join-Path $desktopDir 'TADASHI LifeOS.lnk'

$wsh = New-Object -ComObject WScript.Shell
$shortcut = $wsh.CreateShortcut($shortcutPath)
$shortcut.TargetPath = "$env:SystemRoot\System32\wscript.exe"
$shortcut.Arguments = "`"$vbsPath`""
$shortcut.WorkingDirectory = $rootDir
$shortcut.Description = 'Launch TADASHI LifeOS Desktop App'

# Use Edge/Chrome icon if present so shortcut looks clean on Desktop
$edgePath = "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe"
if (-not (Test-Path $edgePath)) { $edgePath = "${env:ProgramFiles}\Microsoft\Edge\Application\msedge.exe" }
if (Test-Path $edgePath) {
  $shortcut.IconLocation = "$edgePath,0"
}

$shortcut.Save()
Write-Host "Created Desktop shortcut: $shortcutPath"
