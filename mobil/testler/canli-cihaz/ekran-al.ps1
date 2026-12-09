param(
  [Parameter(Mandatory = $false)]
  [string]$Ad = "ekran"
)

$ErrorActionPreference = "Stop"
$Klasor = Join-Path $PSScriptRoot "ekranlar"
if (-not (Test-Path $Klasor)) {
  New-Item -ItemType Directory -Force -Path $Klasor | Out-Null
}

$Adb = Get-Command adb -ErrorAction SilentlyContinue
$AdbExe = if ($Adb) { $Adb.Source } elseif (Test-Path "C:\android-platform-tools\adb.exe") { "C:\android-platform-tools\adb.exe" } else { $null }
if (-not $AdbExe) {
  Write-Error "adb bulunamadi. Lutfen C:\android-platform-tools dizinini veya PATH'i kontrol edin."
}

$Hedef = Join-Path $Klasor "$Ad.png"
$Akis = [System.Diagnostics.ProcessStartInfo]::new()
$Akis.FileName = $AdbExe
$Akis.Arguments = "exec-out screencap -p"
$Akis.RedirectStandardOutput = $true
$Akis.RedirectStandardError = $true
$Akis.UseShellExecute = $false
$Akis.CreateNoWindow = $true

$Islem = [System.Diagnostics.Process]::Start($Akis)
$Fs = [System.IO.File]::Create($Hedef)
$Islem.StandardOutput.BaseStream.CopyTo($Fs)
$Fs.Close()
$Hata = $Islem.StandardError.ReadToEnd()
$Islem.WaitForExit()

if ($Islem.ExitCode -ne 0) {
  Remove-Item $Hedef -Force -ErrorAction SilentlyContinue
  Write-Error "Ekran goruntusu alinamadi: $Hata"
}

Write-Output "Kaydedildi: $Hedef"
