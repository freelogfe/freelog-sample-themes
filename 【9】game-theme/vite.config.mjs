import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import basicSsl from '@vitejs/plugin-basic-ssl';
import { defineConfig } from 'vite';

const localServer = {
  host: '127.0.0.1',
  strictPort: true,
  cors: {
    origin: /^https:\/\/(?:[a-z0-9-]+\.)*(?:devfreelog\.com|freelog\.com|freelog\.cn)$/i,
  },
};

const bundleRuntimeNotice = {
  name: 'include-runtime-license',
  async generateBundle() {
    const fileName = 'LICENSE-freelog-runtime.txt';
    const source = await readFile(new URL(fileName, import.meta.url), 'utf8');
    this.emitFile({ type: 'asset', fileName, source });
  },
};

export default defineConfig(({ command }) => ({
  root: fileURLToPath(new URL('./src/', import.meta.url)),
  base: './',
  publicDir: false,
  plugins: command === 'serve' ? [basicSsl()] : [bundleRuntimeNotice],
  build: {
    outDir: fileURLToPath(new URL('./dist/', import.meta.url)),
    emptyOutDir: true,
  },
  server: { ...localServer, port: 8426 },
  preview: { ...localServer, port: 8427 },
}));
