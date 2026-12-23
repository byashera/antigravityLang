$packedReader = Join-Path $PSScriptRoot 'packed-delta.ps1'
if ([IO.File]::Exists($packedReader)) { . $packedReader }
$ErrorActionPreference = 'Stop'

function Get-LocalizationRelease([string]$Version) {
    if ($Version -notmatch '^\d+\.\d+\.\d+$') { throw 'The application version is invalid.' }
    $manifestPath = Join-Path $PSScriptRoot "patches\$Version.json"
    if (-not [IO.File]::Exists($manifestPath)) {
        $available = (Get-ChildItem -LiteralPath (Join-Path $PSScriptRoot 'patches') -Filter '*.json').BaseName
        throw "Antigravity $Version is not supported. Supported versions: $($available -join ', ')."
    }
    return [IO.File]::ReadAllText($manifestPath) | ConvertFrom-Json
}

function Get-ArchiveHash([string]$File) {
    $stream = [IO.File]::OpenRead($File)
    try {
        $sha = [Security.Cryptography.SHA256]::Create()
        try { return [BitConverter]::ToString($sha.ComputeHash($stream)).Replace('-', '').ToLowerInvariant() }
        finally { $sha.Dispose() }
    } finally { $stream.Dispose() }
}

function Assert-AntigravityClosed {
    if (Get-Process -Name Antigravity -ErrorAction SilentlyContinue) {
        throw 'Antigravity is running. Quit it from the system tray and try again.'
    }
}

function Get-InstalledAntigravity {
    Assert-AntigravityClosed
    $root = Join-Path ([Environment]::GetFolderPath('LocalApplicationData')) 'Programs\Antigravity'
    $exe = Join-Path $root 'Antigravity.exe'
    $archive = Join-Path $root 'resources\app.asar'
    if (-not [IO.File]::Exists($exe) -or -not [IO.File]::Exists($archive)) {
        throw "Antigravity Desktop was not found at $root."
    }
    $info = [Diagnostics.FileVersionInfo]::GetVersionInfo($exe)
    return @{
        Archive = $archive
        Executable = $exe
        Version = '{0}.{1}.{2}' -f $info.FileMajorPart, $info.FileMinorPart, $info.FileBuildPart
        BackupRoot = Join-Path ([Environment]::GetFolderPath('LocalApplicationData')) 'Antigravity Localization\backups'
        LegacyBackupRoot = Join-Path ([Environment]::GetFolderPath('LocalApplicationData')) 'Antigravity Turkce\backups'
        LanguageFile = Join-Path ([Environment]::GetFolderPath('ApplicationData')) 'Antigravity\interface-language.txt'
    }
}

function Test-PreviousLocalization([string]$Archive, [string]$Version) {
    try {
        $reader = [IO.BinaryReader]::new([IO.File]::OpenRead($Archive))
        try {
            if ($reader.ReadUInt32() -ne 4) { return $false }
            $headerSize = $reader.ReadUInt32()
            [void]$reader.ReadUInt32()
            $jsonSize = $reader.ReadUInt32()
            if ($headerSize -lt 8 -or $headerSize -gt 4MB -or $jsonSize -gt ($headerSize - 8)) { return $false }
            $header = [Text.Encoding]::UTF8.GetString($reader.ReadBytes($jsonSize)) | ConvertFrom-Json
            $package = $header.files.'package.json'
            $preload = $header.files.dist.files.'preload.js'
            if (!$package -or !$preload -or $package.unpacked -or $preload.unpacked -or
                $package.offset -notmatch '^\d+$' -or $preload.offset -notmatch '^\d+$' -or
                $package.size -le 0 -or $package.size -gt 1MB -or $preload.size -le 0 -or $preload.size -gt 8MB) { return $false }
            $base = 8 + [long]$headerSize
            $reader.BaseStream.Position = $base + [long]$package.offset
            $info = [Text.Encoding]::UTF8.GetString($reader.ReadBytes([int]$package.size)) | ConvertFrom-Json
            if ($info.version -cne $Version) { return $false }
            $reader.BaseStream.Position = $base + [long]$preload.offset
            $source = [Text.Encoding]::UTF8.GetString($reader.ReadBytes([int]$preload.size))
            return $source -cmatch '(?m)^// ANTIGRAVITY DESKTOP T\u00DCRK\u00C7E CANLI ARAY\u00DCZ \u00C7EV\u0130RMEN\u0130\b'
        } finally { $reader.Dispose() }
    } catch { return $false }
}

function Find-OriginalArchive([string]$Archive, [string]$LegacyBackupRoot, [string]$Backup, [string]$Hash) {
    if ([IO.File]::Exists($Backup) -and (Get-ArchiveHash $Backup) -ceq $Hash) { return $Backup }
    foreach ($directory in @($LegacyBackupRoot, [IO.Path]::GetDirectoryName($Archive))) {
        if (-not $directory -or -not [IO.Directory]::Exists($directory)) { continue }
        foreach ($candidate in [IO.Directory]::EnumerateFiles($directory, 'app.asar.backup-*')) {
            try { if ((Get-ArchiveHash $candidate) -ceq $Hash) { return $candidate } }
            catch [IO.IOException] { continue }
            catch [UnauthorizedAccessException] { continue }
        }
    }
}

function Save-VerifiedArchive([string]$Source, [string]$Backup, [string]$Hash) {
    [void][IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($Backup))
    if (-not [IO.File]::Exists($Backup)) {
        $backupTemp = "$Backup.$([guid]::NewGuid()).tmp"
        try {
            [IO.File]::Copy($Source, $backupTemp)
            if ((Get-ArchiveHash $backupTemp) -cne $Hash) { throw 'The backup did not pass verification.' }
            try { [IO.File]::Move($backupTemp, $Backup) }
            catch [IO.IOException] { if (-not [IO.File]::Exists($Backup)) { throw } }
        } finally { [IO.File]::Delete($backupTemp) }
    }
    if ((Get-ArchiveHash $Backup) -cne $Hash) { throw 'The existing backup is damaged.' }
}

function Expand-LocalizationArchive([string]$Archive, [string]$Destination, $Release) {
    $recipe = Join-Path $PSScriptRoot "patches\$($Release.version).map"
    if ([IO.File]::Exists($recipe)) {
        Expand-PackedLocalizationArchive $Archive $Destination $Release $recipe
        return
    }
    $original = [IO.File]::ReadAllBytes($Archive)
    $patch = [IO.File]::OpenRead((Join-Path $PSScriptRoot "patches\$($Release.version).json.gz"))
    try {
        $gzip = [IO.Compression.GZipStream]::new($patch, [IO.Compression.CompressionMode]::Decompress)
        try {
            $reader = [IO.StreamReader]::new($gzip, [Text.Encoding]::UTF8)
            try { $operations = $reader.ReadToEnd() | ConvertFrom-Json }
            finally { $reader.Dispose() }
        } finally { $gzip.Dispose() }
    } finally { $patch.Dispose() }

    $output = [IO.File]::Open($Destination, [IO.FileMode]::CreateNew)
    try {
        foreach ($operation in $operations) {
            if ($null -ne $operation.data) {
                $bytes = [Convert]::FromBase64String($operation.data)
                $output.Write($bytes, 0, $bytes.Length)
            } else {
                $output.Write($original, [int]$operation.offset, [int]$operation.length)
            }
        }
    } finally { $output.Dispose() }
    if ((Get-ArchiveHash $Destination) -cne $Release.patched) {
        throw 'The reconstructed archive did not pass its SHA-256 check.'
    }
}

function Initialize-LocalizationLanguage([string]$File) {
    if (-not $File) { throw 'The language preference path could not be determined.' }
    [void][IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($File))
    $pending = "$File.$([guid]::NewGuid()).tmp"
    $previous = "$pending.previous"
    try {
        [IO.File]::WriteAllText($pending, 'en', [Text.Encoding]::ASCII)
        if ([IO.File]::Exists($File)) { [IO.File]::Replace($pending, $File, $previous) }
        else { [IO.File]::Move($pending, $File) }
    } finally {
        if ([IO.File]::Exists($pending)) { [IO.File]::Delete($pending) }
        if ([IO.File]::Exists($previous)) { [IO.File]::Delete($previous) }
    }
}

function Invoke-LocalizationArchive([string]$Archive, [string]$Version, [string]$BackupRoot, [switch]$Restore, [switch]$CheckOnly, [scriptblock]$BeforeReplace, [scriptblock]$ConfirmRestore, [string]$LegacyBackupRoot, [scriptblock]$OnMigration, [scriptblock]$ConfirmInstall, [string]$LanguageFile, [scriptblock]$OnStage) {
    $release = Get-LocalizationRelease $Version
    $current = Get-ArchiveHash $Archive
    $backup = Join-Path $BackupRoot "app-$Version-$($release.original).asar"
    $wanted = if ($Restore) { $release.original } else { $release.patched }
    if ($current -ceq $wanted) { return @{ Changed = $false; Backup = $backup } }
    $expected = if ($Restore) { $release.patched } else { $release.original }
    $original = $Archive
    $previousBackup = $null
    if ($current -cne $expected) {
        if ($release.upgradeFrom -cnotcontains $current -and -not (Test-PreviousLocalization $Archive $Version)) {
            throw 'This archive does not match a supported build.'
        }
    }
    if ($Restore -or $current -cne $expected) {
        $original = Find-OriginalArchive $Archive $LegacyBackupRoot $backup $release.original
        if (-not $original) { throw 'The matching original backup is missing or damaged.' }
    }
    if ($Restore) {
        $backup = $original
    } elseif ($current -cne $expected) {
        $previousBackup = Join-Path $BackupRoot "previous-$Version-$current.asar"
        if ($OnMigration) { & $OnMigration $original }
    }
    if ($CheckOnly) { return @{ Changed = $false; Backup = $backup } }
    if ($Restore -and $ConfirmRestore -and -not (& $ConfirmRestore $backup)) {
        return @{ Changed = $false; Cancelled = $true; Backup = $backup }
    }
    if (-not $Restore -and $ConfirmInstall -and -not (& $ConfirmInstall)) {
        return @{ Changed = $false; Cancelled = $true; Backup = $backup }
    }
    $staged = "$Archive.localization-$([guid]::NewGuid()).tmp"
    $replacementBackup = "$staged.previous"
    try {
        if ($Restore) {
            if ($OnStage) { & $OnStage 'Staging the verified original archive.' }
            [IO.File]::Copy($backup, $staged)
        } else {
            if ($OnStage) { & $OnStage 'Building the localized archive.' }
            Expand-LocalizationArchive $original $staged $release
            if ($OnStage) { & $OnStage 'Saving a verified copy of the original archive.' }
            Save-VerifiedArchive $original $backup $release.original
            if ($previousBackup) { Save-VerifiedArchive $Archive $previousBackup $current }
        }
        if ($OnStage) { & $OnStage 'Checking the staged archive.' }
        if ((Get-ArchiveHash $staged) -cne $wanted) { throw 'The staged archive failed verification.' }
        if ($BeforeReplace) { & $BeforeReplace }
        if ((Get-ArchiveHash $Archive) -cne $current) { throw 'The installed archive changed during verification. Try again.' }
        if ($OnStage) { & $OnStage 'Replacing the Antigravity archive.' }
        [IO.File]::Replace($staged, $Archive, $replacementBackup)
        if (-not $Restore -and $LanguageFile -and -not [IO.File]::Exists($LanguageFile)) {
            try { Initialize-LocalizationLanguage $LanguageFile }
            catch {
                [IO.File]::Replace($replacementBackup, $Archive, $staged)
                throw
            }
        }
        return @{ Changed = $true; Backup = $backup; PreviousBackup = $previousBackup }
    } finally {
        if ([IO.File]::Exists($staged)) { [IO.File]::Delete($staged) }
        if ([IO.File]::Exists($replacementBackup)) { [IO.File]::Delete($replacementBackup) }
    }
}
