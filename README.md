<div align="center">

# antigravityLang

**A multilingual interface patch for Antigravity Desktop on Windows.**

Use Antigravity in **Turkish**, **German**, **Spanish**, or **French**. Switch back to English any time in Settings.

![Platform: Windows](https://img.shields.io/badge/platform-Windows-2563eb?style=flat-square)
![Verified builds: 2.36.0 to 2.39.0](https://img.shields.io/badge/verified_builds-2.36.0_to_2.39.0-0f766e?style=flat-square)
![Languages: 4 translations](https://img.shields.io/badge/languages-4_translations-7c3aed?style=flat-square)
[![License: MIT](https://img.shields.io/badge/license-MIT-475569?style=flat-square)](LICENSE)

[![Download the Windows ZIP](https://img.shields.io/badge/Download-Windows_ZIP-0f766e?style=for-the-badge&logo=github&logoColor=white)](https://github.com/byashera/antigravityLang/archive/refs/heads/main.zip)

[Quick start](#quick-start) · [Compatibility](#compatibility) · [Restore](#restore-the-original-interface)

</div>

---

## Quick start

1. **Download and extract** the complete ZIP to a folder.
2. **Quit Antigravity** from the Windows system tray.
3. **Run `Install.bat`** and enter `y` to confirm. The installer verifies the installed archive and saves an original backup.
4. **Open Antigravity** and select your language under **Settings → General → Interface language**.

The first launch after applying a patch opens in English. Your chosen language is saved for normal launches. There is no Node.js installation step.

## Compatibility

| Platform | Verified Antigravity Desktop builds |
| :--- | :--- |
| Windows | `2.36.0` · `2.37.0` · `2.38.0` · `2.39.0` |

Setup checks the version and the SHA-256 fingerprint of the original archive. A different build with the same version number may be rejected. To check compatibility without applying the patch, run:

```powershell
.\Install.bat -CheckOnly
```

If an Antigravity update returns the interface to English, run the installer again when that build is supported.

## Translation coverage

The package includes ready-to-use translations for menus, settings, common interface messages, and parts of the Marketplace. Settings and shortcut searches accept labels in the selected language. Coverage varies by screen and build.

## Restore the original interface

Quit Antigravity, run `Remove.bat`, then enter `y`. The tool verifies the backup before restoring it.

**Backup location**  `%LOCALAPPDATA%\Antigravity Localization\backups`

## Project and licenses

antigravityLang is an independent community project and is not affiliated with Google. It changes files in your local Antigravity Desktop installation. Review the [Antigravity Terms of Service](https://antigravity.google/terms/) before using the patch.

Project code is available under the [MIT license](LICENSE). DM Sans is available under the [SIL Open Font License](assets/fonts/DM-Sans-OFL.txt).
