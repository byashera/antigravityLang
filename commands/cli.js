#!/usr/bin/env node
const { getPaths } = require('../desktop/config');
const { assertStopped } = require('../desktop/preflight');
const { VERIFIED_DESKTOP_VERSIONS } = require('../desktop/desktop_patcher');

async function main() {
  const [command = 'help', backup] = process.argv.slice(2);
  if (['help', '--help', '-h'].includes(command)) {
    console.log(`Antigravity Dil Yaması
Kullanım: node commands/cli.js <komut>
  install-desktop      Masaüstü dil yamasını uygula (${VERIFIED_DESKTOP_VERSIONS.join(', ')})
  verify-desktop       Desteklenen kurulu sürüm üzerinde kuru çalıştırma yap (dosya yazmaz)
  audit-plugins        Yeni/değişen eklenti metinlerini denetle (isteğe bağlı JSON rapor yolu)
  repair-desktop       Eski Türkçe yamadaki siyah ekran döngüsünü düzelt
  restore-desktop      Masaüstü yedeğini geri yükle (isteğe bağlı yedek yolu)
  help                 Yardım
Kurulumdan önce uygulamaları kapatın. Gereksinim: Windows, Node.js >=22.12.`);
    return;
  }
  if (command === 'verify-desktop') {
    const { spawnSync } = require('node:child_process');
    const args = [require('node:path').join(__dirname, '..', 'desktop', 'verify.js')];
    if (backup) args.push(backup);
    const result = spawnSync(process.execPath, args, { stdio: 'inherit' });
    if (result.error) throw result.error;
    process.exitCode = result.status ?? 1;
    return;
  }
  if (command === 'audit-plugins') {
    const report = require('../desktop/plugin_translation_audit').auditPluginTranslations();
    if (backup) require('node:fs').writeFileSync(backup, JSON.stringify(report, null, 2) + '\n', 'utf8');
    console.log(JSON.stringify({ checked: report.checked, issues: report.issues.map(({ source, ...issue }) => issue) }, null, 2));
    if (report.issues.length) process.exitCode = 2;
    return;
  }
  if (!['install-desktop', 'repair-desktop', 'restore-desktop'].includes(command)) throw new Error(`Bilinmeyen komut: ${command}`);
  const paths = getPaths();
  assertStopped(paths);
  const desktop = require('../desktop/desktop_patcher');
  const result = command === 'install-desktop' ? await desktop.patchDesktopApp(paths) :
    command === 'repair-desktop' ? await require('../desktop/desktop_repair').repairDesktopApp(paths) :
      await desktop.restoreDesktopApp(paths, backup);
  if (!(result.success || result.restored)) throw new Error(result.reason);
  if (command === 'install-desktop') {
    const audit = require('../desktop/plugin_translation_audit').auditPluginTranslations();
    result.pluginTranslations = { checked: audit.checked, reviewRequired: audit.issues.map(({ file, field, reason }) => ({ file, field, reason })) };
  }
  console.log(JSON.stringify(result, null, 2));
}
main().catch(error => { console.error('Hata: ' + error.message); process.exitCode = 1; });
