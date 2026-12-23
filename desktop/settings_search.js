function resolveSettingsQuery(query, catalog) {
  const fold = value => value.normalize('NFKC').toLowerCase().normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '').normalize('NFC')
    .replaceAll('ı', 'i').replaceAll('ß', 'ss').replaceAll('œ', 'oe').replaceAll('ł', 'l').trim();
  const key = fold(query);
  if (!key) return query;
  const sections = ['General', 'Application', 'Appearance', 'Shortcuts',
    'Notifications', 'Models', 'Environment', 'Browser', 'Interface language',
    'Voice', 'Keyboard Shortcuts', 'Models & Usage', 'Permissions', 'Environments'];
  if (sections.some(source => fold(source) === key)) return query;
  const section = sections.find(source => typeof catalog[source] === 'string' && fold(catalog[source]) === key);
  if (section) return section;
  // A section prefix (Uygula → Uygulama) takes priority over an unrelated button (Apply).
  if (key.length >= 3 || /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u.test(key)) {
    const matches = sections.filter(source => typeof catalog[source] === 'string' && fold(catalog[source]).startsWith(key));
    if (matches.length === 1) return matches[0];
  }
  const labels = Object.entries(catalog).filter(([source, translated]) => !source.startsWith('@pattern:') && source.length <= 80 &&
    typeof translated === 'string' && translated.length <= 100);
  if (labels.some(([source]) => fold(source) === key)) return query;
  const exact = labels.filter(([source, translated]) =>
    typeof translated === 'string' && fold(translated) === key && fold(source) !== key);
  if (exact.length) return exact.reduce((shortest, [source]) => source.length < shortest.length ? source : shortest, exact[0][0]);
  if (key.length < 3 && !/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u.test(key)) return query;
  const prefixes = labels.filter(([source, translated]) =>
    typeof translated === 'string' && fold(translated).startsWith(key) && fold(source) !== key);
  if (prefixes.length === 1) return prefixes[0][0];
  if (prefixes.length > 1) {
    const terms = prefixes.map(([source]) => fold(source).split(/\s+/));
    const common = terms[0].find(term => term.length >= 3 && terms.every(words => words.includes(term)));
    if (common) return common;
  }
  return query;
}

function installSettingsSearch(getCatalog, resolveQuery, localize, preserveNativeSearch = () => false) {
  const inputs = new WeakMap();
  const page = document;
  const nativeValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
  // Only command and settings palettes search translated UI labels. File, web
  // and conversation searches must always receive the literal user query.
  const palette = '[data-testid="fast-pick-viewport"]';
  const aliases = new WeakMap();
  const cards = new WeakMap();
  const fold = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i').trim();
  function rememberCards(scope) {
    const buttons = scope.querySelectorAll('button[data-testid^="new-tab-card-"]');
    if (buttons.length) cards.set(scope, Array.from(buttons, button => ({
      id: button.dataset.testid, button, label: button.querySelector('span:nth-child(2)')?.textContent.trim() || button.textContent.trim()
    })));
  }
  function showActions(input) {
    const scope = input.closest('[data-testid="side-panel-new-tab-view"]');
    if (!scope) return;
    const key = fold(input.value);
    const zone = input.parentElement?.parentElement;
    if (!zone) return;
    scope.querySelector('[data-localized-actions]')?.remove();
    if (!key) return;
    const matches = (cards.get(scope) || []).filter(({id, button, label}) => {
      const source = {'new-tab-card-open-file':'Open File','new-tab-card-new-terminal':'Terminal',
        'new-tab-card-review':'Review','new-tab-card-extensions':'Plugins'}[id];
      const name = source ? localize(source) : label;
      return button.getAttribute('aria-disabled') !== 'true' &&
        (fold(name).includes(key) || fold(label).includes(key)) &&
        (id === 'new-tab-card-extensions' || !fold(source || 'Browser').includes(key));
    });
    if (!matches.length) return;
    const list = page.createElement('div');
    list.dataset.localizedActions = '';
    list.className = 'flex flex-col gap-px';
    for (const {id, button} of matches) {
      const row = button.cloneNode(true);
      row.removeAttribute('data-testid');
      for (const attr of ['id','aria-controls','aria-expanded','data-state']) row.removeAttribute(attr);
      row.addEventListener('click', () => {
        nativeValue.call(input, '');
        input.dispatchEvent(new Event('input', {bubbles:true}));
        requestAnimationFrame(() => {
          const target = Array.from(scope.querySelectorAll('button[data-testid]')).find(el => el.dataset.testid === id);
          if (!target || target.getAttribute('aria-disabled') === 'true') return;
          if (id === 'new-tab-card-extensions') {
            target.focus();
            target.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',code:'Enter',bubbles:true,cancelable:true}));
            if (target.getAttribute('aria-expanded') !== 'true') requestAnimationFrame(() => {
              if (target.getAttribute('aria-expanded') !== 'true') target.click();
            });
          } else target.click();
        });
      });
      list.append(row);
    }
    zone.after(list);
  }
  page.addEventListener('focusin', ({target}) => {
    if (target.matches?.('[data-testid="new-tab-search-input"]')) rememberCards(target.closest('[data-testid="side-panel-new-tab-view"]') || target);
  });
  page.addEventListener('input', event => {
    const input = event.target;
    if (event.isComposing || input.tagName !== 'INPUT') return;
    if (input.matches('[data-testid="new-tab-search-input"]')) {
      const scope = input.closest('[data-testid="side-panel-new-tab-view"]');
      if (scope) rememberCards(scope);
      showActions(input);
      return;
    }
    if (!input.closest(palette)) return;
    const placeholder = input.placeholder;
    if (!['Search for commands...', 'Search settings...', 'Search settings'].some(s => placeholder === s || placeholder === localize(s))) return;
    const typed = input.value;
    const value = resolveQuery(typed, getCatalog());
    aliases.delete(input);
    if (value === typed) return;
    const start = input.selectionStart, end = input.selectionEnd;
    nativeValue.call(input, value);
    aliases.set(input, {typed, value});
    queueMicrotask(() => {
      if (input.isConnected && input.value === value) {
        input.value = typed;
        if (start != null) input.setSelectionRange(start, end);
      }
    });
  }, true);
  page.addEventListener('compositionend', ({target}) => {
    if (target.matches?.('[data-testid="new-tab-search-input"]')) showActions(target);
  });
  page.addEventListener('keydown', event => {
    const input = event.target;
    if (!input.matches?.('[data-testid="new-tab-search-input"]') || event.isComposing) return;
    const list = input.closest('[data-testid="side-panel-new-tab-view"]')?.querySelector('[data-localized-actions]');
    if (!list) return;
    if (event.key === 'Enter' && fold(input.value) === fold(list.firstChild.querySelector('span:nth-child(2)')?.textContent || list.firstChild.textContent)) {
      event.preventDefault();
      event.stopPropagation();
      list.firstChild.click();
    } else if (event.key === 'Escape') list.remove();
  }, true);
  function syncResults() {
    const input = page.activeElement;
    const alias = aliases.get(input);
    if (alias && input.value === alias.value && input.closest(palette)) input.value = alias.typed;
    for (const list of page.querySelectorAll('[data-localized-actions]')) {
      if (!list.closest('[data-testid="side-panel-new-tab-view"]')?.querySelector('[data-testid="new-tab-search-input"]')?.value) list.remove();
    }
  }
  function attach() {
    syncResults();
    const native = page.querySelector('[data-testid="settings-search-input"]');
    if (!native || inputs.has(native)) return;
    const visible = native.cloneNode(false);
    visible.removeAttribute('data-testid');
    visible.removeAttribute('data-settings-search');
    visible.removeAttribute('id');
    visible.setAttribute('data-antigravity-localization-ignore', '');
    visible.placeholder = preserveNativeSearch() ? native.placeholder : localize('Search settings');
    visible.setAttribute('aria-label', visible.placeholder);
    native.style.cssText += ';position:absolute;width:1px;height:1px;opacity:0;pointer-events:none';
    native.setAttribute('aria-hidden', 'true');
    native.tabIndex = -1;
    visible.value = native.value;
    native.after(visible);
    native.addEventListener('focus', () => visible.focus({preventScroll: true}));
    const mirror = () => {
      for (const name of ['aria-expanded', 'aria-activedescendant', 'aria-controls']) {
        const value = native.getAttribute(name);
        if (visible.getAttribute(name) === value) continue;
        if (value === null) visible.removeAttribute(name);
        else visible.setAttribute(name, value);
      }
      if (!native.value && visible.value) visible.value = '';
    };
    function send() {
      const value = resolveQuery(visible.value, getCatalog());
      if (native.value === value) return;
      nativeValue.call(native, value);
      native.dispatchEvent(new Event('input', {bubbles: true}));
    }
    visible.addEventListener('input', event => { if (!event.isComposing) send(); });
    visible.addEventListener('compositionend', send);
    visible.addEventListener('keydown', event => {
      if (event.isComposing || !['ArrowUp', 'ArrowDown', 'Enter', 'Escape'].includes(event.key)) return;
      const forwarded = new KeyboardEvent('keydown', {key: event.key, code: event.code, bubbles: true, cancelable: true});
      if (!native.dispatchEvent(forwarded)) {
        event.preventDefault();
        if (event.key === 'Escape') event.stopPropagation();
      }
      requestAnimationFrame(mirror);
    });
    const attrObserver = new MutationObserver(mirror);
    attrObserver.observe(native, {attributes: true, attributeFilter: ['aria-expanded', 'aria-activedescendant', 'aria-controls', 'value']});
    const scope = native.parentElement;
    scope?.addEventListener('click', event => {
      if (!event.target.closest?.('button')) return;
      requestAnimationFrame(() => { mirror(); visible.focus(); });
    });
    inputs.set(native, {native, visible, attrObserver, send});
    if (page.activeElement === native) visible.focus({preventScroll: true});
    mirror();
  }
  const observer = new MutationObserver(attach);
  observer.observe(page.body, {childList: true, subtree: true});
  window.addEventListener('pagehide', () => observer.disconnect(), {once: true});
  function refresh() {
    for (const list of page.querySelectorAll("[data-localized-actions]")) list.remove();
    attach();
    const input = inputs.get(page.querySelector('[data-testid="settings-search-input"]'));
    if (!input) return;
    const label = preserveNativeSearch() ? input.native.placeholder : localize('Search settings');
    input.visible.placeholder = label;
    input.visible.setAttribute('aria-label', label);
    input.send();
  }
  return refresh;
}

module.exports = { installSettingsSearch, resolveSettingsQuery };
