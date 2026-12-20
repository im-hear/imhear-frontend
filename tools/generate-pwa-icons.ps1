# Deterministic install icon derivatives of the existing ImHear logo (Windows).
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$projectRoot = Split-Path $PSScriptRoot -Parent
$source = [System.Drawing.Image]::FromFile((Join-Path $projectRoot 'public/assets/illustrations/imhear-logo-compact-3d.png'))
$output = Join-Path $projectRoot 'public/pwa'
[System.IO.Directory]::CreateDirectory($output) | Out-Null
try {
    foreach ($spec in @(@('icon-192.png',192,0.82), @('icon-512.png',512,0.82), @('icon-maskable-512.png',512,0.68), @('apple-touch-icon.png',180,0.82))) {
        $size = [int]$spec[1]
        $bitmap = [System.Drawing.Bitmap]::new($size, $size)
        $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
        try {
            $graphics.Clear([System.Drawing.Color]::White)
            $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
            $scale = ($size * [double]$spec[2]) / [Math]::Max($source.Width, $source.Height)
            $width = [int]($source.Width * $scale)
            $height = [int]($source.Height * $scale)
            $graphics.DrawImage($source, [int](($size-$width)/2), [int](($size-$height)/2), $width, $height)
            $bitmap.Save((Join-Path $output $spec[0]), [System.Drawing.Imaging.ImageFormat]::Png)
        } finally { $graphics.Dispose(); $bitmap.Dispose() }
    }
} finally { $source.Dispose() }
