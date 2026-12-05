import { fail, ok, type ToolResult } from "./types"

/**
 * HTML escape / unescape. Escaping covers the five characters that matter in
 * HTML text and attribute values. Unescaping understands numeric references
 * and the named entities below (the ones that appear in real-world text);
 * other named entities are left exactly as written and counted in the note.
 */

const ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }

export function htmlEscape(input: string): ToolResult {
  if (!input) return fail("Enter some text or HTML to escape first.")
  const output = input.replace(/[&<>"']/g, (c) => ESCAPES[c])
  const changed = (input.match(/[&<>"']/g) ?? []).length
  return ok(output, changed ? `Escaped ${changed.toLocaleString("en-US")} ${changed === 1 ? "character" : "characters"}.` : "Nothing to escape: the text has no & < > \" or ' characters.")
}

export const NAMED_ENTITIES: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ",
  copy: "©", reg: "®", trade: "™", hellip: "…", mdash: "—", ndash: "–",
  lsquo: "‘", rsquo: "’", ldquo: "“", rdquo: "”", laquo: "«", raquo: "»",
  bull: "•", middot: "·", para: "¶", sect: "§", deg: "°", plusmn: "±",
  times: "×", divide: "÷", micro: "µ", euro: "€", pound: "£", yen: "¥", cent: "¢",
  larr: "←", rarr: "→", uarr: "↑", darr: "↓", harr: "↔",
  frac12: "½", frac14: "¼", frac34: "¾", sup2: "²", sup3: "³",
  iexcl: "¡", iquest: "¿", shy: "­", ensp: " ", emsp: " ", thinsp: " ",
  eacute: "é", egrave: "è", ecirc: "ê", aacute: "á", agrave: "à", acirc: "â", auml: "ä",
  ouml: "ö", uuml: "ü", szlig: "ß", ntilde: "ñ", ccedil: "ç", oacute: "ó", uacute: "ú", iacute: "í",
}

export function htmlUnescape(input: string): ToolResult {
  if (!input) return fail("Enter some escaped HTML to unescape first.")
  const unknown = new Set<string>()
  let decoded = 0
  const output = input.replace(/&(#[xX][0-9a-fA-F]+|#\d+|[A-Za-z][A-Za-z0-9]*);/g, (m, e: string) => {
    if (e[0] === "#") {
      const code = e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)
      if (code > 0 && code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff)) {
        decoded++
        return String.fromCodePoint(code)
      }
      return m
    }
    const c = NAMED_ENTITIES[e]
    if (c === undefined) {
      unknown.add(m)
      return m
    }
    decoded++
    return c
  })
  const parts = [decoded ? `Decoded ${decoded.toLocaleString("en-US")} ${decoded === 1 ? "entity" : "entities"}.` : "No entities found to decode."]
  if (unknown.size) parts.push(`Left as written (not recognised): ${[...unknown].slice(0, 3).join(" ")}${unknown.size > 3 ? " …" : ""}.`)
  return ok(output, parts.join(" "))
}
