'use strict';

// Antigravity owns the seasonal preference. Its overlay mounts and unmounts with that preference.
function installWinterTouches({previewDate} = {}) {
  const overlaySelector = '[data-testid="holiday-snow-overlay"]';
  const decoration = 'antigravity-winter-decoration';
  const motion = window.matchMedia?.('(prefers-reduced-motion: reduce)') ?? {matches:false};
  const style = document.createElement('style');
  style.textContent = `
    [data-testid="holiday-snow-overlay"]:has(> .antigravity-winter-decoration) > canvas { visibility: hidden }
    .antigravity-winter-decoration {
      --snow-top: light-dark(#ffffff, #edf9ff);
      --snow-base: light-dark(#b4d4e6, #6091b1);
      --snow-shadow: light-dark(#4f789245, #101d37ab);
      --flake: light-dark(#6699ba, #d2efff);
      position: absolute; inset: -8px 0 auto; height: 24px; pointer-events: none;
    }
    .antigravity-winter-decoration .winter-bank {
      position: absolute; inset: 0 11px auto; width: calc(100% - 22px); height: 19px;
      overflow: visible; filter: drop-shadow(0 2px 2px var(--snow-shadow));
    }
    .antigravity-winter-decoration .winter-field {
      position: absolute; inset: auto 0 6px; height: 108px; overflow: hidden;
      mask-image: linear-gradient(transparent, #000 23%, #000 83%, transparent);
    }
    .antigravity-winter-decoration .winter-drift {
      position: absolute; top: -9px; left: var(--x); width: var(--size); height: var(--size);
      border-radius: 50%; background: var(--flake);
      animation: agy-winter-fall var(--duration) linear var(--delay) infinite;
    }
    .antigravity-winter-decoration .winter-crystal {
      position: absolute; top: var(--top); left: var(--x); width: var(--size); height: var(--size);
      color: var(--flake); opacity: .72; filter:none;
    }
    .antigravity-winter-decoration .winter-lamp {
      position: absolute; top: 13px; left: var(--x); width: 4px; height: 5px;
      border-radius: 50%; background: light-dark(#c08227, #ffcb78);
      box-shadow: 0 0 7px 2px light-dark(#d8963d63, #ffc46575);
      animation: agy-winter-lamp 480ms ease-out var(--delay) both;
    }
    .antigravity-winter-decoration .winter-burst {
      position: absolute; top: 3px; left: var(--x); border-radius: 50%;
      width: var(--size); height: var(--size); background: var(--flake);
      animation: agy-snow-scatter 420ms cubic-bezier(.22, 1, .36, 1) var(--delay) both;
    }
    @keyframes agy-winter-fall {
      0% { opacity: 0; transform: translate(0, 0) }
      22% { opacity: var(--strength) }
      82% { opacity: var(--strength) }
      100% { opacity: 0; transform: translate(var(--travel), 112px) }
    }
    @keyframes agy-winter-lamp { from { opacity: .12 } to { opacity: 1 } }
    @keyframes agy-snow-scatter {
      0% { opacity: 0; transform: translate(0, 0) }
      16% { opacity: .9 }
      100% { opacity: 0; transform: translate(var(--travel), var(--rise)) }
    }
    @media (prefers-reduced-motion: reduce) {
      .antigravity-winter-decoration .winter-field,
      .antigravity-winter-decoration .winter-burst { display: none }
      .antigravity-winter-decoration .winter-lamp { animation: none }
    }
  `;
  style.textContent += `
    .antigravity-winter-decoration {
      --ice-core: light-dark(#789fb4, #96ddff);
      --ice-glow: light-dark(#b4d1de7a, #37baffab);
      inset: -7px 0 auto;
      isolation: isolate;
    }
    .antigravity-winter-decoration .winter-bank {
      inset: 0 19px auto; width: calc(100% - 38px); height: 15px;
      filter: drop-shadow(0 1px 1px var(--snow-shadow));
    }
    .antigravity-winter-decoration .winter-rim {
      position:absolute; inset: 7px 0 auto; height: 33px;
      border-radius: 20px 20px 0 0;
      background: linear-gradient(to bottom, var(--snow-base), transparent 9px);
      opacity: .38;
      mask-image: linear-gradient(to bottom,#000,transparent);
    }
    .antigravity-winter-decoration .winter-corner {
      position:absolute; top:7px; width: 26%; height: 45px;
      background: radial-gradient(ellipse at top left,var(--ice-glow),transparent 66%);
      border-top: 1px solid var(--ice-core); border-left: 1px solid var(--ice-core);
      border-radius: 21px 2px 0 0;
      mask-image: linear-gradient(115deg,#000,transparent 72%);
      animation: agy-ice-breathe 5.8s ease-in-out infinite alternate;
    }
    .antigravity-winter-decoration .winter-corner-start { left: 0 }
    .antigravity-winter-decoration .winter-corner-end { right: 0; transform:scaleX(-1); animation-delay:-2.8s }
    .antigravity-winter-decoration .winter-crystal {
      color:var(--ice-core);
      filter:none;
      animation: agy-ice-breathe 4.8s ease-in-out infinite alternate;
    }
    .antigravity-winter-decoration .winter-crystal:nth-of-type(2n) { animation-delay:-2.2s }
    .antigravity-winter-decoration .winter-crystal:nth-of-type(3n) { animation-delay:-3.8s }
    .antigravity-winter-decoration .winter-field { height:128px }
    .antigravity-winter-decoration .winter-glint {
      position:absolute; top:5px; left:3%; width:19%; height:3px; border-radius:100%;
      background:linear-gradient(90deg,transparent,var(--ice-core),transparent);
      box-shadow: 0 0 8px var(--ice-glow);
      animation: agy-ice-sweep 650ms cubic-bezier(.22,1,.36,1) both;
    }
    @keyframes agy-ice-breathe { from {opacity:.45} to {opacity:.98} }
    @keyframes agy-ice-sweep {
      0% { opacity:0; transform:translateX(0) }
      22% { opacity:1 }
      100% { opacity:0; transform:translateX(390%) }
    }
    [data-antigravity-winter-sidebar-host="static"] { position:relative }
    .antigravity-winter-sidebar {
      position:absolute; inset:0; z-index:1; pointer-events:none; overflow:hidden;
      --side-ice:light-dark(#4288b4, #71bce8);
      --side-glow:light-dark(#74b1d365, #219ce88c);
    }
    .antigravity-winter-sidebar .winter-rail {
      position:absolute; inset-block:0; inset-inline-end:0; width:12px;
      background:linear-gradient(to left,var(--side-glow),transparent);
      mask-image:linear-gradient(180deg,transparent 1%,#000 18%,#000 83%,transparent 99%);
      animation: agy-ice-breathe 7s ease-in-out infinite alternate;
    }
    [dir="rtl"] .antigravity-winter-sidebar .winter-rail { transform:scaleX(-1) }
    [data-antigravity-winter-sidebar-host] [data-testid="new-conversation-button"] {
      box-shadow: inset 0 1px light-dark(#9ec0d6aa,#6acfff90), inset 0 9px 18px -13px light-dark(#5aabdfe6,#329dd9d0);
    }
    .antigravity-winter-sidebar .winter-sidebar-flake {
      position:absolute; inset-inline-end:var(--x); top:var(--top); width:var(--size); height:var(--size);
      border-radius:50%; background:var(--side-ice);
      animation: agy-sidebar-drift var(--duration) linear var(--delay) infinite;
    }
    @keyframes agy-sidebar-drift {
      0% { opacity:0; transform:translateY(-25px) }
      25%, 65% { opacity:.64 }
      100% { opacity:0; transform:translateY(81px) }
    }
    @media (prefers-reduced-motion: reduce) {
      .antigravity-winter-decoration .winter-corner,.antigravity-winter-decoration .winter-crystal,
      .antigravity-winter-sidebar .winter-rail { animation:none }
      .antigravity-winter-decoration .winter-glint,.antigravity-winter-sidebar .winter-sidebar-flake {display:none}
    }
  `;

  style.textContent += `
    .antigravity-winter-decoration .winter-crystal {
      isolation:isolate;
      animation:agy-crystal-breathe 5.6s ease-in-out infinite;
    }
    .antigravity-winter-decoration .winter-crystal::before {
      content:""; position:absolute; inset:-30%; z-index:-1; border-radius:50%;
      background:radial-gradient(ellipse,var(--ice-glow),transparent 67%);
      opacity:.72;
    }
    .antigravity-winter-decoration .winter-glint { height:4px; box-shadow:0 0 9px 1px var(--ice-glow) }
    @keyframes agy-crystal-breathe { 0%,100% {opacity:.62} 48% {opacity:1} }

    [data-antigravity-winter-sidebar-host] [data-testid="project-header-icon"] {
      position:relative; isolation:isolate;
    }
    [data-antigravity-winter-sidebar-host] [data-testid="project-header-icon"]::before {
      content:""; pointer-events:none; position:absolute; top:20%; left:50%;
      transform:translateX(-50%); width:13px; height:5px;
      border-radius:63% 43% 48% 25% / 90% 80% 42% 34%;
      background:linear-gradient(#fff,light-dark(#9fc6df,#80b9dd));
      box-shadow:0 0 5px light-dark(#6295b77a,#3cbdffa1);
    }
    [data-antigravity-winter-sidebar-host] [data-testid="project-header"]:is(:hover,:focus-visible,[data-winter-active-project]) {
      box-shadow:inset 0 2px light-dark(#a4bfd2b0,#a9ddfbb5), inset 0 9px 10px -10px light-dark(#65acd6,#49c2ff);
    }
    .antigravity-winter-sidebar .winter-rail {
      width:13px; background:linear-gradient(to left,var(--side-glow),transparent);
      animation:agy-crystal-breathe 6.4s ease-in-out infinite;
    }
    .antigravity-winter-sidebar .winter-rail::after {
      content:""; position:absolute; inset-inline-end:0; width:3px; height:22%;
      background:linear-gradient(transparent,var(--side-ice),transparent);
      animation:agy-rail-glint 8s ease-in-out infinite;
    }
    @keyframes agy-rail-glint { 0%,100% {opacity:0;transform:translateY(15%)} 28% {opacity:.75} 72% {opacity:.6;transform:translateY(310%)} }

    [data-antigravity-winter-active] [role="dialog"]:has([data-testid="settings-sidebar"])::before {
      content:""; pointer-events:none; position:absolute; z-index:2; inset:0; border-radius:inherit;
      background:radial-gradient(ellipse 120px 40px at left top,light-dark(#5dadd17f,#68caff8e),transparent),
                 radial-gradient(ellipse 120px 40px at right top,light-dark(#5dadd17f,#68caff8e),transparent);
      box-shadow:inset 0 2px 0 light-dark(#a9cde3a0,#9ddcff9e);
      mask-image:linear-gradient(#000,transparent 58px);
      animation:agy-crystal-breathe 6.6s ease-in-out infinite;
    }
    [data-antigravity-winter-active] [data-testid="seasonal-touches-setting-row"] {
      position:relative;
    }
    [data-antigravity-winter-active] [data-testid="seasonal-touches-setting-row"]::before {
      content:""; position:absolute; inset:0 0 auto; height:2px; border-radius:10px 10px 0 0; pointer-events:none;
      background:linear-gradient(90deg,light-dark(#9bbccc,#9ddcffa0),transparent 72%);
    }
    [data-antigravity-winter-active] [data-testid="seasonal-touches-setting-row"] [role="switch"] {
      outline:1px solid light-dark(#a4c2d6,#aadfff99); outline-offset:3px;
    }
    [data-antigravity-winter-active] [data-testid="seasonal-touches-setting-row"] [role="switch"]::after {
      content:""; position:absolute; inset:-7px; border-radius:inherit; pointer-events:none;
      box-shadow:0 0 9px 1px light-dark(#7db3cd65,#64beff8c);
      animation:agy-crystal-breathe 5.6s ease-in-out infinite;
    }

    @media (prefers-reduced-motion: reduce) {
      .antigravity-winter-decoration .winter-crystal,.antigravity-winter-decoration .winter-crystal::before,
      .antigravity-winter-sidebar .winter-rail,.antigravity-winter-sidebar .winter-rail::after,
      [data-antigravity-winter-active] [role="dialog"]:has([data-testid="settings-sidebar"])::before,
      [data-antigravity-winter-active] [data-testid="seasonal-touches-setting-row"]::before {animation:none}
      .antigravity-winter-sidebar .winter-rail::after { display:none }
    }
  `;

  style.textContent += `
    [data-antigravity-winter-paused] .antigravity-winter-decoration *,
    [data-antigravity-winter-paused] .antigravity-winter-sidebar * {
      animation-play-state: paused !important;
    }
    @media (prefers-reduced-motion: reduce) {
      [data-antigravity-winter-active] [data-testid="seasonal-touches-setting-row"] [role="switch"]::after { animation:none }
    }
  `;

  document.head.append(style);
  const bank = 'M0 12C7 5 12 4 19 5S31 1 41 2 55 6 64 5 76 9 92 8 110 5 126 7 142 10 162 10 178 8 196 10 221 11 242 10 256 8 272 9 295 10 315 8 331 10 352 10 379 8 402 9 419 5 440 7 463 3 474 4 491 5 500 12L500 15C480 14 466 13 446 14S418 13 398 13 375 12 352 13 323 12 307 13 277 13 256 13 231 14 210 13 177 14 158 13 136 13 116 13 82 13 64 14 29 14 0 15Z';
  const crystal = '<svg viewBox="0 0 32 32" width="100%" height="100%" fill="none" stroke="currentColor" stroke-width="1.15" stroke-linecap="round"><path d="M16 3v26M5 9.5l22 13M5 22.5l22-13M13 6l3 3 3-3m-6 20 3-3 3 3M7 13l4-1-1-4m12 16-1-4 4-1M7 19l4 1-1 4m12-16-1 4 4 1"/></svg>';
  let gradientIndex = 0;
  const now = previewDate ?? new Date();
  const holidays = (now.getMonth() === 11 && now.getDate() >= 24) || (now.getMonth() === 0 && now.getDate() === 1);
  function detail(container, className, variables) {
    const element = document.createElement('span');
    element.className = className;
    for (const [key, value] of Object.entries(variables)) element.style.setProperty('--' + key, value);
    container.append(element);
    return element;
  }
  function mount(overlay) {
    if (overlay.querySelector('.' + decoration)) return;
    const layer = document.createElement('div');
    layer.className = decoration;
    layer.setAttribute('aria-hidden', 'true');
    const id = 'agy-winter-bank-' + ++gradientIndex;
    layer.innerHTML = '<div class="winter-rim"></div><div class="winter-corner winter-corner-start"></div><div class="winter-corner winter-corner-end"></div>' + '<svg class="winter-bank" viewBox="0 0 500 19" preserveAspectRatio="none"><defs>' +
      '<linearGradient id="' + id + '" x2="0%" y2="100%"><stop stop-color="var(--snow-top)"/>' +
      '<stop offset=".61" stop-color="var(--snow-top)"/><stop offset="1" stop-color="var(--snow-base)"/></linearGradient></defs>' +
      '<path d="' + bank + '" fill="url(#' + id + ')"/></svg><div class="winter-field"></div>';
    const field = layer.querySelector('.winter-field');
    for (let i = 0; i < 22; i++) {
      detail(field, 'winter-drift', {
        x: (3 + i * 4.35 + i % 4 * .45) + '%',
        size: (2 + i % 4) + 'px',
        duration: (5 + i % 6 * .75) + 's',
        delay: -(i * 1.46 % 8.5) + 's',
        travel: ((i * 11) % 41 - 20) + 'px',
        strength: [.54, .72, .86, .58][i % 4]
      });
    }
    for (const [x, top, size] of [[-.8, -17, 30],[1.9, -18, 23],[5.4, -13, 17],[8.7, -10, 12],[89.6, 5, 15],[92.6, 1, 20],[95.4, -4, 26],[97.1, 5, 35]]) {
      detail(layer, 'winter-crystal', {x: x + '%', top: top + 'px', size: size + 'px'}).innerHTML = crystal;
    }
    if (holidays) {
      for (let i = 0; i < 9; i++) detail(layer, 'winter-lamp', {x: (10 + i * 10) + '%', delay: i * 55 + 'ms'});
    }
    overlay.append(layer);
  }

  let sidebarHost;
  let sidebarLayer;
  function syncSidebar() {
    const setting = document.querySelector('[data-testid="seasonal-touches-setting-row"] [role="switch"]');
    const enabled = setting
      ? setting.getAttribute('aria-checked') === 'true'
      : Boolean(document.querySelector(overlaySelector));
    document.documentElement.toggleAttribute("data-antigravity-winter-active", enabled);
    const nav = enabled ? document.querySelector('[data-testid="sidebar-navigation-items"]') : null;
    const list = enabled ? document.querySelector('[data-testid="conversation-list-sidebar"]') : null;
    let host = nav?.parentElement;
    if (host && list) {
      for (let depth = 0; host && depth < 7 && !host.contains(list); depth++) host = host.parentElement;
      if (!host?.contains(list) || host === document.body || host === document.documentElement) host = nav.parentElement;
    }
    if (host === sidebarHost && sidebarLayer?.isConnected) return;
    sidebarHost?.removeAttribute('data-antigravity-winter-sidebar-host');
    sidebarLayer?.remove();
    sidebarHost = host;
    if (!host) return;
    host.dataset.antigravityWinterSidebarHost = getComputedStyle(host).position === 'static' ? 'static' : 'positioned';
    sidebarLayer = document.createElement('div');
    sidebarLayer.className = 'antigravity-winter-sidebar';
    sidebarLayer.setAttribute('aria-hidden', 'true');
    detail(sidebarLayer, 'winter-rail', {});
    for (let i = 0; i < 6; i++) detail(sidebarLayer, 'winter-sidebar-flake', {
      x:(3 + i % 4 * 2) + 'px', top:(5 + i * 16) + '%', size:(2 + i % 3) + 'px',
      duration:(5 + i % 4) + 's', delay:-(i * 1.7 % 8) + 's'
    });
    host.append(sidebarLayer);
  }


  let armedUntil = 0;
  let movementUntil = 0;
  function arm() { armedUntil = performance.now() + 2000; }
  function scatter(layer) {
    if (motion.matches || performance.now() < movementUntil) return;
    movementUntil = performance.now() + 670;
    const glint = detail(layer, 'winter-glint', {});
    setTimeout(() => glint.remove(), 680);
    for (let i = 0; i < 12; i++) {
      const flake = document.createElement('i');
      flake.className = 'winter-burst';
      flake.style.setProperty('--size', (2 + i % 3) + 'px');
      flake.style.setProperty('--x', (8 + i * 7.5) + '%');
      flake.style.setProperty('--travel', ((i < 6 ? -1 : 1) * (18 + i % 4 * 13)) + 'px');
      flake.style.setProperty('--rise', (-15 - i % 4 * 9) + 'px');
      flake.style.setProperty('--delay', i % 6 * 16 + 'ms');
      layer.append(flake);
      flake.addEventListener('animationend', () => flake.remove(), {once:true});
      setTimeout(() => flake.remove(), 600);
    }
  }
  const listeners = new AbortController();
  const options = {capture:true, signal:listeners.signal};
  document.addEventListener('click', event => {
    if (event.target.closest?.('button[data-testid="send-button"]:not(:disabled), [data-testid="chat-composer-send-wrapper"] button:not(:disabled)')) arm();
  }, options);
  document.addEventListener('keydown', event => {
    if (event.key === 'Enter' && !event.isComposing && event.target.closest?.('[contenteditable="true"]')) arm();
  }, options);
  const structure = [
    overlaySelector, '[data-testid="sidebar-navigation-items"]', '[data-testid="conversation-list-sidebar"]',
    '[data-testid="seasonal-touches-setting-row"]', '[data-testid="project-header"]',
    '[data-testid="conversation-row-sidebar"][data-selected="true"]'
  ].join(',');
  let activeProject;
  function updateActiveProject() {
    const row = sidebarHost?.querySelector('[data-testid="conversation-row-sidebar"][data-selected="true"]');
    const project = row?.closest('[data-sidebar-section-id]')?.dataset.sidebarSectionId ||
      new URL(location.href).searchParams.get('project');
    const header = project ? sidebarHost?.querySelector(
      '[data-sidebar-section-drop-id="' + CSS.escape(project) + '"] [data-testid="project-header"]'
    ) : undefined;
    if (header === activeProject) return;
    activeProject?.removeAttribute('data-winter-active-project');
    activeProject = header;
    activeProject?.setAttribute('data-winter-active-project', '');
  }
  function syncVisibility() {
    document.documentElement.toggleAttribute('data-antigravity-winter-paused', document.hidden);
  }
  document.addEventListener('visibilitychange', syncVisibility, options);
  syncVisibility();
  let frame = 0;
  function refreshLayout() {
    frame = 0;
    document.querySelectorAll(overlaySelector).forEach(mount);
    syncSidebar();
    updateActiveProject();
  }
  function containsControl(node) {
    return node.nodeType === 1 && (node.matches(structure) ||
      (node.childElementCount > 0 && node.querySelector(structure)));
  }
  const observer = new MutationObserver(records => {
    let layoutChanged = false;
    let sent = false;
    const armed = performance.now() < armedUntil;
    for (const record of records) {
      if (record.type === 'attributes') {
        layoutChanged ||= record.target.matches('[data-testid="conversation-row-sidebar"],[data-testid="seasonal-touches-setting-row"] [role="switch"]');
        continue;
      }
      if (!layoutChanged) {
        for (const node of record.addedNodes) if (containsControl(node)) { layoutChanged = true; break; }
        if (!layoutChanged) for (const node of record.removedNodes) if (containsControl(node)) { layoutChanged = true; break; }
      }
      if (armed && !sent) for (const node of record.addedNodes) {
        if (node.nodeType === 1 && (node.matches('[data-testid="user-message"]') ||
            (node.childElementCount && node.querySelector('[data-testid="user-message"]')))) { sent = true; break; }
      }
    }
    if (layoutChanged) {
      if (document.hidden || records.some(record => record.type === 'attributes' &&
          record.target.matches('[data-testid="seasonal-touches-setting-row"] [role="switch"]'))) {
        if (frame) cancelAnimationFrame(frame);
        refreshLayout();
      } else if (!frame) frame = requestAnimationFrame(refreshLayout);
    }
    if (sent) {
      armedUntil = 0;
      const layer = document.querySelector(overlaySelector + ' > .' + decoration);
      if (layer) scatter(layer);
    }
  });
  observer.observe(document.body, {subtree:true, childList:true, attributes:true, attributeFilter:['aria-checked','data-selected']});
  refreshLayout();

  window.addEventListener('pagehide', () => { observer.disconnect(); if (frame) cancelAnimationFrame(frame); listeners.abort(); document.documentElement.removeAttribute('data-antigravity-winter-active'); sidebarHost?.removeAttribute('data-antigravity-winter-sidebar-host'); sidebarLayer?.remove(); }, {once:true});
}

module.exports = {installWinterTouches};
