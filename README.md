<div align="center">

# antigravityLang

**Interface translations for Antigravity Desktop on Windows.**

Türkçe · Deutsch · Español · Français

[![Download the graphical Windows installer](https://img.shields.io/badge/Windows_Installer-EXE-635BCE?style=for-the-badge)](https://github.com/byashera/antigravityLang/releases/download/v1.0.1/antigravityLang-v1.0.1-Setup.exe)
[![Download the portable Windows package](https://img.shields.io/badge/Portable_Package-ZIP-394452?style=for-the-badge)](https://github.com/byashera/antigravityLang/releases/download/v1.0.1/antigravityLang-v1.0.1-Windows.zip)

[Setup guide](#setup-guide) · [Supported builds](#supported-builds) · [Release notes](https://github.com/byashera/antigravityLang/releases/tag/v1.0.1)

</div>

<p align="center">
  <img src="docs/screenshots/02-installing.png" alt="Windows installer applying the language patch with live setup output" width="620">
</p>

## Setup guide

**Quit Antigravity from the Windows system tray** before installing or restoring.

| Package | Apply the patch | Restore the original interface |
| :--- | :--- | :--- |
| **Graphical installer (.exe)** | Open the installer and select **Install patch**. | Reopen the installer and select **Remove patch**. |
| **Portable package (.zip)** | Extract the ZIP, run `Install.bat`, and confirm. | Run `Remove.bat` from the extracted folder and confirm. |

Reopen Antigravity and choose a language under **Settings → General → Interface language**. The first launch after applying the patch starts in English.

Setup saves and verifies the original archive before applying the patch. Backups are stored in `%LOCALAPPDATA%\Antigravity Localization\backups`. The v1.0.1 EXE is unsigned, so Windows may show an unknown-publisher warning.

<details>
<summary>View the ready and completed setup screens</summary>

| Compatibility check passed | Patch installed |
| :---: | :---: |
| <img src="docs/screenshots/01-ready.png" alt="The installer is ready after checking Antigravity 2.39.0" width="320"> | <img src="docs/screenshots/03-installed.png" alt="The installer confirms the patch was applied" width="320"> |

</details>

## Supported builds

**Windows** · Antigravity Desktop `2.36.0`, `2.37.0`, `2.38.0`, and `2.39.0`.

Setup verifies both the version and the archive’s SHA-256 fingerprint. To check compatibility only, run `Install.bat -CheckOnly` or pass `-CheckOnly` to the EXE.

The translations cover menus, settings, common interface messages, and parts of the Marketplace. Settings and shortcut searches accept labels in the selected language. Coverage varies by screen and build.

<details>
<summary>Build the Windows installer from source</summary>

The graphical launcher is in [`installer/`](installer). The EXE and BAT launchers use the scripts in [`portable/`](portable). On Windows, pass the published ZIP to the build script:

```powershell
.\installer\Build-WindowsInstaller.ps1 -PackagePath .\antigravityLang-v1.0.1-Windows.zip -OutputPath .\antigravityLang-v1.0.1-Setup.exe
```

</details>

## License

This independent community patch modifies a local Antigravity Desktop installation. Review the [Antigravity Terms of Service](https://antigravity.google/terms/) before applying it.

Project code is licensed under [MIT](LICENSE). DM Sans is licensed under the [SIL Open Font License](assets/fonts/DM-Sans-OFL.txt).
