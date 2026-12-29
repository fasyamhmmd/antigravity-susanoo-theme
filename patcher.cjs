#!/usr/bin/env node
'use strict';

/**
 * Antigravity Susanoo Theme — Offline Local Patcher
 * - 100% offline: ZERO network calls, ZERO auto-update.
 * - Preload-only: ONLY patches dist/preload.js (NEVER touches dist/main.js or dist/utils.js).
 * - Verified Backup & Restore with SHA-256 checksums.
 */

if (process.versions && process.versions.electron) {
  process.noAsar = true;
}

const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const vm = require('vm');
const { execFileSync } = require('child_process');

const THEME_VERSION = '1.0.0';
const MARKER_START = '// === BEGIN AGY_SUSANOO_THEME ===';
const MARKER_END = '// === END AGY_SUSANOO_THEME ===';
const BACKUP_SUFFIX = '.susanoo-theme.backup';
const RECEIPT_SUFFIX = '.susanoo-theme.json';
const ASAR_BLOCK_SIZE = 4 * 1024 * 1024; // 4 MiB (Electron standard)
const FUSE_SENTINEL = Buffer.from('dL7pKGdnNz796PbbjQWNKmHXBZaB9tsX', 'ascii');
const FUSE_ASAR_INTEGRITY_INDEX = 4; // EnableEmbeddedAsarIntegrityValidation

const ROOT_DIR = __dirname;
const PRESETS_PATH = path.join(ROOT_DIR, 'presets.json');
const RUNTIME_PATH = path.join(ROOT_DIR, 'theme-runtime.js');
const ASSETS_DIR = path.join(ROOT_DIR, 'assets');

// ---------------- Helpers ----------------

function sha256Buf(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function sha256File(filePath) {
  return sha256Buf(fs.readFileSync(filePath));
}

function computeIntegrity(buf) {
  const hash = sha256Buf(buf);
  const blocks = [];
  if (buf.length === 0) {
    blocks.push(sha256Buf(Buffer.alloc(0)));
  } else {
    for (let pos = 0; pos < buf.length; pos += ASAR_BLOCK_SIZE) {
      blocks.push(sha256Buf(buf.subarray(pos, Math.min(buf.length, pos + ASAR_BLOCK_SIZE))));
    }
  }
  return {
    algorithm: 'SHA256',
    hash,
    blockSize: ASAR_BLOCK_SIZE,
    blocks
  };
}

function atomicWriteFile(targetPath, data) {
  const dir = path.dirname(targetPath);
  const tmpPath = path.join(dir, `.${path.basename(targetPath)}.tmp-${process.pid}-${Date.now()}`);
  try {
    fs.writeFileSync(tmpPath, data);
    fs.renameSync(tmpPath, targetPath);
  } catch (err) {
    try { if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath); } catch (_) {}
    throw err;
  }
}

// ---------------- ASAR Parser & Packer ----------------

function readAsar(asarBuf) {
  if (asarBuf.length < 16) {
    throw new Error('File app.asar terlalu kecil atau korup.');
  }
  const outerPayloadSize = asarBuf.readUInt32LE(0);
  if (outerPayloadSize !== 4) {
    throw new Error(`Header ASAR tidak valid (outerPayloadSize=${outerPayloadSize}).`);
  }
  const headerBufLen = asarBuf.readUInt32LE(4);
  const jsonByteLen = asarBuf.readUInt32LE(12);
  const dataOffset = 8 + headerBufLen;
  if (dataOffset > asarBuf.length || 16 + jsonByteLen > dataOffset) {
    throw new Error('Struktur pickle ASAR rusak atau terpotong.');
  }
  const headerJson = asarBuf.subarray(16, 16 + jsonByteLen).toString('utf8');
  const header = JSON.parse(headerJson);
  return { header, dataOffset };
}

function getHeaderNode(header, relPath) {
  const parts = relPath.split('/').filter(Boolean);
  let node = header;
  for (const part of parts) {
    if (!node || !node.files || !Object.prototype.hasOwnProperty.call(node.files, part)) {
      return null;
    }
    node = node.files[part];
  }
  return node;
}

function extractFileFromAsar(asarBuf, parsed, relPath) {
  const node = getHeaderNode(parsed.header, relPath);
  if (!node || node.files || node.unpacked || node.link) return null;
  const offset = parsed.dataOffset + Number(node.offset);
  const size = Number(node.size);
  if (offset < parsed.dataOffset || offset + size > asarBuf.length) {
    throw new Error(`Offset tidak valid untuk ${relPath} di dalam app.asar.`);
  }
  return asarBuf.subarray(offset, offset + size);
}

function repackAsar(asarBuf, parsed, replacements) {
  const chunks = [];
  let nextOffset = 0;

  function cloneTree(node, prefix) {
    if (node.files) {
      const outFiles = {};
      for (const name of Object.keys(node.files)) {
        const childPath = prefix ? `${prefix}/${name}` : name;
        outFiles[name] = cloneTree(node.files[name], childPath);
      }
      return { files: outFiles };
    }

    // Symlink or unpacked entry: preserve verbatim without payload bytes
    if (node.link || node.unpacked) {
      return JSON.parse(JSON.stringify(node));
    }

    let fileBuf;
    if (Object.prototype.hasOwnProperty.call(replacements, prefix)) {
      fileBuf = Buffer.isBuffer(replacements[prefix])
        ? replacements[prefix]
        : Buffer.from(replacements[prefix], 'utf8');
    } else {
      const oldStart = parsed.dataOffset + Number(node.offset);
      const oldSize = Number(node.size);
      fileBuf = asarBuf.subarray(oldStart, oldStart + oldSize);
    }

    const outEntry = {};
    if (node.executable) outEntry.executable = true;
    outEntry.size = fileBuf.length;
    outEntry.offset = String(nextOffset);
    outEntry.integrity = computeIntegrity(fileBuf);

    chunks.push(fileBuf);
    nextOffset += fileBuf.length;
    return outEntry;
  }

  const newHeader = cloneTree(parsed.header, '');
  const jsonBuf = Buffer.from(JSON.stringify(newHeader), 'utf8');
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

// ---------------- Discovery & Safety Checks ----------------

function resolveArchive(customArg) {
  const candidates = [];
  if (customArg) candidates.push(customArg);
  if (process.env.ANTIGRAVITY_ASAR) candidates.push(process.env.ANTIGRAVITY_ASAR);
  if (process.env.ANTIGRAVITY_APP_PATH) candidates.push(process.env.ANTIGRAVITY_APP_PATH);

  if (process.platform === 'win32') {
    const localAppData = process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local');
    const progFiles = process.env.ProgramFiles || 'C:\\Program Files';
    candidates.push(
      path.join(localAppData, 'Programs', 'Antigravity', 'resources', 'app.asar'),
      path.join(localAppData, 'Programs', 'antigravity', 'resources', 'app.asar'),
      path.join(progFiles, 'Antigravity', 'resources', 'app.asar'),
      path.join(progFiles, 'antigravity', 'resources', 'app.asar')
    );
  } else if (process.platform === 'linux') {
    candidates.push(
      '/opt/Antigravity/resources/app.asar',
      '/opt/antigravity/resources/app.asar',
      '/usr/lib/antigravity/resources/app.asar',
      '/usr/lib/Antigravity/resources/app.asar',
      path.join(os.homedir(), '.local', 'share', 'antigravity', 'resources', 'app.asar'),
      path.join(os.homedir(), '.local', 'share', 'Antigravity', 'resources', 'app.asar')
    );
  } else if (process.platform === 'darwin') {
    candidates.push(
      '/Applications/Antigravity.app/Contents/Resources/app.asar',
      path.join(os.homedir(), 'Applications', 'Antigravity.app', 'Contents', 'Resources', 'app.asar')
    );
  }

  for (const raw of candidates) {
    if (!raw) continue;
    const p = path.resolve(raw);
    if (fs.existsSync(p) && fs.statSync(p).isFile() && p.endsWith('.asar')) {
      return p;
    }
    const nested = path.join(p, 'resources', 'app.asar');
    if (fs.existsSync(nested) && fs.statSync(nested).isFile()) {
      return nested;
    }
    const macNested = path.join(p, 'Contents', 'Resources', 'app.asar');
    if (fs.existsSync(macNested) && fs.statSync(macNested).isFile()) {
      return macNested;
    }
  }

  throw new Error(
    'Tidak menemukan app.asar Antigravity secara otomatis.\n' +
    'Jalankan dengan path manual: node patcher.cjs install "C:\\Path\\Ke\\Antigravity\\resources\\app.asar"'
  );
}

function isAntigravityRunning(archivePath) {
  // Only block if patching a real Antigravity installation folder (has Antigravity.exe or antigravity binary nearby)
  const resourcesDir = path.dirname(archivePath);
  const appDir = path.dirname(resourcesDir);
  const hasRealBinary =
    fs.existsSync(path.join(appDir, 'Antigravity.exe')) ||
    fs.existsSync(path.join(appDir, 'antigravity')) ||
    fs.existsSync(path.join(appDir, 'Antigravity'));

  if (!hasRealBinary) return false;

  try {
    if (process.platform === 'win32') {
      const out = execFileSync('tasklist', ['/FI', 'IMAGENAME eq Antigravity.exe', '/FO', 'CSV', '/NH'], {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore']
      });
      const selfPids = new Set([String(process.pid), String(process.ppid || '')]);
      for (const line of out.split(/\r?\n/)) {
        const m = line.match(/^"Antigravity\.exe","(\d+)"/i);
        if (m && !selfPids.has(m[1])) {
          return true;
        }
      }
      return false;
    }
  } catch (_) {}
  return false;
}

function checkAsarIntegrityFuse(archivePath) {
  const appDir = path.dirname(path.dirname(archivePath));
  const exeCandidates = [
    path.join(appDir, 'Antigravity.exe'),
    path.join(appDir, 'antigravity'),
    path.join(appDir, 'Antigravity')
  ];
  for (const exePath of exeCandidates) {
    if (!fs.existsSync(exePath)) continue;
    try {
      const bin = fs.readFileSync(exePath);
      const idx = bin.indexOf(FUSE_SENTINEL);
      if (idx === -1) return 'not-found';
      const versionByte = bin[idx + FUSE_SENTINEL.length];
      const countByte = bin[idx + FUSE_SENTINEL.length + 1];
      if (versionByte === 1 && countByte > FUSE_ASAR_INTEGRITY_INDEX) {
        const fuseVal = bin[idx + FUSE_SENTINEL.length + 2 + FUSE_ASAR_INTEGRITY_INDEX];
        if (fuseVal === 0x31) return 'on';  // '1' = Enabled
        if (fuseVal === 0x30) return 'off'; // '0' = Disabled
      }
    } catch (_) {
      return 'unknown';
    }
  }
  return 'not-found';
}

// ---------------- Theme Bundle Builder ----------------

function loadAssetDataUri(fileName) {
  const fullPath = path.join(ASSETS_DIR, fileName);
  if (!fs.existsSync(fullPath)) return '';
  const ext = path.extname(fileName).toLowerCase();
  const mime = ext === '.png' ? 'image/png' : (ext === '.webp' ? 'image/webp' : 'image/jpeg');
  const b64 = fs.readFileSync(fullPath).toString('base64');
  return `data:${mime};base64,${b64}`;
}

function loadAndValidatePresets() {
  if (!fs.existsSync(PRESETS_PATH)) {
    throw new Error(`File preset tidak ditemukan: ${PRESETS_PATH}`);
  }
  let config;
  try {
    config = JSON.parse(fs.readFileSync(PRESETS_PATH, 'utf8'));
  } catch (err) {
    throw new Error(`Format JSON di presets.json tidak valid: ${err.message}`);
  }
  if (!config || !Array.isArray(config.presets) || config.presets.length === 0) {
    throw new Error('presets.json harus memiliki array "presets" minimal 1 preset.');
  }
  const seen = new Set();
  for (const p of config.presets) {
    if (!p.id || !p.name || !p.colors) {
      throw new Error(`Preset tidak lengkap (wajib ada id, name, colors): ${JSON.stringify(p)}`);
    }
    if (seen.has(p.id)) {
      throw new Error(`ID preset duplikat di presets.json: "${p.id}"`);
    }
    seen.add(p.id);
  }
  return config;
}

function buildPreloadPayload() {
  const presetConfig = loadAndValidatePresets();
  if (!fs.existsSync(RUNTIME_PATH)) {
    throw new Error(`File runtime tema tidak ditemukan: ${RUNTIME_PATH}`);
  }
  const runtimeCode = fs.readFileSync(RUNTIME_PATH, 'utf8');

  const bundle = {
    version: THEME_VERSION,
    defaultPreset: presetConfig.defaultPreset || presetConfig.presets[0].id,
    presets: presetConfig.presets,
    assets: {
      sasuke: loadAssetDataUri('sasuke-susanoo.jpg'),
      woman: loadAssetDataUri('violet-woman.jpg'),
      hands: loadAssetDataUri('cosmic-hands.jpg')
    }
  };

  const payload = [
    '',
    MARKER_START,
    `globalThis.__AGY_SUSANOO_BUNDLE__ = ${JSON.stringify(bundle)};`,
    runtimeCode,
    MARKER_END,
    ''
  ].join('\n');

  // Non-executing syntax check on our payload alone first
  new vm.Script(payload, { filename: 'susanoo-theme-payload.js' });
  return { payload, presetCount: presetConfig.presets.length };
}

function stripExistingTheme(preloadText) {
  const startIdx = preloadText.indexOf(MARKER_START);
  if (startIdx === -1) return preloadText;
  const endIdx = preloadText.indexOf(MARKER_END, startIdx);
  if (endIdx === -1) {
    throw new Error('Ditemukan marker tema tidak utuh di dist/preload.js. Jalankan restore terlebih dahulu.');
  }
  const before = preloadText.slice(0, startIdx).replace(/\n+$/, '');
  const after = preloadText.slice(endIdx + MARKER_END.length).replace(/^\n+/, '');
  return after ? `${before}\n${after}` : before;
}

// ---------------- Commands ----------------

function readReceipt(receiptPath) {
  if (!fs.existsSync(receiptPath)) return null;
  try {
    return JSON.parse(fs.readFileSync(receiptPath, 'utf8'));
  } catch (_) {
    return null;
  }
}

function cmdInstall(archivePath) {
  if (isAntigravityRunning(archivePath)) {
    throw new Error('Antigravity sedang berjalan! Tutup Antigravity sepenuhnya terlebih dahulu sebelum memasang tema.');
  }

  const fuse = checkAsarIntegrityFuse(archivePath);
  if (fuse === 'on') {
    throw new Error('Build Antigravity ini mengaktifkan ASAR Integrity Validation fuse. Patching dibatalkan demi keamanan.');
  }

  const backupPath = archivePath + BACKUP_SUFFIX;
  const receiptPath = archivePath + RECEIPT_SUFFIX;
  const currentBuf = fs.readFileSync(archivePath);
  const currentHash = sha256Buf(currentBuf);
  const parsed = readAsar(currentBuf);

  // Verify target archive is valid Antigravity app.asar
  const pkgBuf = extractFileFromAsar(currentBuf, parsed, 'package.json');
  const preloadBuf = extractFileFromAsar(currentBuf, parsed, 'dist/preload.js');
  if (!pkgBuf || !preloadBuf) {
    throw new Error('app.asar tidak memiliki package.json atau dist/preload.js yang diharapkan.');
  }
  const pkg = JSON.parse(pkgBuf.toString('utf8'));
  if (pkg.productName && pkg.productName !== 'Antigravity') {
    throw new Error(`Archive bukan Antigravity (productName="${pkg.productName}").`);
  }

  const preloadText = preloadBuf.toString('utf8');
  const alreadyHasMarker = preloadText.includes(MARKER_START);
  const existingReceipt = readReceipt(receiptPath);

  // Backup management: NEVER overwrite original clean backup unless Antigravity updated officially
  let originalHash;
  if (!fs.existsSync(backupPath) || !existingReceipt) {
    if (alreadyHasMarker) {
      throw new Error('app.asar sudah ter-patch tetapi file backup tidak ditemukan. Tidak berani menimpa backup.');
    }
    atomicWriteFile(backupPath, currentBuf);
    originalHash = currentHash;
    console.log(`[BACKUP] Backup asli dibuat: ${backupPath}`);
    console.log(`[BACKUP] SHA-256 Asli     : ${originalHash}`);
  } else if (!alreadyHasMarker && currentHash !== existingReceipt.patchedSha256) {
    // Official Antigravity update detected -> refresh clean backup from the new original
    atomicWriteFile(backupPath, currentBuf);
    originalHash = currentHash;
    console.log(`[UPDATE] Terdeteksi update resmi Antigravity. Backup diperbarui ke versi terbaru.`);
    console.log(`[BACKUP] SHA-256 Asli Baru: ${originalHash}`);
  } else {
    // Re-installing over existing patched archive: verify backup integrity first
    const backupHash = sha256File(backupPath);
    if (backupHash !== existingReceipt.originalSha256) {
      throw new Error('Checksum file backup tidak cocok dengan receipt! Patching dibatalkan.');
    }
    originalHash = backupHash;
    console.log(`[BACKUP] Backup asli terverifikasi utuh (tidak ditimpa).`);
  }

  // Build new preload.js (ONLY dist/preload.js is modified; dist/main.js untouched!)
  const { payload, presetCount } = buildPreloadPayload();
  const cleanPreload = stripExistingTheme(preloadText);
  const patchedPreload = cleanPreload + payload;

  // Non-executing syntax validation of the final preload.js
  new vm.Script(patchedPreload, { filename: 'dist/preload.js' });

  // Repack ASAR in memory with recomputed SHA-256 integrity blocks
  const packedBuf = repackAsar(currentBuf, parsed, {
    'dist/preload.js': Buffer.from(patchedPreload, 'utf8')
  });

  // Verify newly packed ASAR in memory before touching disk
  const verifyParsed = readAsar(packedBuf);
  const verifyPreload = extractFileFromAsar(packedBuf, verifyParsed, 'dist/preload.js');
  if (!verifyPreload || !verifyPreload.toString('utf8').includes(MARKER_START)) {
    throw new Error('Verifikasi in-memory hasil repack ASAR gagal.');
  }

  const patchedHash = sha256Buf(packedBuf);
  atomicWriteFile(archivePath, packedBuf);

  const receipt = {
    themeName: 'Antigravity Susanoo Cosmic Violet',
    themeVersion: THEME_VERSION,
    archivePath,
    backupPath,
    originalSha256: originalHash,
    patchedSha256: patchedHash,
    presetCount,
    patchedFiles: ['dist/preload.js'],
    mainJsTouched: false,
    installedAt: new Date().toISOString()
  };
  atomicWriteFile(receiptPath, JSON.stringify(receipt, null, 2) + '\n');

  console.log('');
  console.log('======================================================');
  console.log('  BERHASIL! Tema Susanoo Cosmic Violet telah terpasang.');
  console.log('======================================================');
  console.log(`  Target ASAR   : ${archivePath}`);
  console.log(`  File diubah   : dist/preload.js SAJA (main.js 100% utuh)`);
  console.log(`  Jumlah Preset : ${presetCount} preset (dari presets.json)`);
  console.log(`  SHA-256 Patch : ${patchedHash}`);
  console.log('  Shortcut      : Alt+Shift+T (ON/OFF) | Alt+Shift+P (Panel)');
  console.log('  Restore asli  : Jalankan restore.bat kapan saja.');
  console.log('');
}

function cmdRestore(archivePath) {
  if (isAntigravityRunning(archivePath)) {
    throw new Error('Antigravity sedang berjalan! Tutup Antigravity sepenuhnya terlebih dahulu sebelum restore.');
  }

  const backupPath = archivePath + BACKUP_SUFFIX;
  const receiptPath = archivePath + RECEIPT_SUFFIX;

  if (!fs.existsSync(backupPath)) {
    throw new Error(`File backup tidak ditemukan: ${backupPath}`);
  }

  const receipt = readReceipt(receiptPath);
  const backupBuf = fs.readFileSync(backupPath);
  const backupHash = sha256Buf(backupBuf);

  if (receipt && receipt.originalSha256 && backupHash !== receipt.originalSha256) {
    throw new Error(
      `Checksum backup tidak cocok!\n` +
      `  Expected: ${receipt.originalSha256}\n` +
      `  Actual  : ${backupHash}\n` +
      `Restore dibatalkan demi keamanan.`
    );
  }

  // Verify backup is a valid ASAR before restoring
  readAsar(backupBuf);

  atomicWriteFile(archivePath, backupBuf);

  const restoredHash = sha256File(archivePath);
  if (restoredHash !== backupHash) {
    throw new Error('Verifikasi checksum setelah restore gagal!');
  }

  // Clean up backup & receipt after verified restore
  fs.unlinkSync(backupPath);
  if (fs.existsSync(receiptPath)) fs.unlinkSync(receiptPath);

  console.log('');
  console.log('======================================================');
  console.log('  BERHASIL! Antigravity dikembalikan 100% ke asli.');
  console.log('======================================================');
  console.log(`  Target ASAR  : ${archivePath}`);
  console.log(`  SHA-256 Asli : ${restoredHash} (TERVERIFIKASI)`);
  console.log('  File backup & receipt telah dibersihkan.');
  console.log('');
}

function cmdStatus(archivePath) {
  const backupPath = archivePath + BACKUP_SUFFIX;
  const receiptPath = archivePath + RECEIPT_SUFFIX;
  const buf = fs.readFileSync(archivePath);
  const currentHash = sha256Buf(buf);
  const parsed = readAsar(buf);
  const preloadBuf = extractFileFromAsar(buf, parsed, 'dist/preload.js');
  const hasMarker = preloadBuf ? preloadBuf.toString('utf8').includes(MARKER_START) : false;
  const receipt = readReceipt(receiptPath);
  const hasBackup = fs.existsSync(backupPath);
  const backupHash = hasBackup ? sha256File(backupPath) : null;

  console.log('');
  console.log('=== STATUS ANTIGRAVITY SUSANOO THEME ===');
  console.log(`Archive       : ${archivePath}`);
  console.log(`Status Tema   : ${hasMarker ? 'TERPASANG (preload.js only)' : 'ASLI / TIDAK TERPASANG'}`);
  console.log(`SHA-256 Aktif : ${currentHash}`);
  console.log(`Backup Ada    : ${hasBackup ? 'YA' : 'TIDAK'}`);
  if (hasBackup && receipt) {
    const ok = backupHash === receipt.originalSha256;
    console.log(`Backup Utuh   : ${ok ? 'TERVERIFIKASI OK' : 'MISMATCH!'}`);
    console.log(`SHA-256 Asli  : ${receipt.originalSha256}`);
    console.log(`Jumlah Preset : ${receipt.presetCount}`);
    console.log(`Dipasang Pada : ${receipt.installedAt}`);
  }
  console.log('');
}

function cmdVerify(archivePath) {
  const buf = fs.readFileSync(archivePath);
  const parsed = readAsar(buf);
  const preloadBuf = extractFileFromAsar(buf, parsed, 'dist/preload.js');
  if (!preloadBuf) throw new Error('dist/preload.js tidak ditemukan di app.asar.');
  new vm.Script(preloadBuf.toString('utf8'), { filename: 'dist/preload.js' });

  const mainBuf = extractFileFromAsar(buf, parsed, 'dist/main.js');
  if (mainBuf && mainBuf.toString('utf8').includes('AGY_SUSANOO')) {
    throw new Error('Pelanggaran keamanan: dist/main.js seharusnya tidak pernah disentuh!');
  }
  console.log('[VERIFY] OK: ASAR valid, sintaks dist/preload.js valid, dist/main.js 100% bersih.');
}

// ---------------- Main Entry ----------------

function main() {
  const action = (process.argv[2] || 'status').toLowerCase();
  const customPath = process.argv[3];

  try {
    const archivePath = resolveArchive(customPath);
    if (action === 'install') {
      cmdInstall(archivePath);
    } else if (action === 'restore' || action === 'uninstall') {
      cmdRestore(archivePath);
    } else if (action === 'status') {
      cmdStatus(archivePath);
    } else if (action === 'verify') {
      cmdVerify(archivePath);
    } else {
      console.error(`Perintah tidak dikenal: "${action}". Gunakan: install | restore | status | verify`);
      process.exit(1);
    }
  } catch (err) {
    console.error(`\n[ERROR] ${err.message}\n`);
    process.exit(1);
  }
}

main();
