#!/usr/bin/env node
/**
 * Antigravity Desktop kuru çalıştırma doğrulaması.
 * Kurulu app.asar üzerinde yamayı uygulamadan dönüşümü çalıştırır,
 * anchor'ları ve çeviri kapsamını raporlar. Hiçbir dosya yazmaz.
 *
 * Kullanım:
 *   node desktop/verify.js [app.asar yolu]
 */
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

const DEFAULT_ASAR = path.join(
  process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'),
  'Programs', 'Antigravity', 'resources', 'app.asar'
);
const TARGETS = ['loadingOverlay.js', 'provisionSplash.js', 'tray.js', 'menu.js', 'preload.js', 'main.js', 'ipcHandlers.js', 'updater.js'];

function fail(message) {
  console.error('HATA: ' + message);
  process.exitCode = 1;
}

async function main() {
  const archive = path.resolve(process.argv[2] || DEFAULT_ASAR);
  if (!fs.existsSync(archive)) {
    fail('app.asar bulunamadı: ' + archive);
    return;
  }
  const asar = await import('@electron/asar');
  asar.uncacheAll();

  const version = JSON.parse(asar.extractFile(archive, 'package.json').toString('utf8')).version;
  console.log('Arşiv: ' + archive);
  console.log('Sürüm: ' + version);
  const { VERIFIED_DESKTOP_VERSIONS, transformDesktopSources } = require('./desktop_patcher');
  if (!VERIFIED_DESKTOP_VERSIONS.includes(version)) {
    fail('Bu doğrulama şunları destekler: ' + VERIFIED_DESKTOP_VERSIONS.join(', ') + '; bulunan: ' + version);
    return;
  }

  const sources = new Map();
  for (const name of TARGETS) {
    const key = 'dist/' + name;
    try {
      sources.set(key, asar.extractFile(archive, path.normalize(key)).toString('utf8'));
    } catch (error) {
      fail('Dosya okunamadı: ' + key + ' (' + error.message + ')');
      return;
    }
  }

  let next;
  try {
    next = transformDesktopSources(sources, version);
  } catch (error) {
    fail('Dönüşüm başarısız: ' + error.message);
    return;
  }

  console.log('\nDosya durumu:');
  let changed = 0;
  for (const name of TARGETS) {
    const key = 'dist/' + name;
    const before = sources.get(key);
    const after = next.get(key);
    const diff = after !== before;
    if (diff) changed++;
    console.log('  ' + (diff ? 'DEĞİŞİR' : 'aynı   ') + '  ' + key + '  (' + before.length + ' -> ' + after.length + ')');
  }

  const checks = [];
  const menu = next.get('dist/menu.js');
  const tray = next.get('dist/tray.js');
  const main = next.get('dist/main.js');
  const ipc = next.get('dist/ipcHandlers.js');
  const updater = next.get('dist/updater.js');
  const preload = next.get('dist/preload.js');
  const splash = next.get('dist/provisionSplash.js');

  checks.push(['Menü yeniden kurma', menu.includes('// ANTIGRAVITY_TR_MENU_START') && menu.includes('rebuildLocalizedMenu(menu)')]);
  checks.push(['Menü kısayolları korunuyor', menu.includes('acceleratorWorksWhenHidden: item.acceleratorWorksWhenHidden') && menu.includes('registerAccelerator: item.registerAccelerator')]);
  checks.push(['Tepsi ajan sayacı', tray.includes('ajan çalışıyor') && tray.includes('Çalışan ajan yok')]);
  checks.push(['Tepsi / dock menüsü', main.includes("'Çalışan ajan yok'") && main.includes("'Çıkış'") && main.includes("'Yeni Pencere'")]);
  checks.push(['Bildirim çevirisi', ipc.includes('translatedTitle') && ipc.includes('translatedBody')]);
  checks.push(['Bildirim hasat dinleyicisi', ipc.includes('antigravity-localization:harvest')]);
  checks.push(['Yerel sağ tık menüsü', ipc.includes('ANTIGRAVITY_TR_NATIVE_CONTEXT')]);
  if (version === '2.40.0' || version === '2.41.1') {
    const overlay = sources.get('dist/loadingOverlay.js');
    checks.push(['Yükleme ekranı logo düzeni korunuyor', overlay.includes('class="logo"') && next.get('dist/loadingOverlay.js') === overlay]);
  } else if (version !== '2.36.0') {
    checks.push(['Yükleme ekranı pencere düğmeleri', ['Küçült', 'Büyüt', 'Kapat'].every(label => next.get('dist/loadingOverlay.js').includes(label))]);
  }
  checks.push(['Güncelleyici özgün işlem anahtarlarını kullanıyor', ['Check for Updates', 'Checking for Updates...', 'Downloading Update...', 'Restart to Update'].every(label => updater.includes(JSON.stringify(label))) && menu.includes("item.id === 'check-for-updates' ? item.label")]);
  checks.push(['WSL splash', splash.includes('WSL Yapılandırılıyor:') && splash.includes('Antigravity ikilisi indiriliyor')]);
  checks.push(['Preload çevirmeni', preload.includes('ANTIGRAVITY DESKTOP TÜRKÇE CANLI ARAYÜZ ÇEVİRMENİ (V3)')]);
  checks.push(['Sohbet içeriği dışlanıyor', preload.includes('[data-testid="user-message"]') && preload.includes('[data-testid="agent-message-bubble"]')]);
  checks.push(['Lexical yuvaları dışlanıyor', preload.includes('[data-lexical-slot]')]);
  checks.push(['Plugin README bağlı', preload.includes('#plugin-detail-tabpanel section[aria-label="Readme"] [data-markdown-root]')]);

  console.log('\nDoğrulamalar:');
  for (const [label, ok] of checks) {
    console.log('  ' + (ok ? 'OK  ' : 'HATA') + '  ' + label);
    if (!ok) process.exitCode = 1;
  }

  const dictionary = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'locales', 'desktop', 'tr.json'), 'utf8'));
  const entries = Object.keys(dictionary).length;
  console.log('\nSözlük: ' + entries + ' giriş');
  console.log('Değişen dosya: ' + changed + '/' + TARGETS.length);
  if (process.exitCode) {
    console.error('\nKuru çalıştırma başarısız; kurulum yapılmadı.');
  } else {
    console.log('\nKuru çalıştırma başarılı; kurulum için: node commands/cli.js install-desktop');
  }
}

main().catch((error) => fail(error.stack || error.message));
