import http from 'node:http'
import { createReadStream, existsSync, statSync } from 'node:fs'
import { resolve, extname, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawn } from 'node:child_process'
const root = fileURLToPath(new URL('../dist/', import.meta.url))
if (!existsSync(resolve(root, 'index.html'))) {
  console.error('Build missing. Run npm install and npm run build.')
  process.exit(1)
}
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.glb': 'model/gltf-binary',
  '.wasm': 'application/wasm',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
}
const port = Number(process.env.SFS_PORT || 48631)
const identity = '/__smart_factory_studio__/ready'
const openApp = (url) => {
  if (process.argv.includes('--open') && process.platform === 'win32')
    spawn('rundll32.exe', ['url.dll,FileProtocolHandler', url], {
      detached: true,
      stdio: 'ignore',
    }).unref()
}
const server = http.createServer((req, res) => {
  try {
    if (req.url === identity) {
      res.writeHead(200, { 'Content-Type': 'text/plain' })
      res.end('smart-factory-studio-v1')
      return
    }
    const name = decodeURIComponent(
      new URL(req.url, 'http://localhost').pathname,
    )
    const file = resolve(root, '.' + (name === '/' ? '/index.html' : name))
    if (
      !file.startsWith(resolve(root) + sep) ||
      !existsSync(file) ||
      !statSync(file).isFile()
    ) {
      res.writeHead(404)
      res.end()
      return
    }
    res.writeHead(200, {
      'Content-Type': types[extname(file)] || 'application/octet-stream',
      'Cache-Control': 'no-cache',
      'X-Content-Type-Options': 'nosniff',
    })
    createReadStream(file)
      .on('error', () => res.destroy())
      .pipe(res)
  } catch {
    res.writeHead(400)
    res.end()
  }
})
server.on('error', async (err) => {
  const url = 'http://127.0.0.1:' + port
  if (err.code === 'EADDRINUSE') {
    try {
      const res = await fetch(url + identity, {
        signal: AbortSignal.timeout(2000),
      })
      if ((await res.text()) === 'smart-factory-studio-v1') {
        console.log('Already running: ' + url)
        openApp(url)
        return
      }
    } catch {}
  }
  console.error(err.message)
  process.exit(1)
})
server.listen(port, '127.0.0.1', () => {
  const url = 'http://127.0.0.1:' + port
  console.log('Smart Factory Studio  ' + url + '   [Ctrl+C to stop]')
  openApp(url)
})
