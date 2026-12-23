'use strict';

function installWinterTouches({previewDate, iceTextures} = {}) {
  const overlaySelector = '[data-testid="holiday-snow-overlay"]';
  const switchSelector = '[data-testid="seasonal-touches-setting-row"] [role="switch"]';
  const headerSelector = '[data-testid="project-header"]';
  const selectedSelector = '[data-testid="conversation-row-sidebar"][data-selected="true"]';
  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)') ?? {matches:false};
  const sidebarSelector = '[data-testid="conversation-list-sidebar"]';
  const structure = [overlaySelector, switchSelector, headerSelector, selectedSelector, sidebarSelector].join(',');
  const date = previewDate ?? new Date();
  const holidays = (date.getMonth() === 11 && date.getDate() >= 24) || (date.getMonth() === 0 && date.getDate() === 1);
  const style = document.createElement('style');
  style.textContent = `
    [data-agy-winter] {
      --winter-pearl: light-dark(#fffefa, #eafcff);
      --winter-ice: light-dark(#8cabbc, #83ccf7);
      --winter-edge: light-dark(#91a9b954, #6dc4f599);
      --winter-halo: light-dark(#9bb8c431, #4dacdf4a);
      --winter-glisten: light-dark(#e7f6ff, #b3e8ff);
      --winter-dust: light-dark(#7198ad, #a6daf4);
      --winter-shade: light-dark(#607e995c, #62bef28a);
      --winter-sparkle: light-dark(#fefeff, #d0efff);
    }
    [data-agy-winter] [data-testid="holiday-snow-overlay"][data-agy-winter-source] {display:contents}
    [data-agy-winter] [data-agy-winter-source] > canvas,
    [data-agy-winter] [data-agy-winter-source] [data-testid="holiday-snow-ridge-hit"] {display:none}
    [data-agy-winter-composer] [data-testid="holiday-frost-dismiss-button"] {
      top:-19px!important; right:0!important;
    }
    [data-agy-winter-composer]:hover [data-testid="holiday-frost-dismiss-button"] {
      opacity:1; pointer-events:auto;
    }
    .agy-winter-frost {
      position:absolute; pointer-events:none; z-index:2; inset:-4px 0 auto;
      height:34px; border-radius:24px 24px 0 0;
    }
    .agy-winter-frost::before {
      content:""; position:absolute; inset:3px 0 0;
      border-radius:inherit; border-top:1px solid var(--winter-edge);
      background:
        radial-gradient(ellipse 104px 23px at 4% 0%,var(--winter-halo),transparent),
        radial-gradient(ellipse 116px 26px at 96% 0%,var(--winter-halo),transparent);
    }
    .agy-winter-frost::after {
      content:""; position:absolute; pointer-events:none; inset:3px 12px auto; height:3px;
      opacity:.23;
      background:linear-gradient(90deg,transparent,var(--winter-glisten) 12%,var(--winter-pearl) 49%,var(--winter-glisten) 88%,transparent);
      transition:opacity 220ms ease-out;
    }
    [data-agy-winter-composer]:focus-within .agy-winter-frost::after {opacity:.88}
    .agy-winter-ice {
      position:absolute; display:block; pointer-events:none; bottom:calc(100% - 6px);
      background-repeat:no-repeat; background-position:bottom; background-size:100% 100%;
      opacity:.85;
    }
    .agy-winter-ice-start {
      left:-9px; width:clamp(85px,19%,178px); height:35px;
      background-image:var(--winter-texture-start);
      mask-image:linear-gradient(to right,#000 0 71%,transparent 100%);
    }
    .agy-winter-ice-end {
      right:-10px; width:clamp(109px,22%,205px); height:68px;
      background-image:var(--winter-texture-end);
      mask-image:linear-gradient(to left,#000 0 74%,transparent 100%);
    }
    .agy-winter-snowcap {
      position:absolute; inset:-6px 8px auto; height:16px;
      filter:drop-shadow(0 2px 2px var(--winter-shade));
    }
    .agy-winter-snowcap svg {display:block;width:100%;height:100%;overflow:visible}
    .agy-winter-air {
      position:absolute; inset:auto 1% 100%; height:99px; opacity:.70;
      background:
        radial-gradient(circle at 4% 73%,var(--winter-dust) 0 1px,transparent 2px),
        radial-gradient(circle at 8% 24%,var(--winter-dust) 0 1px,transparent 2.1px),
        radial-gradient(circle at 13% 93%,var(--winter-dust) 0 1.8px,transparent 3px),
        radial-gradient(circle at 18% 52%,var(--winter-dust) 0 1.3px,transparent 2.5px),
        radial-gradient(circle at 25% 16%,var(--winter-dust) 0 .7px,transparent 1.6px),
        radial-gradient(circle at 29% 73%,var(--winter-dust) 0 1.2px,transparent 2.2px),
        radial-gradient(circle at 35% 34%,var(--winter-dust) 0 1px,transparent 2.1px),
        radial-gradient(circle at 38% 88%,var(--winter-dust) 0 1px,transparent 2px),
        radial-gradient(circle at 44% 66%,var(--winter-dust) 0 1.2px,transparent 2.4px),
        radial-gradient(circle at 52% 26%,var(--winter-dust) 0 1.6px,transparent 2.7px),
        radial-gradient(circle at 57% 82%,var(--winter-dust) 0 1px,transparent 2px),
        radial-gradient(circle at 64% 55%,var(--winter-dust) 0 1.2px,transparent 2.2px),
        radial-gradient(circle at 70% 18%,var(--winter-dust) 0 1px,transparent 2px),
        radial-gradient(circle at 75% 77%,var(--winter-dust) 0 1.5px,transparent 2.6px),
        radial-gradient(circle at 80% 40%,var(--winter-dust) 0 1px,transparent 2.1px),
        radial-gradient(circle at 85% 90%,var(--winter-dust) 0 1.6px,transparent 2.8px),
        radial-gradient(circle at 91% 26%,var(--winter-dust) 0 1.2px,transparent 2.4px),
        radial-gradient(circle at 97% 62%,var(--winter-dust) 0 1.1px,transparent 2.2px);
    }
    .agy-winter-crystal {
      position:absolute; inset:var(--top) auto auto var(--offset); width:var(--size); height:var(--size);
      opacity:var(--frost-opacity,.8); color:var(--winter-ice);
      rotate:var(--angle,0deg); filter:drop-shadow(0 0 3px var(--winter-shade));
    }
    .agy-winter-crystal svg {display:block;width:100%;height:100%;overflow:visible}
    .agy-winter-snow-lights {
      position:absolute; inset:1px 12% auto; height:3px; opacity:.67;
      background:
        radial-gradient(circle at 9% 50%,#fff0b2 0 1px,transparent 2px),
        radial-gradient(circle at 23% 50%,#a8dee8 0 1px,transparent 2px),
        radial-gradient(circle at 41% 50%,#ffe1c8 0 1px,transparent 2px),
        radial-gradient(circle at 59% 50%,#b9e8ef 0 1px,transparent 2px),
        radial-gradient(circle at 75% 50%,#fff0b2 0 1px,transparent 2px),
        radial-gradient(circle at 93% 50%,#b9e8ef 0 1px,transparent 2px);
    }
    .agy-winter-frost:has(>.agy-winter-event) .agy-winter-air {animation:agy-winter-settle 1520ms ease-out both}
    .agy-winter-frost:has(>.agy-winter-event) .agy-winter-crystal {animation:agy-winter-breathe 750ms ease-in-out 2}
    .agy-winter-frost:has(>.agy-winter-event) .agy-winter-ice {animation:agy-frost-reflection 1280ms ease-in-out both}
    .agy-winter-frost:has(>.agy-winter-event) .agy-winter-crystal:nth-child(2n) {animation-delay:110ms}
    @keyframes agy-winter-settle {
      0%,100% {transform:translate(0,0);opacity:.70}
      40% {transform:translate(6px,-8px);opacity:.97}
    }
    @keyframes agy-winter-breathe {
      0%,100% {opacity:var(--frost-opacity,.8)}
      45% {opacity:1}
    }
    @keyframes agy-frost-reflection {0%,100% {opacity:.85} 45% {opacity:1}}
    .agy-winter-runner {
      position:absolute; top:1px; left:1%; width:16%; height:5px;
      background:linear-gradient(90deg,transparent,var(--winter-glisten) 47%,var(--winter-pearl) 71%,transparent);
      border-radius:50%; box-shadow:0 1px 6px var(--winter-halo);
      animation:agy-winter-ray 610ms cubic-bezier(.22,.65,.32,1) both;
    }
    .agy-winter-spark {
      position:absolute; top:0; right:6px; width:var(--size); height:var(--size); border-radius:50%;
      background:var(--winter-ice); box-shadow:0 0 3px var(--winter-glisten);
      animation:agy-winter-split 350ms ease-out var(--delay) both;
    }
    @keyframes agy-winter-ray {
      0% {opacity:0;translate:0 0}
      20% {opacity:.94}
      82% {opacity:1}
      100% {opacity:0;translate:520% 0}
    }
    @keyframes agy-winter-split {
      0% {opacity:0;transform:scale(.5)}
      26% {opacity:.93}
      100% {opacity:0;transform:translate(var(--x),var(--y)) scale(.5)}
    }
    [data-agy-winter] [data-testid="project-header-icon"] {position:relative}
    [data-agy-winter-sidebar="static"] {position:relative}
    [data-agy-winter-sidebar]::after {
      content:""; pointer-events:none; position:absolute; inset:4px 0 10px auto; width:6px;
      background:
        radial-gradient(circle at 50% 15%,var(--winter-dust) 0 1px,transparent 2px),
        radial-gradient(circle at 57% 37%,var(--winter-dust) 0 1px,transparent 2px),
        radial-gradient(circle at 55% 68%,var(--winter-dust) 0 1px,transparent 2px),
        radial-gradient(circle at 43% 88%,var(--winter-dust) 0 1px,transparent 2px),
        linear-gradient(180deg,transparent,var(--winter-halo) 30%,var(--winter-edge) 61%,transparent) right/2px 100% no-repeat;
      opacity:.8;
    }
    [data-agy-winter] [data-testid="project-header"]:is(:hover,:focus-visible,[data-agy-winter-project]) {
      position:relative;
      box-shadow:inset 0 1px 0 var(--winter-edge), inset 0 5px 11px -7px var(--winter-shade);
    }
    [data-agy-winter] [data-testid="project-header"]:is(:hover,:focus-visible,[data-agy-winter-project])::before {
      content:""; position:absolute; pointer-events:none; inset:-7px 0 auto auto; width:75px; height:16px;
      background:var(--winter-texture-end) right bottom/contain no-repeat;
      opacity:.55;
    }
    [data-agy-winter] [data-testid="project-header-icon"]::after {
      content:""; pointer-events:none; position:absolute; width:calc(100% + 3px); height:4px; inset:-2px auto auto -2px;
      opacity:0; transform:translateY(-1px);
      background:linear-gradient(180deg,var(--winter-pearl),var(--winter-edge));
      clip-path:polygon(0 79%,12% 38%,27% 29%,41% 47%,59% 8%,76% 23%,92% 45%,100% 81%,88% 97%,53% 83%,16% 93%);
      transition:opacity 170ms ease-out, transform 180ms ease-out;
    }
    [data-agy-winter] [data-testid="project-header"]:is(:hover,:focus-visible,[data-agy-winter-project]) [data-testid="project-header-icon"]::after {
      opacity:.92; transform:translateY(0);
    }
    [data-agy-winter] [data-testid="seasonal-touches-setting-row"] [role="switch"] {
      position:relative; outline:1px solid var(--winter-edge); outline-offset:2px;
    }
    .agy-winter-switch-glint {
      position:absolute; pointer-events:none; inset:-4px; border-radius:inherit;
      border:1px solid var(--winter-glisten); box-shadow:0 0 8px var(--winter-halo);
      animation:agy-winter-switch-ring 440ms ease-out both;
    }
    @keyframes agy-winter-switch-ring {
      0% {opacity:0;transform:scale(.86)}
      26% {opacity:1}
      100% {opacity:0;transform:scale(1.22)}
    }
    [data-agy-winter] [role="dialog"]:has([data-testid="settings-sidebar"])::before {
      content:""; pointer-events:none; position:absolute; z-index:1; inset:0;
      border-radius:inherit; border-top:1px solid var(--winter-edge);
      background:
        var(--winter-texture-start) 0 0/87px 20px no-repeat,
        var(--winter-texture-end) 100% 0/72px 21px no-repeat,
        radial-gradient(circle at 3% 7px,var(--winter-sparkle) 0 1px,transparent 2px),
        radial-gradient(circle at 7% 11px,var(--winter-dust) 0 .8px,transparent 2px),
        radial-gradient(circle at 94% 9px,var(--winter-dust) 0 1px,transparent 2px),
        radial-gradient(circle at 97% 8px,var(--winter-sparkle) 0 1px,transparent 2px),
        radial-gradient(ellipse 100px 23px at 2% 0%,var(--winter-halo),transparent),
        radial-gradient(ellipse 115px 23px at 98% 0%,var(--winter-halo),transparent);
    }
    [data-agy-winter] [role="dialog"]:has([data-testid="settings-sidebar"]) .agy-winter-settings-light {
      pointer-events:none; position:absolute; z-index:1; inset:0;
      border-radius:inherit;
      background:
        radial-gradient(ellipse 120px 22px at 3% 0%,var(--winter-halo),transparent),
        radial-gradient(ellipse 120px 22px at 97% 0%,var(--winter-halo),transparent);
      animation:agy-winter-settings-reveal 740ms ease-out 150ms both;
    }
    @keyframes agy-winter-settings-reveal {
      0% {opacity:0;transform:scaleX(.1)}
      50% {opacity:1;transform:scaleX(.68)}
      100% {opacity:0;transform:scaleX(1)}
    }
    @media (prefers-reduced-motion: reduce) {
      [data-agy-winter] [data-testid="project-header-icon"]::after {transition:none}
      .agy-winter-event,.agy-winter-switch-glint,.agy-winter-settings-light {display:none;animation:none!important}
      .agy-winter-air,.agy-winter-crystal,.agy-winter-ice {animation:none!important}
      .agy-winter-frost::after {transition:none}
    }
  `;
  if (iceTextures?.start && iceTextures?.end) {
    style.textContent += '[data-agy-winter]{--winter-texture-start:url("' + iceTextures.start +
      '");--winter-texture-end:url("' + iceTextures.end + '")}';
  } else {
    style.textContent += '[data-agy-winter]{--winter-texture-start:none;--winter-texture-end:none}';
  }
  document.head.append(style);
  const bank = 'M0 13C7 8 13 5 21 5S32 1 43 2 59 5 69 4 85 7 99 8 120 7 137 9 159 10 177 8 205 9 221 10 245 10 257 8 275 9 296 10 314 8 330 9 351 10 373 8 396 9 419 5 442 7 464 2 475 4 492 5 500 13L500 16C469 16 446 14 419 15S383 17 355 16 326 14 298 16 264 15 237 16 206 16 177 15 141 17 117 16 84 14 64 16 24 15 0 16Z';
  const branches = '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round"><path d="M16 2v28M4 9l24 14M4 23 28 9M13 5l3 3 3-3m-7 6 4 3 4-3m-7 16 3-3 3 3M6 13l5-1-1-4m12 16-1-4 5-1M6 19l5 1-1 4m12-16-1 4 5 1"/><circle cx="16" cy="16" r="1.1" fill="var(--winter-pearl)" stroke="none"/></svg>';
  let snowId = 0;

  const mounted = new Map();
  const pending = new Set();
  const listeners = new AbortController();
  const eventOptions = {capture:true, signal:listeners.signal};
  let activeProject;
  let sidebar;
  let enabled = false;
  let armedUntil = 0;
  let frame = 0;

  function make(parent, className) {
    const element = document.createElement('span');
    element.className = className;
    element.setAttribute('aria-hidden','true');
    parent.append(element);
    return element;
  }

  function once(element, timeout) {
    const remove = () => {
      clearTimeout(timer);
      pending.delete(remove);
      element.remove();
    };
    const timer = setTimeout(remove, timeout);
    pending.add(remove);
    element.addEventListener('animationend',event => { if (event.target === element) remove(); });
    return element;
  }

  function unmount(overlay, decoration) {
    decoration.layer.remove();
    overlay.removeAttribute('data-agy-winter-source');
    if (![...mounted].some(([source,bundle]) => source !== overlay && bundle.host === decoration.host)) {
      decoration.host.removeAttribute('data-agy-winter-composer');
    }
    mounted.delete(overlay);
  }

  function setActiveProject() {
    const row = enabled && document.querySelector(selectedSelector);
    const project = enabled && (row?.closest('[data-sidebar-section-id]')?.dataset.sidebarSectionId ||
      new URL(location.href).searchParams.get('project'));
    const header = project ? document.querySelector('[data-sidebar-section-drop-id="' + CSS.escape(project) + '"] ' + headerSelector) : null;
    if (header === activeProject) return;
    activeProject?.removeAttribute('data-agy-winter-project');
    activeProject = header;
    activeProject?.setAttribute('data-agy-winter-project','');
  }

  function refresh(animate = false) {
    frame = 0;
    const toggle = document.querySelector(switchSelector);
    const overlays = [...document.querySelectorAll(overlaySelector)];
    const wasEnabled = enabled;
    enabled = toggle ? toggle.getAttribute('aria-checked') === 'true' : overlays.length > 0;
    document.documentElement.toggleAttribute('data-agy-winter',enabled);
    for (const [overlay,decoration] of mounted) {
      if (!enabled || !overlay.isConnected) unmount(overlay,decoration);
    }
    if (enabled) for (const overlay of overlays) {
      const host = overlay.parentElement;
      if (!host || mounted.has(overlay)) continue;
      host.setAttribute('data-agy-winter-composer','');
      overlay.setAttribute('data-agy-winter-source','');
      const layer = make(host,'agy-winter-frost');
      make(layer,'agy-winter-air');
      if (iceTextures) {
        make(layer,'agy-winter-ice agy-winter-ice-start');
        make(layer,'agy-winter-ice agy-winter-ice-end');
      }
      const gradient = 'agy-winter-snow-' + ++snowId;
      make(layer,'agy-winter-snowcap').innerHTML = '<svg viewBox="0 0 500 19" preserveAspectRatio="none"><defs><linearGradient id="' + gradient +
        '" x2="0%" y2="100%"><stop stop-color="var(--winter-pearl)"/><stop offset=".59" stop-color="var(--winter-pearl)"/><stop offset="1" stop-color="var(--winter-ice)"/></linearGradient></defs><path fill="url(#' + gradient + ')" d="' + bank + '"/></svg>';
      for (const [offset,top,size,angle,opacity] of [
        ['-12px',-13,26,12,.9],['24px',-26,18,23,.75],['66px',-13,13,8,.62],['90px',-9,9,19,.56],
        ['calc(100% - 100px)',-13,12,12,.59],['calc(100% - 68px)',-35,16,27,.76],
        ['calc(100% - 40px)',-50,19,8,.67],['calc(100% - 12px)',-14,28,17,.94]
      ]) {
        const crystal = make(layer,'agy-winter-crystal');
        crystal.style.setProperty('--offset', offset);
        crystal.style.setProperty('--top', top + 'px');
        crystal.style.setProperty('--size', size + 'px');
        crystal.style.setProperty('--angle', angle + 'deg');
        crystal.style.setProperty('--frost-opacity', opacity);
        crystal.innerHTML = branches;
      }
      if (holidays) make(layer,'agy-winter-snow-lights');
      mounted.set(overlay,{host,layer});
    }
    const nextSidebar = enabled ? document.querySelector(sidebarSelector) : null;
    if (nextSidebar !== sidebar) {
      sidebar?.removeAttribute('data-agy-winter-sidebar');
      sidebar = nextSidebar;
      if (sidebar) sidebar.dataset.agyWinterSidebar = getComputedStyle(sidebar).position === 'static' ? 'static' : 'positioned';
    }
    setActiveProject();
    if (!enabled) {
      armedUntil = 0;
      for (const stop of pending) stop();
    } else if (animate === true && !wasEnabled && toggle && !reducedMotion.matches && !document.hidden) {
      const dialog = toggle.closest('[role="dialog"]');
      once(make(toggle,'agy-winter-switch-glint'),540);
      if (dialog) once(make(dialog,'agy-winter-settings-light'),1000);
      pulse();
    }
  }

  function pulse() {
    if (!enabled || reducedMotion.matches || document.hidden) return;
    const layer = [...mounted.values()].at(-1)?.layer;
    if (!layer || layer.querySelector('.agy-winter-event')) return;
    const burst = once(make(layer,'agy-winter-event'),1750);
    make(burst,'agy-winter-runner');
    for (const [index,offset] of [[0,-16],[1,-10],[2,-4],[3,2],[4,7],[5,12],[6,19]]) {
      const spark = make(burst,'agy-winter-spark');
      spark.style.setProperty('--x',offset + 'px');
      spark.style.setProperty('--y',(-10 - index % 3 * 5) + 'px');
      spark.style.setProperty('--size',(2 + index % 2) + 'px');
      spark.style.setProperty('--delay',(475 + index * 22) + 'ms');
    }
  }

  document.addEventListener('click',event => {
    if (enabled && event.target.closest?.('button[data-testid="send-button"]:not(:disabled), [data-testid="chat-composer-send-wrapper"] button:not(:disabled)')) {
      armedUntil = performance.now() + 2000;
    }
  },eventOptions);
  document.addEventListener('keydown',event => {
    if (enabled && event.key === 'Enter' && !event.isComposing && event.target.closest?.('[contenteditable="true"]')) {
      armedUntil = performance.now() + 2000;
    }
  },eventOptions);
  function matches(node,selector) {
    return node.nodeType === 1 && (node.matches(selector) || (node.childElementCount && node.querySelector(selector)));
  }
  const observer = new MutationObserver(records => {
    let layout = false;
    let toggleChanged = false;
    let sent = false;
    const armed = enabled && performance.now() < armedUntil;
    for (const record of records) {
      if (record.type === 'attributes') {
        toggleChanged ||= record.target.matches(switchSelector);
        layout ||= toggleChanged || record.target.matches('[data-testid="conversation-row-sidebar"]');
      } else {
        for (const node of record.addedNodes) {
          if (!layout && matches(node,structure)) layout = true;
          if (armed && !sent && matches(node,'[data-testid="user-message"]')) sent = true;
        }
        for (const node of record.removedNodes) if (!layout && matches(node,structure)) layout = true;
      }
    }
    if (toggleChanged || (layout && document.hidden)) {
      if (frame) cancelAnimationFrame(frame);
      refresh(toggleChanged);
    } else if (layout && !frame) frame = requestAnimationFrame(refresh);
    if (sent) {
      armedUntil = 0;
      pulse();
    }
  });
  observer.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['aria-checked','data-selected']});
  refresh();

  window.addEventListener('pagehide',() => {
    observer.disconnect();
    listeners.abort();
    if (frame) cancelAnimationFrame(frame);
    for (const stop of pending) stop();
    for (const [overlay,decoration] of mounted) unmount(overlay,decoration);
    activeProject?.removeAttribute('data-agy-winter-project');
    sidebar?.removeAttribute('data-agy-winter-sidebar');
    document.documentElement.removeAttribute('data-agy-winter');
    style.remove();
  },{once:true});
}

module.exports = {installWinterTouches};
