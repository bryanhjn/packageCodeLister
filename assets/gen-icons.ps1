Add-Type -AssemblyName System.Drawing
$a = "d:\softwares\CodeBuddy_prj\packageCodeLister\assets"
$refJpg = Join-Path $a "reference.jpg"
$outSize = 1024

$src = [System.Drawing.Bitmap]::FromFile($refJpg)
$sw = $src.Width; $sh = $src.Height
Write-Host "Loaded reference.jpg: ${sw}x${sh}"

# Check if source has any alpha/transparency
$hasAlpha = $false
$alphaCount = 0
for ($y = 0; $y -lt $sh; $y += [int]($sh/20)) {
    for ($x = 0; $x -lt $sw; $x += [int]($sw/20)) {
        $p = $src.GetPixel($x, $y)
        if ($p.A -lt 255) { $alphaCount++ }
    }
}
Write-Host "Sampled alpha values: $alphaCount pixels with alpha < 255 (out of sampled)"

# Step 1: Generate gradient background
# Sample multiple points to get accurate gradient
$samples = @(
    @{X=[int]($sw/2); Y=[int]($sh/2)},
    @{X=20; Y=20}, @{X=$sw-20; Y=20},
    @{X=20; Y=$sh-20}, @{X=$sw-20; Y=$sh-20},
    @{X=[int]($sw/2); Y=20}, @{X=[int]($sw/2); Y=$sh-20}
)
$colors = @()
foreach ($s in $samples) {
    $c = $src.GetPixel($s.X, $s.Y)
    $colors += ,@($c.R, $c.G, $c.B)
    Write-Host "  Sample ($($s.X),$($s.Y)): RGB($($c.R),$($c.G),$($c.B))"
}

# Center = brightest, edges = warmest
$centerC = $src.GetPixel([int]($sw/2), [int]($sh/2))
$edgeColors = @(
    $src.GetPixel(20, 20),
    $src.GetPixel($sw-20, 20),
    $src.GetPixel(20, $sh-20),
    $src.GetPixel($sw-20, $sh-20)
)
$eR = [math]::Round(($edgeColors[0].R+$edgeColors[1].R+$edgeColors[2].R+$edgeColors[3].R)/4)
$eG = [math]::Round(($edgeColors[0].G+$edgeColors[1].G+$edgeColors[2].G+$edgeColors[3].G)/4)
$eB = [math]::Round(($edgeColors[0].B+$edgeColors[1].B+$edgeColors[2].B+$edgeColors[3].B)/4)
Write-Host "Center RGB($($centerC.R),$($centerC.G),$($centerC.B))"
Write-Host "Edge   RGB($eR,$eG,$eB)"

# Generate radial gradient background (fully opaque)
Write-Host "`nGenerating background gradient..."
$bg = New-Object System.Drawing.Bitmap $outSize, $outSize
$bgCx = $outSize / 2.0; $bgCy = $outSize / 2.0; $maxR = $outSize / 2.0
for ($y = 0; $y -lt $outSize; $y++) {
    for ($x = 0; $x -lt $outSize; $x++) {
        $dist = [math]::Sqrt([math]::Pow($x-$bgCx,2)+[math]::Pow($y-$bgCy,2))
        $t = [math]::Min($dist/$maxR, 1.0)
        $t = [math]::Pow($t, 0.7)
        $r = [int][math]::Round($centerC.R + ($eR-$centerC.R)*$t)
        $g = [int][math]::Round($centerC.G + ($eG-$centerC.G)*$t)
        $b = [int][math]::Round($centerC.B + ($eB-$centerC.B)*$t)
        $bg.SetPixel($x, $y, [System.Drawing.Color]::FromArgb(255, $r, $g, $b))
    }
}
$bgPath = Join-Path $a "android-icon-background.png"
$bg.Save($bgPath, [System.Drawing.Imaging.ImageFormat]::Png)
Write-Host "Saved background (all opaque: $($bg.GetPixel(0,0).A))"

# Step 2: Foreground = scaled reference.jpg placed over the SAME gradient
# This ensures NO transparency anywhere
Write-Host "`nGenerating foreground..."
$fg = New-Object System.Drawing.Bitmap $outSize, $outSize
$thr = 40
for ($y = 0; $y -lt $outSize; $y++) {
    for ($x = 0; $x -lt $outSize; $x++) {
        $sx = [int]($x * $sw / $outSize)
        $sy = [int]($y * $sh / $outSize)
        if ($sx -ge $sw) { $sx = $sw - 1 }
        if ($sy -ge $sh) { $sy = $sh - 1 }
        $srcPx = $src.GetPixel($sx, $sy)
        $bgPx = $bg.GetPixel($x, $y)
        # Determine if this pixel is part of the subject (boxes)
        $dist = [math]::Sqrt([math]::Pow($srcPx.R-$centerC.R,2)+[math]::Pow($srcPx.G-$centerC.G,2)+[math]::Pow($srcPx.B-$centerC.B,2))
        if ($dist -gt $thr -and ($srcPx.R -ne $bgPx.R -or $srcPx.G -ne $bgPx.G -or $srcPx.B -ne $bgPx.B)) {
            # It's a box/subject pixel - use source
            $fg.SetPixel($x, $y, [System.Drawing.Color]::FromArgb(255, $srcPx.R, $srcPx.G, $srcPx.B))
        } else {
            # It's background - use matching gradient
            $fg.SetPixel($x, $y, [System.Drawing.Color]::FromArgb(255, $bgPx.R, $bgPx.G, $bgPx.B))
        }
    }
}
$fgPath = Join-Path $a "android-icon-foreground.png"
$fg.Save($fgPath, [System.Drawing.Imaging.ImageFormat]::Png)
# Verify no transparency
$check = $fg.GetPixel(0, 0)
Write-Host "Saved foreground (corner alpha: $($check.A), RGB($($check.R),$($check.G),$($check.B)))"

# Step 3: Monochrome silhouette
Write-Host "`nGenerating monochrome..."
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
            $bgPx = $bg.GetPixel($x, $y)
            $mono.SetPixel($x, $y, [System.Drawing.Color]::FromArgb(255, $bgPx.R, $bgPx.G, $bgPx.B))
        }
    }
}
$monoPath = Join-Path $a "android-icon-monochrome.png"
$mono.Save($monoPath, [System.Drawing.Imaging.ImageFormat]::Png)
$mc = $mono.GetPixel(0, 0)
Write-Host "Saved monochrome (corner alpha: $($mc.A))"

# Step 4: icon.png = reference.jpg directly (legacy icon)
$src.Save((Join-Path $a "icon.png"), [System.Drawing.Imaging.ImageFormat]::Png)
Copy-Item (Join-Path $a "icon.png") (Join-Path $a "favicon.png") -Force
Copy-Item (Join-Path $a "icon.png") (Join-Path $a "splash-icon.png") -Force
Write-Host "Saved icon.png, favicon.png, splash-icon.png"

$bg.Dispose(); $fg.Dispose(); $mono.Dispose(); $src.Dispose()
Write-Host "`nCENTER_HEX=#$('{0:X2}{1:X2}{2:X2}' -f $centerC.R,$centerC.G,$centerC.B)"
Write-Host "EDGE_HEX=#$('{0:X2}{1:X2}{2:X2}' -f $eR,$eG,$eB)"
Write-Host "--- ALL DONE, NO TRANSPARENCY ANYWHERE ---"
