# Download Vosk Chinese model (~42MB) to Meeting Scribe models folder
# Run: powershell -ExecutionPolicy Bypass -File .\download-model.ps1

$modelsDir = Join-Path $env:APPDATA "meeting-scribe\models"
$dest = Join-Path $modelsDir "vosk-model-small-cn-0.22.zip"
$minBytes = 38000000

New-Item -ItemType Directory -Force -Path $modelsDir | Out-Null

$urls = @(
  "https://hf-mirror.com/csukuangfj/vosk-models/resolve/main/vosk-model-small-cn-0.22.zip",
  "https://alphacephei.com/vosk/models/vosk-model-small-cn-0.22.zip",
  "https://huggingface.co/csukuangfj/vosk-models/resolve/main/vosk-model-small-cn-0.22.zip"
)

Write-Host "========================================"
Write-Host "Vosk model download"
Write-Host "Target: $dest"
Write-Host "========================================"

function Test-ModelFile {
  param([string]$Path)
  if (-not (Test-Path $Path)) { return $false }
  $len = (Get-Item $Path).Length
  if ($len -lt $minBytes) {
    Write-Host "  File too small: $([math]::Round($len/1MB,1)) MB"
    return $false
  }
  $header = Get-Content -Path $Path -Encoding Byte -TotalCount 2
  if ($header[0] -ne 80 -or $header[1] -ne 75) {
    Write-Host "  Not a valid zip file"
    return $false
  }
  return $true
}

function Download-WithCurl {
  param([string]$Url, [string]$OutFile)
  $curl = Get-Command curl.exe -ErrorAction SilentlyContinue
  if (-not $curl) { return $false }
  Write-Host "  Trying curl..."
  & curl.exe -L -k --connect-timeout 30 --retry 3 -o $OutFile $Url
  return ($LASTEXITCODE -eq 0)
}

function Download-WithWebRequest {
  param([string]$Url, [string]$OutFile)
  Write-Host "  Trying Invoke-WebRequest..."
  [System.Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
  [System.Net.ServicePointManager]::ServerCertificateValidationCallback = { $true }
  $ProgressPreference = "SilentlyContinue"
  Invoke-WebRequest -Uri $Url -OutFile $OutFile -UseBasicParsing -MaximumRedirection 10 -TimeoutSec 600
  return $true
}

if (Test-ModelFile $dest) {
  Write-Host "Model already exists: $([math]::Round((Get-Item $dest).Length/1MB, 1)) MB"
  exit 0
}

if (Test-Path $dest) { Remove-Item $dest -Force }

foreach ($url in $urls) {
  Write-Host ""
  Write-Host "URL: $url"
  $ok = $false

  try {
    if (Download-WithCurl -Url $url -OutFile $dest) {
      $ok = Test-ModelFile $dest
    }
  } catch {
    Write-Host "  curl error: $($_.Exception.Message)"
  }

  if (-not $ok) {
    try {
      if (Test-Path $dest) { Remove-Item $dest -Force }
      [void](Download-WithWebRequest -Url $url -OutFile $dest)
      $ok = Test-ModelFile $dest
    } catch {
      Write-Host "  download error: $($_.Exception.Message)"
      if (Test-Path $dest) { Remove-Item $dest -Force }
    }
  }

  if ($ok) {
    Write-Host ""
    Write-Host "SUCCESS: $([math]::Round((Get-Item $dest).Length/1MB, 1)) MB"
    Write-Host "Now restart Meeting Scribe app."
    exit 0
  }
}

Write-Host ""
Write-Host "All sources failed."
Write-Host "1. Fix Windows date/time in Settings"
Write-Host "2. Try another network (mobile hotspot)"
Write-Host "3. Download in browser, save as:"
Write-Host "   vosk-model-small-cn-0.22.zip"
Write-Host "   to folder: $modelsDir"
Write-Host "   URL: https://hf-mirror.com/csukuangfj/vosk-models/resolve/main/vosk-model-small-cn-0.22.zip"
exit 1
