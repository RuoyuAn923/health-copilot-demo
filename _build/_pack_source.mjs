/**
 * 打包「健康管家调整版」源码交付包（zip）。
 *
 * 只收源码与构建脚本，不收 node_modules / dist / 构建中间产物。
 * 用法：node _build/_pack_source.mjs
 */
import { createWriteStream, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateRawSync } from 'node:zlib';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = resolve(root, '..', '健康管家调整版_源码.zip');
const SKIP_DIRS = new Set(['node_modules', 'dist', '.git', '.vite', 'coverage', 'backup']);
const SKIP_FILES = new Set(['pnpm-lock.yaml']);

// 目录名规则：构建/验证过程中的临时产物，不进交付包
// - edgeprofile*：无头浏览器跑 PDF 验证留下的用户数据目录
// - pdfs* / printdocs*：导出 PDF / 打印文档的验证样本
const SKIP_DIR_PREFIXES = ['pdfs', 'printdocs', 'edgeprofile'];
const SKIP_DIR_PATTERNS = [/^edgeprofile/];

function skipDir(name) {
  if (SKIP_DIRS.has(name)) return true;
  if (SKIP_DIR_PREFIXES.some((p) => name.startsWith(p))) return true;
  return SKIP_DIR_PATTERNS.some((re) => re.test(name));
}

function walk(dir, acc = []) {
  for (const name of readdirSync(dir)) {
    if (name.startsWith('.') && name !== '.prettierrc.json') continue;
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) {
      if (skipDir(name)) continue;
      walk(p, acc);
    } else {
      if (SKIP_FILES.has(name)) continue;
      if (/\.(tsbuildinfo|log)$/.test(name)) continue;
      // _build 里的 .cjs 是 esbuild 产出的验证脚本包（同名 .ts 可重新生成），不进交付包
      if (name.endsWith('.cjs') && /(^|[\\/])_build([\\/]|$)/.test(dir)) continue;
      // _build/backup 里的 zip 是本交付包的历史备份，不嵌套进新包
      if (name.endsWith('.zip') && /(^|[\\/])_build([\\/]|$)/.test(dir)) continue;
      acc.push(p);
    }
  }
  return acc;
}

// ── 最小 zip 写入器（deflate + CRC32），避免引入 zip 依赖 ──────────────
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function dosTime(date) {
  const time = ((date.getHours() & 31) << 11) | ((date.getMinutes() & 63) << 5) | ((date.getSeconds() / 2) & 31);
  const day = (((date.getFullYear() - 1980) & 127) << 9) | (((date.getMonth() + 1) & 15) << 5) | (date.getDate() & 31);
  return { time, day };
}

const files = walk(root);
const entries = [];
const chunks = [];
let offset = 0;

const localHeader = (nameBuf, crc, size, compSize, time, day) => {
  const h = Buffer.alloc(30);
  h.writeUInt32LE(0x04034b50, 0);
  h.writeUInt16LE(20, 4);
  h.writeUInt16LE(0x0800, 6); // UTF-8 文件名
  h.writeUInt16LE(8, 8); // deflate
  h.writeUInt16LE(time, 10);
  h.writeUInt16LE(day, 12);
  h.writeUInt32LE(crc, 14);
  h.writeUInt32LE(compSize, 18);
  h.writeUInt32LE(size, 22);
  h.writeUInt16LE(nameBuf.length, 26);
  h.writeUInt16LE(0, 28);
  return Buffer.concat([h, nameBuf]);
};

const centralHeader = (nameBuf, crc, size, compSize, time, day, localOffset) => {
  const h = Buffer.alloc(46);
  h.writeUInt32LE(0x02014b50, 0);
  h.writeUInt16LE(20, 4);
  h.writeUInt16LE(20, 6);
  h.writeUInt16LE(0x0800, 8);
  h.writeUInt16LE(8, 10);
  h.writeUInt16LE(time, 12);
  h.writeUInt16LE(day, 14);
  h.writeUInt32LE(crc, 16);
  h.writeUInt32LE(compSize, 20);
  h.writeUInt32LE(size, 24);
  h.writeUInt16LE(nameBuf.length, 28);
  h.writeUInt32LE(localOffset, 42);
  return Buffer.concat([h, nameBuf]);
};

for (const p of files) {
  const rel = relative(root, p).split(sep).join('/');
  const nameBuf = Buffer.from('健康管家调整版/' + rel, 'utf8');
  const raw = await import('node:fs').then((fs) => fs.readFileSync(p));
  const comp = deflateRawSync(raw, { level: 9 });
  const crc = crc32(raw);
  const { time, day } = dosTime(statSync(p).mtime);
  const lh = localHeader(nameBuf, crc, raw.length, comp.length, time, day);
  const localOffset = offset;
  chunks.push(lh, comp);
  offset += lh.length + comp.length;
  entries.push(centralHeader(nameBuf, crc, raw.length, comp.length, time, day, localOffset));
}

const central = Buffer.concat(entries);
const end = Buffer.alloc(22);
end.writeUInt32LE(0x06054b50, 0);
end.writeUInt16LE(files.length, 8);
end.writeUInt16LE(files.length, 10);
end.writeUInt32LE(central.length, 12);
end.writeUInt32LE(offset, 16);

await new Promise((resolvePromise, rejectPromise) => {
  const s = createWriteStream(out);
  s.on('error', rejectPromise);
  s.on('close', resolvePromise);
  for (const c of chunks) s.write(c);
  s.write(central);
  s.write(end);
  s.end();
});

console.log(`${out} · ${files.length} 个文件 · ${(statSync(out).size / 1024 / 1024).toFixed(2)} MB`);
