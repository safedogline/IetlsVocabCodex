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

# Inside the card: a golden eye (almond lid, gold iris, dark pupil, glint, three lashes)
$eye = New-Object System.Drawing.Drawing2D.GraphicsPath
$eye.StartFigure()
$eye.AddLine([float]23.2, [float]32.3, [float]23.21, [float]32.31)
$eye.AddBezier([float]23.21, [float]32.31, [float]26.4, [float]27.6, [float]29.4, [float]26.1, [float]32, [float]26.1)
$eye.AddBezier([float]32, [float]26.1, [float]34.6, [float]26.1, [float]37.6, [float]27.6, [float]40.8, [float]32.3)
$eye.AddBezier([float]40.8, [float]32.3, [float]37.6, [float]37, [float]34.6, [float]38.5, [float]32, [float]38.5)
$eye.AddBezier([float]32, [float]38.5, [float]29.4, [float]38.5, [float]26.4, [float]37, [float]23.2, [float]32.3)
$eye.CloseFigure()
$eyeFill = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(150, 18, 18, 18))
$g.FillPath($eyeFill, $eye)
$eyePen = New-Object System.Drawing.Pen($gold, 1.7)
$eyePen.LineJoin = [System.Drawing.Drawing2D.LineJoin]::Round
$g.DrawPath($eyePen, $eye)

$iris = New-Object System.Drawing.Drawing2D.LinearGradientBrush(
  (New-Object System.Drawing.PointF(28.4, 28.4)), (New-Object System.Drawing.PointF(36.4, 36.4)),
  [System.Drawing.Color]::FromArgb(255, 255, 243, 207), [System.Drawing.Color]::FromArgb(255, 169, 122, 47))
$g.FillEllipse($iris, [float]28, [float]28.3, [float]8, [float]8)

$irisRing = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(140, 255, 242, 207), 0.6)
$g.DrawEllipse($irisRing, [float]28, [float]28.3, [float]8, [float]8)

$pupil = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 5, 7, 10))
$g.FillEllipse($pupil, [float]30.6, [float]30.3, [float]2.8, [float]4)

$glint = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(230, 255, 248, 226))
$g.FillEllipse($glint, [float]32.4, [float]29.9, [float]1.9, [float]1.9)

$lash = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(230, 226, 191, 125), 1.4)
$lash.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
$lash.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
$g.DrawLine($lash, [float]27.2, [float]26.4, [float]26.6, [float]24.8)
$g.DrawLine($lash, [float]32, [float]25.2, [float]32, [float]23.6)
$g.DrawLine($lash, [float]36.8, [float]26.4, [float]37.4, [float]24.8)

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