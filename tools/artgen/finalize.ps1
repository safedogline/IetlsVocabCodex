# 插画收尾流水线：转 webp -> 重建 manifest -> 打包 art.pack -> 内联资源 -> 构建 exe
$ErrorActionPreference = 'Stop'
$root = 'C:\AI\100English'
Set-Location $root
$py = 'C:\Users\Administrator\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\python\python.exe'

Write-Host "[1/6] convert png -> webp"
& $py tools\artgen\build-cardart.py

Write-Host "[2/6] rebuild art manifest"
node tools\build-art-manifest.js

Write-Host "[3/6] pack art"
node tools\pack-art.js

Write-Host "[4/6] embed assets"
node tools\embed-assets.js

Write-Host "[5/6] cargo build"
Push-Location float-rs
cargo build --release --offline
Pop-Location

Write-Host "[6/6] copy exe"
Copy-Item float-rs\target\release\float-card.exe .\词灵图鉴.exe -Force
Get-Item .\词灵图鉴.exe | Select-Object Name, Length, LastWriteTime
Write-Host "finalize done"
