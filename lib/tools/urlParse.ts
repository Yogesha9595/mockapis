import { fail, ok, type ToolResult } from "./types"

/**
 * URL parser built on the WHATWG URL API that browsers use, so the parts
 * shown are exactly what the browser sees. Query parameters are decoded.
 */

/** Decode a component for display; keep it as written if it is malformed. */
const decode = (s: string) => {
  try {
    return decodeURIComponent(s.replace(/\+/g, " "))
  } catch {
    return s
  }
}

export function parseUrl(input: string): ToolResult {
  const raw = input.trim()
  if (!raw) return fail("Enter a URL such as https://example.com/path?q=1 first.")
  if (/\s/.test(raw) && !/^[a-z][a-z\d+.-]*:/i.test(raw)) return fail("Enter one URL; the input contains spaces.")
  let url: URL
  try {
    url = new URL(raw)
  } catch {
    if (/^(www\.|[a-z0-9-]+\.[a-z]{2,})/i.test(raw)) {
      return fail(`"${raw}" has no scheme. Add one, such as https://${raw}, so it can be parsed as an absolute URL.`)
    }
    return fail(`"${raw}" is not a valid absolute URL. Check the scheme (https://), the host and any special characters.`)
  }

  const params = [...url.searchParams]
  const rows: [string, string][] = [
    ["Scheme", url.protocol.replace(/:$/, "")],
    ...(url.username ? ([["Username", decode(url.username)]] as [string, string][]) : []),
    ...(url.password ? ([["Password", "(present, not shown)"]] as [string, string][]) : []),
    // URLs such as mailto: or data: have no host or port
    ...(url.hostname
      ? ([
          ["Host", url.hostname],
          ["Port", url.port || `(default${url.protocol === "https:" ? ", 443" : url.protocol === "http:" ? ", 80" : ""})`],
        ] as [string, string][])
      : []),
    ["Path", decode(url.pathname) || "/"],
    ["Query", url.search || "(none)"],
    ["Fragment", url.hash ? decode(url.hash.slice(1)) : "(none)"],
    ["Origin", url.origin === "null" ? "(opaque)" : url.origin],
  ]
  const width = Math.max(...rows.map(([k]) => k.length)) + 2
  const lines = rows.map(([k, v]) => `${`${k}:`.padEnd(width)}${v}`)
  if (params.length) {
    lines.push("", `Query parameters (${params.length}):`)
    for (const [k, v] of params) lines.push(`  ${k} = ${v}`)
  }
  const notes: string[] = []
  if (url.href !== raw) notes.push("The browser normalised this URL (for example lowercasing the host or encoding special characters).")
  if (url.hostname.startsWith("xn--") || url.hostname.includes(".xn--")) notes.push("The host is an internationalised domain shown in its punycode form.")
  return ok(lines.join("\n"), notes.join(" ") || `Parsed with ${params.length} query ${params.length === 1 ? "parameter" : "parameters"}.`)
}
