/** Antigravity Desktop Turkish patch. Existing dictionaries are preserved. */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { translateDynamic } = require('./desktop_dynamic');
const { rewriteArchive, restoreArchive } = require('./desktop_archive');
const { localeCatalogs, languageCodes } = require('./desktop_language');
const { updaterBootstrap, installPatchUpdateStatus } = require('./update_compatibility');
const { createSupplementalTranslator } = require('./supplemental_locale');
const legacyLocalePrefix = ['antigravity', 'tr'].join('-');

const VERIFIED_DESKTOP_VERSIONS = Object.freeze(['2.36.0', '2.37.0', '2.38.0', '2.39.0', '2.40.0', '2.41.1', '2.41.3', '2.42.0', '2.43.0']);
const HTTP_HUB_VERSIONS = new Set(['2.40.0', '2.41.1', '2.41.3', '2.42.0', '2.43.0']);
const LANGUAGE_PICKER_VERSIONS = new Set(['2.38.0', '2.39.0', ...HTTP_HUB_VERSIONS]);
const PATCH_UPDATE_VERSIONS = new Set(['2.41.3', '2.42.0', '2.43.0']);
const NATIVE_CATALOG_VERSIONS = new Set(['2.42.0', '2.43.0']);
const SUPPORTED_VERSIONS = [
  '2.17.0', '2.18.1', '2.19.1', '2.21.1', '2.22.0', '2.23.0', '2.23.1',
  '2.24.0', '2.25.0', '2.26.0', '2.27.0', '2.28.0', '2.28.1', '2.28.2',
  '2.29.0', '2.30.0', '2.31.0', ...VERIFIED_DESKTOP_VERSIONS
];

// Uygulama menüsünün tamamı bu sözlükle çevrilir. Yeni sürümlerde eklenen
// öğeler İngilizce kalırsa testler ve canlı kontrol bunu yakalar.
const MENU_LABELS = {
  'File': 'Dosya',
  'Edit': 'Düzenle',
  'View': 'Görünüm',
  'Window': 'Pencere',
  'Help': 'Yardım',
  'Undo': 'Geri Al',
  'Redo': 'Yinele',
  'Cut': 'Kes',
  'Copy': 'Kopyala',
  'Paste': 'Yapıştır',
  'Paste and Match Style': 'Stili Eşleştirerek Yapıştır',
  'Delete': 'Sil',
  'Select All': 'Tümünü Seç',
  'Reload': 'Yeniden Yükle',
  'Force Reload': 'Zorla Yeniden Yükle',
  'Toggle Developer Tools': 'Geliştirici Araçlarını Aç/Kapat',
  'Actual Size': 'Gerçek Boyut',
  'Zoom In': 'Yakınlaştır',
  'Zoom Out': 'Uzaklaştır',
  'Toggle Full Screen': 'Tam Ekranı Aç/Kapat',
  'Minimize': 'Simge Durumuna Küçült',
  'Zoom': 'Büyüt',
  'Close': 'Kapat',
  'Close Window': 'Pencereyi Kapat',
  'Quit': 'Çıkış',
  'Exit': 'Çıkış',
  'Learn More': 'Daha Fazla Bilgi',
  'About': 'Hakkında',
  'Services': 'Hizmetler',
  'Hide': 'Gizle',
  'Hide Others': 'Diğerlerini Gizle',
  'Show All': 'Tümünü Göster',
  'Speech': 'Konuşma',
  'Start Speaking': 'Konuşmayı Başlat',
  'Stop Speaking': 'Konuşmayı Durdur',
  'Emoji & Symbols': 'Emoji ve Semboller',
  'New Window': 'Yeni Pencere',
  'New Conversation': 'Yeni Konuşma',
  'Create Project': 'Proje Oluştur',
  'Command Palette': 'Komut Paleti',
  'Docs': 'Belgeler',
  'Check for Updates': 'Güncellemeleri Denetle',
  'Checking for Updates...': 'Güncellemeler Denetleniyor...',
  'Downloading Update...': 'Güncelleme İndiriliyor...',
  'Restart to Update': 'Güncellemek İçin Yeniden Başlat',
  'Connect to WSL': "WSL'ye Bağlan",
  'Reopen Locally': 'Yerel Olarak Yeniden Aç',
  'Split': 'Böl',
  'Archive': 'Arşivle',
  'Rename': 'Yeniden Adlandır',
  'Remote Control': 'Uzaktan Kontrol',
  'Terminal': 'Terminal',
  'Enter Full Screen': 'Tam Ekrana Geç',
  'Exit Full Screen': 'Tam Ekrandan Çık',
  'Bring All to Front': 'Tümünü Öne Getir',
  'Toggle Tab Bar': 'Sekme Çubuğunu Aç/Kapat',
  'Select Next Tab': 'Sonraki Sekmeyi Seç',
  'Select Previous Tab': 'Önceki Sekmeyi Seç',
  'Move Tab to New Window': 'Sekmeyi Yeni Pencereye Taşı',
  'Merge All Windows': 'Tüm Pencereleri Birleştir'
};

const NOTIFICATION_LABELS = {
  'Action requires your attention': 'İşlem için müdahaleniz gerekiyor',
  'The agent is waiting for your input.': 'Ajan sizden giriş bekliyor.',
  'The agent has a question for you:': 'Ajanın size bir sorusu var:',
  'Click to respond to the question.': 'Soruyu yanıtlamak için tıklayın.',
  'Click to respond to the questions.': 'Soruları yanıtlamak için tıklayın.',
  'Requesting your permission:': 'İzniniz isteniyor:',
  'Agent finished': 'Ajan tamamladı',
  'Scheduled run finished.': 'Zamanlanmış çalışma tamamlandı.',
  'Scheduled run is waiting for your input.': 'Zamanlanmış çalışma sizin girişinizi bekliyor.',
  'Scheduled automation is running now.': 'Zamanlanmış otomasyon şu anda çalışıyor.'
};

function replaceRequired(source, needle, replacement, label) {
  if (!source.includes(needle)) throw new Error("Yama anchor'ı bulunamadı: " + label);
  return source.split(needle).join(replacement);
}

function menuHelperCode() {
  return `
// ANTIGRAVITY_TR_MENU_START
const ANTIGRAVITY_TR_MENU_LABELS = ${JSON.stringify(MENU_LABELS)};

const ANTIGRAVITY_TR_TOP_LEVEL_ROLES = { appMenu: 1, fileMenu: 1, editMenu: 1, viewMenu: 1, windowMenu: 1, helpMenu: 1 };

function antigravityTrMenuTemplate(menu) {
  if (!menu || !Array.isArray(menu.items)) return [];
  return menu.items.map(item => {
    // Üst düzey rol menüleri kendi İngilizce alt menülerini üretir; alt menüyü
    // biz verdiğimizde rolü bırakmak çeviriyi ezer.
    const role = item.role && ANTIGRAVITY_TR_TOP_LEVEL_ROLES[item.role] && item.submenu ? undefined : item.role;
    const options = {
      label: item.id === 'check-for-updates' ? item.label : (ANTIGRAVITY_TR_MENU_LABELS[item.label] || item.label),
      type: item.type,
      role: role,
      accelerator: item.accelerator,
      click: item.click,
      enabled: item.enabled,
      visible: item.visible,
      checked: item.checked,
      id: item.id,
      sublabel: item.sublabel,
      toolTip: item.toolTip,
      icon: item.icon,
      acceleratorWorksWhenHidden: item.acceleratorWorksWhenHidden,
      registerAccelerator: item.registerAccelerator,
      sharingItem: item.sharingItem,
      before: item.before,
      after: item.after,
      beforeGroupContaining: item.beforeGroupContaining,
      afterGroupContaining: item.afterGroupContaining
    };
    for (const key of Object.keys(options)) {
      if (options[key] === undefined) delete options[key];
    }
    if (item.submenu) options.submenu = antigravityTrMenuTemplate(item.submenu);
    return options;
  });
}

function rebuildLocalizedMenu(menu) {
  if (!menu) return menu;
  try {
    return electron_1.Menu.buildFromTemplate(antigravityTrMenuTemplate(menu));
  } catch (error) {
    return menu;
  }
}
// ANTIGRAVITY_TR_MENU_END
`;
}

function notificationHelperCode() {
  return `    // ANTIGRAVITY_TR_NOTIFICATION
    const antigravityTrNotificationLabels = ${JSON.stringify(NOTIFICATION_LABELS)};
    const translateNotificationText = (value) => {
        if (typeof value !== 'string' || !value) return value;
        const key = value.trim();
        if (Object.prototype.hasOwnProperty.call(antigravityTrNotificationLabels, key)) {
            return value.replace(key, antigravityTrNotificationLabels[key]);
        }
        if (key.startsWith('Agent finished: ')) {
            return 'Ajan tamamladı: ' + value.slice(value.indexOf('Agent finished: ') + 'Agent finished: '.length);
        }
        if (key.startsWith('Run failed: ')) {
            return 'Çalışma başarısız: ' + value.slice(value.indexOf('Run failed: ') + 'Run failed: '.length);
        }
        return value;
    };
`;
}

function harvestHandlerCode() {
  return `    // ANTIGRAVITY_TR_HARVEST
    electron_1.ipcMain.on('antigravity-localization:harvest', (_event, text) => {
        if (typeof text !== 'string' || !text.trim()) return;
        try {
            require('node:fs').appendFileSync(require('node:path').join(electron_1.app.getPath('userData'), 'antigravity-localization-harvest.jsonl'), JSON.stringify(text) + '\\n', 'utf8');
        } catch (error) { /* hasat isteğe bağlı; hatası yamayı etkilemez */ }
    });
`;
}

function transformDesktopSources(input, version, reviewedLabels = {}, pluginLabels = {}, localWorker = null, languageFile = null) {
  const sources = new Map(input);
  const fileName = name => 'dist/' + name;
  const hubProtocol = HTTP_HUB_VERSIONS.has(version) ? 'http:' : 'https:';

  // Preserve the updater's original action keys and installation lifecycle.
  // For already patched archives, undo only our exact former string substitutions.
  const updaterPath = fileName('updater.js');
  if (sources.has(updaterPath)) {
    let updater = sources.get(updaterPath);
    const formerLabels = {
      'Güncellemeleri Denetle': 'Check for Updates',
      'Güncellemeler Denetleniyor...': 'Checking for Updates...',
      'Güncelleme İndiriliyor...': 'Downloading Update...',
      'Güncellemek İçin Yeniden Başlat': 'Restart to Update',
      'Yeni güncelleme yok': 'No updates available'
    };
    for (const [translated, original] of Object.entries(formerLabels)) {
      for (const quote of ["'", '"']) {
        updater = updater.replaceAll(quote + translated + quote, quote + original + quote);
      }
    }
    if (languageFile === ':portable:' && PATCH_UPDATE_VERSIONS.has(version) &&
        !updater.includes('const localizationUpdater =')) {
      const affected = [
        ['function broadcastState(state) {', updaterBootstrap() + 'function broadcastState(state) {\n    if (localizationUpdater) state = localizationUpdater.annotate(state);'],
        ['await killLanguageServer();\n            electron_updater_1.autoUpdater.quitAndInstall(isSilent, true);',
          'await killLanguageServer();\n            await localizationUpdater?.beforeInstall();\n            electron_updater_1.autoUpdater.quitAndInstall(isSilent, true);']
      ];
      for (const [before, after] of affected) {
        if (!updater.includes(before)) throw new Error('Unsupported updater hook for ' + version);
        updater = updater.replace(before, () => after);
      }
    }
    sources.set(updaterPath, updater);
  }

  // 2. ipcHandlers.js — bildirimler ve sağ tık menüsü
  const ipcPath = fileName('ipcHandlers.js');
  if (sources.has(ipcPath)) {
    let content = sources.get(ipcPath)
      .replaceAll("'" + legacyLocalePrefix + ":harvest'", "'antigravity-localization:harvest'")
      .replaceAll("'" + legacyLocalePrefix + "-harvest.jsonl'", "'antigravity-localization-harvest.jsonl'");

    if (localWorker) {
      content = content.replace(/^    \/\/ ANTIGRAVITY_TR_PLUGIN_RUNTIME\r?\n    try \{ require\([^\r\n]*\r?\n/m, '');
      const registration = '    // ANTIGRAVITY_TR_PLUGIN_RUNTIME\n' +
        '    try { require(' + JSON.stringify(localWorker.module) + ').attach(electron_1, ' +
        JSON.stringify(localWorker.node) + '); } catch {}\n';
      content = replaceRequired(content, '    // Notifications\n',
        registration + '    // Notifications\n', 'yerel eklenti çevirisi');
    }
    if (!content.includes('// ANTIGRAVITY_TR_HARVEST')) {
      content = replaceRequired(content, '    // Notifications\n',
        harvestHandlerCode() + '    // Notifications\n', 'bildirim hasat dinleyicisi');
    }

    if (!content.includes('// ANTIGRAVITY_TR_NOTIFICATION')) {
      if (content.includes('const remoteTitle = truncate(options?.title, MAX_NOTIFICATION_TITLE);')) {
        content = replaceRequired(content, '    // Notifications\n',
          '    // Notifications\n' + notificationHelperCode(), 'bildirim çeviri yardımcıları');
        content = replaceRequired(content, 'const remoteTitle = truncate(options?.title, MAX_NOTIFICATION_TITLE);',
          'const remoteTitle = truncate(options?.title, MAX_NOTIFICATION_TITLE);\n        const translatedTitle = translateNotificationText(options?.title);\n        const translatedBody = translateNotificationText(options?.body);',
          'bildirim çeviri çağrıları');
        content = replaceRequired(content, ': options.title,', ': translatedTitle,', 'bildirim başlığı');
        content = replaceRequired(content, ': options.body,', ': translatedBody,', 'bildirim gövdesi');
      } else if (content.includes('title: options.title,')) {
        content = content.split('title: options.title,').join("title: options.title === 'Action requires your attention' ? 'İşlem için müdahaleniz gerekiyor' : options.title,");
        content = content.split('body: options.body,').join("body: options.body === 'The agent is waiting for your input.' ? 'Ajan sizden giriş bekliyor.' : typeof options.body === 'string' && options.body.startsWith('Agent finished: ') ? 'Ajan tamamladı: ' + options.body.slice('Agent finished: '.length) : options.body,");
      } else {
        throw new Error('Bildirim yapısı doğrulanamadı (ipcHandlers.js).');
      }
    }

    content = content.replace(/\n    \/\/ ANTIGRAVITY_TR_NATIVE_CONTEXT\n    const labels = [^\n]+;\n    items = items\.map\(item => \([^\n]*?\}\)\);/, '');
    if (!content.includes('// ANTIGRAVITY_TR_NATIVE_CONTEXT')) {
      const anchor = 'function buildContextMenuTemplate(items, onSelect) {';
      if (!content.includes(anchor)) throw new Error('Yerel sağ tık menüsü yapısı doğrulanamadı.');
      const labels = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'locales', 'desktop', 'tr.json'), 'utf8'));
      content = content.replace(anchor, anchor + '\n    // ANTIGRAVITY_TR_NATIVE_CONTEXT\n    const labels = ' + JSON.stringify(labels) + ';\n    items = items.map(item => ({ ...item, label: Object.prototype.hasOwnProperty.call(labels, item.label) ? labels[item.label] : item.label }));');
    }
    sources.set(ipcPath, content);
  }

  // 3. loadingOverlay.js — logo kullanılan sürümlerde pencere düğmesi metni yok.
  const loadingPath = fileName('loadingOverlay.js');
  if (sources.has(loadingPath)) {
    let c = sources.get(loadingPath);
    if (['2.37.0', '2.38.0', '2.39.0'].includes(version)) {
      for (const [key, english, turkish] of [
        ['minimize', 'Minimize', 'Küçült'],
        ['maximize', 'Maximize', 'Büyüt'],
        ['close', 'Close', 'Kapat']
      ]) {
        const localized = key + ": '" + turkish + "',";
        if (!c.includes(localized)) {
          c = replaceRequired(c, key + ": '" + english + "',", localized, 'yükleme ekranı: ' + key);
        }
      }
      sources.set(loadingPath, c);
    } else if (c.includes('Loading Antigravity')) {
      c = c.split('Loading Antigravity').join('Antigravity Yükleniyor...');
      sources.set(loadingPath, c);
    } else if (!c.includes('class="logo"')) {
      throw new Error('Yükleme ekranı yapısı doğrulanamadı (loadingOverlay.js).');
    }
  }

  // 4. provisionSplash.js
  const splashPath = fileName('provisionSplash.js');
  if (sources.has(splashPath)) {
    let c = sources.get(splashPath);
    if (!c.includes('WSL Yapılandırılıyor:')) {
      c = replaceRequired(c, 'Setting up WSL:', 'WSL Yapılandırılıyor:', 'splash: WSL kurulumu');
      if (!c.includes('ANTIGRAVITY_TR_SPLASH_STATUS') && c.includes('setStatus(text) {')) {
        c = c.replace('setStatus(text) {',
          'setStatus(text) {\n' +
          '            // ANTIGRAVITY_TR_SPLASH_STATUS\n' +
          '            text = String(text)\n' +
          '                .replace(\'Downloading the Antigravity binary…\', \'Antigravity ikilisi indiriliyor…\')\n' +
          '                .replace(/^Installing into (.+)…$/, \'$1 içine yükleniyor…\');');
      }
      sources.set(splashPath, c);
    }
  }

  // 5. tray.js — ajan sayacı
  const trayPath = fileName('tray.js');
  if (sources.has(trayPath)) {
    let c = sources.get(trayPath);
    if (!c.includes('ajan çalışıyor') && !c.includes('Çalışan ajan yok')) {
      const countPattern = /\(count > 0 \? `\$\{count\}` : 'No'\) \+\s*\n\s*' agent' \+\s*\n\s*\(count === 1 \? '' : 's'\) \+\s*\n\s*' running'/;
      if (!countPattern.test(c)) throw new Error('Tepsi ajan sayacı yapısı doğrulanamadı (tray.js).');
      c = c.replace(countPattern, "(count > 0 ? `${count} ajan çalışıyor` : 'Çalışan ajan yok')");
    }
    if (c.includes("'No agents running'")) c = c.split("'No agents running'").join("'Çalışan ajan yok'");
    if (c.includes("'Quit'")) c = c.split("'Quit'").join("'Çıkış'");
    sources.set(trayPath, c);
  }

  // 6. main.js — tepsi menüsü ve dock menüsü
  const mainPath = fileName('main.js');
  if (sources.has(mainPath)) {
    let c = sources.get(mainPath);
    if (!c.includes('Çalışan ajan yok')) {
      c = replaceRequired(c, "'No agents running'", "'Çalışan ajan yok'", 'main: tepsi durumu');
      c = replaceRequired(c, "'Quit'", "'Çıkış'", 'main: çıkış öğesi');
      c = replaceRequired(c, "'New Window'", "'Yeni Pencere'", 'main: yeni pencere');
      c = replaceRequired(c, '`Open ${electron_1.app.getName()}`', '`Antigravity’yi Aç`', 'main: uygulamayı aç');
    }
    sources.set(mainPath, c);
  }

  // 7. menu.js — uygulama menüsü
  const menuPath = fileName('menu.js');
  if (sources.has(menuPath)) {
    let c = sources.get(menuPath);
    if (c.includes('// ANTIGRAVITY_TR_MENU_START') && c.includes("label: item.label ? (ANTIGRAVITY_TR_MENU_LABELS[item.label] || item.label) : item.label,")) {
      c = c.replace("label: item.label ? (ANTIGRAVITY_TR_MENU_LABELS[item.label] || item.label) : item.label,", "label: item.id === 'check-for-updates' ? item.label : (ANTIGRAVITY_TR_MENU_LABELS[item.label] || item.label),");
      sources.set(menuPath, c);
    }
    if (!c.includes('// ANTIGRAVITY_TR_MENU_START')) {
      if (c.trimStart().startsWith('function menuToTemplate(menu)')) {
        const strictIndex = c.indexOf('"use strict";');
        if (strictIndex < 0) throw new Error('Eski menü yamasının sınırları doğrulanamadı.');
        c = c.slice(strictIndex);
      }
      c = replaceRequired(c, '"use strict";', '"use strict";\n' + menuHelperCode(), 'menü yardımcıları');
      c = c.split("'New Window'").join("'Yeni Pencere'")
           .split("'Connect to WSL'").join("'WSL\\'ye Bağlan'")
           .split("'Reopen Locally'").join("'Yerel Olarak Yeniden Aç'")
           .split("'Docs'").join("'Belgeler'");
      c = replaceRequired(c, 'const submenuItem = appMenu.items.find((item) => item.label === submenuLabel);',
        'const submenuItem = appMenu.items.find((item) => item.label === submenuLabel || (ANTIGRAVITY_TR_MENU_LABELS[submenuLabel] && item.label === ANTIGRAVITY_TR_MENU_LABELS[submenuLabel]));',
        'menü alt öğe araması');
      if (c.includes('void addWslConnectMenu(menu);')) {
        c = c.replace('void addWslConnectMenu(menu);', 'void addWslConnectMenu(electron_1.Menu.getApplicationMenu() || menu);');
      }
      c = replaceRequired(c, 'electron_1.Menu.setApplicationMenu(menu);',
        'electron_1.Menu.setApplicationMenu(rebuildLocalizedMenu(menu));', 'menü uygulama');
      sources.set(menuPath, c);
    }
  }

  // 8. preload.js — canlı DOM çevirmeni
  const preloadPath = fileName('preload.js');
  if (sources.has(preloadPath)) {
    const dictFile = path.join(__dirname, '..', 'locales', 'desktop', 'tr.json');
    let dictionary = {};
    if (fs.existsSync(dictFile)) {
      dictionary = JSON.parse(fs.readFileSync(dictFile, 'utf8'));
    }

    Object.assign(dictionary, MENU_LABELS, NOTIFICATION_LABELS, {
      "Open IDE": "IDE'yi Aç",
      "Open Antigravity IDE": "Antigravity IDE'yi Aç",
      "Create Project": "Proje Oluştur",
      "Command Palette": "Komut Paleti",
      "Rename": "Yeniden Adlandır",
      "Unpin": "Sabitlemeyi Kaldır",
      "Archive": "Arşivle",
      "Remote Control": "Uzaktan Kontrol",
      "Split": "Böl",
      "Terminal": "Terminal",
      "Model": "Model",
      "Fast": "Hızlı",
      "Slow": "Yavaş",
      "Medium": "Orta",
      "Low": "Düşük",
      "High": "Yüksek",
      "On": "Açık",
      "Off": "Kapalı",
      "View Usage": "Kullanımı Görüntüle",
      "View usage": "Kullanımı Görüntüle",
      "View plans": "Planları Görüntüle",
      "This account is ineligible for higher rate limits through a Google AI plan at this time.": "Bu hesap şu anda bir Google AI planı aracılığıyla daha yüksek istek limitleri için uygun değildir."
    });

    let preloadContent = sources.get(preloadPath);

    const translatorScript = `
// ═══════════════════════════════════════════════════════════════════
// ANTIGRAVITY DESKTOP TÜRKÇE CANLI ARAYÜZ ÇEVİRMENİ (V3)
// ═══════════════════════════════════════════════════════════════════
(function() {
  const dictionary = ${JSON.stringify(dictionary, null, 2)};
  const localeCatalogs = ${JSON.stringify(languageFile ? localeCatalogs : {})};
  const languageCodes = ${JSON.stringify(languageCodes)};
  const reviewedLabels = ${JSON.stringify(reviewedLabels)};
  const pluginLabels = ${JSON.stringify(pluginLabels)};
  const pluginDescriptions = '[data-testid="customizations-installed"] [data-testid="customization-card"] .text-sm.text-muted-foreground.truncate,[data-testid="plugin-detail"] p.text-muted-foreground.leading-relaxed';
  ${localWorker ? `const collectedPluginDescriptions = new Set();
  {
    try { Object.assign(pluginLabels, electron_1.ipcRenderer.sendSync('antigravity-localization:plugin-labels')); } catch {}
  }` : ''}
  const labelScope = '[data-testid="model-selector-plan-subtitle"],[data-testid="model-selector-plan-locked-header"],[data-testid="model-selector-upgrade-for-access"],[data-testid="model-selector-effort-header"],[data-testid="automation-schedule-editor"],[data-testid="marketplace-filter-menu"],[data-testid="customizations-empty-state"]';
  function reviewedLabel(text, element) {
    if (element?.closest(pluginDescriptions)) {
      if (Object.prototype.hasOwnProperty.call(pluginLabels, text)) return pluginLabels[text];
      ${localWorker ? `if (text.length <= 1200 && text.length >= 12 &&
          !Object.prototype.hasOwnProperty.call(dictionary, text) && !collectedPluginDescriptions.has(text)) {
        collectedPluginDescriptions.add(text);
        try { electron_1.ipcRenderer.send('antigravity-localization:collect-plugin-label', text); } catch {}
      }` : ''}
    }
    if (!element?.closest(labelScope)) return text;
    return Object.prototype.hasOwnProperty.call(reviewedLabels, text) ? reviewedLabels[text] : text;
  }
  const pluginReadmeDictionary = ${JSON.stringify(require('../assets/marketplace/desktop_plugin_readme_dictionary.json'))};
  const localizedReadmes = ${JSON.stringify(languageFile ? require('./desktop_language').localeReadmes : {})};
  const translateDynamic = ${translateDynamic.toString()};
  const translateLocaleDynamic = ${require('./locale_dynamic').translateLocaleDynamic.toString()};
  const translatedTextParts = new WeakMap();
  const liveText = new WeakMap();
  const liveAttributes = new WeakMap();
  let activeLanguage = ${JSON.stringify(languageFile ? 'en' : 'tr')};
  const translatedAttributes = ['placeholder', 'title', 'aria-label', 'data-placeholder', 'aria-placeholder'];
  function setTranslatedText(node, value) {
    if (node.nodeValue === value) return;
    const previous = liveText.get(node);
    liveText.set(node, { source: previous?.translated === node.nodeValue ? previous.source : node.nodeValue, translated: value });
    node.nodeValue = value;
  }
  const harvestEnabled = (() => {
    try { return typeof process !== 'undefined' && !!process.env && process.env.ANTIGRAVITY_TR_HARVEST === '1'; }
    catch (error) { return false; }
  })();
  const harvestSeen = new Set();

  // İsteğe bağlı: çevrilemeyen arayüz metinlerini ana sürece bildirir.
  function harvest(text, element) {
    if (!harvestEnabled || !element?.closest(labelScope) || harvestSeen.size >= 500 || harvestSeen.has(text) || text.length > 200) return;
    if (!/^[A-Z][A-Za-z ]{2,}[A-Za-z .?!…-]*$/.test(text) || !text.includes(' ')) return;
    harvestSeen.add(text);
    try { electron_1.ipcRenderer.send('antigravity-localization:harvest', text); } catch (error) {}
  }



  const shortcutRows = '[data-testid^="shortcut-row-"]';
  const originalShortcutLabels = new WeakMap();
  const shortcutSearches = new WeakMap();
  let nativeView = null;
  const currentCatalog = () => nativeView?.language === activeLanguage ? nativeView.labels
    : activeLanguage === 'tr' ? dictionary : localeCatalogs[activeLanguage] || {};
  const localize = text => Object.hasOwn(currentCatalog(), text) ? currentCatalog()[text] : text;
  const supplemental = (${createSupplementalTranslator.toString()})(
    ${JSON.stringify(version === '2.43.0' ? require('../locales/desktop/updates-2.43.json') : [])}, currentCatalog);
  function translateAccountOrSubagent(text) {
    const match = /^(Account this MCP server uses:|Open Subagent:)(\\s+.+)$/.exec(text);
    return match ? localize(match[1]) + match[2] : text;
  }
  function dynamicLabel(text, element) {
    const audio = element?.matches('[data-testid="side-panel-tab-audio-toggle"]') &&
      /^(Mute|Unmute) (.+)$/.exec(text);
    if (audio) {
      const key = audio[1] === 'Mute' ? 'Mute tab {tab}' : 'Unmute tab {tab}';
      return localize(key).replace('{tab}', () => audio[2]);
    }
    const scoped = translateAccountOrSubagent(text);
    if (scoped !== text) return scoped;
    const revised = supplemental(text);
    if (revised !== text) return revised;
    const localized = translateLocaleDynamic(text, activeLanguage, currentCatalog());
    return localized === text && activeLanguage === 'tr' ? translateDynamic(text) : localized;
  }

  function normalizeShortcutSearch(text) {
    return text.normalize('NFKC').toLocaleLowerCase(activeLanguage).normalize('NFD').replace(/[\\u0300-\\u036f]/g, '').normalize('NFC')
      .replace(/ı/g, 'i').replace(/ß/g, 'ss').replace(/œ/g, 'oe').replace(/ł/g, 'l').trim();
  }

  function filterShortcuts(scope, input, status) {
    const query = normalizeShortcutSearch(input.value);
    const compact = text => text.replace(/\\s*\\+\\s*/g, '+').replace(/\\s+/g, '+');
    let count = 0;
    for (const row of scope.querySelectorAll(shortcutRows)) {
      const bindings = Array.from(row.querySelectorAll('[aria-label^="Shortcut "]'), el => el.getAttribute('aria-label')).join(' ');
      const label = normalizeShortcutSearch([row.textContent, originalShortcutLabels.get(row) || '', bindings].join(' '));
      const matches = !query || label.includes(query) || compact(label).includes(compact(query));
      if (row.hidden === matches) row.hidden = !matches;
      if (matches) count++;
    }
    const message = query && !count ? (activeLanguage === 'tr' ? 'Aramanızla eşleşen klavye kısayolu bulunamadı.' :
      localize('No keyboard shortcuts match your search.')) : '';
    if (status.textContent !== message) status.textContent = message;
    status.hidden = !message;
  }

  function installShortcutSearch() {
    if (!document?.body) return;
    for (const native of document.querySelectorAll('input[type="text"][placeholder]')) {
      if (!['Search shortcuts...', 'Search shortcuts…', localize('Search shortcuts...'), localize('Search shortcuts…')].includes(native.placeholder)) continue;
      const scope = native.parentElement?.parentElement?.parentElement;
      if (!scope || !scope.querySelector(shortcutRows)) continue;
      let search = shortcutSearches.get(native);
      if (!search) {
        const input = native.cloneNode(false);
        input.type = 'search';
        input.value = '';
        input.removeAttribute('id');
        input.setAttribute('data-antigravity-localization-ignore', '');
        const status = document.createElement('p');
        status.className = 'py-4 text-center text-sm text-muted-foreground';
        status.setAttribute('role', 'status');
        status.hidden = true;
        native.hidden = true;
        native.after(input);
        scope.append(status);
        search = { input, status };
        shortcutSearches.set(native, search);
        input.addEventListener('input', event => { if (!event.isComposing) filterShortcuts(scope, input, status); });
        input.addEventListener('compositionend', () => filterShortcuts(scope, input, status));
        input.addEventListener('keydown', event => {
          if (event.isComposing || event.key !== 'Escape' || !input.value) return;
          event.stopPropagation();
          input.value = '';
          filterShortcuts(scope, input, status);
        });
      }
      const placeholder = activeLanguage === 'tr' ? 'Kısayol ara…' : localize('Search shortcuts...');
      if (search.input.placeholder !== placeholder) {
        search.input.placeholder = placeholder;
        search.input.setAttribute('aria-label', placeholder);
      }
      filterShortcuts(scope, search.input, search.status);
    }
  }

  const scheduleDays = {
    Sunday: ['Pazar', 'Paz'], Monday: ['Pazartesi', 'Pzt'],
    Tuesday: ['Salı', 'Sal'], Wednesday: ['Çarşamba', 'Çar'],
    Thursday: ['Perşembe', 'Per'], Friday: ['Cuma', 'Cum'],
    Saturday: ['Cumartesi', 'Cmt']
  };
  const scheduleUnits = { hours: 'saat', week: 'hafta', month: 'ay' };
  const weekdayFormat = new Map();
  function localizedWeekday(day, short = false) {
    if (activeLanguage === 'tr') return scheduleDays[day]?.[short ? 1 : 0];
    const days = Object.keys(scheduleDays);
    const index = days.findIndex(key => key === day || localize(key) === day);
    if (index < 0) return;
    const key = activeLanguage + (short ? '-short' : '-long');
    if (!weekdayFormat.has(key)) weekdayFormat.set(key,
      new Intl.DateTimeFormat(activeLanguage, {weekday: short ? 'short' : 'long', timeZone: 'UTC'}));
    return weekdayFormat.get(key).format(new Date(Date.UTC(2024, 0, 7 + index)));
  }

  function translateAutomationLabel(text, parent) {
    if (text === 'Required' && parent.matches('[data-testid^="new-sidecar-"][data-testid$="-required"],[data-testid^="schedule-editor-"][data-testid$="-required"],[data-testid^="cloud-trigger-editor-"][data-testid$="-required"]')) {
      return activeLanguage === 'tr' ? 'Zorunlu' : localize(text);
    }
    if (text === 'Instructions' && (
      parent.parentElement?.querySelector('[data-testid="new-sidecar-prompt"]') ||
      parent.closest('[data-testid="automation-instructions"]') ||
      parent.querySelector('[data-testid="schedule-editor-instructions-required"]')
    )) {
      return activeLanguage === 'tr' ? 'Talimatlar' : localize(text);
    }
    if (parent.closest('[data-testid="schedule-custom-unit"],[data-testid="schedule-custom-unit-option"]')) {
      return Object.hasOwn(scheduleUnits, text) ? (activeLanguage === 'tr' ? scheduleUnits[text] : localize('Schedule unit ' + text)) : text;
    }
    if (parent.closest('[data-testid="schedule-time"],[data-testid="schedule-time-option"]')) {
      const time = /^(1[0-2]|[1-9]):([0-5]\\d) (AM|PM)$/.exec(text);
      if (time) return String(Number(time[1]) % 12 + (time[3] === 'PM' ? 12 : 0)).padStart(2, '0') + ':' + time[2];
    }
    if (parent.closest('[data-testid="schedule-weekday"],[data-testid="schedule-weekday-option"]')) {
      return localizedWeekday(text) || text;
    }
    if (parent.closest('[data-testid="schedule-day-of-month"],[data-testid="schedule-day-of-month-option"]')) {
      const day = /^(\\d{1,2})(?:st|nd|rd|th)$/.exec(text);
      if (day) return day[1] + (activeLanguage === 'tr' ? '. gün' : '');
    }
    if (parent.closest('[data-testid="automation-schedule-editor"]')) {
      if (parent.matches('span.select-none.text-muted-foreground')) {
        const labels = { on: 'Gün', 'on the': 'Ayın', at: 'Saat' };
        if (Object.prototype.hasOwnProperty.call(labels, text)) return activeLanguage === 'tr' ? labels[text] : localize('Schedule connector ' + text);
      }
      const toggle = parent.closest('[data-testid="schedule-custom"] [aria-label]');
      const name = toggle?.getAttribute('aria-label');
      if (/^[MTWFS]$/.test(text)) {
        if (activeLanguage !== 'tr') return localizedWeekday(name, true) || text;
        const day = scheduleDays[name] || Object.values(scheduleDays).find(labels => labels[0] === name);
        if (day) return day[1];
      }
    }
    return text;
  }


  function translateToolRowLabel(text, element) {
    const messageRow = element.closest('[data-testid="browser-subagent-incoming-message-row"],[data-testid="system-message-row"]');
    if (messageRow && text.startsWith('Message from ')) {
      return 'Mesaj gönderen: ' + text.slice('Message from '.length);
    }

    // The tool title component renders its action and detail in separate spans.
    const title = element.closest('div.flex.flex-row.items-center.overflow-hidden.whitespace-nowrap.text-muted-foreground');
    if (title?.firstElementChild?.contains(element) &&
        !title.firstElementChild.matches('.truncate,.inline-flex')) {
      if (text === 'Ran') return 'Çalıştırıldı:';
    }
    return text;
  }

  function translateTextNode(node) {
    if (!node || node.nodeType !== 3) return;
    const parent = node.parentElement;
    if (!parent) return;
    if (parent.closest?.('#antigravity-localization-interface-language')) return;
    const tag = parent.tagName ? parent.tagName.toLowerCase() : '';
    if (tag === 'script' || tag === 'style' || tag === 'pre' || tag === 'code') return;
    // Lexical yer tutucusu contentEditable kökünün içinde olsa da çevrilmelidir.
    const lexicalPlaceholder = parent.closest && parent.closest('[data-lexical-placeholder="true"]');
    if (parent.isContentEditable && !lexicalPlaceholder) return;
    if (parent.closest && parent.closest('script,style,pre,code,textarea,input,.monaco-editor,[data-antigravity-localization-ignore],[data-lexical-slot],[data-testid="user-message"],[data-testid="user-message-content"],[data-testid="agent-message-bubble"],[data-testid="teammate-message-bubble"],[data-testid="markdown-code-block-preview"]')) return;
    const pluginReadme = parent.closest('#plugin-detail-tabpanel section[aria-label="Readme"] [data-markdown-root]');
    if (parent.closest('.markdown,[data-markdown-root]') && !pluginReadme && !parent.closest('[role=tooltip],[data-testid=code-block-preview-button],[data-testid=code-block-raw-button]')) return;
    // Command and agent identifiers in catalog rows are distinct from their descriptions.
    if (parent.closest('[data-testid="doc-row-title"]') &&
        parent.closest('[data-testid="customizations-installed"],[data-testid="plugin-detail"],[data-testid="project-customizations-content"]')) return;
    const isTurkish = activeLanguage === 'tr';
    const textDictionary = pluginReadme ? (isTurkish ? pluginReadmeDictionary : localizedReadmes[activeLanguage] || {}) : currentCatalog();

    const val = node.nodeValue;
    if (!val) return;
    const trimmed = val.trim();
    if (!trimmed) return;
    if (activeLanguage === 'en') return;
    const more = /^Show ([\\d,]+) more(?:\\.{3}|…)?$/i.exec(trimmed);
    if (more && parent.closest('[data-testid="fast-pick-viewport"]')) {
      const prompt = parent.closest('[data-testid="fast-pick-viewport"]').querySelector('[data-testid="fastpick-input"]')?.placeholder;
      const filePicker = ['Search for files in the project...', 'Search files...'].some(text => prompt === text || prompt === localize(text));
      const quantity = Number(more[1].replaceAll(',', ''));
      const plural = new Intl.PluralRules(activeLanguage).select(quantity);
      const label = textDictionary['Show {count} more files#' + plural] || textDictionary['Show {count} more files'];
      if (filePicker && label) {
        setTranslatedText(node, val.replace(trimmed, () => label.replace('{count}', quantity.toLocaleString(activeLanguage))));
        return;
      }
    }
    const offline = /^(.*[·•]\\s*)Offline$/.exec(trimmed);
    if (offline) {
      const result = offline[1] + localize('Offline');
      if (result !== trimmed) setTranslatedText(node, val.replace(trimmed, () => result));
      return;
    }
    const shortcutRow = parent.closest(shortcutRows);
    if (shortcutRow && !originalShortcutLabels.has(shortcutRow)) originalShortcutLabels.set(shortcutRow, shortcutRow.textContent);
    const originalText = part => (liveText.get(part)?.source ?? part.nodeValue ?? '').trim();
    if (trimmed === 'later.' && ![...parent.childNodes].some(part =>
      part.nodeType === 3 && originalText(part).startsWith('Powered by Gemini Live'))) return;
    if (trimmed === 'restore_page' && !parent.childElementCount && parent.closest('[data-testid="fast-pick-viewport"]')) {
      setTranslatedText(node, '↶');
      return;
    }
    if (trimmed.startsWith('Search Google for ')) {
      const result = dynamicLabel(trimmed);
      if (result !== trimmed) setTranslatedText(node, val.replace(trimmed, () => result));
      return;
    }
    const legalHelpTail = 'to ask for content changes for legal reasons.';
    if (trimmed === 'Visit' || trimmed === legalHelpTail) {
      const link = [...parent.children].find(child => child.matches('a') &&
        [...child.childNodes].some(part => originalText(part) === 'Legal Help'));
      const otherText = trimmed === 'Visit' ? legalHelpTail : 'Visit';
      if (link && [...parent.childNodes].some(part => part.nodeType === 3 && originalText(part) === otherText)) {
        const [before, after] = localize('Visit {link} to ask for content changes for legal reasons.').split('{link}');
        setTranslatedText(node, trimmed === 'Visit' ? before : after);
        return;
      }
    }
    const apiKeyHelp = (trimmed === 'Add' || trimmed === 'to use Gemini models at API pricing for chats on this computer.') &&
      [...parent.querySelectorAll('a')].some(link =>
        [...link.childNodes].some(part => originalText(part) === 'your Google AI Studio key'));
    if (trimmed === 'Free' && parent.closest('[data-testid="context-usage-panel"]')) {
      setTranslatedText(node, val.replace(trimmed, isTurkish ? 'Kullanılabilir' : localize('Available context capacity')));
      return;
    }
    if (trimmed === 'Inactive' && parent.closest('[data-testid="gemini-api-key-row"]')) {
      setTranslatedText(node, val.replace(trimmed, isTurkish ? 'Etkin değil' : localize('Inactive')));
      return;
    }
    if (trimmed === 'Add' && apiKeyHelp) {
      const spacing = /^(ja|zh-)/.test(activeLanguage) ? '' : ' ';
      setTranslatedText(node, (isTurkish ? 'Gemini modellerini bu bilgisayardaki sohbetlerde API fiyatlarıyla kullanmak için' : localize('API key help before link')) + spacing);
      return;
    }
    if (trimmed === 'to use Gemini models at API pricing for chats on this computer.' && apiKeyHelp) {
      const spacing = /^(ja|ko|zh-)/.test(activeLanguage) ? '' : ' ';
      setTranslatedText(node, spacing + (isTurkish ? 'ekleyin.' : localize('API key help after link')));
      return;
    }
    if (trimmed === 'including' && parent.querySelector('strong') &&
        [...parent.childNodes].some(part => originalText(part) === 'Permanently delete')) {
      setTranslatedText(node, ', ' + (isTurkish ? 'şu içeriklerle birlikte:' : localize('including')) + ' ');
      return;
    }
    if (isTurkish && trimmed === 'from' && pluginReadme?.querySelector('h1')?.textContent.trim() === 'Gemini API' &&
        parent.closest('li')?.textContent.includes('client.models.generate_content')) {
      setTranslatedText(node, val.replace(trimmed, 'şuradan:'));
      return;
    }
    const reviewed = isTurkish ? reviewedLabel(trimmed, parent) : trimmed;
    if (reviewed !== trimmed) {
      setTranslatedText(node, val.replace(trimmed, reviewed));
      return;
    }
    const toolLabel = isTurkish ? translateToolRowLabel(trimmed, parent) : trimmed;
    if (toolLabel !== trimmed) {
      setTranslatedText(node, val.replace(trimmed, toolLabel));
      return;
    }
    const automationLabel = translateAutomationLabel(trimmed, parent);
    if (automationLabel !== trimmed) {
      setTranslatedText(node, val.replace(trimmed, automationLabel));
      return;
    }
    // Electron can display the xhigh setting as "Extra" in the model picker.
    if (trimmed === 'Extra' && parent.closest('[data-testid="model-selector-effort-option"][data-effort="xhigh"]')) {
      setTranslatedText(node, val.replace(trimmed, isTurkish ? 'Çok yüksek' : localize('Extra High')));
      return;
    }
    if (parent.matches('span[data-screenshot-volatile="true"].min-w-4.text-right.tabular-nums')) {
      const timestamp = /^(\\d+)(mo|d|h|m|s)$/.exec(trimmed);
      if (timestamp) {
        const unit = isTurkish ? ({mo:'ay',d:'gün',h:'sa',m:'dk',s:'sn'}[timestamp[2]]) : localize('Time unit ' + timestamp[2]);
        setTranslatedText(node, val.replace(trimmed, timestamp[1] + ' ' + unit));
        return;
      }
    }

    // Match the complete React text run before translating standalone words such as "No".
    let first = node;
    while (first.previousSibling && first.previousSibling.nodeType === 3) first = first.previousSibling;
    const parts = [];
    for (let part = first; part && part.nodeType === 3; part = part.nextSibling) parts.push(part);
    if (parts.length > 1) {
      const originals = parts.map(part => {
        const previous = translatedTextParts.get(part);
        return previous && part.nodeValue === previous.translated ? previous.source : part.nodeValue;
      });
      const raw = originals.join('');
      const combined = raw.trim().replace(/\\s+/g, ' ');
      const approved = isTurkish ? reviewedLabel(combined, parent) : combined;
      const combinedTranslation = approved !== combined ? approved : Object.prototype.hasOwnProperty.call(textDictionary, combined) ? textDictionary[combined] : pluginReadme ? combined : dynamicLabel(combined);
      if (combinedTranslation !== combined) {
        for (let i = 0; i < parts.length; i++) {
          const translated = i === 0 ? raw.replace(raw.trim(), () => combinedTranslation) : '';
          translatedTextParts.set(parts[i], { source: originals[i], translated });
          setTranslatedText(parts[i], translated);
        }
        return;
      }
      for (let i = 0; i < parts.length; i++) {
        if (!translatedTextParts.has(parts[i])) continue;
        translatedTextParts.delete(parts[i]);
        if (parts[i].nodeValue !== originals[i]) parts[i].nodeValue = originals[i];
        liveText.delete(parts[i]);
      }
      if (isTurkish && !pluginReadme) harvest(combined, parent);
    }
    const normalized = trimmed.replace(/\\s+/g, ' ');
    const translated = Object.prototype.hasOwnProperty.call(textDictionary, trimmed) ? textDictionary[trimmed] :
      Object.prototype.hasOwnProperty.call(textDictionary, normalized) ? textDictionary[normalized] : pluginReadme ? trimmed : dynamicLabel(normalized);
    if (['Enter Queues after the turn', 'Alt+Enter Sends immediately', 'Alt+Enter On empty prompt, sends next in queue', 'Queues after the turn', 'Sends immediately', 'On empty prompt, sends next in queue'].includes(trimmed)) {
      parent.style.whiteSpace = 'normal';
      parent.style.overflowWrap = 'anywhere';
      parent.style.minWidth = '0';
    }
    if (translated !== trimmed) {
      setTranslatedText(node, val.replace(trimmed, () => translated));
    } else if (isTurkish && !pluginReadme) {
      harvest(normalized, parent);
    }
  }

  function rewriteAttributes(el) {
    if (!el || el.nodeType !== 1) return;
    if (activeLanguage !== 'tr') {
      const catalog = localeCatalogs[activeLanguage];
      if (!catalog) return;
      if (el.closest?.('[data-testid="user-message"],[data-testid="user-message-content"],[data-testid="agent-message-bubble"],[data-antigravity-localization-ignore]')) return;
      for (const name of translatedAttributes) {
        const key = el.getAttribute(name)?.trim();
        if (!key) continue;
        const scheduleAria = name === 'aria-label' && el.closest('[data-testid="automation-schedule-editor"]') && localizedWeekday(key);
        const translated = scheduleAria || (Object.hasOwn(catalog, key) ? catalog[key] : dynamicLabel(key, name === 'aria-label' ? el : undefined));
        if (translated !== key) el.setAttribute(name, translated);
      }
      return;
    }
    if (el.placeholder && Object.prototype.hasOwnProperty.call(dictionary, el.placeholder.trim()) && dictionary[el.placeholder.trim()] !== el.placeholder) {
      el.placeholder = dictionary[el.placeholder.trim()];
    }
    const toolTitle = el.title && translateToolRowLabel(el.title.trim(), el);
    if (toolTitle && toolTitle !== el.title.trim()) {
      el.title = toolTitle;
    } else if (el.title && Object.prototype.hasOwnProperty.call(dictionary, el.title.trim()) && dictionary[el.title.trim()] !== el.title) {
      el.title = dictionary[el.title.trim()];
    } else if (el.title) {
      const key = el.title.trim();
      if (/^\\d+ questions?$/.test(key)) el.title = translateDynamic(key);
      else {
        const value = dynamicLabel(key);
        if (value !== key) el.title = value;
      }
    }
    const aria = el.getAttribute('aria-label');
    if (aria && el.closest('[data-testid="automation-schedule-editor"]')) {
      const scheduleLabels = { Time: 'Saat', Days: 'Günler', 'How often': 'Tekrarlama sıklığı', 'Day of the week': 'Haftanın günü', 'Number of hours': 'Saat sayısı', 'Repeat unit': 'Tekrarlama birimi', 'Day of the month': 'Ayın günü' };
      const scheduleAria = scheduleDays[aria]?.[0] || scheduleLabels[aria];
      if (scheduleAria) {
        el.setAttribute('aria-label', scheduleAria);
      }
    }
    if (aria && el.getAttribute('aria-label') === aria && Object.prototype.hasOwnProperty.call(dictionary, aria.trim()) && dictionary[aria.trim()] !== aria) {
      el.setAttribute('aria-label', dictionary[aria.trim()]);
    } else if (aria && el.getAttribute('aria-label') === aria) {
      const dynamicAria = dynamicLabel(aria.trim(), el);
      if (dynamicAria !== aria.trim()) el.setAttribute('aria-label', dynamicAria);
    }
    const dataPh = el.getAttribute('data-placeholder');
    if (dataPh && Object.prototype.hasOwnProperty.call(dictionary, dataPh.trim()) && dictionary[dataPh.trim()] !== dataPh) {
      el.setAttribute('data-placeholder', dictionary[dataPh.trim()]);
    }
    const ariaPh = el.getAttribute('aria-placeholder');
    if (ariaPh && Object.prototype.hasOwnProperty.call(dictionary, ariaPh.trim()) && dictionary[ariaPh.trim()] !== ariaPh) {
      el.setAttribute('aria-placeholder', dictionary[ariaPh.trim()]);
    }
  }

  function translateAttributes(el) {
    if (!el || el.nodeType !== 1 || el.closest?.('#antigravity-localization-interface-language')) return;
    const previous = liveAttributes.get(el) || new Map();
    const before = translatedAttributes.map(name => el.getAttribute(name));
    rewriteAttributes(el);
    translatedAttributes.forEach((name, index) => {
      const old = before[index];
      const next = el.getAttribute(name);
      const remembered = previous.get(name);
      if (old !== next) previous.set(name, { source: remembered?.translated === old ? remembered.source : old, translated: next });
      else if (remembered && remembered.translated !== old) previous.delete(name);
    });
    if (previous.size) liveAttributes.set(el, previous);
  }

  function translateTree(root) {
    if (!root) return;
    // The consent sentence can be split across inline elements before its policy links.
    if (activeLanguage === 'tr' && root.querySelectorAll) {
      const candidates = Array.from(root.querySelectorAll('label,div,p,span')).reverse();
      for (const el of candidates) {
        if (el.closest('.markdown,[data-markdown-root],[data-testid="user-message"],[data-testid="agent-message-bubble"],[data-testid="teammate-message-bubble"],[data-antigravity-localization-ignore]')) continue;
        const link = el.querySelector('a');
        if (!link || !/^Yes, I agree to help improve Antigravity/.test(el.textContent.trim())) continue;
        const range = document.createRange();
        range.selectNodeContents(el);
        range.setEndBefore(link);
        const prefix = range.toString().replace(/\\s+/g, ' ').trim();
        if (!prefix.includes('Interactions data, subject to the')) continue;
        const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
        const beforeLink = [];
        let part;
        while ((part = walker.nextNode())) {
          if (link.contains(part)) break;
          if (!part.parentElement.closest('button,input,a')) beforeLink.push(part);
        }
        if (beforeLink.length) {
          setTranslatedText(beforeLink[0], 'Evet, Google Antigravity Hizmet Şartları ve Google Gizlilik Politikası kapsamında Google’ın etkileşim verilerimi toplamasına ve kullanmasına izin vererek Antigravity’nin geliştirilmesine katkıda bulunmayı kabul ediyorum. İlgili koşullar: ');
          for (let i = 1; i < beforeLink.length; i++) setTranslatedText(beforeLink[i], '');
        }
      }
    }
    if (root.nodeType === 3) {
      translateTextNode(root);
      return;
    }
    if (root.nodeType === 1) {
      translateAttributes(root);
    }

    try {
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null, false);
      let n;
      while ((n = walker.nextNode())) {
        translateTextNode(n);
      }
    } catch (e) {}

    if (root.querySelectorAll) {
      try {
        const els = root.querySelectorAll('[placeholder],[title],[aria-label],[data-placeholder],[aria-placeholder]');
        for (let i = 0; i < els.length; i++) {
          translateAttributes(els[i]);
        }
      } catch (e) {}
    }
  }

  function restoreTree(root) {
    const restoreText = node => {
      const record = liveText.get(node);
      if (record && node.nodeValue === record.translated) node.nodeValue = record.source;
      liveText.delete(node);
      translatedTextParts.delete(node);
    };
    const restoreAttrs = element => {
      const records = liveAttributes.get(element);
      if (!records) return;
      for (const [name, record] of records) {
        if (element.getAttribute(name) !== record.translated) continue;
        if (record.source === null) element.removeAttribute(name);
        else element.setAttribute(name, record.source);
      }
      liveAttributes.delete(element);
    };
    if (root.nodeType === 3) return restoreText(root);
    if (root.nodeType === 1) restoreAttrs(root);
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let node; (node = walker.nextNode());) restoreText(node);
    for (const element of root.querySelectorAll?.(translatedAttributes.map(name => '[' + name + ']').join(',')) || []) restoreAttrs(element);
  }

  function initTranslator() {
    const options = { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['placeholder', 'title', 'aria-label', 'data-placeholder', 'aria-placeholder'] };
    const observedRoot = document.documentElement || document.body;
    if (!observedRoot) return;
    const nativeSettings = ${version === '2.43.0'} && location.protocol === ${JSON.stringify(hubProtocol)} &&
      ['127.0.0.1', 'localhost'].includes(location.hostname);
    let nativeOwnsLocale = false;
    const resolveSearch = ${require('./settings_search').resolveSettingsQuery.toString()};
    const refreshSettingsSearch = document.body ? (
      ${require('./settings_search').installSettingsSearch.toString()}
    )(currentCatalog, (query, catalog) => {
      if (nativeOwnsLocale) return query;
      const resolved = resolveSearch(query, catalog);
      return nativeSettings && /^(?:interface|patch) language$/i.test(resolved) ? 'Language' : resolved;
    }, localize, () => nativeOwnsLocale) : () => {};
    const observer = new MutationObserver((mutations) => {
      observer.disconnect();
      try {
      if (activeLanguage === 'en') {
        for (const mutation of mutations) {
          if (mutation.type === 'childList') for (const child of mutation.addedNodes) restoreTree(child);
        }
        return;
      }
      for (let i = 0; i < mutations.length; i++) {
        const m = mutations[i];
        if (m.type === 'childList') {
          for (let j = 0; j < m.addedNodes.length; j++) {
            translateTree(m.addedNodes[j]);
          }
        } else if (m.type === 'characterData') {
          translateTextNode(m.target);
        } else if (m.type === 'attributes') {
          translateAttributes(m.target);
        }
      }
      installShortcutSearch();
      } finally { observer.observe(observedRoot, options); }
    });
    const originalDirection = document.documentElement.getAttribute('dir');
    const originalBodyDirection = document.body?.getAttribute('dir');
    const originalBodyLanguage = document.body?.getAttribute('lang');
    const applyLanguage = (language, reloadNative = true) => {
      activeLanguage = languageCodes.includes(language) ? language : ${JSON.stringify(languageFile ? 'en' : 'tr')};
      const rtl = activeLanguage === 'ar' || activeLanguage === 'ur';
      if (nativeSettings && document.body) {
        const direction = !nativeOwnsLocale && rtl ? 'rtl' : originalBodyDirection;
        const bodyLanguage = nativeOwnsLocale ? originalBodyLanguage : activeLanguage;
        if (direction) document.body.dir = direction;
        else document.body.removeAttribute('dir');
        if (bodyLanguage) document.body.lang = bodyLanguage;
        else document.body.removeAttribute('lang');
      } else {
        document.documentElement.lang = activeLanguage;
        if (rtl) document.documentElement.dir = 'rtl';
        else if (originalDirection === null) document.documentElement.removeAttribute('dir');
        else document.documentElement.dir = originalDirection;
      }
      observer.disconnect();
      try {
        if (document.body) {
          restoreTree(document.body);
        }
        if (activeLanguage === 'en' && document.body) {
          for (const native of document.querySelectorAll('input[type="text"][placeholder]')) {
            const search = shortcutSearches.get(native);
            if (!search) continue;
            const scope = native.parentElement?.parentElement?.parentElement;
            if (scope) {
              search.input.value = '';
              filterShortcuts(scope, search.input, search.status);
            }
            search.input.remove();
            search.status.remove();
            native.hidden = false;
            shortcutSearches.delete(native);
          }
        }
        if (activeLanguage !== 'en' && document.body) translateTree(document.body);
        if (activeLanguage !== 'en') installShortcutSearch();
        refreshSettingsSearch();
      } finally { observer.observe(observedRoot, options); }
      if (${Boolean(languageFile)} && reloadNative && useNativeCatalog && activeLanguage !== 'en') {
        const selected = activeLanguage;
        loadNative(selected).then(labels => {
          if (!labels || activeLanguage !== selected) return;
          nativeView = { language: selected, labels: { ...labels, ...(selected === 'tr' ? dictionary : localeCatalogs[selected]) } };
          applyLanguage(selected, false);
        });
      }
    };
    ${languageFile ? `const channel = ${JSON.stringify(require('./desktop_language').LANGUAGE_CHANNEL)};
    const requestLanguage = value => electron_1.ipcRenderer.sendSync(channel, value);
    let interfaceLanguage;
    try { interfaceLanguage = requestLanguage(); } catch {}
    const localHub = location.protocol === ${JSON.stringify(hubProtocol)} && ['127.0.0.1', 'localhost'].includes(location.hostname);
    const useNativeCatalog = localHub && ${NATIVE_CATALOG_VERSIONS.has(version)};
    const loadNative = (${require('./desktop_language').createNativeCatalogLoader.toString()})();
    const readNativeLocale = () => {
      const code = document.documentElement.lang.toLowerCase();
      if (/^zh-(?:hans|cn|sg)/.test(code)) return 'zh-Hans';
      if (/^zh-(?:hant|tw|hk)/.test(code)) return 'zh-Hant';
      if (code === 'pt-br') return 'pt-BR';
      if (code === 'es-419') return 'es-419';
      return code.split('-')[0] || 'en';
    };
    let nativeLocale = nativeSettings ? readNativeLocale() : 'en';
    nativeOwnsLocale = nativeLocale !== 'en';
    if (nativeOwnsLocale) {
      applyLanguage(nativeLocale);
      try { requestLanguage({nativeLanguage:activeLanguage}); } catch {}
    } else {
      applyLanguage(nativeSettings ? interfaceLanguage?.preferred : interfaceLanguage?.active);
    }
    if (localHub && ${languageFile === ':portable:' && PATCH_UPDATE_VERSIONS.has(version)}) {
      (${installPatchUpdateStatus.toString()})(electron_1.ipcRenderer, localize);
    }
    if (localHub && ${['2.41.1', '2.41.3', '2.42.0', '2.43.0'].includes(version)}) {
      (${require('./winter').installWinterTouches.toString()})({
        iceTextures: ${JSON.stringify(version === '2.43.0'
          ? Object.fromEntries(['start','end'].map(side => [side, 'data:image/png;base64,' +
            fs.readFileSync(path.join(__dirname, '..', 'assets', 'winter', 'hoarfrost-' + side + '.png')).toString('base64')]))
          : null)}
      });
    }
    const syncSelector = localHub
      ? (${require('./desktop_language').installLanguageSelector.toString()})({...interfaceLanguage, nativeOwnsLocale}, value => {
          const result = requestLanguage(value);
          if (result?.active === value) applyLanguage(result.active);
          return result && {...result, nativeOwnsLocale};
        }, languageCodes, localeCatalogs, ${NATIVE_CATALOG_VERSIONS.has(version)}, nativeSettings) : null;
    if (nativeSettings) {
      const nativeObserver = new MutationObserver(() => {
        const selected = readNativeLocale();
        if (selected === nativeLocale) return;
        nativeLocale = selected;
        nativeOwnsLocale = selected !== 'en';
        let preference;
        try { preference = requestLanguage()?.preferred; } catch {}
        preference ||= interfaceLanguage?.preferred || 'en';
        applyLanguage(nativeOwnsLocale ? selected : preference);
        try { requestLanguage({nativeLanguage:activeLanguage}); } catch {}
        syncSelector?.({active:activeLanguage, preferred:preference, nativeOwnsLocale});
      });
      nativeObserver.observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
      window.addEventListener('pagehide', () => nativeObserver.disconnect(), {once:true});
    }
    let syncFont;
    if (localHub) {
      try {
        syncFont = (${require('./desktop_language').installFontSelector.toString()})(interfaceLanguage,
          requestLanguage, electron_1.webFrame,
          ${JSON.stringify(fs.readFileSync(path.join(__dirname, '..', 'assets', 'fonts', 'DM-Sans.ttf')).toString('base64'))},
          localeCatalogs);
      } catch {}
    }
    electron_1.ipcRenderer.on(channel, (_event, state) => {
      if (!languageCodes.includes(state.active)) return;
      if (!nativeOwnsLocale && state.active !== activeLanguage) applyLanguage(state.active);
      syncSelector?.({...state, active:activeLanguage, nativeOwnsLocale});
      try { syncFont?.(state); } catch {}
    });` : `applyLanguage('tr');`}
    window.addEventListener('pagehide', () => observer.disconnect(), { once: true });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initTranslator);
  } else {
    initTranslator();
  }
})();
`;

    const marker = 'ANTIGRAVITY DESKTOP TÜRKÇE CANLI ARAYÜZ ÇEVİRMENİ';
    const markerIndex = preloadContent.indexOf(marker);
    if (markerIndex >= 0) {
      const start = preloadContent.lastIndexOf('// ═', markerIndex);
      const end = preloadContent.indexOf('\n})();', markerIndex);
      if (start < 0 || end < 0 || preloadContent.slice(end + 6).trim()) {
        throw new Error('Eski çeviri katmanının sınırları doğrulanamadı.');
      }
      preloadContent = preloadContent.slice(0, start).trimEnd();
    }

    preloadContent = preloadContent.trimEnd() + '\n' + translatorScript;
    sources.set(preloadPath, preloadContent);
  }

  for (const [name, source] of sources) new vm.Script(source, { filename: name });
  if (languageFile) {
    const { nativeLanguageSource } = require('./desktop_language');
    for (const [name, original] of input) {
      if (name === preloadPath || (name !== updaterPath && original === sources.get(name))) continue;
      sources.set(name, nativeLanguageSource(name, original, sources.get(name), languageFile, MENU_LABELS, hubProtocol));
    }
  }
  return sources;
}

function readReviewedLabels(paths, version) {
  if (!paths.desktop.userConfigPath) return {};
  const file = ['antigravity-localization', legacyLocalePrefix]
    .map(prefix => path.join(paths.desktop.userConfigPath, prefix + '-reviewed-' + version + '.json'))
    .find(candidate => fs.existsSync(candidate));
  if (!file) return {};
  if (fs.statSync(file).size > 128 * 1024) throw new Error('Onaylı çeviri dosyası çok büyük.');
  const entries = JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
  if (!entries || typeof entries !== 'object' || Array.isArray(entries)) {
    throw new Error('Onaylı çeviri dosyası bir JSON nesnesi olmalı.');
  }
  return Object.fromEntries(Object.entries(entries).filter(([key, value]) =>
    !['__proto__', 'constructor', 'prototype'].includes(key) && key.length <= 200 &&
    typeof value === 'string' && value.trim().length > 0 && value.length <= 300));
}

async function patchDesktopApp(paths) {
  try {
    const asar = await import('@electron/asar');
    const archive = path.join(paths.desktop.appPath, 'resources', 'app.asar');
    asar.uncacheAll();
    const version = JSON.parse(asar.extractFile(archive, 'package.json').toString()).version;
    if (!SUPPORTED_VERSIONS.includes(version)) {
      throw new Error(`Desktop ${version} henüz doğrulanmadı; desteklenen sürümler: ${SUPPORTED_VERSIONS.join(', ')}.`);
    }
    const names = ['loadingOverlay.js', 'provisionSplash.js', 'tray.js', 'menu.js', 'preload.js', 'main.js', 'ipcHandlers.js', 'updater.js'];
    const readSources = file => new Map(names.map(name => {
      const key = 'dist/' + name;
      return [key, asar.extractFile(file, path.normalize(key)).toString('utf8')];
    }));
    const installed = readSources(archive);
    const languageFile = LANGUAGE_PICKER_VERSIONS.has(version) && paths.desktop.backupPath
      ? path.join(path.dirname(paths.desktop.backupPath), 'interface-language.txt') : null;
    const isPatched = sources => sources.get('dist/preload.js').includes('ANTIGRAVITY DESKTOP TÜRKÇE CANLI ARAYÜZ ÇEVİRMENİ');
    let sources = installed;
    if (languageFile && isPatched(installed)) {
      const directory = paths.desktop.backupPath;
      const candidates = fs.existsSync(directory) ? fs.readdirSync(directory).filter(name => /^app\.asar\.backup-\d+-[a-f0-9]+$/.test(name)).sort() : [];
      for (const name of candidates) {
        try {
          const candidate = path.join(directory, name);
          if (JSON.parse(asar.extractFile(candidate, 'package.json')).version !== version) continue;
          const original = readSources(candidate);
          if (!isPatched(original)) { sources = original; break; }
        } catch { /* Skip unreadable backups. */ }
      }
      if (sources === installed) throw new Error(`Dil seçici için özgün ${version} arşiv yedeği bulunamadı.`);
    }
    const workerFile = paths.desktop.backupPath && path.join(path.dirname(paths.desktop.backupPath), 'yerel-ceviri', 'localization-runtime.cjs');
    const localWorker = workerFile && fs.existsSync(workerFile) ? { module: workerFile, node: process.execPath } : null;
    const next = transformDesktopSources(sources, version, readReviewedLabels(paths, version), {}, localWorker, languageFile);
    const changes = new Map([...next].filter(([name, value]) => value !== installed.get(name)).map(([name, value]) => [name, Buffer.from(value)]));
    if (languageFile) {
      for (const [name, value] of changes) new (require('node:vm').Script)(value.toString('utf8'), { filename: name });
    }
    if (!changes.size) return { success: true, changedFiles: [], message: 'Yama zaten güncel.' };
    return await rewriteArchive(archive, changes, paths.desktop.backupPath);
  } catch (error) {
    return { success: false, reason: error.message };
  }
}

async function restoreDesktopApp(paths, selectedBackup) {
  const archive = path.join(paths.desktop.appPath, 'resources', 'app.asar');
  try {
    if (selectedBackup) return await restoreArchive(archive, path.resolve(selectedBackup), paths.desktop.backupPath);

    const asar = await import('@electron/asar');
    asar.uncacheAll();
    const readVersion = file => JSON.parse(asar.extractFile(file, 'package.json').toString('utf8')).version;
    const version = readVersion(archive);
    const directory = path.dirname(archive);
    const directories = new Set([directory, paths.desktop.backupPath].filter(dir => dir && fs.existsSync(dir)));
    const backups = Array.from(directories).flatMap(dir => fs.readdirSync(dir)
      .map(name => ({ file: path.join(dir, name), match: /^app\.asar\.backup-(\d+)-[a-f0-9]+$/.exec(name) }))
      .filter(entry => entry.match))
      .sort((a, b) => Number(a.match[1]) - Number(b.match[1]));
    const candidates = [archive + '.bak', ...backups.map(entry => entry.file)];
    const backup = candidates.find(file => {
      try { return readVersion(file) === version; }
      catch { return false; }
    });
    if (!backup) return { restored: false, reason: `Desktop ${version} için okunabilir bir yedek bulunamadı.` };
    return await restoreArchive(archive, backup, paths.desktop.backupPath);
  } catch (error) {
    return { restored: false, reason: error.message };
  }
}

module.exports = { patchDesktopApp, restoreDesktopApp, transformDesktopSources, MENU_LABELS, NOTIFICATION_LABELS, SUPPORTED_VERSIONS, VERIFIED_DESKTOP_VERSIONS };
