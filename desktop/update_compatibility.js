const fs = require('node:fs');
const path = require('node:path');

function connectPatchUpdater({electron, updater, publish, archiveScript, workerScript, publicKey}) {
  const fs = require('node:fs');
  const path = require('node:path');
  const {createHash, verify} = require('node:crypto');
  const {spawn} = require('node:child_process');
  const indexUrl = 'https://raw.githubusercontent.com/byashera/antigravityLang/main/compatibility.json';
  const releaseBase = 'https://github.com/byashera/antigravityLang/releases/download/';
  const versionPattern = /^\d{1,4}\.\d{1,4}\.\d{1,4}$/;
  const hashPattern = /^[0-9a-f]{64}$/;
  const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
  let current;
  let checkedIndex;
  let indexRequest;

  async function download(url, limit, release = false) {
    const response = await fetch(url, {signal: AbortSignal.timeout(15000), redirect: release ? 'follow' : 'error'});
    if (!response.ok || !response.body) throw new Error('Patch metadata or asset unavailable');
    const final = new URL(response.url || url);
    const allowed = release ? ['github.com', 'release-assets.githubusercontent.com', 'objects.githubusercontent.com'] : ['raw.githubusercontent.com'];
    if (final.protocol !== 'https:' || !allowed.includes(final.hostname)) throw new Error('Unexpected patch download origin');
    const chunks = [];
    let bytes = 0;
    for await (const chunk of response.body) {
      bytes += chunk.length;
      if (bytes > limit) throw new Error('Patch download exceeded its size limit');
      chunks.push(chunk);
    }
    return Buffer.concat(chunks);
  }

  async function index() {
    if (checkedIndex?.until > Date.now()) return checkedIndex.value;
    if (!indexRequest) indexRequest = (async () => {
      const envelope = JSON.parse(await download(indexUrl, 128 * 1024));
      if (typeof envelope.payload !== 'string' || typeof envelope.signature !== 'string') throw new Error('Invalid release index');
      const payload = Buffer.from(envelope.payload, 'base64');
      if (!verify('sha256', payload, publicKey, Buffer.from(envelope.signature, 'base64'))) throw new Error('Untrusted release index');
      const value = JSON.parse(payload);
      if (value.schema !== 1 || !Number.isFinite(Date.parse(value.expires)) || Date.parse(value.expires) <= Date.now() ||
          !value.windowsX64 || Array.isArray(value.windowsX64) || typeof value.windowsX64 !== 'object') throw new Error('Invalid or expired release index');
      checkedIndex = {value, until: Math.min(Date.parse(value.expires), Date.now() + 5 * 60 * 1000)};
      return value;
    })().finally(() => {indexRequest = undefined;});
    return indexRequest;
  }

  function discard(entry) {
    if (entry?.directory && !entry.launched) fs.rmSync(entry.directory, {recursive:true, force:true});
  }

  function report(entry, status) {
    if (current !== entry) return;
    entry.status = status;
    publish();
  }

  async function prepare(entry) {
    try {
      const catalog = await index();
      if (current !== entry) return;
      const release = catalog.windowsX64[entry.version];
      if (!release) return report(entry, 'unsupported');
      if (!/^v\d+\.\d+(?:\.\d+)?$/.test(release.tag) ||
          !['original', 'patched', 'delta'].every(key => hashPattern.test(release[key] || '')) ||
          release.original === release.patched) throw new Error('Invalid release entry');
      const asset = await download(releaseBase + release.tag + '/antigravityLang-' + entry.version + '.json.gz', 64 * 1024 * 1024, true);
      if (sha256(asset) !== release.delta) throw new Error('Patch asset failed verification');
      if (current !== entry) return;
      const cache = path.join(electron.app.getPath('userData'), 'localization-update');
      fs.mkdirSync(cache, {recursive:true});
      entry.directory = fs.mkdtempSync(path.join(cache, entry.version + '-'));
      const patches = path.join(entry.directory, 'patches');
      fs.mkdirSync(patches);
      fs.writeFileSync(path.join(entry.directory, 'archive.ps1'), archiveScript);
      fs.writeFileSync(path.join(entry.directory, 'apply.ps1'), workerScript);
      fs.writeFileSync(path.join(patches, entry.version + '.json'), JSON.stringify({
        version: entry.version, original: release.original, patched: release.patched, delta: release.delta
      }));
      fs.writeFileSync(path.join(patches, entry.version + '.json.gz'), asset);
      report(entry, 'ready');
    } catch {
      try { discard(entry); } catch {}
      report(entry, 'unavailable');
    }
  }

  function annotate(state) {
    const pending = ['available for download', 'downloading', 'downloaded', 'ready', 'updating'].includes(state.type);
    const target = state.update?.version || (pending ? current?.version : undefined);
    if (!pending ||
        !versionPattern.test(target || '') || target === electron.app.getVersion()) {
      if (state.type === 'idle' || state.type === 'disabled' ||
          (state.type === 'checking for updates' && current?.status !== 'ready')) {
        try { discard(current); } catch {}
        current = undefined;
      }
      return state;
    }
    if (current?.version !== target) {
      try { discard(current); } catch {}
      current = {version:target, status:'checking'};
      current.pending = prepare(current);
    }
    return {...state, localizationUpdate:current.status};
  }

  function launch() {
    if (current?.status !== 'ready' || current.launched || process.platform !== 'win32') return;
    const powershell = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
    const entry = current;
    try {
      const child = spawn(powershell, ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File',
        path.join(entry.directory, 'apply.ps1'), '-Executable', process.execPath, '-Version', entry.version],
        {detached:true, windowsHide:true, stdio:'ignore', shell:false});
      child.once('error', () => { entry.launched = false; report(entry, 'unavailable'); });
      child.unref();
      entry.launched = true;
    } catch {
      report(entry, 'unavailable');
    }
  }

  updater.on('before-quit-for-update', launch);
  async function beforeInstall() {
    if (current?.status === 'checking') {
      let timeout;
      try {
        await Promise.race([current.pending, new Promise(resolve => {
          timeout = setTimeout(resolve, 4000);
        })]);
      } finally {
        clearTimeout(timeout);
      }
    }
    launch();
  }
  return {annotate, beforeInstall};
}

function installPatchUpdateStatus(ipc, localize) {
  let status;
  let badge;
  const messages = {
    checking: 'Checking language patch support…',
    ready: 'Language patch ready. It will be applied after the update.',
    unsupported: 'Language patch not yet available for this version.',
    unavailable: 'Could not verify language patch support.'
  };
  const hints = {
    ready: 'If Antigravity reopens before the patch is applied, quit it completely and open it again.',
    unsupported: 'Updating will temporarily disable the language patch.'
  };

  function render() {
    const button = document.querySelector('[data-testid="app-update-button"]') ||
      document.querySelector('[data-testid="manual-update-button"]');
    if (!button || !Object.hasOwn(messages, status)) {
      badge?.remove();
      badge = undefined;
      return;
    }
    if (!badge) {
      badge = document.createElement('span');
      badge.id = 'antigravity-localization-update-status';
      badge.setAttribute('role', 'status');
      badge.setAttribute('data-antigravity-localization-ignore', '');
      Object.assign(badge.style, {fontSize:'11px', lineHeight:'1.2', marginInline:'5px', textAlign:'end',
        maxWidth:'min(24vw, 240px)', overflowWrap:'anywhere', alignSelf:'center'});
    }
    const label = (status === 'ready' ? '✓ ' : '') + localize(messages[status]) +
      (status === 'unsupported' ? ' ' + localize(hints.unsupported) : '');
    if (badge.textContent !== label) badge.textContent = label;
    badge.title = hints[status] ? localize(hints[status]) : '';
    badge.style.color = status === 'ready' ? 'var(--color-success, light-dark(#176b43, #91d6af))' : '';
    // The notice precedes the button in the active writing direction.
    if (button.previousElementSibling !== badge) button.before(badge);
  }

  let revision = 0;
  const onState = (_event, value) => {
    revision += 1;
    status = value?.localizationUpdate;
    render();
  };
  ipc.on('updater:state-changed', onState);
  const initialRevision = revision;
  ipc.invoke('updater:get-state').then(value => {
    if (revision === initialRevision) onState(null, value);
  }).catch(() => {});
  const observer = new MutationObserver(render);
  observer.observe(document.documentElement, {childList:true, subtree:true, attributes:true, attributeFilter:['lang']});
  window.addEventListener('pagehide', () => {
    observer.disconnect();
    ipc.removeListener('updater:state-changed', onState);
  }, {once:true});
}

function updaterBootstrap() {
  const worker = file => fs.readFileSync(path.join(__dirname, '..', 'portable', file), 'utf8');
  const publicKey = fs.readFileSync(path.join(__dirname, 'compatibility-public.pem'), 'utf8');
  return `const localizationUpdater = process.platform === 'win32' && process.arch === 'x64'
    ? (${connectPatchUpdater.toString()})({
      electron: electron_1,
      updater: electron_updater_1.autoUpdater,
      publish: () => broadcastState(lastState),
      archiveScript: ${JSON.stringify(worker('archive.ps1'))},
      workerScript: ${JSON.stringify(worker('apply-update.ps1'))},
      publicKey: ${JSON.stringify(publicKey)}
    })
    : null;
`;
}

module.exports = {connectPatchUpdater, installPatchUpdateStatus, updaterBootstrap};
