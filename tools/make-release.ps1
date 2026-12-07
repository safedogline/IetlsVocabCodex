# Build a distributable zip for 词灵图鉴.exe.
# Output: release\wordcodex-<version>-win64.zip
#   - 词灵图鉴.exe
#   - 使用说明.txt   (how to avoid the SmartScreen prompt without a certificate)
#   - SHA256.txt
# ASCII-only script body: the Chinese readme text is written as UTF-8 with BOM
# by .NET so Notepad shows it correctly.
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

$sig = Get-AuthenticodeSignature $Exe
$signedLine = if ($sig.Status -eq "Valid") { "已签名：$($sig.SignerCertificate.Subject)" } else { "未签名（见下面第 2 条，用「先解除锁定再解压」的办法绕过提示）" }

$readme = @"
$name  ·  单文件版使用说明
========================================

一、怎么运行
  1. 双击 $name.exe 即可，不需要安装、不需要联网、不需要 cards 目录。
  2. 卡面插画、图标、听力音频全部打包在 exe 里，放在桌面或 U 盘都能跑。
  3. 数据存在 %APPDATA%\IELTS-Float\ 下（window.txt 记窗口位置，float.log 是日志）。

二、如果 Windows 提示「Windows 已保护你的电脑」（SmartScreen）
  这是因为 exe 没有购买代码签名证书，不是病毒。两种处理办法：

  【推荐】先解锁压缩包，再解压：
    1. 不要直接双击 zip 里的 exe。
    2. 右键这个 zip 文件 → 属性 → 勾选最下面的「解除锁定」→ 确定。
    3. 然后再解压、再运行 exe。这样解出来的文件不会带上「来自 Internet」的标记，
       系统就不会再弹 SmartScreen。

  【已经解压了】单独解锁 exe：
    右键 $name.exe → 属性 → 勾选「解除锁定」→ 确定。

  或者用命令行（在 exe 所在目录）：
    powershell -Command "Unblock-File '.\$name.exe'"

  点了提示框里的「更多信息」→「仍要运行」，也只是这一次放行，下次还会问。

三、本次构建的签名状态
  $signedLine

四、校验文件没被改动
  在 exe 所在目录打开 PowerShell：
    Get-FileHash '.\$name.exe' -Algorithm SHA256
  和同目录 SHA256.txt 里的一行对比即可。

五、开发方注意（不是给普通用户看的）
  想彻底去掉 SmartScreen 提示，只有买代码签名证书这一条路：
    · OV 证书（约 200–400 美元/年）：签名后仍有提示，等下载量攒够信誉才逐渐消失。
    · EV 证书（约 300–600 美元/年，硬件令牌/云 HSM）：签名即立刻被信任，提示消失。
    · Azure Trusted Signing（微软云签名，约 10 美元/月，需 3 年企业历史）也是 EV 级。
    · 开源项目可用 SignPath.io 的免费开源签名。
  拿到证书后用 tools\sign-exe.ps1 签名，再重新打包。
"@

$readmePath = Join-Path $stage "使用说明.txt"
[System.IO.File]::WriteAllText($readmePath, $readme.Replace("`r`n", "`n").Replace("`n", "`r`n"), (New-Object System.Text.UTF8Encoding($true)))

$hash = (Get-FileHash (Join-Path $stage "$name.exe") -Algorithm SHA256).Hash.ToLower()
$shaPath = Join-Path $stage "SHA256.txt"
[System.IO.File]::WriteAllText($shaPath, "$hash  $name.exe`r`n", (New-Object System.Text.UTF8Encoding($true)))

if (Test-Path $zip) { Remove-Item $zip -Force }
Add-Type -AssemblyName System.IO.Compression.FileSystem
[System.IO.Compression.ZipFile]::CreateFromDirectory($stage, $zip, [System.IO.Compression.CompressionLevel]::Optimal, $false)
Remove-Item $stage -Recurse -Force

$zipHash = (Get-FileHash $zip -Algorithm SHA256).Hash.ToLower()
$zipInfo = Get-Item $zip
Write-Host ""
Write-Host "built : $($zipInfo.FullName)"
Write-Host "size  : $([math]::Round($zipInfo.Length / 1MB, 2)) MB"
Write-Host "sha256: $zipHash"
Write-Host "exe   : $hash"
Write-Host "signed: $($sig.Status)"
