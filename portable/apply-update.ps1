param(
    [Parameter(Mandatory)][string]$Executable,
    [Parameter(Mandatory)][string]$Version
)

. (Join-Path $PSScriptRoot 'archive.ps1')
$release = Get-LocalizationRelease $Version
$archive = Join-Path ([IO.Path]::GetDirectoryName($Executable)) 'resources\app.asar'
$delta = Join-Path $PSScriptRoot "patches\$Version.json.gz"
$backups = Join-Path ([Environment]::GetFolderPath('LocalApplicationData')) 'Antigravity Localization\backups'
$parent = [IO.Path]::GetDirectoryName($PSScriptRoot)
$deadline = [DateTime]::UtcNow.AddHours(1)
$resultPath = Join-Path $parent 'last-result.txt'

function Get-StagedVersion {
    $product = [Diagnostics.FileVersionInfo]::GetVersionInfo($Executable)
    return '{0}.{1}.{2}' -f $product.FileMajorPart, $product.FileMinorPart, $product.FileBuildPart
}

function Use-StagedPatch([string]$ArchivePath, [string]$BackupPath) {
    if ((Get-ArchiveHash $delta) -cne $release.delta) { throw 'The staged update asset failed verification.' }
    Assert-AntigravityClosed
    $actual = Get-ArchiveHash $ArchivePath
    if ($actual -ceq $release.patched) { return }
    if ($actual -cne $release.original) { throw [IO.InvalidDataException]::new('The updated archive did not match the signed release.') }
    Invoke-LocalizationArchive $ArchivePath $Version $BackupPath -BeforeReplace ${function:Assert-AntigravityClosed} | Out-Null
}

$previousArchive = $null
$result = 'expired'
try {
    if ((Get-ArchiveHash $delta) -cne $release.delta) {
        throw [IO.InvalidDataException]::new('The staged update asset failed verification.')
    }
    while ([DateTime]::UtcNow -lt $deadline) {
        try {
            if ((Get-StagedVersion) -ceq $Version -and [IO.File]::Exists($archive) -and
                !(Get-Process -Name Antigravity -ErrorAction SilentlyContinue)) {
                $file = Get-Item -LiteralPath $archive
                $snapshot = "$($file.Length):$($file.LastWriteTimeUtc.Ticks)"
                if ($snapshot -eq $previousArchive) {
                    Use-StagedPatch $archive $backups
                    $result = 'applied'
                    break
                }
                $previousArchive = $snapshot
            } else {
                $previousArchive = $null
            }
        } catch [IO.InvalidDataException] {
            throw
        } catch {
            # The NSIS update or application can still hold files while closing.
            $previousArchive = $null
        }
        Start-Sleep -Seconds 3
    }
} catch {
    $result = 'failed'
} finally {
    [IO.File]::WriteAllText($resultPath, "$Version $result")
}
