[CmdletBinding()]
param(
    [Parameter(Mandatory)][string]$OutputPath,
    [Parameter(Mandatory)][string]$HeaderPath
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

$sizes = @(16, 24, 32, 48, 64, 128, 256)
$layers = foreach ($size in $sizes) {
    $canvas = [Drawing.Bitmap]::new($size, $size, [Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $graphics = [Drawing.Graphics]::FromImage($canvas)
    $graphics.SmoothingMode = [Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $graphics.ScaleTransform($size / 256.0, $size / 256.0)

    $frame = [Drawing.Drawing2D.GraphicsPath]::new()
    $frame.AddArc(10, 10, 88, 88, 180, 90)
    $frame.AddArc(158, 10, 88, 88, 270, 90)
    $frame.AddArc(158, 158, 88, 88, 0, 90)
    $frame.AddArc(10, 158, 88, 88, 90, 90)
    $frame.CloseFigure()
    $background = [Drawing.Drawing2D.LinearGradientBrush]::new(
        [Drawing.Rectangle]::new(0, 0, 256, 256),
        [Drawing.Color]::FromArgb(30, 27, 62),
        [Drawing.Color]::FromArgb(54, 37, 105),
        [Drawing.Drawing2D.LinearGradientMode]::ForwardDiagonal
    )
    $graphics.FillPath($background, $frame)

    $arch = [Drawing.Drawing2D.GraphicsPath]::new()
    $arch.AddBezier(57, 169, 87, 168, 90, 104, 124, 82)
    $arch.AddBezier(124, 82, 153, 63, 181, 85, 199, 136)
    $archColor = [Drawing.Drawing2D.LinearGradientBrush]::new(
        [Drawing.Rectangle]::new(43, 70, 170, 105),
        [Drawing.Color]::FromArgb(145, 227, 255),
        [Drawing.Color]::FromArgb(189, 146, 255),
        [Drawing.Drawing2D.LinearGradientMode]::Horizontal
    )
    $stroke = [Drawing.Pen]::new($archColor, 23)
    $stroke.StartCap = $stroke.EndCap = [Drawing.Drawing2D.LineCap]::Round
    $graphics.DrawPath($stroke, $arch)

    $accent = [Drawing.Pen]::new([Drawing.Color]::FromArgb(172, 157, 128, 247), 10)
    $accent.StartCap = $accent.EndCap = [Drawing.Drawing2D.LineCap]::Round
    $graphics.DrawLine($accent, 116, 190, 187, 165)

    $image = [IO.MemoryStream]::new()
    try {
        $canvas.Save($image, [Drawing.Imaging.ImageFormat]::Png)
        @{ Size = $size; Data = $image.ToArray() }
    } finally {
        $image.Dispose()
        $accent.Dispose()
        $stroke.Dispose()
        $archColor.Dispose()
        $arch.Dispose()
        $background.Dispose()
        $frame.Dispose()
        $graphics.Dispose()
        $canvas.Dispose()
    }
}

$header = $layers | Where-Object Size -eq 128
[IO.File]::WriteAllBytes($HeaderPath, [byte[]]$header.Data)
$file = [IO.File]::Open($OutputPath, [IO.FileMode]::CreateNew)
$writer = [IO.BinaryWriter]::new($file)
try {
    $writer.Write([uint16]0)
    $writer.Write([uint16]1)
    $writer.Write([uint16]$layers.Count)
    $offset = 6 + 16 * $layers.Count
    foreach ($layer in $layers) {
        $edge = [byte]($layer.Size % 256)
        $writer.Write($edge)
        $writer.Write($edge)
        $writer.Write([byte]0)
        $writer.Write([byte]0)
        $writer.Write([uint16]1)
        $writer.Write([uint16]32)
        $writer.Write([uint32]$layer.Data.Length)
        $writer.Write([uint32]$offset)
        $offset += $layer.Data.Length
    }
    foreach ($layer in $layers) {
        $writer.Write([byte[]]$layer.Data)
    }
} finally {
    $writer.Dispose()
}
