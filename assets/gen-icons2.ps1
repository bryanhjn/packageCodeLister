Add-Type -AssemblyName System.Drawing
$a = "d:\softwares\CodeBuddy_prj\packageCodeLister\assets"
$refJpg = Join-Path $a "reference.jpg"
$outSize = 1024

$src = [System.Drawing.Bitmap]::FromFile($refJpg)
$sw = $src.Width; $sh = $src.Height
Write-Host "Loaded reference.jpg: ${sw}x${sh}"

# Sample colors from reference
$centerC = $src.GetPixel([int]($sw/2), [int]($sh/2))
$edgeSamples = @(
    $src.GetPixel(20, 20), $src.GetPixel($sw-20, 20),
    $src.GetPixel(20, $sh-20), $src.GetPixel($sw-20, $sh-20)
)
$eR = [math]::Round(($edgeSamples[0].R+$edgeSamples[1].R+$edgeSamples[2].R+$edgeSamples[3].R)/4)
$eG = [math]::Round(($edgeSamples[0].G+$edgeSamples[1].G+$edgeSamples[2].G+$edgeSamples[3].G)/4)
$eB = [math]::Round(($edgeSamples[0].B+$edgeSamples[1].B+$edgeSamples[2].B+$edgeSamples[3].B)/4)
$cHex = "#{0:X2}{1:X2}{2:X2}" -f $centerC.R, $centerC.G, $centerC.B
$eHex = "#{0:X2}{1:X2}{2:X2}" -f $eR, $eG, $eB
Write-Host "Center: $cHex  Edge: $eHex"

# Use a shared function to generate the SAME gradient on both layers
# Using a lookup approach: generate gradient once, then use it for BOTH bg and fg
Write-Host "`nGenerating shared gradient lookup..."
$gradient = New-Object 'System.Drawing.Color[,]' $outSize, $outSize
$cx = $outSize / 2.0; $cy = $outSize / 2.0; $maxR = $outSize / 2.0
for ($y = 0; $y -lt $outSize; $y++) {
    for ($x = 0; $x -lt $outSize; $x++) {
        $dist = [math]::Sqrt([math]::Pow($x-$cx,2)+[math]::Pow($y-$cy,2))
        $t = [math]::Min($dist/$maxR, 1.0)
        $t = [math]::Pow($t, 0.7)
        $r = [int][math]::Round($centerC.R + ($eR-$centerC.R)*$t)
        $g = [int][math]::Round($centerC.G + ($eG-$centerC.G)*$t)
        $b = [int][math]::Round($centerC.B + ($eB-$centerC.B)*$t)
        $gradient[$x, $y] = [System.Drawing.Color]::FromArgb(255, $r, $g, $b)
    }
}

# Save background from the shared gradient
$bg = New-Object System.Drawing.Bitmap $outSize, $outSize
for ($y = 0; $y -lt $outSize; $y++) {
    for ($x = 0; $x -lt $outSize; $x++) {
        $bg.SetPixel($x, $y, $gradient[$x, $y])
    }
}
$bg.Save((Join-Path $a "android-icon-background.png"), [System.Drawing.Imaging.ImageFormat]::Png)
Write-Host "Saved background"

# Save foreground: shared gradient + subject pixels overlaid
$fg = New-Object System.Drawing.Bitmap $outSize, $outSize
$thr = 35
for ($y = 0; $y -lt $outSize; $y++) {
    for ($x = 0; $x -lt $outSize; $x++) {
        $sx = [int]($x * $sw / $outSize)
        $sy = [int]($y * $sh / $outSize)
        if ($sx -ge $sw) { $sx = $sw - 1 }
        if ($sy -ge $sh) { $sy = $sh - 1 }
        $srcPx = $src.GetPixel($sx, $sy)
        $dist = [math]::Sqrt([math]::Pow($srcPx.R-$centerC.R,2)+[math]::Pow($srcPx.G-$centerC.G,2)+[math]::Pow($srcPx.B-$centerC.B,2))
        if ($dist -gt $thr) {
            # Subject pixel (box) - draw source pixel
            $fg.SetPixel($x, $y, [System.Drawing.Color]::FromArgb(255, $srcPx.R, $srcPx.G, $srcPx.B))
        } else {
            # Background pixel - use EXACT same gradient
            $fg.SetPixel($x, $y, $gradient[$x, $y])
        }
    }
}
$fg.Save((Join-Path $a "android-icon-foreground.png"), [System.Drawing.Imaging.ImageFormat]::Png)
Write-Host "Saved foreground"

# Verify corner pixels match between bg and fg (both should be gradient)
$bgCorner = $bg.GetPixel(0, 0)
$fgCorner = $fg.GetPixel(0, 0)
Write-Host "BG corner: RGB($($bgCorner.R),$($bgCorner.G),$($bgCorner.B))"
Write-Host "FG corner: RGB($($fgCorner.R),$($fgCorner.G),$($fgCorner.B))"
Write-Host "Match: $($bgCorner.R -eq $fgCorner.R -and $bgCorner.G -eq $fgCorner.G -and $bgCorner.B -eq $fgCorner.B)"

# Save monochrome
$mono = New-Object System.Drawing.Bitmap $outSize, $outSize
$dark = [System.Drawing.Color]::FromArgb(28, 30, 38)
for ($y = 0; $y -lt $outSize; $y++) {
    for ($x = 0; $x -lt $outSize; $x++) {
        $sx = [int]($x * $sw / $outSize)
        $sy = [int]($y * $sh / $outSize)
        if ($sx -ge $sw) { $sx = $sw - 1 }
        if ($sy -ge $sh) { $sy = $sh - 1 }
        $srcPx = $src.GetPixel($sx, $sy)
        $dist = [math]::Sqrt([math]::Pow($srcPx.R-$centerC.R,2)+[math]::Pow($srcPx.G-$centerC.G,2)+[math]::Pow($srcPx.B-$centerC.B,2))
        if ($dist -gt $thr) {
            $mono.SetPixel($x, $y, [System.Drawing.Color]::FromArgb(255, $dark.R, $dark.G, $dark.B))
        } else {
            $mono.SetPixel($x, $y, $gradient[$x, $y])
        }
    }
}
$mono.Save((Join-Path $a "android-icon-monochrome.png"), [System.Drawing.Imaging.ImageFormat]::Png)
Write-Host "Saved monochrome"

# Save icon files
$src.Save((Join-Path $a "icon.png"), [System.Drawing.Imaging.ImageFormat]::Png)
Copy-Item (Join-Path $a "icon.png") (Join-Path $a "favicon.png") -Force
Copy-Item (Join-Path $a "icon.png") (Join-Path $a "splash-icon.png") -Force
Write-Host "Saved icon, favicon, splash"

$bg.Dispose(); $fg.Dispose(); $mono.Dispose(); $src.Dispose()
Write-Host "`nCENTER_HEX=$cHex"
Write-Host "EDGE_HEX=$eHex"
Write-Host "--- DONE ---"
