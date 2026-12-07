Add-Type -AssemblyName System.Drawing

$dir = "C:\AI\100English\cards\icons"
$out = "C:\AI\100English\cards\preview\96-logo-sheet.png"
$W = 900
$H = 340
$bmp = New-Object System.Drawing.Bitmap($W, $H)
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
$g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality

$dark = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 11, 13, 17))
$light = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 244, 234, 214))
$g.FillRectangle($dark, 0, 0, $W, 170)
$g.FillRectangle($light, 0, 170, $W, 170)

$sizes = @(16, 24, 32, 48, 64, 128)
$x = 28
foreach ($s in $sizes) {
  $img = [System.Drawing.Image]::FromFile("$dir\mark-$s.png")
  $yDark = [int]((170 - $s) / 2)
  $yLight = [int](170 + (170 - $s) / 2)
  $g.DrawImage($img, $x, $yDark, $s, $s)
  $g.DrawImage($img, $x, $yLight, $s, $s)
  $x += $s + 18
  $img.Dispose()
}

$big = [System.Drawing.Image]::FromFile("$dir\mark-256.png")
$g.DrawImage($big, 620, 42, 256, 256)
$big.Dispose()

$font = New-Object System.Drawing.Font("Segoe UI", 11)
$dtext = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(200, 240, 215, 154))
$ltext = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(200, 60, 46, 20))
$g.DrawString("16 / 24 / 32 / 48 / 64 / 128 px", $font, $dtext, 28, 12)
$g.DrawString("same icon on paper", $font, $ltext, 28, 184)
$g.DrawString("256 px", $font, $dtext, 620, 14)

$g.Dispose()
$bmp.Save($out, [System.Drawing.Imaging.ImageFormat]::Png)
$bmp.Dispose()
Write-Output "logo sheet written"