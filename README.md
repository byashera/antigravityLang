<div align="center">

<img src="docs/project-banner.png" alt="antigravityLang · 22 interface languages for Antigravity Desktop">

# antigravityLang

**Antigravity Desktop, in your language.**

**22 interface languages for Windows**

English · Türkçe · Deutsch · Español · Français · Português (Brasil) · Italiano · Nederlands<br>
Polski · Українська · Русский · 日本語 · 한국어 · 简体中文 · 繁體中文<br>العربية · Bahasa Indonesia · Tiếng Việt · ไทย · हिन्दी · বাংলা · اردو


[![Download EXE](https://img.shields.io/badge/Download-EXE-1565E8?style=for-the-badge&logo=windows&logoColor=white)](https://github.com/byashera/antigravityLang/releases/download/v1.2.0/antigravityLang-v1.2.0-Setup.exe)
[![Download ZIP](https://img.shields.io/badge/Download-ZIP-334155?style=for-the-badge)](https://github.com/byashera/antigravityLang/releases/download/v1.2.0/antigravityLang-v1.2.0-Windows.zip)

[Setup guide](#-install-on-windows) &nbsp;·&nbsp; [Compatibility](#-supported-builds)

</div>

---

## 📸 Inside Antigravity

<p align="center">
  <img src="docs/screenshots/language-picker.png" alt="Antigravity General settings with the interface language picker open" width="940">
</p>

<details>
<summary><strong>More screenshots</strong></summary>

<p><strong>Winter effects in dark mode</strong></p>
<img src="docs/screenshots/winter-dark.png" alt="Seasonal effects around the composer and sidebar in dark mode" width="940">

<p><strong>Winter effects in light mode</strong></p>
<img src="docs/screenshots/winter-light.png" alt="Seasonal effects around the composer and sidebar in light mode" width="940">

<p><strong>Windows installer</strong></p>
<img src="docs/screenshots/installer-ready.png" alt="Windows installer ready to apply the language patch" width="740">

<p><strong>Patch removed</strong></p>
<img src="docs/screenshots/installer-patch-removed.png" alt="Windows installer confirming that the language patch was removed" width="740">

</details>

The installer and ZIP share a compressed patch format across all six supported Antigravity builds. Setup works offline and verifies the original and reconstructed archives before writing the patch.

## 📦 Install on Windows

**Quit Antigravity from the Windows system tray** before installing or restoring.

| Package | Apply the patch | Restore the original interface |
| :--- | :--- | :--- |
| **Graphical installer (.exe)** | Open the installer and select **Install patch**. | Reopen the installer and select **Remove patch**. |
| **Portable package (.zip)** | Extract the ZIP, run `Install.bat`, and confirm. | Run `Remove.bat` from the extracted folder and confirm. |

Reopen Antigravity and choose a language under **Settings → General → Interface language**. The first launch after applying the patch starts in English.

Setup saves and verifies the original archive before applying the patch. Backups are stored in `%LOCALAPPDATA%\Antigravity Localization\backups`. The v1.2.0 EXE is unsigned, so Windows may show an unknown-publisher warning.

## 🌐 Language picker

The language menu shows up to five options at a time. Its scrollbar stays visible when the list overflows and follows the active theme. Use the scrollbar, mouse wheel, or keyboard to reach the remaining languages.

Settings and shortcut searches accept terms in the selected language. The patch preserves model and command names.

## ❄️ Winter touches

On Antigravity 2.41.1, the existing **Seasonal touches** switch controls frost on the composer and sidebar accents. Reduced motion keeps both effects still.

## 🐝 Swarm panel

On Antigravity 2.41.1, the Swarm panel follows the selected interface language while it is open. Its empty-state title, instructions, and waiting status update immediately. The /swarm command keeps its original spelling.

## 🧩 Supported builds

**Windows** · Antigravity Desktop `2.36.0`, `2.37.0`, `2.38.0`, `2.39.0`, `2.40.0`, and `2.41.1`.

The 22-language picker is bundled for 2.38.0 through 2.41.1. Antigravity 2.36.0 and 2.37.0 retain the 15-language picker.

Setup verifies both the version and the archive’s SHA-256 fingerprint. To check compatibility only, run `Install.bat -CheckOnly` or pass `-CheckOnly` to the EXE.

Translations cover menus, settings, common interface messages, and parts of the Marketplace. Coverage varies by screen and build.

<details>
<summary>Build the Windows installer from source</summary>

The graphical launcher is in [`installer/`](installer). The EXE and BAT launchers use the scripts in [`portable/`](portable). On Windows, pass the published ZIP to the build script:

```powershell
.\installer\Build-WindowsInstaller.ps1 -PackagePath .\antigravityLang-v1.2.0-Windows.zip -OutputPath .\antigravityLang-v1.2.0-Setup.exe
```

</details>

## 📄 License

This independent community patch modifies a local Antigravity Desktop installation. Review the [Antigravity Terms of Service](https://antigravity.google/terms/) before applying it.

Project code is licensed under [MIT](LICENSE). DM Sans is licensed under the [SIL Open Font License](assets/fonts/DM-Sans-OFL.txt).
