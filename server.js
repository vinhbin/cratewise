import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, resolve, sep } from 'node:path'
const root = resolve('public')
const pages = process.argv.includes('--pages')
const port = pages ? 14311 : 4311
const mime = {
  '.html': 'text/html',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain',
}
createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost')
    if (pages && url.pathname === '/cratewise') {
      res.writeHead(301, { Location: '/cratewise/' })
      return res.end()
    }
    if (pages && !url.pathname.startsWith('/cratewise/')) throw Error()
    const rel = decodeURIComponent(pages ? url.pathname.slice('/cratewise'.length) : url.pathname)
    const path = resolve(root, '.' + (rel === '/' ? '/index.html' : rel))
    if (!path.startsWith(root + sep) || rel.includes('\\') || !mime[extname(path)]) throw Error()
    const body = await readFile(path)
    res.writeHead(200, {
      'Content-Type': mime[extname(path)] + '; charset=utf-8',
      'Access-Control-Allow-Origin': '*',
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'no-cache',
    })
    res.end(body)
  } catch {
    res.writeHead(404)
    res.end('Not found')
  }
}).listen(port, '127.0.0.1', () => console.log('Cratewise at http://127.0.0.1:' + port + (pages ? '/cratewise/' : '/')))
