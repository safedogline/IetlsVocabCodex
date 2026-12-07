Add-Type -AssemblyName System.Drawing

$outDir = "C:\AI\100English\cards\icons"
$S = 256.0
$bmp = New-Object System.Drawing.Bitmap(256, 256, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
$g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
$g.Clear([System.Drawing.Color]::Transparent)
$g.ScaleTransform($S / 64.0, $S / 64.0)

function Add-RoundRect($path, [double]$x, [double]$y, [double]$w, [double]$h, [double]$r) {
  $d = $r * 2
  $path.AddArc([float]$x, [float]$y, [float]$d, [float]$d, 180, 90)
  $path.AddArc([float]($x + $w - $d), [float]$y, [float]$d, [float]$d, 270, 90)
  $path.AddArc([float]($x + $w - $d), [float]($y + $h - $d), [float]$d, [float]$d, 0, 90)
  $path.AddArc([float]$x, [float]($y + $h - $d), [float]$d, [float]$d, 90, 90)
  $path.CloseFigure()
}

$bg = New-Object System.Drawing.Drawing2D.GraphicsPath
Add-RoundRect $bg 0 0 64 64 15
$g.FillPath((New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 11, 13, 17))), $bg)

$ring = New-Object System.Drawing.Drawing2D.GraphicsPath
Add-RoundRect $ring 3 3 58 58 12.5
$g.DrawPath((New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(90, 220, 184, 116), 1.0)), $ring)

$gold = New-Object System.Drawing.Drawing2D.LinearGradientBrush(
  (New-Object System.Drawing.PointF(9.6, 8)), (New-Object System.Drawing.PointF(54.4, 56)),
  [System.Drawing.Color]::FromArgb(255, 251, 238, 196), [System.Drawing.Color]::FromArgb(255, 143, 106, 43))
$face = New-Object System.Drawing.Drawing2D.LinearGradientBrush(
  (New-Object System.Drawing.PointF(0, 11)), (New-Object System.Drawing.PointF(0, 53)),
  [System.Drawing.Color]::FromArgb(255, 20, 26, 37), [System.Drawing.Color]::FromArgb(255, 10, 13, 19))

$card = New-Object System.Drawing.Drawing2D.GraphicsPath
Add-RoundRect $card 13.5 8 37 48 4.2
$g.FillPath($gold, $card)

$inner = New-Object System.Drawing.Drawing2D.GraphicsPath
Add-RoundRect $inner 16.6 11.1 30.8 41.8 2.4
$g.FillPath($face, $inner)

$hair = New-Object System.Drawing.Drawing2D.GraphicsPath
Add-RoundRect $hair 19.4 13.9 25.2 36.2 1.8
$g.DrawPath((New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(160, 226, 191, 125), 0.9)), $hair)

$arch = New-Object System.Drawing.Drawing2D.GraphicsPath
$arch.AddArc(24.6, 24.4, 14.8, 14.8, 180, 180)
$arch.AddLine([float]24.6, [float]31.8, [float]24.6, [float]42.4)
$arch.AddLine([float]39.4, [float]42.4, [float]39.4, [float]31.8)
$g.DrawPath((New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(255, 226, 191, 125), 2.7)), $arch)

$sun = New-Object System.Drawing.Drawing2D.GraphicsPath
$sun.AddEllipse(27.9, 32.1, 8.2, 8.2)
$g.FillPath((New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 255, 244, 212))), $sun)

$g.DrawLine((New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(230, 226, 191, 125), 1.7)), [float]24.6, [float]43.9, [float]39.4, [float]43.9)

$diaBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 226, 191, 125))
foreach ($c in @(@(21.9, 16.4), @(42.1, 16.4), @(21.9, 47.5), @(42.1, 47.5))) {
  $state = $g.Save()
  $g.TranslateTransform([float]$c[0], [float]$c[1])
  $g.RotateTransform(45)
  $g.FillRectangle($diaBrush, -1.3, -1.3, 2.6, 2.6)
  $g.Restore($state)
  $g.ScaleTransform(1, 1)
  $g.ResetTransform()
  $g.ScaleTransform($S / 64.0, $S / 64.0)
}

$g.Dispose()

foreach ($size in @(16, 24, 32, 48, 64, 128, 256)) {
  $small = New-Object System.Drawing.Bitmap($size, $size, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $sg = [System.Drawing.Graphics]::FromImage($small)
  $sg.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $sg.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  $sg.Clear([System.Drawing.Color]::Transparent)
  $sg.DrawImage($bmp, 0, 0, $size, $size)
  $sg.Dispose()
  $small.Save("$outDir\mark-$size.png", [System.Drawing.Imaging.ImageFormat]::Png)
  $small.Dispose()
  Write-Output "mark-$size.png"
}
$bmp.Dispose()