const fs = require('node:fs');
const path = require('node:path');
const {createHash, createPublicKey, sign, verify} = require('node:crypto');

const [tag, input, output, signingKey, ...versions] = process.argv.slice(2);
const previousIndex = versions[0] === '--previous' ? versions.splice(0, 2)[1] : null;
if (!/^v\d+\.\d+(?:\.\d+)?$/.test(tag || '') || !input || !output || !signingKey || !versions.length ||
    versions.some(version => !/^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(version))) {
  throw new Error('Usage: node installer/make-compatibility.cjs TAG DELTAS OUTPUT SIGNING_KEY [--previous INDEX] VERSION [...]');
}

const privateKey = fs.readFileSync(signingKey);
const publicKey = fs.readFileSync(path.join(__dirname, '..', 'desktop', 'compatibility-public.pem'), 'utf8');
const publicDer = key => createPublicKey(key).export({type:'spki', format:'der'});
if (!publicDer(privateKey).equals(publicDer(publicKey))) {
  throw new Error('The signing key does not match the installer public key');
}

const windowsX64 = {};
if (previousIndex) {
  const previous = JSON.parse(fs.readFileSync(previousIndex, 'utf8'));
  const bytes = Buffer.from(previous.payload, 'base64');
  if (!verify('sha256', bytes, publicKey, Buffer.from(previous.signature, 'base64'))) {
    throw new Error('The previous compatibility index did not pass signature verification');
  }
  const metadata = JSON.parse(bytes);
  if (metadata.schema !== 1 || !metadata.windowsX64 || typeof metadata.windowsX64 !== 'object' || Array.isArray(metadata.windowsX64)) {
    throw new Error('The previous compatibility index does not use the supported schema');
  }
  Object.assign(windowsX64, metadata.windowsX64);
}
const assets = new Map();
for (const version of new Set(versions)) {
  const {original, patched} = JSON.parse(fs.readFileSync(path.join(input, version + '.json'), 'utf8'));
  if (![original, patched].every(value => /^[0-9a-f]{64}$/.test(value || '')) || original === patched) {
    throw new Error('Invalid archive hashes for ' + version);
  }
  const delta = fs.readFileSync(path.join(input, version + '.json.gz'));
  windowsX64[version] = {tag, original, patched, delta:createHash('sha256').update(delta).digest('hex')};
  assets.set('antigravityLang-' + version + '.json.gz', delta);
}
fs.mkdirSync(output, {recursive:true});
const expires = new Date(Date.now() + 90 * 86400000).toISOString();
const payload = Buffer.from(JSON.stringify({schema:1, expires, windowsX64}));
for (const [asset, data] of assets) fs.writeFileSync(path.join(output, asset), data);
const envelope = {payload:payload.toString('base64'), signature:sign('sha256', payload, privateKey).toString('base64')};
fs.writeFileSync(path.join(output, 'compatibility.json'), JSON.stringify(envelope, null, 2) + '\n');
