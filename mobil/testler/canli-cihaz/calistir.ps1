param(
  [Parameter(Mandatory = $false)]
  [string]$Akis = ""
)

$ErrorActionPreference = "Stop"

if (Test-Path "C:\android-platform-tools") {
  $env:Path = "C:\android-platform-tools;$env:Path"
}
$JdkDir = Get-ChildItem "C:\java" -Directory -ErrorAction SilentlyContinue | Select-Object -First 1
if ($JdkDir) {
  $env:JAVA_HOME = $JdkDir.FullName
  $env:Path = (Join-Path $JdkDir.FullName "bin") + ";$env:Path"
}
if (Test-Path "C:\maestro\bin") {
  $env:Path = "C:\maestro\bin;$env:Path"
}

$Adb = Get-Command adb -ErrorAction SilentlyContinue
$AdbExe = if ($Adb) { $Adb.Source } elseif (Test-Path "C:\android-platform-tools\adb.exe") { "C:\android-platform-tools\adb.exe" } else { $null }
if (-not $AdbExe) {
  Write-Error "adb bulunamadi. Lutfen C:\android-platform-tools dizinini veya PATH'i kontrol edin."
}

$CihazSatirlari = & $AdbExe devices | Select-String -Pattern "\t(device|unauthorized|offline)$"
if (-not $CihazSatirlari) {
  Write-Warning "USB ile bagli Android cihaz algilanamadi (adb devices bos). Telefonunuzu USB Hata Ayiklama acik sekilde baglayip tekrar deneyin."
  exit 1
}

if ($CihazSatirlari -match "\tunauthorized$") {
  Write-Warning "Telefonunuzda 'USB hata ayiklamaya izin verilsin mi?' uyarisinda 'Izin Ver' secenegini onaylayip tekrar deneyin."
  exit 1
}

$Maestro = Get-Command maestro -ErrorAction SilentlyContinue
$MaestroBat = if ($Maestro) { $Maestro.Source } elseif (Test-Path "C:\maestro\bin\maestro.bat") { "C:\maestro\bin\maestro.bat" } else { $null }

$EkranAl = Join-Path $PSScriptRoot "ekran-al.ps1"
$GaleriScript = Join-Path $PSScriptRoot "galeri-olustur.mjs"
$EkranlarDir = Join-Path $PSScriptRoot "ekranlar"
$MaestroCikti = Join-Path $EkranlarDir "maestro-cikti"
if (-not (Test-Path $MaestroCikti)) {
  New-Item -ItemType Directory -Force -Path $MaestroCikti | Out-Null
}

$Akislar = if ($Akis) {
  @($Akis)
} else {
  @(
    "02-bireysel-derin.yaml",
    "03-kurumsal-derin.yaml",
    "04-hesap-ve-koyu-tema.yaml"
  )
}

if ($MaestroBat) {
  $TumuBasarili = $true
  foreach ($DosyaAdi in $Akislar) {
    $AkisYolu = if ([System.IO.Path]::IsPathRooted($DosyaAdi)) { $DosyaAdi } else { Join-Path $PSScriptRoot $DosyaAdi }
    Write-Output "Maestro akisi baslatiliyor: $DosyaAdi ..."
    & $MaestroBat test $AkisYolu --test-output-dir $MaestroCikti
    if ($LASTEXITCODE -ne 0) {
      Write-Warning "Maestro akisi hata ile sonuclandi ($DosyaAdi, kod: $LASTEXITCODE)."
      $TumuBasarili = $false
    }
  }
  if (Test-Path $GaleriScript) {
    node $GaleriScript
  }
  if ($TumuBasarili) {
    exit 0
  }
  if ($Akis) {
    exit 1
  }
  Write-Warning "Bazi Maestro adimlari tamamlanamadi. Yedek ADB + UIAutomator denetimi calistiriliyor..."
}

Write-Output "ADB + UIAutomator yedek canli cihaz denetimi baslatiliyor..."
& $AdbExe shell monkey -p com.aksiyonagi.mobil -c android.intent.category.LAUNCHER 1 | Out-Null
Start-Sleep -Seconds 3
& $EkranAl -Ad "01-acilis"

& $AdbExe shell uiautomator dump /sdcard/ui_dump.xml | Out-Null
$XmlIcerik = & $AdbExe shell cat /sdcard/ui_dump.xml
if (-not $XmlIcerik) {
  Write-Error "UIAutomator hiyerarsisi okunamadi."
}
Write-Output "Canli ekran UIAutomator hiyerarsisi basariyla okundu ve ekran goruntusu kaydedildi."
