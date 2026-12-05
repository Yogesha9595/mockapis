// Static server for browser tests: serves the export in out/ like Cloudflare Pages,
// with the response headers from public/_headers (so the real CSP is enforced).
// Usage: node tests/e2e/server.mjs [port]   (run `npm run build` first)
import { createServer } from "node:http"
import { existsSync, readFileSync, statSync } from "node:fs"
import { extname, join, normalize, resolve } from "node:path"

const root = resolve("out")
const port = Number(process.argv[2] ?? process.env.PORT ?? 4173)

if (!existsSync(join(root, "index.html"))) {
  console.error("out/ not found: run `npm run build` before the browser tests.")
  process.exit(1)
}

/* Headers for "/*" from public/_headers (the other blocks are host- or path-specific) */
function siteHeaders() {
  const lines = readFileSync("public/_headers", "utf8").split(/\r?\n/)
  const headers = {}
  let inBlock = false
  for (const line of lines) {
    if (!line.trim() || line.trim().startsWith("#")) continue
    if (!/^\s/.test(line)) {
      inBlock = line.trim() === "/*"
      continue
    }
    if (inBlock) {
      const i = line.indexOf(":")
      headers[line.slice(0, i).trim()] = line.slice(i + 1).trim()
    }
  }
  return headers
}
const HEADERS = siteHeaders()

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".webmanifest": "application/manifest+json",
}

function resolveFile(pathname) {
  const clean = normalize(decodeURIComponent(pathname)).replace(/^([/\\])+/, "")
  const base = join(root, clean)
  if (!base.startsWith(root)) return null
  for (const candidate of [base, `${base}.html`, join(base, "index.html")]) {
    if (existsSync(candidate) && statSync(candidate).isFile()) return candidate
  }
  return null
}

const server = createServer((req, res) => {
  const { pathname } = new URL(req.url ?? "/", "http://localhost")
  const file = resolveFile(pathname)
  const status = file ? 200 : 404
  const path = file ?? join(root, "404.html")
  res.writeHead(status, { ...HEADERS, "Content-Type": TYPES[extname(path)] ?? "application/octet-stream" })
  res.end(readFileSync(path))
})
// Keep idle connections open longer than the test client reuses them (avoids ECONNRESET)
server.keepAliveTimeout = 65_000
server.headersTimeout = 66_000
server.listen(port, () => console.log(`Serving out/ on http://localhost:${port}`))
