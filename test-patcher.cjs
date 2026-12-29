#!/usr/bin/env node
'use strict';

if (process.versions && process.versions.electron) {
  process.noAsar = true;
}

/**
 * Automated self-test on a synthetic dummy app.asar (never touches real Antigravity).
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const assert = require('assert');
const vm = require('vm');
const { execFileSync } = require('child_process');

const PATCHER = path.join(__dirname, 'patcher.cjs');

function sha256(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function createDummyAsar(filesMap) {
  const chunks = [];
  let offset = 0;

  function buildTree(obj) {
    const out = { files: {} };
    for (const [k, v] of Object.entries(obj)) {
      if (Buffer.isBuffer(v) || typeof v === 'string') {
        const buf = Buffer.isBuffer(v) ? v : Buffer.from(v, 'utf8');
        out.files[k] = {
          size: buf.length,
          offset: String(offset),
          integrity: {
            algorithm: 'SHA256',
            hash: sha256(buf),
            blockSize: 4194304,
            blocks: [sha256(buf)]
          }
        };
        chunks.push(buf);
        offset += buf.length;
      } else {
        out.files[k] = buildTree(v);
      }
    }
    return out;
  }

  const header = buildTree(filesMap);
  const jsonBuf = Buffer.from(JSON.stringify(header), 'utf8');
  const paddedLen = Math.ceil(jsonBuf.length / 4) * 4;
  const innerPayloadSize = 4 + paddedLen;
  const headerBufLen = 4 + innerPayloadSize;

  const preamble = Buffer.alloc(16 + paddedLen, 0);
  preamble.writeUInt32LE(4, 0);
  preamble.writeUInt32LE(headerBufLen, 4);
  preamble.writeUInt32LE(innerPayloadSize, 8);
  preamble.writeUInt32LE(jsonBuf.length, 12);
  jsonBuf.copy(preamble, 16);

  return Buffer.concat([preamble, ...chunks]);
}

function readAsarFile(asarBuf, relPath) {
  const headerBufLen = asarBuf.readUInt32LE(4);
  const jsonByteLen = asarBuf.readUInt32LE(12);
  const dataOffset = 8 + headerBufLen;
  const header = JSON.parse(asarBuf.subarray(16, 16 + jsonByteLen).toString('utf8'));
  let node = header;
  for (const part of relPath.split('/')) {
    node = node.files[part];
  }
  const start = dataOffset + Number(node.offset);
  return asarBuf.subarray(start, start + Number(node.size));
}

function run(action, target) {
  return execFileSync(process.execPath, [PATCHER, action, target], { encoding: 'utf8' });
}

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-susanoo-test-'));
try {
  const dummyAsarPath = path.join(tmpDir, 'app.asar');
  const origMain = '"use strict"; console.log("original main");\n';
  const origPreload = '"use strict"; console.log("original preload");\n';
  const origAsar = createDummyAsar({
    'package.json': JSON.stringify({ name: 'antigravity', productName: 'Antigravity', main: 'dist/main.js' }),
    dist: {
      'main.js': origMain,
      'preload.js': origPreload
    }
  });
  const origHash = sha256(origAsar);
  fs.writeFileSync(dummyAsarPath, origAsar);

  // 1. Install
  run('install', dummyAsarPath);
  const backupPath = dummyAsarPath + '.susanoo-theme.backup';
  const receiptPath = dummyAsarPath + '.susanoo-theme.json';
  assert.strictEqual(fs.existsSync(backupPath), true, 'Backup file must exist');
  assert.strictEqual(fs.existsSync(receiptPath), true, 'Receipt file must exist');
  assert.strictEqual(sha256(fs.readFileSync(backupPath)), origHash, 'Backup hash must match original');

  const patchedBuf = fs.readFileSync(dummyAsarPath);
  const patchedMain = readAsarFile(patchedBuf, 'dist/main.js').toString('utf8');
  const patchedPreload = readAsarFile(patchedBuf, 'dist/preload.js').toString('utf8');

  // 2. Security checks
  assert.strictEqual(patchedMain, origMain, 'dist/main.js MUST remain 100% untouched');
  assert.strictEqual(patchedPreload.includes('BEGIN AGY_SUSANOO_THEME'), true, 'Preload must include theme marker');
  assert.strictEqual(/\bfetch\s*\(|XMLHttpRequest|https?:\/\/raw\.githubusercontent/i.test(patchedPreload), false, 'Runtime must have ZERO network calls');
  new vm.Script(patchedPreload, { filename: 'dist/preload.js' });

  // 3. Verify all 3 embedded JPEG assets decode cleanly
  const bundleMatch = patchedPreload.match(/globalThis\.__AGY_SUSANOO_BUNDLE__ = (\{[\s\S]*?\});\n/);
  assert.ok(bundleMatch, 'Embedded bundle JSON must exist');
  const bundle = JSON.parse(bundleMatch[1]);
  assert.strictEqual(bundle.presets.length, 4, 'Should embed 4 presets');
  for (const key of ['sasuke', 'woman', 'hands']) {
    const uri = bundle.assets[key];
    assert.ok(uri.startsWith('data:image/jpeg;base64,'), `Asset ${key} must be JPEG data URI`);
    const bytes = Buffer.from(uri.split(',')[1], 'base64');
    assert.strictEqual(bytes[0], 0xFF);
    assert.strictEqual(bytes[1], 0xD8);
    assert.strictEqual(bytes[2], 0xFF);
  }

  // 4. Status & Verify
  const statusOut = run('status', dummyAsarPath);
  assert.ok(statusOut.includes('TERPASANG'), 'Status should report installed');
  const verifyOut = run('verify', dummyAsarPath);
  assert.ok(verifyOut.includes('[VERIFY] OK'), 'Verify should pass');

  // 5. Re-install (simulates editing presets.json and running install.bat again)
  run('install', dummyAsarPath);
  const rePatchedPreload = readAsarFile(fs.readFileSync(dummyAsarPath), 'dist/preload.js').toString('utf8');
  const markerCount = rePatchedPreload.split('BEGIN AGY_SUSANOO_THEME').length - 1;
  assert.strictEqual(markerCount, 1, 'Re-install must NOT duplicate theme marker');
  assert.strictEqual(sha256(fs.readFileSync(backupPath)), origHash, 'Re-install must preserve original backup');

  // 6. Restore
  run('restore', dummyAsarPath);
  assert.strictEqual(sha256(fs.readFileSync(dummyAsarPath)), origHash, 'Restored app.asar must match original byte-for-byte');
  assert.strictEqual(fs.existsSync(backupPath), false, 'Backup should be cleaned up after verified restore');
  assert.strictEqual(fs.existsSync(receiptPath), false, 'Receipt should be cleaned up after verified restore');

  console.log('ALL TESTS PASSED: install, security checks, 3x JPEG decode, verify, re-install, and byte-exact restore OK!');
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true });
}
