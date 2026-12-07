# Sign 词灵图鉴.exe with an Authenticode code-signing certificate.
#
# Why: Microsoft Defender SmartScreen only stays quiet for binaries signed by a
# certificate that Windows already trusts AND that has reputation (OV) or is EV.
# A self-signed certificate does NOT help - it still shows "Unknown publisher".
#
# Usage (PFX file):
#   .\tools\sign-exe.ps1 -Pfx C:\path\codesign.pfx -Password secret -Exe .\词灵图鉴.exe
# Usage (certificate already installed in CurrentUser\My or LocalMachine\My):
#   .\tools\sign-exe.ps1 -Thumbprint ABC123... -Exe .\词灵图鉴.exe
# Usage (EV token / HSM, certificate visible in the store or via a CSP):
#   .\tools\sign-exe.ps1 -Subject "CN=Your Company Name" -Exe .\词灵图鉴.exe
param(
  [string]$Exe = "$PSScriptRoot\..\词灵图鉴.exe",
  [string]$Pfx,
  [string]$Password,
  [string]$Thumbprint,
  [string]$Subject,
  [string]$Timestamp = "http://timestamp.digicert.com"
)

$ErrorActionPreference = "Stop"

$signtool = Get-ChildItem "C:\Program Files (x86)\Windows Kits\10\bin" -Filter signtool.exe -Recurse -ErrorAction SilentlyContinue |
  Where-Object { $_.FullName -like "*\x64\signtool.exe" } |
  Sort-Object FullName -Descending |
  Select-Object -First 1
if (-not $signtool) { throw "signtool.exe not found (install the Windows SDK signing tools)." }
Write-Host "signtool: $($signtool.FullName)"

if (-not (Test-Path $Exe)) { throw "exe not found: $Exe" }

$args = @("sign", "/fd", "SHA256", "/td", "SHA256", "/tr", $Timestamp, "/debug")

if ($Pfx) {
  if (-not (Test-Path $Pfx)) { throw "pfx not found: $Pfx" }
  $args += @("/f", $Pfx)
  if ($Password) { $args += @("/p", $Password) }
} elseif ($Thumbprint) {
  $args += @("/sha1", $Thumbprint)
} elseif ($Subject) {
  $args += @("/n", $Subject)
} else {
  throw "Pass -Pfx, -Thumbprint or -Subject."
}

$args += $Exe
& $signtool.FullName @args
if ($LASTEXITCODE -ne 0) { throw "signtool failed with exit code $LASTEXITCODE" }

Write-Host "`n--- verification ---"
$sig = Get-AuthenticodeSignature $Exe
$sig | Select-Object Status, StatusMessage | Format-List
if ($sig.SignerCertificate) {
  Write-Host "Signer : $($sig.SignerCertificate.Subject)"
  Write-Host "Issuer : $($sig.SignerCertificate.Issuer)"
  Write-Host "Valid  : $($sig.SignerCertificate.NotBefore) .. $($sig.SignerCertificate.NotAfter)"
}
if ($sig.Status -ne "Valid") { throw "signature is not valid: $($sig.Status)" }
Write-Host "`nSigned OK. Re-upload the exe (and refresh the release zip) so users get the signed build."
