import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import { strToU8, zipSync } from 'fflate';

const configFile = fileURLToPath(new URL('./vite.config.mjs', import.meta.url));
const result = await build({ configFile });
const files = {};
for (const { output } of Array.isArray(result) ? result : [result]) {
  for (const item of output) {
    const content = item.type === 'asset' ? item.source : item.code;
    files[item.fileName] = typeof content === 'string' ? strToU8(content) : content;
  }
}
if (!files['index.html']) throw new Error('发行包缺少入口 index.html');
const archive = zipSync(files, { level: 9, mtime: new Date(2000, 0, 1) });
await writeFile(new URL('./dist.zip', import.meta.url), archive);
console.log(`dist.zip · ${Object.keys(files).length} 个文件 · ${archive.length} 字节`);
