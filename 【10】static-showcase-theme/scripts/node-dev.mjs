import { readFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { build, preview } from 'vite'

const origin = new URL(process.env.FREELOG_NODE_ORIGIN || 'https://only.devfreelog.com').origin
const port = 8111
const cache = join(homedir(), '.vite-plugin-mkcert')
let https
try {
  const [cert, key] = await Promise.all([
    readFile(process.env.FREELOG_DEV_CERT || join(cache, 'cert.pem')),
    readFile(process.env.FREELOG_DEV_KEY || join(cache, 'dev.pem')),
  ])
  https = { cert, key }
} catch {
  throw new Error('请通过 FREELOG_DEV_CERT 和 FREELOG_DEV_KEY 指定受信任的本机 HTTPS 证书及其私钥。')
}

// Serve the same classic entry used in a release so a node can load local
// changes regardless of the bundler that built its currently active theme.
const outDir = 'dist-local'
// Reuse local output on restart. Clearing a populated directory crashes the
// Windows watcher on Node 24. Stable names let rebuilds overwrite their files.
const watcher = await build({
  mode: 'node-local',
  build: {
    outDir, emptyOutDir: false, watch: {},
    rollupOptions: { output: { entryFileNames: 'assets/[name].js', assetFileNames: 'assets/[name][extname]' } },
  },
})
let server
watcher.on('event', async event => {
  if (event.code !== 'END' || server) return
  try {
    server = await preview({
      build: { outDir },
      preview: {
        host: true, port, strictPort: true, https,
        cors: { origin },
        headers: { 'Access-Control-Allow-Private-Network': 'true', 'Cache-Control': 'no-store' },
      },
    })
    server.printUrls()
    for (const address of [`https://127.0.0.1:${port}`, ...server.resolvedUrls.network]) {
      const devUrl = new URL('/', origin)
      devUrl.searchParams.set('dev', new URL(address).origin)
      console.log('节点联调：' + devUrl.href)
    }
  } catch (error) {
    console.error(error)
    await watcher.close()
    process.exitCode = 1
  }
})
