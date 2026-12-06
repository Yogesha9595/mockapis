import { fail, ok, type ToolResult } from "./types"

/**
 * String escapers for XML, CSV fields, Java and C# (.NET), both directions.
 * Escaping produces text that is safe inside the target syntax; unescaping
 * turns it back into the characters it stands for and reports bad sequences
 * with their line and column.
 */

const lineCol = (text: string, index: number) => {
  const before = text.slice(0, index).split("\n")
  return `line ${before.length}, column ${before[before.length - 1].length + 1}`
}
const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`
const hex4 = (code: number) => code.toString(16).toUpperCase().padStart(4, "0")

/* ---------------- XML ---------------- */

const XML_ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" }
const XML_NAMED: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" }
// characters XML 1.0 forbids anywhere, even as &#…; references
const XML_FORBIDDEN = /[\x00-\x08\x0b\x0c\x0e-\x1f￾￿]/

/** Text → safe in XML element text and in single- or double-quoted attribute values. */
export function xmlEscape(input: string): ToolResult {
  if (!input) return fail("Enter the text to escape for XML first.")
  const bad = XML_FORBIDDEN.exec(input)
  if (bad) {
    return fail(`U+${hex4(bad[0].charCodeAt(0))} is a control character that XML 1.0 does not allow, even escaped (${lineCol(input, bad.index)}). Remove it or encode the value as Base64.`)
  }
  let count = 0
  const output = input.replace(/[&<>"']/g, (c) => {
    count++
    return XML_ESCAPES[c]
  })
  return ok(output, count ? `Replaced ${plural(count, "character")} with XML entities.` : "Nothing needed escaping: the text has no & < > \" or '.")
}

/** XML entities (the five predefined ones and &#…; references) → text. */
export function xmlUnescape(input: string): ToolResult {
  if (!input) return fail("Enter XML-escaped text first.")
  let error = ""
  const output = input.replace(/&(#x[0-9a-fA-F]+|#[0-9]+|[A-Za-z][\w.-]*);/g, (m, e: string, index: number) => {
    if (error) return m
    if (e[0] === "#") {
      const code = e[1] === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)
      if (code > 0x10ffff || (code >= 0xd800 && code <= 0xdfff) || XML_FORBIDDEN.test(String.fromCodePoint(Math.min(code, 0x10ffff)))) {
        error = `${m} is not a character XML allows (${lineCol(input, index)}).`
        return m
      }
      return String.fromCodePoint(code)
    }
    if (e in XML_NAMED) return XML_NAMED[e]
    error = `&${e}; is not defined in XML, which only has &amp; &lt; &gt; &quot; &apos; and numeric references such as &#160; (${lineCol(input, index)}).`
    return m
  })
  return error ? fail(error) : ok(output)
}

/* ---------------- CSV field ---------------- */

export type CsvDelimiter = "," | ";" | "\t"

/** One value → a CSV field (RFC 4180): quoted when it holds the delimiter, a quote, a line break or edge spaces. */
export function csvEscape(input: string, delimiter: CsvDelimiter = ","): ToolResult {
  if (!input) return fail("Enter the value to escape for a CSV field first.")
  const needs = input.includes('"') || input.includes(delimiter) || /[\r\n]/.test(input) || /^\s|\s$/.test(input)
  if (!needs) return ok(input, "No quoting needed: the value has no delimiter, quote, line break or edge spaces.")
  const quotes = (input.match(/"/g) ?? []).length
  return ok(`"${input.replace(/"/g, '""')}"`, `Wrapped in double quotes${quotes ? ` and doubled ${plural(quotes, "quote")}` : ""}.`)
}

/** A CSV field → its value: surrounding quotes removed and "" turned back into ". */
export function csvUnescape(input: string): ToolResult {
  if (!input) return fail("Enter a quoted CSV field first.")
  const field = input.replace(/^[ \t]+|[ \t]+$/g, "")
  if (!field.startsWith('"')) {
    const q = field.indexOf('"')
    if (q !== -1) return fail(`A quote inside an unquoted CSV field is not allowed; quote the whole field and double the quote (${lineCol(field, q)}).`)
    return ok(input, "The field isn't quoted, so its value is the text as written.")
  }
  if (field.length < 2 || !field.endsWith('"')) return fail("The field starts with a double quote but has no closing quote at the end.")
  const body = field.slice(1, -1)
  for (let i = 0; i < body.length; i++) {
    if (body[i] !== '"') continue
    if (body[i + 1] === '"') {
      i++
      continue
    }
    return fail(`A quote inside a quoted CSV field must be doubled (""); this one ends the field early (${lineCol(field, i + 1)}).`)
  }
  return ok(body.replace(/""/g, '"'))
}

/* ---------------- Java ---------------- */

const JAVA_ESCAPES: Record<string, string> = { "\\": "\\\\", '"': '\\"', "\n": "\\n", "\r": "\\r", "\t": "\\t", "\b": "\\b", "\f": "\\f" }

/** Text → the inside of a Java "…" string literal. With asciiOnly, every non-ASCII character becomes \uXXXX. */
export function javaEscape(input: string, asciiOnly = false): ToolResult {
  if (!input) return fail("Enter the text to put inside a Java string first.")
  let unicode = 0
  const output = input.replace(/[\\"\n\r\t\b\f]|[\x00-\x1f\x7f]|[^\x00-\x7f]/g, (c) => {
    if (JAVA_ESCAPES[c]) return JAVA_ESCAPES[c]
    const code = c.charCodeAt(0)
    if (code < 0x80) return `\\u${hex4(code)}`
    if (!asciiOnly) return c
    unicode++
    return `\\u${hex4(code)}` // a character outside the BMP is two UTF-16 units, each escaped
  })
  const note =
    output === input
      ? "Nothing needed escaping."
      : asciiOnly && unicode
        ? `Escaped for a Java string literal; ${plural(unicode, "UTF-16 unit")} written as \\uXXXX so the source is pure ASCII.`
        : "Escaped for a Java string literal."
  return ok(output, note)
}

const JAVA_SIMPLE: Record<string, string> = { b: "\b", t: "\t", n: "\n", f: "\f", r: "\r", s: " ", '"': '"', "'": "'", "\\": "\\" }

/** Java string or text block content → text: \n, \t, \s, octal \0–\377, \uXXXX (also \uuuuXXXX) and line continuations. */
export function javaUnescape(input: string): ToolResult {
  if (!input) return fail("Enter an escaped Java string first.")
  let out = ""
  for (let i = 0; i < input.length; i++) {
    const c = input[i]
    if (c !== "\\") {
      out += c
      continue
    }
    const n = input[i + 1]
    if (n === undefined) return fail(`The text ends with a lone backslash; a literal backslash in Java is \\\\ (${lineCol(input, i)}).`)
    if (n === "u") {
      const m = /^u+([0-9a-fA-F]{4})/.exec(input.slice(i + 1))
      if (!m) return fail(`\\u in Java must be followed by exactly 4 hex digits, as in \\u00E9 (${lineCol(input, i)}).`)
      out += String.fromCharCode(parseInt(m[1], 16))
      i += m[0].length
    } else if (/[0-7]/.test(n)) {
      const m = /^[0-3][0-7]{0,2}|^[4-7][0-7]?/.exec(input.slice(i + 1))!
      out += String.fromCharCode(parseInt(m[0], 8))
      i += m[0].length
    } else if (n === "\n" || n === "\r") {
      i += n === "\r" && input[i + 2] === "\n" ? 2 : 1 // text block line continuation
    } else if (n in JAVA_SIMPLE) {
      out += JAVA_SIMPLE[n]
      i++
    } else {
      return fail(`"\\${n}" is not a Java escape sequence; javac rejects it with "illegal escape character" (${lineCol(input, i)}).`)
    }
  }
  return ok(out)
}

/* ---------------- C# / .NET ---------------- */

const CS_ESCAPES: Record<string, string> = {
  "\\": "\\\\", '"': '\\"', "\0": "\\0", "\x07": "\\a", "\b": "\\b", "\f": "\\f", "\n": "\\n", "\r": "\\r", "\t": "\\t", "\v": "\\v",
}

/** Text → the inside of a regular C# "…" string literal. */
export function csharpEscape(input: string): ToolResult {
  if (!input) return fail("Enter the text to put inside a C# string first.")
  const output = input.replace(/[\\"\0\x07\b\f\n\r\t\v]|[\x01-\x1f\x7f\u2028\u2029\u0085]/g, (c) => CS_ESCAPES[c] ?? `\\u${hex4(c.charCodeAt(0))}`)
  return ok(output, output === input ? "Nothing needed escaping." : 'Escaped for a regular C# string literal ("…").')
}

/** Text → the inside of a C# verbatim string @"…": only " is doubled; backslashes and line breaks stay as they are. */
export function csharpVerbatim(input: string): ToolResult {
  if (!input) return fail("Enter the text to put inside a C# string first.")
  const quotes = (input.match(/"/g) ?? []).length
  return ok(input.replace(/"/g, '""'), `Ready for @"…": ${quotes ? `doubled ${plural(quotes, "quote")}` : "no quotes to double"}; backslashes and line breaks are kept literally.`)
}

const CS_SIMPLE: Record<string, string> = { "'": "'", '"': '"', "\\": "\\", "0": "\0", a: "\x07", b: "\b", e: "\x1b", f: "\f", n: "\n", r: "\r", t: "\t", v: "\v" }

/** C# regular string content → text: simple escapes, \xH to \xHHHH, \uHHHH and \UHHHHHHHH. */
export function csharpUnescape(input: string): ToolResult {
  if (!input) return fail("Enter an escaped C# string first.")
  let out = ""
  for (let i = 0; i < input.length; i++) {
    const c = input[i]
    if (c !== "\\") {
      out += c
      continue
    }
    const n = input[i + 1]
    if (n === undefined) return fail(`The text ends with a single backslash; C# writes a literal backslash as \\\\ (${lineCol(input, i)}).`)
    if (n === "x") {
      const m = /^[0-9a-fA-F]{1,4}/.exec(input.slice(i + 2))
      if (!m) return fail(`\\x in C# needs 1 to 4 hex digits, as in \\x41 (${lineCol(input, i)}).`)
      out += String.fromCharCode(parseInt(m[0], 16))
      i += 1 + m[0].length
    } else if (n === "u") {
      const m = /^[0-9a-fA-F]{4}/.exec(input.slice(i + 2))
      if (!m) return fail(`\\u in C# must be followed by 4 hex digits (${lineCol(input, i)}).`)
      out += String.fromCharCode(parseInt(m[0], 16))
      i += 5
    } else if (n === "U") {
      const m = /^[0-9a-fA-F]{8}/.exec(input.slice(i + 2))
      const code = m ? parseInt(m[0], 16) : -1
      if (!m || code > 0x10ffff) return fail(`\\U in C# needs 8 hex digits for a code point up to 0010FFFF, as in \\U0001F600 (${lineCol(input, i)}).`)
      out += String.fromCodePoint(code)
      i += 9
    } else if (n in CS_SIMPLE) {
      out += CS_SIMPLE[n]
      i++
    } else {
      return fail(`"\\${n}" is not a C# escape sequence; the compiler reports CS1009 "Unrecognized escape sequence" (${lineCol(input, i)}).`)
    }
  }
  return ok(out)
}
