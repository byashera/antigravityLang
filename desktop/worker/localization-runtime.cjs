const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { randomUUID } = require('node:crypto');
const { spawn } = require('node:child_process');

function readObject(file, limit = 1024 * 1024) {
  try {
    if (fs.statSync(file).size > limit) return {};
    const data = JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
    return data && typeof data === 'object' && !Array.isArray(data) ? data : {};
  } catch { return {}; }
}

function localDescriptions(home) {
  const root = path.join(home, '.gemini', 'config', 'plugins');
  const descriptions = new Set();
  let entries;
  try { entries = fs.readdirSync(root, { withFileTypes: true }); } catch { return descriptions; }
  for (const entry of entries) {
    if (!entry.isDirectory() || entry.isSymbolicLink()) continue;
    const raw = readObject(path.join(root, entry.name, 'plugin.json'), 128 * 1024).description;
    if (typeof raw !== 'string') continue;
    const text = raw.trim().replace(/\s+/g, ' ');
    if (text.length < 12 || text.length > 1200) continue;
    if (/[çğıöşüİ]/i.test(text) || !/\b(?:the|and|for|with|from|using|your|you|build|create|manage|use|analyze|provides)\b/i.test(text)) continue;
    descriptions.add(text);
  }
  return descriptions;
}

function attach(electron, node, root = __dirname, home = os.homedir()) {
  const { app, ipcMain } = electron;
  const allowed = localDescriptions(home);
  const stored = readObject(path.join(root, 'plugin-labels.json'));
  const ready = Object.fromEntries(Object.entries(stored).filter(([key, value]) =>
    allowed.has(key) && typeof value === 'string' && value.length <= 2400));
  const pending = new Set();
  const trusted = event => {
    try {
      const url = new URL(event.senderFrame?.url);
      return !event.senderFrame.parent && url.protocol === 'https:' && url.hostname === '127.0.0.1';
    } catch { return false; }
  };
  ipcMain.on('antigravity-localization:plugin-labels', event => {
    event.returnValue = trusted(event) ? ready : {};
  });
  ipcMain.on('antigravity-localization:collect-plugin-label', (event, text) => {
    if (trusted(event) && allowed.has(text) && !Object.hasOwn(ready, text)) pending.add(text);
  });
  app.once('will-quit', () => {
    try {
      if (pending.size) {
        const file = path.join(root, 'pending-' + randomUUID() + '.json');
        fs.writeFileSync(file, JSON.stringify([...pending]), { flag: 'wx' });
      }
      if (!fs.readdirSync(root).some(name => /^pending-[a-f0-9-]+\.json$/.test(name))) return;
      const child = spawn(node, [path.join(root, 'plugin-worker.mjs'), String(process.pid)], {
        cwd: root, detached: true, windowsHide: true, stdio: 'ignore'
      });
      child.on('error', () => {});
      child.unref();
    } catch { /* Closing Antigravity must always be immediate. */ }
  });
}

module.exports = { attach, localDescriptions, readObject };
