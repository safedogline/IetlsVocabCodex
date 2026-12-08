# Package 词灵图鉴.exe into a distributable zip.
# Output: release\wordcodex-<version>-win64.zip  (exe + 使用说明.txt + SHA256.txt)
param(
  [string]$Exe = "$PSScriptRoot\..\词灵图鉴.exe",
  [string]$Version = (Get-Date -Format "yyyy.MM.dd"),
  [string]$OutDir = "$PSScriptRoot\..\release"
)

$ErrorActionPreference = "Stop"
if (-not (Test-Path $Exe)) { throw "exe not found: $Exe" }

$name  = "词灵图鉴"
$zip   = Join-Path $OutDir ("wordcodex-$Version-win64.zip")
$stage = Join-Path $env:TEMP ("wc-stage-" + [guid]::NewGuid().ToString("N"))
New-Item -ItemType Directory -Force -Path $stage | Out-Null
New-Item -ItemType Directory -Force -Path $OutDir | Out-Null
Copy-Item $Exe (Join-Path $stage "$name.exe") -Force

$readme = @"
$name  ·  单文件版
========================================

一、运行
  双击 $name.exe 即可。不需要安装、不需要联网、不需要 cards 目录，
  卡面插画、图标、听力音频都打包在 exe 里，放桌面或 U 盘都能跑。

二、存档
  进度存在 %APPDATA%\IELTS-Float\，换设备请用设置里的「存档码」导入导出。

三、窗口
  拖顶栏移动，拖边框改大小，F11 / 双击顶栏最大化。设置里可调字号、皮肤、背景不透明度。

四、文件校验
  Get-FileHash ".\$name.exe" -Algorithm SHA256
  与同目录 SHA256.txt 里的一行对比即可。
"@

$readmePath = Join-Path $stage "使用说明.txt"
[System.IO.File]::WriteAllText($readmePath, $readme.Replace("`r`n", "`n").Replace("`n", "`r`n"), (New-Object System.Text.UTF8Encoding($true)))

$hash = (Get-FileHash (Join-Path $stage "$name.exe") -Algorithm SHA256).Hash.ToLower()
$hash | Set-Content (Join-Path $stage "SHA256.txt") -Encoding ascii

if (Test-Path $zip) { Remove-Item $zip -Force }
Compress-Archive -Path (Join-Path $stage '*') -DestinationPath $zip -CompressionLevel Optimal
Remove-Item $stage -Recurse -Force
"zip : $zip"
"sha : $hash"
