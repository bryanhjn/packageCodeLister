# NOTE: keep this script ASCII-only (PowerShell 5 reads it as ANSI/GBK).
Add-Type -AssemblyName System.Drawing
$a = "d:\softwares\CodeBuddy_prj\packageCodeLister\assets"
$icon = [System.Drawing.Bitmap]::FromFile((Join-Path $a "icon.png"))
Write-Host "Loaded icon.png: $($icon.Width)x$($icon.Height)"

# Splash subject: transparent square canvas, rounded app icon + app name text.
# Android 12+ shows this image centered in a fixed 240dp icon window,
# so the icon fills 2/3 of the canvas and the text is sized to look like the
# approved preview once the canvas is scaled to that window on device.
$W = 960
$H = 960
$bmp = New-Object System.Drawing.Bitmap $W, $H
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
$g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
$g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit
$g.Clear([System.Drawing.Color]::Transparent)

# Rounded app icon (same artwork as launcher icon, corners rounded)
$iconSize = 640
$ix = ($W - $iconSize) / 2
$iy = 35
$r = 133
$path = New-Object System.Drawing.Drawing2D.GraphicsPath
$path.AddArc($ix, $iy, $r * 2, $r * 2, 180, 90)
$path.AddArc($ix + $iconSize - $r * 2, $iy, $r * 2, $r * 2, 270, 90)
$path.AddArc($ix + $iconSize - $r * 2, $iy + $iconSize - $r * 2, $r * 2, $r * 2, 0, 90)
$path.AddArc($ix, $iy + $iconSize - $r * 2, $r * 2, $r * 2, 90, 90)
$path.CloseFigure()
$g.SetClip($path)
$g.DrawImage($icon, $ix, $iy, $iconSize, $iconSize)
$g.ResetClip()

# App name text built from unicode code points (avoid encoding issues)
$appName = -join @(0x53D6, 0x4EF6, 0x7801, 0x52A9, 0x624B | ForEach-Object { [char]$_ })
# regular weight; size chosen so on-device look matches the approved preview
# (93px on canvas * 0.75 on-device scale = 70px, same as approved preview)
$font = New-Object System.Drawing.Font("Microsoft YaHei", 93)
$brush = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255, 92, 67, 38))
$sf = New-Object System.Drawing.StringFormat
$sf.Alignment = [System.Drawing.StringAlignment]::Center
$rect = New-Object System.Drawing.RectangleF 0, 814, $W, 120
$g.DrawString($appName, $font, $brush, $rect, $sf)
$g.Dispose()
$bmp.Save((Join-Path $a "splash.png"), [System.Drawing.Imaging.ImageFormat]::Png)
Write-Host "Saved splash.png"

# Preview = Android 12+ on-device composition: full-screen brand bg
# (#F1D396) with the image centered in the 240dp icon window
# (720px at xxxhdpi, i.e. 0.75x of the 960px canvas).
$pv = New-Object System.Drawing.Bitmap 1080, 1920
$pg = [System.Drawing.Graphics]::FromImage($pv)
$pg.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$pg.Clear([System.Drawing.Color]::FromArgb(255, 241, 211, 150))
$pg.DrawImage($bmp, (1080 - 720) / 2, (1920 - 720) / 2, 720, 720)
$pg.Dispose()
$pv.Save((Join-Path $a "splash-preview.png"), [System.Drawing.Imaging.ImageFormat]::Png)
Write-Host "Saved splash-preview.png"

$icon.Dispose()
$bmp.Dispose()
$pv.Dispose()
Write-Host "--- DONE ---"
