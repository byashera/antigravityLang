[CmdletBinding()]
param(
    [Parameter(Mandatory)][ValidateSet('Install', 'Remove')][string]$Action,
    [switch]$CheckOnly
)

. (Join-Path $PSScriptRoot 'archive.ps1')

function Write-SetupStatus([string]$Label, [string]$Message, [ConsoleColor]$Color = 'Cyan') {
    Write-Host ('  {0,-12}' -f $Label) -ForegroundColor $Color -NoNewline
    Write-Host $Message
}

$remove = $Action -eq 'Remove'
$operation = if ($remove) { 'Restore original interface' } else { 'Install language patch' }
Write-Host ''
Write-Host '  ANTIGRAVITY LOCALIZATION' -ForegroundColor Cyan
Write-Host "  $operation" -ForegroundColor White
Write-Host ('  ' + ('-' * 48)) -ForegroundColor DarkCyan
Write-Host ''

try {
    $app = Get-InstalledAntigravity
    Write-SetupStatus 'Desktop' $app.Version
    Write-SetupStatus 'Archive' 'Checking SHA-256...'
    $result = Invoke-LocalizationArchive $app.Archive $app.Version $app.BackupRoot -LegacyBackupRoot $app.LegacyBackupRoot -LanguageFile $app.LanguageFile -Restore:$remove -CheckOnly:$CheckOnly -BeforeReplace ${function:Assert-AntigravityClosed} -OnMigration {
        param($Original)
        Write-SetupStatus 'Upgrade' 'Previous language patch detected.'
        Write-SetupStatus 'Verified' "Original archive: $Original" 'Green'
    } -ConfirmInstall {
        Write-Host ''
        $answer = Read-Host '  Apply the language patch? [y/N]'
        return ([string]$answer).Trim() -match '^(y|yes)$'
    } -ConfirmRestore {
        param($Backup)
        Write-SetupStatus 'Backup' 'Original archive verified.' 'Green'
        Write-Host "              $Backup" -ForegroundColor Gray
        Write-Host ''
        $answer = Read-Host '  Restore the original archive? [y/N]'
        return ([string]$answer).Trim() -match '^(y|yes)$'
    }

    Write-Host ''
    if ($result.Cancelled) {
        Write-SetupStatus 'Cancelled' 'No changes were made.' 'Yellow'
    } elseif ($CheckOnly) {
        Write-SetupStatus 'Ready' 'Compatibility check passed.' 'Green'
    } elseif ($remove) {
        $message = if ($result.Changed) { 'The original interface has been restored.' } else { 'The original archive is already installed.' }
        Write-SetupStatus 'Complete' $message 'Green'
    } elseif ($result.Changed) {
        Write-SetupStatus 'Backup' $result.Backup
        if ($result.PreviousBackup) { Write-SetupStatus 'Previous' $result.PreviousBackup }
        Write-SetupStatus 'Complete' 'Language patch installed. Antigravity will open in English.' 'Green'
    } else {
        Write-SetupStatus 'Complete' 'The language patch is already installed.' 'Green'
    }
} catch {
    Write-Host ''
    Write-SetupStatus 'Stopped' $_.Exception.Message 'Red'
    exit 1
}
