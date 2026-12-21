import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, resolve, sep } from 'node:path'
import { networkInterfaces } from 'node:os'
import { createHub } from './sessions.js'
const root = resolve('public')
const pages = process.argv.includes('--pages')
const port = pages ? 14311 : 4311
const opt = process.argv.indexOf('--lan')
let lan = ''
if (opt >= 0) {
  const privateIPs = Object.values(networkInterfaces())
    .flat()
    .filter(
      (n) =>
        n.family === 'IPv4' &&
        !n.internal &&
        /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(n.address),
    )
    .map((n) => n.address)
  lan = process.argv[opt + 1] || (privateIPs.length === 1 ? privateIPs[0] : '')
  if (pages || !lan || !privateIPs.includes(lan))
    throw Error(
      'Use node server.js --lan <address> with a private IPv4 address assigned to this computer. Never use public Wi-Fi.',
    )
}
const base = 'http://' + (lan || '127.0.0.1') + ':' + port
const hub = createHub(base)
setInterval(hub.sweep, 30000).unref()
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
const fieldPaths = [
  '/field.html',
  '/field.js',
  '/field.css',
  '/mark.svg',
  '/fonts/dm-sans.woff2',
  '/fonts/bricolage-grotesque.woff2',
]
async function api(req, res, local) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  try {
    if (
      req.method !== 'POST' ||
      req.headers.origin !== 'http://' + req.headers.host ||
      req.headers['content-type'] !== 'application/json'
    ) {
      res.statusCode = 403
      return res.end(JSON.stringify({ error: 'Same-origin JSON requests only.' }))
    }
    const chunks = []
    let size = 0
    for await (const c of req) {
      size += c.length
      if (size > 65536) throw Error('Request too large.')
      chunks.push(c)
    }
    const b = JSON.parse(Buffer.concat(chunks).toString())
    const reply = hub.act(b, local)
    if (local && b.op === 'links' && b.qr) {
      try {
        const QR = (await import('qrcode')).default
        reply.qr = await QR.toDataURL(reply.url, { width: 300, margin: 3, errorCorrectionLevel: 'M' })
      } catch {
        reply.qr = null
      }
    }
    res.end(JSON.stringify(reply))
  } catch (err) {
    res.statusCode = err.status || 400
    res.end(
      JSON.stringify({
        error:
          err instanceof SyntaxError || err instanceof TypeError ? 'Invalid request.' : err.message,
      }),
    )
  }
}
function listen(host, local) {
  const allowed = local ? ['localhost:' + port, '127.0.0.1:' + port] : [host + ':' + port]
  const server = createServer(async (req, res) => {
    res.setHeader('Referrer-Policy', 'no-referrer')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    try {
      if (!allowed.includes(req.headers.host)) throw Error()
      const url = new URL(req.url, 'http://localhost')
      if (!pages && url.pathname === '/api/coordination') return await api(req, res, local)
      if (!['GET', 'HEAD'].includes(req.method)) throw Error()
      if (pages && url.pathname === '/cratewise') {
        res.writeHead(301, { Location: '/cratewise/' })
        return res.end()
      }
      if (pages && !url.pathname.startsWith('/cratewise/')) throw Error()
      const rel = decodeURIComponent(pages ? url.pathname.slice('/cratewise'.length) : url.pathname)
      const path = resolve(root, '.' + (rel === '/' ? '/index.html' : rel))
      if (
        !path.startsWith(root + sep) ||
        rel.includes('\\') ||
        !mime[extname(path)] ||
        (!local && !fieldPaths.includes(rel))
      )
        throw Error()
      let body = await readFile(path)
      if (!pages && local && path === resolve(root, 'index.html')) {
        body = Buffer.from(
          body
            .toString()
            .replace(
              '<head>',
              '<head><meta name="coordination" content="' + (lan ? 'lan' : 'local') + '">',
            ),
        )
      }
      if (rel === '/field.html')
        res.setHeader(
          'Content-Security-Policy',
          "default-src 'self'; frame-ancestors 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'",
        )
      if (local) res.setHeader('Access-Control-Allow-Origin', '*')
      res.writeHead(200, {
        'Content-Type': mime[extname(path)] + '; charset=utf-8',
        'Cache-Control': 'no-store',
      })
      res.end(body)
    } catch {
      res.writeHead(404)
      res.end('Not found')
    }
  })
  server.requestTimeout = 15000
  server.listen(port, host, () =>
    console.log(
      local
        ? 'Dispatch http://127.0.0.1:' + port + (pages ? '/cratewise/' : '/')
        : 'Phone access enabled on selected private interface. HTTP is unencrypted. Keep role links private.',
    ),
  )
}
listen('127.0.0.1', true)
if (lan) listen(lan, false)
