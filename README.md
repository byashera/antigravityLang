<div align="center">

<img src="docs/installer-icon.png" alt="antigravityLang installer icon" width="68" height="68">

# antigravityLang

**Antigravity Desktop, in your language.**

**15 interface languages for Windows**

English · Türkçe · Deutsch · Español · Français · Português (Brasil) · Italiano · Nederlands<br>
Polski · Українська · Русский · 日本語 · 한국어 · 简体中文 · 繁體中文

<a href="https://github.com/byashera/antigravityLang/releases/download/v1.1.1/antigravityLang-v1.1.1-Setup.exe"><img src="https://img.shields.io/badge/Download%20Windows%20installer-EXE-6354D8?style=for-the-badge" height="36" alt="Download Windows installer EXE"></a>
&nbsp;&nbsp;
<a href="https://github.com/byashera/antigravityLang/releases/download/v1.1.1/antigravityLang-v1.1.1-Windows.zip"><img src="https://img.shields.io/badge/Download%20portable%20package-ZIP-127D73?style=for-the-badge" height="36" alt="Download portable package ZIP"></a>

[Setup guide](#-install-on-windows) &nbsp;·&nbsp; [Compatibility](#-supported-builds) &nbsp;·&nbsp; [v1.1.1 release notes](https://github.com/byashera/antigravityLang/releases/tag/v1.1.1)

</div>

---

## 📸 Installer walkthrough

<p align="center">
  <a href="docs/screenshots/01-ready.png"><img src="docs/screenshots/01-ready.png" alt="Compatibility check passed on Antigravity 2.39.0" width="520"></a>
  <br>
  <sub>Compatibility check before applying the patch.</sub>
</p>

<details>
<summary><strong>More screenshots</strong></summary>

<p align="center">
  <a href="docs/screenshots/02-installing.png"><img src="docs/screenshots/02-installing.png" alt="Live console showing the patch being applied" width="330"></a>
  &nbsp;
  <a href="docs/screenshots/03-installed.png"><img src="docs/screenshots/03-installed.png" alt="The installer confirms the patch was applied" width="330"></a>
  <br>
  <sub>Installation in progress on the left and completed on the right.</sub>
</p>

</details>

## 📦 Install on Windows

**Quit Antigravity from the Windows system tray** before installing or restoring.

| Package | Apply the patch | Restore the original interface |
| :--- | :--- | :--- |
| **Graphical installer (.exe)** | Open the installer and select **Install patch**. | Reopen the installer and select **Remove patch**. |
| **Portable package (.zip)** | Extract the ZIP, run `Install.bat`, and confirm. | Run `Remove.bat` from the extracted folder and confirm. |

Reopen Antigravity and choose a language under **Settings → General → Interface language**. The first launch after applying the patch starts in English.

Setup saves and verifies the original archive before applying the patch. Backups are stored in `%LOCALAPPDATA%\Antigravity Localization\backups`. The v1.1.1 EXE is unsigned, so Windows may show an unknown-publisher warning.

## 🌐 Language picker

The language menu shows up to five options at a time. Its scrollbar stays visible when the list overflows and follows the active theme. Use the scrollbar, mouse wheel, or keyboard to reach the remaining languages.

Settings and shortcut searches accept terms in the selected language. The patch preserves model and command names.

## 🐝 Swarm panel

On Antigravity 2.41.1, the Swarm panel follows the selected interface language while it is open. Its empty-state title, instructions, and waiting status update immediately. The /swarm command keeps its original spelling.

## 🧩 Supported builds

**Windows** · Antigravity Desktop `2.36.0`, `2.37.0`, `2.38.0`, `2.39.0`, `2.40.0`, and `2.41.1`.

Setup verifies both the version and the archive’s SHA-256 fingerprint. To check compatibility only, run `Install.bat -CheckOnly` or pass `-CheckOnly` to the EXE.

Translations cover menus, settings, common interface messages, and parts of the Marketplace. Coverage varies by screen and build.

<details>
<summary>Build the Windows installer from source</summary>

The graphical launcher is in [`installer/`](installer). The EXE and BAT launchers use the scripts in [`portable/`](portable). On Windows, pass the published ZIP to the build script:

```powershell
.\installer\Build-WindowsInstaller.ps1 -PackagePath .\antigravityLang-v1.1.1-Windows.zip -OutputPath .\antigravityLang-v1.1.1-Setup.exe
```

</details>

## 📄 License

This independent community patch modifies a local Antigravity Desktop installation. Review the [Antigravity Terms of Service](https://antigravity.google/terms/) before applying it.

Project code is licensed under [MIT](LICENSE). DM Sans is licensed under the [SIL Open Font License](assets/fonts/DM-Sans-OFL.txt).
