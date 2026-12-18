'use strict';
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const {gzipSync, gunzipSync} = require('node:zlib');

const [source, dest] = process.argv.slice(2);
if (!source || !dest || path.resolve(source) === path.resolve(dest)) throw new Error('Supply separate source and output folders');
fs.mkdirSync(dest, {recursive:true});
const versions = fs.readdirSync(source).filter(name => /^\d+\.\d+\.\d+\.json\.gz$/.test(name)).sort();
if (!versions.length || versions.length > 8) throw new Error('This format supports one to eight manifests per package');
const blocks = new Map();
const byVersion = [];
for (const [index, name] of versions.entries()) {
  const operations = JSON.parse(gunzipSync(fs.readFileSync(path.join(source, name))));
  const recipe = operations.map(op => {
    if (typeof op.data !== 'string') {
      if (!Number.isSafeInteger(op.offset) || op.offset < 0 || !Number.isSafeInteger(op.length) || op.length < 1)
        throw new Error('Invalid source instruction: ' + name);
      return op;
    }
    const data = Buffer.from(op.data, 'base64');
    const hash = createHash('sha256').update(data).digest('hex');
    if (!blocks.has(hash)) blocks.set(hash, {data, group:0, offset:0});
    const entry = blocks.get(hash);
    if (!entry.data.equals(data)) throw new Error('Conflicting block');
    entry.group |= 1 << index;
    return entry;
  });
  byVersion.push({name:name.replace(/\.json\.gz$/, ''), recipe});
}
const groups = new Map();
for (const block of blocks.values()) {
  if (!groups.has(block.group)) groups.set(block.group, {length:0, items:[]});
  const pool = groups.get(block.group);
  block.offset = pool.length;
  pool.items.push(block.data);
  pool.length += block.data.length;
}
for (const [id, group] of groups) {
  const raw = Buffer.concat(group.items, group.length);
  const length = Buffer.alloc(4);
  length.writeUInt32LE(raw.length);
  fs.writeFileSync(path.join(dest, 'shared-' + id + '.dat'), Buffer.concat([length, gzipSync(raw, {level:6})]));
}
for (const {name, recipe} of byVersion) {
  const manifest = fs.readFileSync(path.join(source, name + '.json'));
  const header = Buffer.alloc(12 + recipe.length * 12);
  header.write('ALD2', 0, 'ascii');
  header.writeUInt32LE(recipe.length, 4);
  let size = 0;
  for (const [index, op] of recipe.entries()) {
    const start = 12 + index * 12;
    const len = op.data ? op.data.length : op.length;
    header.writeUInt32LE(op.group || 0, start);
    header.writeUInt32LE(op.offset, start + 4);
    header.writeUInt32LE(len, start + 8);
    size += len;
  }
  header.writeUInt32LE(size, 8);
  fs.writeFileSync(path.join(dest,name + '.json'),manifest);
  fs.writeFileSync(path.join(dest,name + '.map'),header);
}
console.log(versions.length + ' recipes, ' + groups.size + ' compressed pools, ' + blocks.size + ' unique blocks');
