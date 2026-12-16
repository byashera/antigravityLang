[CmdletBinding()]
param(
    [Parameter(Mandatory)][string]$PackagePath,
    [Parameter(Mandatory)][string]$OutputPath
)

$ErrorActionPreference = 'Stop'

$expectedHash = 'e7c86eb750c65d77123a5fde2c3116840bf33287e82370bd63578023b4aa6e0c'
$package = (Get-Item -LiteralPath $PackagePath).FullName
if ((Get-FileHash -LiteralPath $package -Algorithm SHA256).Hash -ine $expectedHash) {
    throw 'The package does not match the published antigravityLang v1.1.1 ZIP.'
}

$compiler = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
if (-not (Test-Path -LiteralPath $compiler -PathType Leaf)) {
    throw 'The Windows .NET Framework C# compiler was not found.'
}
$source = Join-Path $PSScriptRoot 'Installer.cs'
$output = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($OutputPath)
if (Test-Path -LiteralPath $output) {
    throw 'The installer output already exists.'
}

$outputDirectory = Split-Path -Parent $output
[IO.Directory]::CreateDirectory($outputDirectory) | Out-Null
$icon = Join-Path ([IO.Path]::GetTempPath()) ("antigravityLang-" + [guid]::NewGuid().ToString('N') + ".ico")
$header = [IO.Path]::ChangeExtension($icon, '.png')
try {
    & (Join-Path $PSScriptRoot 'New-InstallerIcon.ps1') -OutputPath $icon -HeaderPath $header
    $window = Join-Path $PSScriptRoot 'InstallerWindow.cs'
    $manifest = Join-Path $PSScriptRoot 'Installer.manifest'
    $resources = @(
        "/resource:$package,package.zip"
        "/resource:$icon,branding.ico"
        "/resource:$header,branding.png"
    )
    & $compiler /nologo /warnaserror /optimize+ /target:winexe /platform:anycpu /reference:System.Drawing.dll /reference:System.Windows.Forms.dll "/out:$output" "/win32icon:$icon" "/win32manifest:$manifest" @resources $source $window
    if ($LASTEXITCODE -ne 0 -or -not (Test-Path -LiteralPath $output -PathType Leaf)) {
        throw 'Installer compilation failed.'
    }
} finally {
    if (Test-Path -LiteralPath $icon -PathType Leaf) { Remove-Item -LiteralPath $icon }
    if (Test-Path -LiteralPath $header -PathType Leaf) { Remove-Item -LiteralPath $header }
}

$assembly = [Reflection.Assembly]::Load([IO.File]::ReadAllBytes($output))
$embedded = $assembly.GetManifestResourceStream('package.zip')
if (-not $embedded) {
    throw 'The installer did not embed the package.'
}
try {
    if ((Get-FileHash -InputStream $embedded -Algorithm SHA256).Hash -ine $expectedHash) {
        throw 'The installer contains a different package.'
    }
} finally {
    $embedded.Dispose()
}

Get-Item -LiteralPath $output
