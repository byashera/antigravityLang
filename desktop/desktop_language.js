const LANGUAGE_CHANNEL = 'antigravity-localization:interface-language';
const additionalLanguages = ['cs', 'ro', 'sv', 'fil', 'ms', 'fi', 'kk', 'es-419'];
const languageCodes = ['en', 'tr', 'de', 'es', 'fr', 'pt-BR', 'it', 'nl', 'pl', 'uk', 'ru', 'ja', 'ko', 'zh-Hans', 'zh-Hant', 'ar', 'id', 'vi', 'th', 'hi', 'bn', 'ur', ...additionalLanguages];
const translatedCodes = languageCodes.filter(code => code !== 'en' && code !== 'tr');
const localeCatalogs = {
  en: require('../locales/desktop/en.json'),
  ...Object.fromEntries(translatedCodes.map(code => [code, require('../locales/desktop/' + code + '.json')]))
};
const localeReadmes = Object.fromEntries(translatedCodes.filter(code => !additionalLanguages.includes(code))
  .map(code => [code, require('../locales/desktop/readme/' + code + '.json')]));
const nativeDialogKeys = new Set([
  'Confirm Quit', 'Are you sure you want to quit?', 'There may be agents or background tasks running.',
  'WSL distro not found', 'The WSL distro "{distro}" is no longer installed.', 'Antigravity opened on Windows instead.',
  'Folder is on the Windows filesystem', 'Open workspace', 'Open workspaces', 'Select Download Folder'
]);
const turkishNativeText = Object.fromEntries(
  [...nativeDialogKeys, 'Cancel', 'Quit', 'Check for Updates', 'No updates available']
    .map(key => [key, require('../locales/desktop/tr.json')[key]])
    .filter(([, value]) => typeof value === 'string'));

function preferencePath(file) {
  if (file !== ':portable:') return JSON.stringify(file);
  return "require('node:path').join(require('electron').app.getPath('userData'), 'interface-language.txt')";
}

// The bundled Swarm board is a separate document. Restrict its translations
// to the board controls and never traverse member names, posts or code.
function translateSwarmControls(labels) {
  const key = Symbol.for('antigravity-localization.swarm');
  const state = window[key] ||= {originals:new WeakMap()};
  state.pending?.disconnect();
  clearTimeout(state.timeout);
  const ready = () => document.querySelector('[data-testid="swarm-empty-title"]') && document.querySelector('[data-testid="swarm-empty-body"]');
  // The sidecar can populate the existing document after its load event.
  if (!ready()) {
    const pending = state.pending = new MutationObserver(() => {
      if (window.document && ready()) translateSwarmControls(labels);
    });
    pending.observe(document, {childList:true, subtree:true});
    state.timeout = setTimeout(() => pending.disconnect(), 15000);
    return;
  }
  state.observer?.disconnect();
  const refresh = () => {
    state.observer.disconnect();
    if (!window.document?.body) return;
    for (const el of document.querySelectorAll('[data-testid="swarm-empty-title"],[data-testid="swarm-empty-body"],.empty-hint,.loading-caption,.feed-empty-title,#ov-open-coord,#swarm-clear-filters,[data-testid="swarm-clear-filters"]')) {
      for (const node of el.childNodes) {
        if (node.nodeType !== 3) continue;
        const prior = state.originals.get(node);
        const raw = prior?.translated === node.data ? prior.source : node.data;
        const value = raw.trim();
        if (!Object.hasOwn(labels, value)) continue;
        const translated = raw.replace(value, () => labels[value]);
        state.originals.set(node, {source:raw, translated});
        if (node.data !== translated) node.data = translated;
      }
    }
    const search = document.querySelector('[data-testid="swarm-search"]');
    if (search) {
      search.placeholder = labels.Search;
      search.setAttribute('aria-label', labels['Search posts']);
    }
    state.observer.observe(document.body, {childList:true, subtree:true, characterData:true});
  };
  state.observer = new MutationObserver(refresh);
  refresh();
}

function watchSwarmFrames(electron, getLabels, updateBoard, protocol) {
  const localize = frame => {
    try {
      if (!frame?.parent) return;
      const top = new URL(frame.top.url);
      if (top.protocol !== protocol || !['127.0.0.1','localhost'].includes(top.hostname)) return;
      const url = new URL(frame.url);
      const parent = new URL(frame.parent.url);
      const isShim = u => u.protocol === 'https:' && u.hostname.endsWith('.scf.usercontent.goog') &&
        u.pathname === '/antigravity-sidecar/shim.html' && u.searchParams.get('origin') === top.origin;
      const direct = parent.origin === top.origin && url.protocol === 'http:' &&
        ['127.0.0.1','localhost'].includes(url.hostname) && url.port && url.searchParams.has('token');
      const hosted = parent.origin === top.origin && isShim(url);
      const nested = isShim(parent) && (['about:srcdoc','about:blank'].includes(frame.url) ||
        (url.protocol === 'blob:' && url.origin === parent.origin));
      const plugin = parent.origin === top.origin && url.protocol === 'plugin:' &&
        !url.username && !url.password && !url.port &&
        /^swarm--swarm_board-[0-9]+$/.test(url.hostname);
      if (!direct && !hosted && !nested && !plugin) return;

      frame.executeJavaScript('(' + updateBoard.toString() + ')(' + JSON.stringify(getLabels()) + ')').catch(() => {});
    } catch { /* Frame closed during navigation. */ }
  };
  electron.app?.on?.('web-contents-created', (_, contents) => {
    contents.on('did-frame-finish-load', (_event, main, processId, routingId) => {
      if (!main) localize(electron.webFrameMain?.fromId(processId, routingId));
    });
  });
  return contents => {
    for (const frame of contents.mainFrame?.framesInSubtree || []) localize(frame);
  };
}

const swarmKeys = [
  "No swarm in this conversation",
  "Watching for a swarm",
  "Looking for this conversation's swarm…",
  "Open this pane from a conversation to see its swarm. Swarms started there appear here automatically; start one with",
  "Swarms started in this conversation appear here automatically, with their board, members and @mention graph. Start one with",
  "No posts yet",
  "No posts match",
  "Search posts",
  "Open coordinator chat",
  "Search",
  "Clear filters"
];
const swarmTranslations = Object.fromEntries(languageCodes.map(code => {
  const catalog = code === 'tr' ? require('../locales/desktop/tr.json') : localeCatalogs[code];
  return [code, Object.fromEntries(swarmKeys.map(label => [label, catalog[label] || label]))];
}));

function mainLanguageBridge(file, labels, hubProtocol) {
  return `
// ANTIGRAVITY_TR_LANGUAGE_SELECTOR
(() => {
  const { ipcMain, Menu, webContents } = require('electron');
  const fs = require('node:fs');
  const file = ${preferencePath(file)};
  const fontFile = require('node:path').join(require('node:path').dirname(file), 'interface-font.txt');
  const fonts = ['app', 'dm-sans', 'book-antiqua'];
  let font = 'app';
  try {
    const saved = fs.readFileSync(fontFile, 'utf8');
    if (saved === 'calibri') font = 'book-antiqua';
    else if (fonts.includes(saved)) font = saved;
  } catch {}
  function savePreference(target, value) {
    fs.mkdirSync(require('node:path').dirname(target), { recursive: true });
    const temporary = target + '.' + require('node:crypto').randomUUID();
    try {
      fs.writeFileSync(temporary, value, { flag: 'wx' });
      fs.renameSync(temporary, target);
    } finally { fs.rmSync(temporary, { force: true }); }
  }
  const key = Symbol.for('antigravity-localization.active-interface-language');
  let active = ${languageExpression(file)};
  const supported = ${JSON.stringify(languageCodes)};
  const swarmLabels = ${JSON.stringify(swarmTranslations)};
  const refreshSwarm = (${watchSwarmFrames.toString()})(require("electron"), () => swarmLabels[active] || swarmLabels.en, ${translateSwarmControls.toString()}, ${JSON.stringify(hubProtocol)});
  const catalogs = ${JSON.stringify(localeCatalogs)};
  const translate = label => {
    const catalog = active === 'tr'
      ? ${JSON.stringify(turkishNativeText)}
      : catalogs[active];
    if (!catalog || typeof label !== 'string') return label;
    const key = label.trim();
    if (Object.hasOwn(catalog, key)) return label.replace(key, () => catalog[key]);
    if (Object.hasOwn(catalog, 'Agent finished') && key.startsWith('Agent finished: ')) {
      return label.replace('Agent finished', () => catalog['Agent finished']);
    }
    return label;
  };
  globalThis[Symbol.for('antigravity-localization.locale-text')] = translate;
  const originalLabels = new WeakMap();
  const labels = ${JSON.stringify(labels)};
  const english = Object.fromEntries(Object.entries(labels).map(([key, value]) => [value, key]));
  Object.assign(english, { 'Çalışan ajan yok': 'No agents running', 'Antigravity’yi Aç': 'Open Antigravity', 'Belgeler': 'Docs' });
  Object.assign(labels, { 'No agents running': 'Çalışan ajan yok', 'Open Antigravity': 'Antigravity’yi Aç', 'Docs': 'Belgeler' });
  const normalizeLabel = (label, item) => {
    if (typeof label !== 'string') return label;
    const prior = originalLabels.get(item);
    const original = prior?.label === label ? prior.source : label;
    const count = /^(\\d+) (?:agents? running|ajan çalışıyor)$/.exec(original);
    if (count) {
      const key = count[1] === '1' ? '{count} agent running' : '{count} agents running';
      const next = active === 'tr' ? count[1] + ' ajan çalışıyor' : translate(key).replace('{count}', count[1]);
      originalLabels.set(item, {source: original, label: next});
      return next;
    }
    const source = Object.hasOwn(english, original) ? english[original] : original;
    const next = active === 'tr' && Object.hasOwn(labels, source) ? labels[source] : translate(source);
    originalLabels.set(item, {source, label: next});
    return next;
  };
  globalThis[Symbol.for('antigravity-localization.locale-menu')] = function relabel(menu) {
    for (const item of menu?.items || []) {
      if (item.id !== 'check-for-updates' && item.type !== 'separator') item.label = normalizeLabel(item.label, item);
      if (item.submenu) relabel(item.submenu);
    }
    return menu;
  };
  ipcMain.on(${JSON.stringify(LANGUAGE_CHANNEL)}, (event, value) => {
    let response = null;
    try {
      const frame = event.senderFrame;
      if (frame?.parent) return;
      const isLanguage = supported.includes(value);
      const isNativeLanguage = value !== null && typeof value === 'object' && supported.includes(value.nativeLanguage);
      const isFont = value !== null && typeof value === 'object' && fonts.includes(value.font);
      if (isLanguage || isNativeLanguage || isFont) {
        if (!require('./utils').isLocalHubTopFrame(event)) return;
        const url = new URL(frame.url || event.sender.getURL());
        if (url.protocol !== ${JSON.stringify(hubProtocol)} || !['127.0.0.1', 'localhost'].includes(url.hostname)) return;
        if (isFont) {
          savePreference(fontFile, value.font);
          font = value.font;
        } else {
          if (isLanguage) savePreference(file, value);
          active = globalThis[key] = isNativeLanguage ? value.nativeLanguage : value;
          try {
            const menu = Menu.getApplicationMenu();
            if (menu) Menu.setApplicationMenu(globalThis[Symbol.for('antigravity-localization.locale-menu')](menu));
            globalThis[Symbol.for('antigravity-localization.refresh-tray')]?.();
          } catch {}
        }
        for (const contents of webContents.getAllWebContents()) {
          try {
            const target = new URL(contents.getURL());
            if ((isLanguage || isNativeLanguage) && target.origin === url.origin) refreshSwarm(contents);
            // A native locale is a runtime overlay and leaves the saved patch preference alone.
            if (!isNativeLanguage && target.origin === url.origin) contents.send(${JSON.stringify(LANGUAGE_CHANNEL)}, {
              active, preferred: isLanguage ? value : fs.existsSync(file) ? fs.readFileSync(file, 'utf8').trim() : 'en', font
            });
          } catch {}
        }
      }
      let preferred = active;
      try { const choice = fs.readFileSync(file, 'utf8'); if (supported.includes(choice)) preferred = choice; } catch {}
      response = { active, preferred, font };
    } catch {} finally {
      event.returnValue = response;
    }
  });
})();
`;
}

function languageExpression(file) {
  return `(globalThis[Symbol.for('antigravity-localization.active-interface-language')] ??= (() => {
    try {
      const choice = require('node:fs').readFileSync(${preferencePath(file)}, 'utf8').trim();
      if (${JSON.stringify(languageCodes)}.includes(choice)) return choice;
    } catch {}
    return 'en';
  })())`;
}

function translateDialogFields(source, translate) {
  const label = text => translate + '?.(' + JSON.stringify(text) + ') ?? ' + JSON.stringify(text);
  const wslMessage = 'The WSL distro "{distro}" is no longer installed.';
  return source
    .replace(/\b(title|message|detail):(\s*)'([^'\r\n]+)'/g,
      (original, field, space, text) => nativeDialogKeys.has(text) ? field + ':' + space + label(text) : original)
    .replace(/buttons:(\s*)\['Cancel', '(?:Quit|Çıkış)'\](?=,\s*defaultId:\s*1,\s*cancelId:\s*0,\s*title: [^\r\n]*Confirm Quit)/g,
      (_, space) => 'buttons:' + space + '[' + label('Cancel') + ', ' + label('Quit') + ']')
    .replace('`The WSL distro "${WSL_DISTRO}" is no longer installed.`',
      '(' + label(wslMessage) + ').replace("{distro}", () => WSL_DISTRO)');
}

function nativeLanguageSource(name, english, turkish, file, labels, hubProtocol = 'https:') {
  const isOtherLanguage = "globalThis[Symbol.for('antigravity-localization.active-interface-language')] !== 'tr'";
  const translate = "globalThis[Symbol.for('antigravity-localization.locale-text')]";
  const relabel = "globalThis[Symbol.for('antigravity-localization.locale-menu')]";
  if (name === 'dist/main.js') return '"use strict";\n' + mainLanguageBridge(file, labels, hubProtocol) + translateDialogFields(turkish, translate);
  if (name === 'dist/updater.js') {
    return turkish.replace(/title: 'Check for Updates',(\s+message: )'No updates available',/,
      (_, messageField) => "title: " + translate + "?.('Check for Updates') ?? 'Check for Updates'," +
        messageField + translate + "?.('No updates available') ?? 'No updates available',");
  }
  if (name === 'dist/menu.js') {
    return turkish.replaceAll('electron_1.Menu.setApplicationMenu(rebuildLocalizedMenu(menu));',
      'electron_1.Menu.setApplicationMenu(' + relabel + '?.(rebuildLocalizedMenu(menu)) || menu);');
  }
  if (name === 'dist/tray.js') {
    return turkish.replace(/tray\.setContextMenu\((contextMenu|nextMenu)\);/g,
      (_, menu) => 'tray.setContextMenu(' + relabel + '?.(' + menu + ') || ' + menu + ');') +
      "\nglobalThis[Symbol.for('antigravity-localization.refresh-tray')] = () => { if (tray && contextMenu) tray.setContextMenu(" + relabel + "?.(contextMenu) || contextMenu); };\n";
  }
  if (name === 'dist/ipcHandlers.js') {
    return translateDialogFields(turkish, translate).replace('const translateNotificationText = (value) => {',
      'const translateNotificationText = (value) => { if (' + isOtherLanguage + ') return ' + translate + '?.(value) ?? value;')
      .replace('items = items.map(item => ({ ...item, label:',
        'if (' + isOtherLanguage + ') items = items.map(item => ({ ...item, label: ' + translate + '?.(item.label) ?? item.label }));\n    else items = items.map(item => ({ ...item, label:');
  }
  return `"use strict";
if (${languageExpression(file)} !== 'tr') {
${english}
} else {
${turkish}
}
`;
}

function installLanguageSelector(initialState, request, codes, catalogs, modernSettings = false, nativeSettings = false) {
  const id = 'antigravity-localization-interface-language';
  let update;
  const attach = () => {
    if (document.getElementById(id)) return;
    const settings = document.querySelector('[data-testid="settings-main-scroller"]');
    const general = new URLSearchParams(location.search).get('settingsScreen') === 'General';
    const anchor = modernSettings
      ? settings?.querySelector('#general-interface-layout') || (general ? settings?.firstElementChild : null)
      : document.getElementById('agent-permissions');
    if (!anchor) return;
    let state = initialState;
    try { state = {...state, ...request()}; } catch {}
    state ||= { active: 'en', preferred: 'en' };
    const displayName = (language, code) => {
      const name = new Intl.DisplayNames([language], {type: 'language', languageDisplay: 'standard'}).of(code);
      return name.charAt(0).toLocaleUpperCase(language) + name.slice(1);
    };
    const textFor = (source, tr) => state.active === 'tr' ? tr : catalogs[state.active]?.[source] || source;
    const row = document.createElement('div');
    row.id = id;
    row.translate = false;
    row.className = 'flex items-center justify-between gap-4 rounded-xl border border-border p-3.5';
    const copy = document.createElement('div');
    const label = document.createElement('div');
    label.id = id + '-label';
    label.className = 'block text-sm font-medium';
    label.textContent = textFor('Interface language', 'Arayüz dili');
    const status = document.createElement('div');
    status.id = id + '-status';
    status.className = 'text-xs text-muted-foreground';
    status.setAttribute('aria-live', 'polite');
    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'agy-select-trigger flex shrink-0 items-center justify-between gap-1 rounded-md bg-secondary px-2 py-1 text-secondary-foreground hover:text-foreground cursor-pointer';
    Object.assign(trigger.style, { width: '8.75rem', maxWidth: '45%', fontFamily: 'inherit' });
    trigger.setAttribute('aria-labelledby', label.id + ' ' + id + '-value');
    trigger.setAttribute('aria-describedby', status.id);
    trigger.setAttribute('aria-haspopup', 'menu');
    trigger.setAttribute('aria-expanded', 'false');
    trigger.setAttribute('aria-controls', id + '-menu');
    const selected = document.createElement('span');
    selected.dir = 'auto';
    selected.id = id + '-value';
    const chevron = document.createElement('span');
    chevron.className = 'shrink-0 text-muted-foreground';
    Object.assign(chevron.style, { width: '0.25rem', height: '0.25rem', borderRight: '1px solid currentColor',
      borderBottom: '1px solid currentColor', transform: 'translateY(-1px) rotate(45deg)', marginRight: '0.15rem' });
    chevron.setAttribute('aria-hidden', 'true');
    trigger.append(selected, chevron);
    const menu = document.createElement('div');
    menu.id = id + '-menu';
    menu.popover = 'manual';
    menu.setAttribute('role', 'menu');
    menu.setAttribute('aria-labelledby', label.id);
    menu.setAttribute('data-select-popup', '');
    menu.className = 'agy-overlay surface-glass border border-border rounded-lg bg-card text-foreground shadow-md animate-slideIn p-1';
    Object.assign(menu.style, {position: 'fixed', inset: 'auto', margin: '0', width: 'max-content',
      minWidth: 'min(8.75rem, calc(100vw - 8px))', maxWidth: 'min(25rem, calc(100vw - 8px))', fontFamily: 'inherit' });
    const list = document.createElement('div');
    list.className = 'flex flex-col gap-px overflow-y-auto overscroll-contain';
    list.setAttribute('data-native-scrollbar', '');
    list.style.scrollbarGutter = 'stable';
    menu.append(list);
    const options = new Map();
    const englishNames = new Intl.DisplayNames('en', { type: 'language' });
    const englishOrder = new Intl.Collator('en');
    const regionNames = { 'pt-BR': 'Portuguese (Brazil)', 'es-419': 'Spanish (Latin America)', 'zh-Hans': 'Chinese (Simplified)', 'zh-Hant': 'Chinese (Traditional)' };
    const sortName = code => regionNames[code] ?? englishNames.of(code);
    const orderedCodes = [...codes].sort((a, b) => {
      if (a === 'en') return b === 'en' ? 0 : -1;
      if (b === 'en') return 1;
      return englishOrder.compare(sortName(a), sortName(b));
    });
    for (const value of orderedCodes) {
      const name = displayName(value, value);
      const option = document.createElement('button');
      option.type = 'button';
      option.value = value;
      option.className = 'agy-overlay-item flex w-full shrink-0 items-center gap-1.5 rounded-md px-2 py-1 text-left text-compact text-secondary-foreground hover:bg-secondary focus:bg-secondary focus:text-foreground transition-colors duration-150 cursor-pointer';
      option.style.fontFamily = 'inherit';
      option.setAttribute('role', 'menuitemradio');
      const wording = document.createElement('span');
      wording.className = 'flex min-w-0 flex-grow flex-col text-left';
      const text = document.createElement('span');
      text.className = 'truncate';
      text.dir = 'auto';
      text.lang = value;
      text.textContent = name;
      const description = document.createElement('span');
      description.dir = 'auto';
      description.className = 'truncate text-sm text-muted-foreground leading-tight py-0.5';
      wording.append(text, description);
      const check = document.createElement('span');
      check.textContent = '✓';
      check.setAttribute('aria-hidden', 'true');
      option.append(wording, check);
      list.append(option);
      options.set(value, { option, name, check, description });
      option.addEventListener('click', () => {
        if (!menu.matches(':popover-open')) return;
        let result;
        try { result = request(value); } catch {}
        if (result?.preferred === value) Object.assign(state, result);
        describe();
        close(true);
        if (result?.preferred !== value) status.textContent = textFor('Could not save the language preference.', 'Dil tercihi kaydedilemedi.');
      });
    }
    const describe = () => {
      label.textContent = nativeSettings
        ? textFor('Patch language', 'Yama dili')
        : textFor('Interface language', 'Arayüz dili');
      selected.textContent = (options.get(state.preferred) || options.get('en')).name;
      for (const [value, { option, check, description }] of options) {
        const checked = value === state.preferred;
        option.setAttribute('aria-checked', String(checked));
        option.toggleAttribute('data-selected', checked);
        option.classList.toggle('bg-muted', checked);
        option.classList.toggle('text-foreground', checked);
        check.style.visibility = checked ? 'visible' : 'hidden';
        description.textContent = displayName(state.active, value);
      }
      status.textContent = nativeSettings
        ? textFor('Used when Antigravity’s display language is English.', 'Antigravity’nin görüntüleme dili İngilizceyken kullanılır.')
        : textFor('The language used for menus and settings.', 'Menülerin ve ayarların görüntülendiği dil.');
      row.style.display = state.nativeOwnsLocale ? 'none' : '';
    };
    update = next => { Object.assign(state, next); describe(); };
    describe();
    const position = () => {
      const rect = trigger.getBoundingClientRect();
      const firstOption = list.firstElementChild;
      const optionHeight = firstOption.offsetHeight;
      const gap = parseFloat(getComputedStyle(list).rowGap) || 0;
      const visible = Math.min(options.size, 5);
      const lastVisible = list.children[visible - 1];
      const listHeight = lastVisible.offsetTop - firstOption.offsetTop + lastVisible.offsetHeight;
      const menuPadding = menu.offsetHeight - list.offsetHeight;
      const belowSpace = window.innerHeight - rect.bottom - 8;
      const aboveSpace = rect.top - 8;
      const minimum = Math.min(listHeight, optionHeight * 2 + gap) + menuPadding;
      const below = belowSpace >= minimum || belowSpace >= aboveSpace;
      const room = (below ? belowSpace : aboveSpace) - menuPadding;
      list.style.maxHeight = Math.max(0, Math.min(listHeight, room)) + 'px';
      const {offsetWidth, offsetHeight} = menu;
      menu.style.left = Math.max(4, Math.min(window.innerWidth - offsetWidth - 4, rect.right - offsetWidth)) + 'px';
      menu.style.top = (below ? rect.bottom + 4 : Math.max(4, rect.top - offsetHeight - 4)) + 'px';
      menu.style.transformOrigin = below ? 'top right' : 'bottom right';
      menu.dataset.side = below ? 'bottom' : 'top';
    };
    const revealOption = option => {
      const item = option.getBoundingClientRect();
      const viewport = list.getBoundingClientRect();
      if (item.top < viewport.top) list.scrollTop += item.top - viewport.top;
      else if (item.bottom > viewport.bottom) list.scrollTop += item.bottom - viewport.bottom;
    };
    let active = false;
    let revision = 0;
    let positioning;
    const close = (focusTrigger = false) => {
      if (!active) return;
      active = false;
      const closing = ++revision;
      trigger.setAttribute('aria-expanded', 'false');
      menu.inert = true;
      menu.removeAttribute('data-starting-style');
      menu.setAttribute('data-ending-style', '');
      if (focusTrigger) trigger.focus();
      getComputedStyle(menu).opacity;
      Promise.allSettled(menu.getAnimations().map(animation => animation.finished)).then(() => {
        if (closing !== revision || !menu.matches(':popover-open')) return;
        if (menu.isConnected) menu.hidePopover();
        positioning?.abort();
      });
    };
    const open = keyboard => {
      if (!active) {
        active = true;
        const opening = ++revision;
        menu.inert = false;
        menu.toggleAttribute('data-instant', window.matchMedia('(prefers-reduced-motion: reduce)').matches);
        menu.removeAttribute('data-ending-style');
        menu.setAttribute('data-starting-style', '');
        if (!menu.matches(':popover-open')) menu.showPopover();
        trigger.setAttribute('aria-expanded', 'true');
        position();
        getComputedStyle(menu).opacity;
        requestAnimationFrame(() => {
          if (revision === opening) menu.removeAttribute('data-starting-style');
        });
      }
      const option = (options.get(state.preferred) || options.get('en')).option;
      revealOption(option);
      if (keyboard) option.focus({ preventScroll: true });
    };
    trigger.addEventListener('click', event => active ? close() : open(event.detail === 0));
    trigger.addEventListener('keydown', event => {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') { event.preventDefault(); open(true); }
    });
    menu.addEventListener('toggle', event => {
      positioning?.abort();
      const expanded = event.newState === 'open' && row.isConnected;
      if (expanded) {
        positioning = new AbortController();
        const follow = event => {
          if (event.target === list) return;
          if (menu.matches(':popover-open') && row.isConnected) position();
          else positioning.abort();
        };
        window.addEventListener('scroll', follow, {capture: true, signal: positioning.signal});
        window.addEventListener('resize', follow, {signal: positioning.signal});
        document.addEventListener('pointerdown', pointer => {
          if (!row.contains(pointer.target)) close();
        }, {capture: true, signal: positioning.signal});
        document.addEventListener('keydown', key => {
          if (key.key === 'Escape' && active) {
            key.preventDefault();
            key.stopImmediatePropagation();
            close(true);
          }
        }, {capture: true, signal: positioning.signal});
        row.addEventListener('focusout', focus => {
          if (focus.relatedTarget && !row.contains(focus.relatedTarget)) close();
        }, {signal: positioning.signal});
      }
    });
    menu.addEventListener('keydown', event => {
      const items = [...options.values()].map(({option}) => option);
      const index = items.indexOf(document.activeElement);
      const target = {ArrowDown: (index + 1) % items.length, ArrowUp: (index + items.length - 1) % items.length, Home: 0, End: items.length - 1}[event.key];
      if (typeof target === 'number') {
        event.preventDefault();
        items[target].focus({ preventScroll: true });
        revealOption(items[target]);
      }
    });
    copy.append(label, status);
    row.append(copy, trigger, menu);
    anchor.before(row);
  };
  const start = () => {
    attach();
    const observer = new MutationObserver(attach);
    observer.observe(document.body, { childList: true, subtree: true });
    window.addEventListener('pagehide', () => observer.disconnect(), { once: true });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
  return state => update?.(state);
}

function installFontSelector(initialState, request, webFrame, fontData, catalogs) {
  const fonts = new Map([['dm-sans', 'DM Sans'], ['book-antiqua', 'Book Antiqua']]);
  const fontNames = new Set(fonts.values());
  const builtin = new Set(['System UI', 'Sistem Arayüzü', 'Inter', 'Google Sans']);
  for (const catalog of Object.values(catalogs)) {
    if (catalog['System UI']) builtin.add(catalog['System UI']);
  }
  const flag = 'data-antigravity-patch-font';
  const valueSelector = '[id^="dropdown-value-"]';
  const choices = '[data-localization-font-option]';
  const originalValues = new WeakMap();
  let state = initialState || {active: 'en', font: 'app'};
  let dmReady;
  let trigger;
  let fontList;
  let extraOptions = [];

  try {
    webFrame?.insertCSS?.(
      'html[' + flag + '="dm-sans"] { --localization-ui-font: "Antigravity DM Sans", sans-serif !important; }' +
      'html[' + flag + '="book-antiqua"] { --localization-ui-font: "Book Antiqua", serif !important; }' +
      'html[' + flag + '] { --font-sans: var(--localization-ui-font) !important; --vscode-font-family: var(--localization-ui-font) !important; }' +
      'html[' + flag + '] body, html[' + flag + '] body :is(button,input,select,textarea,.font-sans,[role="listbox"]) { font-family: var(--localization-ui-font) !important; }' +
      choices + ':is(:hover,:focus) { background-color: var(--secondary) !important; color: var(--foreground) !important; }' +
      '[role="listbox"]:has(' + choices + ':hover) [role="option"]:not(' + choices + '):focus { background-color: transparent !important; }' +
      '[data-localization-hide-check], [data-localization-font-check][hidden] { display:none !important; }',
      {cssOrigin: 'user'}
    );
  } catch {}

  function applyFont() {
    const root = document.documentElement;
    const font = state.font;
    if (!fonts.has(font)) {
      root.removeAttribute(flag);
      return;
    }
    if (font === 'dm-sans' && typeof FontFace === 'function' && document.fonts) {
      if (!dmReady) {
        const face = new FontFace('Antigravity DM Sans', Uint8Array.from(atob(fontData), char => char.charCodeAt(0)), {weight: '100 1000'});
        dmReady = face.load().then(loaded => { document.fonts.add(loaded); });
      }
      dmReady.then(() => {
        if (state.font === font) root.setAttribute(flag, font);
      }).catch(() => {});
      return;
    }
    root.setAttribute(flag, font);
  }

  function updateSelection() {
    const name = fonts.get(state.font);
    const value = trigger?.querySelector(valueSelector);
    if (value) {
      const current = value.textContent.trim();
      if (!fontNames.has(current)) originalValues.set(value, current);
      const label = name ?? originalValues.get(value);
      if (label && current !== label) value.textContent = label;
    }
    if (!fontList?.isConnected) return;
    for (const option of fontList.querySelectorAll('[role="option"]:not(' + choices + ')')) {
      const nativeSelected = option.hasAttribute('data-localization-native-selected');
      if (name && option.getAttribute('aria-selected') === 'true') {
        option.setAttribute('data-localization-native-selected', '');
        option.setAttribute('aria-selected', 'false');
        option.lastElementChild?.setAttribute('data-localization-hide-check', '');
      } else if (!name && nativeSelected) {
        option.removeAttribute('data-localization-native-selected');
        option.setAttribute('aria-selected', 'true');
        option.lastElementChild?.removeAttribute('data-localization-hide-check');
      }
    }
    for (const option of extraOptions) {
      const selected = option.dataset.localizationFontOption === state.font;
      option.setAttribute('aria-selected', String(selected));
      option.toggleAttribute('data-selected', selected);
      option.querySelector('[data-localization-font-check]')?.toggleAttribute('hidden', !selected);
    }
  }

  function update(next) {
    if (next) state = next;
    applyFont();
    updateSelection();
  }

  function choose(font) {
    try {
      const result = request({font});
      if (result?.font === font) update(result);
      return result?.font === font;
    } catch { return false; }
  }

  function attach() {
    if (!trigger?.isConnected) {
      trigger = [...document.querySelectorAll('.settings-modal-container button[role="combobox"][aria-labelledby*="dropdown-label-"]')]
        .find(button => builtin.has(button.querySelector(valueSelector)?.textContent.trim()));
    }
    const listId = trigger?.getAttribute('aria-controls');
    const list = listId ? document.getElementById(listId) : null;
    if (list?.getAttribute('role') === 'listbox' && list !== fontList) {
      const original = [...list.querySelectorAll('[role="option"]')];
      const selected = original.find(option => option.getAttribute('aria-selected') === 'true');
      const template = selected || original[0];
      if (!template?.querySelector('.truncate') || original.length !== 3 ||
          !original.every(option => builtin.has(option.querySelector('.truncate')?.textContent.trim()))) return;
      fontList = list;
      extraOptions = [...fonts].map(([id, name]) => {
        const option = template.cloneNode(true);
        for (const element of [option, ...option.querySelectorAll('[id]')]) element.removeAttribute('id');
        for (const attribute of ['data-highlighted', 'data-selected', 'data-focus-visible']) option.removeAttribute(attribute);
        option.dataset.localizationFontOption = id;
        option.tabIndex = -1;
        option.querySelector('.truncate').textContent = name;
        if (selected && option.lastElementChild?.querySelector('svg')) {
          option.lastElementChild.setAttribute('data-localization-font-check', '');
        }
        template.parentElement.append(option);
        return option;
      });
      const owner = trigger;
      const added = extraOptions;
      list.addEventListener('click', event => {
        const option = event.target.closest?.('[role="option"]');
        if (!option) return;
        const font = option.dataset.localizationFontOption;
        if (font) {
          event.preventDefault();
          event.stopPropagation();
          if (choose(font) && owner.getAttribute('aria-expanded') === 'true') owner.click();
        } else if (fonts.has(state.font)) {
          choose('app');
        }
      }, true);
      list.addEventListener('keydown', event => {
        const activeId = list.getAttribute('aria-activedescendant') || owner.getAttribute('aria-activedescendant');
        const focused = event.target.closest?.('[role="option"]') || (activeId && document.getElementById(activeId));
        const index = added.indexOf(focused);
        let target;
        if (event.key === 'ArrowDown' && focused === original.at(-1)) target = added[0];
        if (event.key === 'ArrowDown' && index >= 0) target = added[index + 1] || original[0];
        if (event.key === 'ArrowUp' && index >= 0) target = added[index - 1] || original.at(-1);
        if (event.key === 'End') target = added.at(-1);
        if (target) {
          event.preventDefault();
          event.stopPropagation();
          target.focus();
        } else if (index >= 0 && ['Enter', ' '].includes(event.key)) {
          event.preventDefault();
          event.stopPropagation();
          focused.click();
        } else if (original.includes(focused) && fonts.has(state.font) && ['Enter', ' '].includes(event.key)) {
          choose('app');
        }
      }, true);
    }
    updateSelection();
  }
  const observer = new MutationObserver(attach);
  observer.observe(document.body, {childList: true, subtree: true, characterData: true, attributes: true,
    attributeFilter: ['aria-controls']});
  window.addEventListener('pagehide', () => observer.disconnect(), {once: true});
  attach();
  update();
  return update;
}

function createNativeCatalogLoader() {
  const aliases = { 'zh-Hans': 'zh-CN', 'zh-Hant': 'zh-TW' };
  const available = new Set(['tr', 'de', 'es', 'fr', 'pt-BR', 'it', 'nl', 'pl', 'uk', 'ru', 'ja', 'ko',
    'zh-CN', 'zh-TW', 'id', 'vi', 'th', 'hi', 'bn', 'cs', 'ro', 'sv', 'fil', 'ms', 'fi', 'kk', 'es-419']);
  const cache = new Map();
  const load = code => {
    if (!cache.has(code)) {
      const response = fetch('/i18n/' + code + '.json', { redirect: 'error' })
        .then(response => {
          if (!response.ok) throw new Error('Interface language catalog is unavailable');
          return response.json();
        });
      cache.set(code, response);
      response.catch(() => cache.delete(code));
    }
    return cache.get(code);
  };
  return async language => {
    const code = aliases[language] || language;
    if (!available.has(code)) return null;
    try {
      const [english, translated] = await Promise.all([load('en'), load(code)]);
      const labels = Object.create(null);
      const ambiguous = new Set();
      for (const [key, entry] of Object.entries(english)) {
        const source = entry?.message;
        const value = translated[key]?.message;
        // Native messages with substitutions belong to the original renderer.
        if (typeof source !== 'string' || typeof value !== 'string' || !source || !value ||
            source.length > 240 || value.length > 320 || /\$[\w$]|[{}<>]/u.test(source + value) ||
            entry.placeholders || translated[key].placeholders) continue;
        if (Object.hasOwn(labels, source) && labels[source] !== value) ambiguous.add(source);
        labels[source] = value;
      }
      for (const source of ambiguous) delete labels[source];
      return labels;
    } catch {
      return null;
    }
  };
}

module.exports = { createNativeCatalogLoader, nativeLanguageSource, installLanguageSelector, installFontSelector, LANGUAGE_CHANNEL, languageCodes, localeCatalogs, localeReadmes };
