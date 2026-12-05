import { fail, ok, type ToolResult } from "./types"

/**
 * String escapers for JSON, JavaScript and SQL string literals, both directions.
 * Escaping produces the text that goes between the quotes of a literal;
 * unescaping turns that text back into the characters it stands for.
 */

const lineCol = (text: string, index: number) => {
  const before = text.slice(0, index).split("\n")
  return `line ${before.length}, column ${before[before.length - 1].length + 1}`
}

const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`

/* ---------------- JSON ---------------- */

/** Text → the inside of a JSON string literal (quotes, backslashes and control characters escaped). */
export function jsonEscape(input: string): ToolResult {
  if (!input) return fail("Enter the text to put inside a JSON string first.")
  const output = JSON.stringify(input).slice(1, -1)
  return ok(output, output === input ? "Nothing needed escaping." : `Escaped for use inside a JSON string (${plural(output.length - input.length, "character")} added).`)
}

/** The inside of a JSON string literal (or a whole "quoted" literal) → text. */
export function jsonUnescape(input: string): ToolResult {
  if (!input) return fail("Enter an escaped JSON string first.")
  const trimmed = input.trim()
  const quoted = trimmed.length >= 2 && trimmed.startsWith('"') && trimmed.endsWith('"')
  const body = quoted ? trimmed.slice(1, -1) : input
  // Find problems ourselves so the message can name the position
  for (let i = 0; i < body.length; i++) {
    const c = body[i]
    if (c === "\\") {
      const n = body[i + 1]
      if (n === "u") {
        if (!/^[0-9a-fA-F]{4}$/.test(body.slice(i + 2, i + 6))) {
          return fail(`\\u must be followed by 4 hex digits (${lineCol(body, i)}).`)
        }
        i += 5
      } else if (n !== undefined && '"\\/bfnrt'.includes(n)) {
        i++
      } else {
        return fail(`"\\${n ?? ""}" is not a valid JSON escape; use \\\\ for a literal backslash (${lineCol(body, i)}).`)
      }
    } else if (c === '"') {
      return fail(`A double quote inside a JSON string must be written as \\" (${lineCol(body, i)}).`)
    } else if (c.charCodeAt(0) < 0x20) {
      return fail(`JSON strings can't contain a raw line break or tab; write it as \\n or \\t (${lineCol(body, i)}).`)
    }
  }
  return ok(JSON.parse(`"${body}"`) as string)
}

/* ---------------- JavaScript ---------------- */

const JS_ESCAPES: Record<string, string> = {
  "\\": "\\\\", "'": "\\'", '"': '\\"', "`": "\\`", "\n": "\\n", "\r": "\\r", "\t": "\\t",
  "\b": "\\b", "\f": "\\f", "\v": "\\v", "\0": "\\0", "\u2028": "\\u2028", "\u2029": "\\u2029",
}

/** Text → safe inside '…', "…" or `…` JavaScript literals. ${ is escaped too, for template literals. */
export function jsEscape(input: string): ToolResult {
  if (!input) return fail("Enter the text to put inside a JavaScript string first.")
  const output = input
    .replace(/[\\'"`\n\r\t\b\f\v\0\u2028\u2029]|[\x01-\x07\x0e-\x1f\x7f]|\$\{/g, (c) => {
      if (c === "${") return "\\${"
      return JS_ESCAPES[c] ?? `\\x${c.charCodeAt(0).toString(16).padStart(2, "0")}`
    })
    // \0 followed by a digit would read as an (invalid) octal escape
    .replace(/\\0(?=\d)/g, "\\x00")
  return ok(output, output === input ? "Nothing needed escaping." : "Escaped for any JavaScript string: single, double or backtick quotes.")
}

const SIMPLE: Record<string, string> = { n: "\n", r: "\r", t: "\t", b: "\b", f: "\f", v: "\v", "0": "\0" }

/** JavaScript string literal content → text. Handles \n, \xHH, \uHHHH, \u{H…}, and escaped quotes. */
export function jsUnescape(input: string): ToolResult {
  if (!input) return fail("Enter an escaped JavaScript string first.")
  let out = ""
  for (let i = 0; i < input.length; i++) {
    const c = input[i]
    if (c !== "\\") {
      out += c
      continue
    }
    const n = input[i + 1]
    if (n === undefined) return fail(`The text ends with a single backslash; write \\\\ for a literal backslash (${lineCol(input, i)}).`)
    if (n === "x") {
      const hex = input.slice(i + 2, i + 4)
      if (!/^[0-9a-fA-F]{2}$/.test(hex)) return fail(`\\x must be followed by 2 hex digits (${lineCol(input, i)}).`)
      out += String.fromCharCode(parseInt(hex, 16))
      i += 3
    } else if (n === "u") {
      const braced = /^\{([0-9a-fA-F]{1,6})\}/.exec(input.slice(i + 2))
      const plain = /^[0-9a-fA-F]{4}/.exec(input.slice(i + 2))
      if (braced && parseInt(braced[1], 16) <= 0x10ffff) {
        out += String.fromCodePoint(parseInt(braced[1], 16))
        i += 1 + braced[0].length
      } else if (plain) {
        out += String.fromCharCode(parseInt(plain[0], 16))
        i += 5
      } else {
        return fail(`\\u must be followed by 4 hex digits or a code point in braces such as \\u{1F600} (${lineCol(input, i)}).`)
      }
    } else if (n === "\r" || n === "\n") {
      // Line continuation: backslash + line break adds nothing
      i += n === "\r" && input[i + 2] === "\n" ? 2 : 1
    } else {
      out += SIMPLE[n] ?? n // \' \" \` \\ \$ and any other character stand for themselves
      i++
    }
  }
  return ok(out)
}

/* ---------------- SQL ---------------- */

/** Text → the inside of a standard SQL string literal: each ' becomes ''. */
export function sqlEscape(input: string): ToolResult {
  if (!input) return fail("Enter the text to put inside a SQL string first.")
  const count = (input.match(/'/g) ?? []).length
  return ok(input.replace(/'/g, "''"), count ? `Doubled ${plural(count, "single quote")}.` : "No single quotes to escape.")
}

/** The inside of a SQL string literal → text: '' becomes '. */
export function sqlUnescape(input: string): ToolResult {
  if (!input) return fail("Enter an escaped SQL string first.")
  const lone = /(^|[^'])'(?!')/.exec(input.replace(/''/g, "\u0000\u0000"))
  if (lone) {
    const index = lone.index + lone[1].length
    return fail(`A single quote must be doubled ('') inside a SQL string; this one ends the string early (${lineCol(input, index)}).`)
  }
  return ok(input.replace(/''/g, "'"))
}
