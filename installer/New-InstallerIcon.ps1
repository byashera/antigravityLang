[CmdletBinding()]
param([Parameter(Mandatory)][string]$OutputPath,[Parameter(Mandatory)][string]$HeaderPath)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$imagePath = Join-Path $PSScriptRoot 'branding.png'
$source = [Drawing.Bitmap]::new($imagePath)
try {
    $sizes = @(16,24,32,48,64,128,256)
    $layers = foreach ($size in $sizes) {
        $bitmap = [Drawing.Bitmap]::new($size,$size,[Drawing.Imaging.PixelFormat]::Format32bppArgb)
        $graphics = [Drawing.Graphics]::FromImage($bitmap)
        $memory = [IO.MemoryStream]::new()
        try {
            $graphics.InterpolationMode = [Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
            $graphics.DrawImage($source,0,0,$size,$size)
            $bitmap.Save($memory,[Drawing.Imaging.ImageFormat]::Png)
            [pscustomobject]@{Size=$size; Bytes=$memory.ToArray()}
        } finally {
            $memory.Dispose()
            $graphics.Dispose()
            $bitmap.Dispose()
        }
    }
    $writer = [IO.BinaryWriter]::new([IO.File]::Open($OutputPath,[IO.FileMode]::CreateNew))
    try {
        $writer.Write([uint16]0); $writer.Write([uint16]1); $writer.Write([uint16]$layers.Count)
        $offset = 6 + 16 * $layers.Count
        foreach($layer in $layers) {
            $side = [byte]($layer.Size % 256)
            $writer.Write($side); $writer.Write($side); $writer.Write([byte]0); $writer.Write([byte]0)
            $writer.Write([uint16]1); $writer.Write([uint16]32)
            $writer.Write([uint32]$layer.Bytes.Length); $writer.Write([uint32]$offset)
            $offset += $layer.Bytes.Length
        }
        foreach($layer in $layers){ $writer.Write([byte[]]$layer.Bytes) }
    } finally { $writer.Dispose() }
    Copy-Item -LiteralPath $imagePath -Destination $HeaderPath
} finally { $source.Dispose() }
