<div align="center">

# antigravityLang

**Use Antigravity Desktop in your own language.**

Turkish · German · Spanish · French

![Platform: Windows](https://img.shields.io/badge/Windows-334155?style=flat-square)
![Verified builds: 2.36.0 to 2.39.0](https://img.shields.io/badge/Antigravity-2.36.0%E2%80%932.39.0-635BCE?style=flat-square)
[![License: MIT](https://img.shields.io/badge/License-MIT-475569?style=flat-square)](LICENSE)

[**Download installer (.exe)**](https://github.com/byashera/antigravityLang/releases/download/v1.0.1/antigravityLang-v1.0.1-Setup.exe)
&nbsp;·&nbsp;
[**Download portable ZIP**](https://github.com/byashera/antigravityLang/releases/download/v1.0.1/antigravityLang-v1.0.1-Windows.zip)
&nbsp;·&nbsp;
[**Release notes**](https://github.com/byashera/antigravityLang/releases/tag/v1.0.1)

</div>

## Installer in action

<p align="center">
  <img src="docs/screenshots/02-installing.png" alt="The Windows installer applying the patch with live setup output" width="620">
</p>

<details>
<summary>See the compatibility check and completed installation</summary>

| Ready to install | Installation complete |
| :---: | :---: |
| <img src="docs/screenshots/01-ready.png" alt="Compatibility check passed on Antigravity 2.39.0" width="320"> | <img src="docs/screenshots/03-installed.png" alt="Patch installed with the completed setup log" width="320"> |

</details>

## Install on Windows

1. Quit Antigravity from the system tray.
2. Open the **EXE** and select **Install patch**. For the portable ZIP, extract it, run `Install.bat`, and confirm.
3. Reopen Antigravity and select a language in **Settings → General → Interface language**. The first launch after applying the patch starts in English.

The installer checks the app version and the archive fingerprint, then saves a verified backup before replacing the archive. Setup runs without Node.js. This release's EXE is unsigned, so Windows may show an unknown-publisher warning.

## Compatibility

| Platform | Verified Antigravity Desktop builds |
| :--- | :--- |
| Windows | `2.36.0`, `2.37.0`, `2.38.0`, `2.39.0` |

A different build can share one of these version numbers. Setup also validates the SHA-256 fingerprint and stops when the installed archive does not match a supported build. To check compatibility without applying the patch, run `Install.bat -CheckOnly` or pass `-CheckOnly` to the graphical installer.

Translations cover menus, settings, common interface messages, and parts of the Marketplace. Settings and shortcut searches accept labels in the selected language. Coverage varies by screen and build.

## Restore the original interface

Quit Antigravity and reopen the EXE. Setup detects the installed patch and offers **Remove patch**. In the portable ZIP, run `Remove.bat` and confirm. Both routes verify the original backup before restoring it.

Backups are stored in `%LOCALAPPDATA%\Antigravity Localization\backups`.

## Build the installer

The Windows launcher source is in [`installer/`](installer), and the shared installation and restore scripts are in [`portable/`](portable). On Windows, pass the published ZIP to the build script:

```powershell
.\installer\Build-WindowsInstaller.ps1 -PackagePath .\antigravityLang-v1.0.1-Windows.zip -OutputPath .\antigravityLang-v1.0.1-Setup.exe
```

## License

This independent community project modifies a local Antigravity Desktop installation. Review the [Antigravity Terms of Service](https://antigravity.google/terms/) before using it.

Project code uses the [MIT license](LICENSE). DM Sans uses the [SIL Open Font License](assets/fonts/DM-Sans-OFL.txt).
