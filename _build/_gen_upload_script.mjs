/**
 * 生成 run_script 用的上传脚本：读 _gh_diff.json 里的「新增 + 修改」清单，
 * 把每个文件的**相对路径**和内容打包成 File 对象，交给 GitHub 网页上传控件。
 *
 * 为什么要带相对路径：网页上传控件默认按文件名平铺，
 * 用 webkitRelativePath 才能把 src/health/popNorm.ts 落到正确目录。
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..');

const diff = JSON.parse(readFileSync(resolve(HERE, '_gh_diff.json'), 'utf8'));
const paths = [...diff.added, ...diff.changed];

const payload = paths.map((rel) => ({
  rel,
  name: rel.split('/').pop(),
  text: readFileSync(resolve(ROOT, rel), 'utf8'),
}));

const body = `// 把本地改动喂给 GitHub 的上传控件（保留相对路径）
const payload = ${JSON.stringify(payload)};
const result = await page.evaluate((files) => {
  const input = document.querySelector('#upload-manifest-files-input');
  if (!input) return 'NO_INPUT';
  const dt = new DataTransfer();
  for (const f of files) {
    const file = new File([f.text], f.name, { type: 'text/plain;charset=utf-8' });
    // 让控件知道它属于哪个子目录
    try {
      Object.defineProperty(file, 'webkitRelativePath', { value: f.rel, configurable: true });
    } catch (e) {}
    dt.items.add(file);
  }
  input.files = dt.files;
  input.dispatchEvent(new Event('change', { bubbles: true }));
  return 'FILES_SET:' + input.files.length;
}, payload);
await page.waitForTimeout(4000);
const listed = await page.evaluate(() =>
  Array.from(document.querySelectorAll('#upload-manifest-files-list li'))
    .map((n) => (n.innerText || '').trim().split('\\n')[0])
    .filter(Boolean),
);
const err = await page.evaluate(() => {
  const el = document.querySelector('.flash-error, .error, [role=alert]');
  return el ? (el.innerText || '').trim().slice(0, 200) : '';
});
return result + ' | listed=' + JSON.stringify(listed) + (err ? ' | ERR=' + err : '');
`;

const out = resolve(HERE, '_upload_script.js');
writeFileSync(out, body, 'utf8');
console.log(`已生成 ${out}：${payload.length} 个文件，${body.length} 字符`);
payload.forEach((p) => console.log(`  ${p.rel}  ${p.text.length} 字符`));
