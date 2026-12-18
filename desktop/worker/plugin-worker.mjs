import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout } from 'node:timers/promises';
import { randomUUID } from 'node:crypto';
import { pipeline, env, Tensor } from '@huggingface/transformers';
import runtime from './plugin-runtime.cjs';

const root = path.dirname(fileURLToPath(import.meta.url));
const parent = Number(process.argv[2]);
function alive(pid) {
  try { process.kill(pid, 0); return true; }
  catch (error) { return error.code === 'EPERM'; }
}
if (Number.isInteger(parent) && parent > 1) {
  for (let i = 0; i < 120 && alive(parent); i++) await setTimeout(250);
  if (alive(parent)) process.exit(0);
}
const lock = path.join(root, 'translation.lock');
let lockFd;
try {
  lockFd = fs.openSync(lock, 'wx');
} catch (error) {
  if (error.code !== 'EEXIST') throw error;
  let pid;
  try { pid = Number(fs.readFileSync(lock, 'utf8')); } catch { process.exit(0); }
  if (!Number.isSafeInteger(pid) || pid < 2 || alive(pid)) process.exit(0);
  try { fs.unlinkSync(lock); lockFd = fs.openSync(lock, 'wx'); } catch { process.exit(0); }
}
fs.writeFileSync(lockFd, String(process.pid));
fs.closeSync(lockFd);
try {
  const queue = fs.readdirSync(root).filter(name => /^pending-[a-f0-9-]+\.json$/.test(name));
  const cached = runtime.readObject(path.join(root, 'plugin-labels.json'));
  const requested = new Set();
  for (const file of queue) {
    const full = path.join(root, file);
    if (fs.statSync(full).size > 256 * 1024) continue;
    try {
      for (const text of JSON.parse(fs.readFileSync(full, 'utf8'))) {
        if (typeof text === 'string' && text.length <= 1200 && !Object.hasOwn(cached, text)) requested.add(text);
      }
    } catch { /* Retry the rest of the queue. */ }
  }
  if (requested.size) {
    env.cacheDir = path.join(root, 'models');
    fs.mkdirSync(env.cacheDir, {recursive: true});
    const vocabularyPath = path.join(env.cacheDir, 'marian-vocab.json');
    if (!fs.existsSync(vocabularyPath)) {
      const response = await fetch('https://huggingface.co/Helsinki-NLP/opus-mt-tc-big-en-tr/resolve/e539fc16a8a1a0ea5950eb339b595bfcce990e90/vocab.json');
      if (!response.ok) throw new Error('Translation vocabulary could not be downloaded');
      const data = await response.text();
      JSON.parse(data);
      fs.writeFileSync(vocabularyPath, data, {flag: 'wx'});
    }
    const vocabulary = new Map(Object.entries(JSON.parse(fs.readFileSync(vocabularyPath, 'utf8'))));
    const pieces = new Map([...vocabulary].map(([piece, id]) => [BigInt(id), piece]));
    const translate = await pipeline('translation', 'onnx-community/opus-mt-tc-big-en-tr', {
      revision: 'ce128ea834a090aca240e4e113e7756e06cc78e0', dtype: 'q8', device: 'cpu'
    });
    try {
      for (const text of requested) {
        const parts = text.split(/(\x60[^\x60]+\x60|https?:\/\/[^\s,]+|(?<!\w)\/[A-Za-z0-9][\w-]*)/g);
        let valid = true;
        for (let i = 0; i < parts.length; i += 2) {
          const piece = parts[i];
          if (!piece.trim()) continue;
          // The fast tokenizer's piece IDs differ from the IDs in Marian's model vocabulary.
          const ids = translate.tokenizer.tokenize(piece.trim()).slice(0, 511)
            .map(token => BigInt(vocabulary.get(token) ?? vocabulary.get('<unk>')));
          ids.push(BigInt(vocabulary.get('</s>')));
          const shape = [1, ids.length];
          const output = await translate.model.generate({
            input_ids: new Tensor('int64', ids, shape),
            attention_mask: new Tensor('int64', ids.map(() => 1n), shape),
            max_new_tokens: 512
          });
          const result = output.tolist()[0].slice(1).map(id => pieces.get(id)).join('')
            .replace(/<\/s>|<pad>/g, '').replaceAll('\u2581', ' ').trim();
          if (!result || result.includes('<unk>')) {
            valid = false;
            break;
          }
          parts[i] = piece.replace(piece.trim(), () => result);
        }
        const value = parts.join('').trim();
        if (valid && value && value !== text && value.length <= 2400) Object.defineProperty(cached, text, {value, enumerable:true, configurable:true, writable:true});
      }
    } finally { await translate.dispose(); }
    const file = path.join(root, 'plugin-labels.json');
    const temp = file + '.' + randomUUID();
    fs.writeFileSync(temp, JSON.stringify(cached, null, 2), {flag:'wx'});
    fs.renameSync(temp, file);
  }
  for (const file of queue) fs.unlinkSync(path.join(root, file));
} catch (error) {
  fs.writeFileSync(path.join(root, 'translation-status.txt'), new Date().toISOString() + ' ' + error.name);
  process.exitCode = 1;
} finally {
  fs.unlinkSync(lock);
}
