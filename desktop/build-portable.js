const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { gzipSync } = require('node:zlib');
const { Script } = require('node:vm');
const { transformDesktopSources, VERIFIED_DESKTOP_VERSIONS } = require('./desktop_patcher');

const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const targets = ['loadingOverlay', 'provisionSplash', 'tray', 'menu', 'preload', 'main', 'ipcHandlers', 'updater'];

function rebuild(original, header, start, replacements) {
  const chunks = [];
  let offset = 0;
  function walk(files, root = '') {
    for (const [name, entry] of Object.entries(files)) {
      const key = root + name;
      if (entry.files) {
        walk(entry.files, key + '/');
        continue;
      }
      const replacement = replacements.get(key);
      if (entry.unpacked || entry.link) {
        if (replacement) throw new Error('Cannot edit an unpacked or linked file: ' + key);
        continue;
      }
      const oldOffset = start + Number(entry.offset);
      const bytes = replacement ?? original.subarray(oldOffset, oldOffset + entry.size);
      if (replacement) {
        const blockSize = entry.integrity?.blockSize ?? 4 * 1024 * 1024;
        const blocks = [];
        for (let index = 0; index < bytes.length; index += blockSize) {
          blocks.push(hash(bytes.subarray(index, index + blockSize)));
        }
        entry.size = bytes.length;
        entry.integrity = { algorithm: 'SHA256', hash: hash(bytes), blockSize, blocks };
      }
      entry.offset = String(offset);
      offset += bytes.length;
      chunks.push(bytes);
    }
  }
  walk(header.files);
  const json = Buffer.from(JSON.stringify(header));
  const aligned = Math.ceil(json.length / 4) * 4;
  const prefix = Buffer.alloc(16 + aligned);
  prefix.writeUInt32LE(4, 0);
  prefix.writeUInt32LE(8 + aligned, 4);
  prefix.writeUInt32LE(4 + aligned, 8);
  prefix.writeUInt32LE(json.length, 12);
  json.copy(prefix, 16);
  return Buffer.concat([prefix, ...chunks]);
}

function delta(original, patched) {
  const width = 32;
  const before = original.toString('latin1');
  const after = patched.toString('latin1');
  const lookup = new Map();
  for (let index = 0; index + width <= before.length; index += width) {
    const key = before.slice(index, index + width);
    if (!lookup.has(key)) lookup.set(key, index);
  }
  const operations = [];
  let literalStart = 0;
  let index = 0;
  while (index + width <= after.length) {
    const source = lookup.get(after.slice(index, index + width));
    if (source === undefined) {
      index++;
      continue;
    }
    let back = 0;
    while (index - back > literalStart && source > back &&
      after.charCodeAt(index - back - 1) === before.charCodeAt(source - back - 1)) back++;
    let length = width;
    while (index + length < after.length && source + length < before.length &&
      after.charCodeAt(index + length) === before.charCodeAt(source + length)) length++;
    if (index - back > literalStart) operations.push({ data: patched.subarray(literalStart, index - back).toString('base64') });
    operations.push({ offset: source - back, length: length + back });
    index += length;
    literalStart = index;
  }
  if (literalStart < patched.length) operations.push({ data: patched.subarray(literalStart).toString('base64') });
  return operations;
}

async function main() {
  const asar = await import('@electron/asar');
  const archives = process.argv.slice(2);
  if (!archives.length) throw new Error('Pass one or more unmodified app.asar paths.');
  const output = path.join(__dirname, '..', 'portable', 'patches');
  fs.mkdirSync(output, { recursive: true });
  for (const archive of archives) {
    const extract = name => asar.extractFile(archive, path.normalize(name)).toString('utf8');
    const version = JSON.parse(extract('package.json')).version;
    if (!VERIFIED_DESKTOP_VERSIONS.includes(version)) throw new Error('Unsupported version: ' + version);
    const sources = new Map(targets.map(name => {
      const key = 'dist/' + name + '.js';
      return [key, extract(key)];
    }));
    if (sources.get('dist/preload.js').includes('CANLI ARAYÜZ ÇEVİRMENİ')) throw new Error('Supply an original archive: ' + archive);
    const result = transformDesktopSources(sources, version, {}, {}, null, ':portable:');
    const replacements = new Map();
    for (const [name, code] of result) {
      new Script(code, { filename: name });
      if (code !== sources.get(name)) replacements.set(name, Buffer.from(code));
    }
    const original = fs.readFileSync(archive);
    const { header, headerSize } = asar.getRawHeader(archive);
    const patched = rebuild(original, header, 8 + headerSize, replacements);
    const operations = delta(original, patched);
    const replay = Buffer.concat(operations.map(op => op.data !== undefined
      ? Buffer.from(op.data, 'base64') : original.subarray(op.offset, op.offset + op.length)));
    if (!replay.equals(patched)) throw new Error('Delta round trip failed: ' + version);
    const manifest = { version, original: hash(original), patched: hash(patched) };
    fs.writeFileSync(path.join(output, version + '.json'), JSON.stringify(manifest) + '\n');
    fs.writeFileSync(path.join(output, version + '.json.gz'), gzipSync(JSON.stringify(operations), {level: 9}));
    console.log(version + ' ' + manifest.original);
  }
}

main().catch(error => { console.error(error.message); process.exitCode = 1; });
