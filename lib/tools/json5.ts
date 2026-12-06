import { formatCode } from "./codeFormat"
import { fail, ok, type ToolResult } from "./types"

/**
 * JSON5 (https://spec.json5.org, version 1.0.0): a strict parser with
 * precise error positions, conversion to plain JSON, and formatting through
 * Prettier's json5 parser, which keeps comments.
 *
 * JSON5 adds to JSON: comments, trailing commas, unquoted (identifier) keys,
 * single-quoted and multi-line strings, extra escapes, hexadecimal numbers,
 * leading or trailing decimal points, a leading +, and Infinity / NaN.
 */

type Fail = { message: string; at: number }

const isLineTerminator = (c: string) => c === "\n" || c === "\r" || c === " " || c === " "
const isSpace = (c: string) => /^[\t\v\f  ﻿\p{Zs}]$/u.test(c) || isLineTerminator(c)
const ID_START = /^[\p{L}\p{Nl}$_]$/u
const ID_PART = /^[\p{L}\p{Nl}$_\p{Mn}\p{Mc}\p{Nd}\p{Pc}‌‍]$/u

const show = (c: string) => (c === "\n" || c === "\r" ? "a line break" : c === "\t" ? "a tab" : `'${c}'`)

function parse(text: string): unknown {
  let i = 0
  const stop = (message: string, at = i): never => {
    throw { message, at } satisfies Fail
  }
  const peek = () => text[i] ?? ""
  const charAt = (at: number) => String.fromCodePoint(text.codePointAt(at) ?? 0)

  const skip = () => {
    for (;;) {
      const c = peek()
      if (c && isSpace(c)) i++
      else if (c === "/" && text[i + 1] === "/") {
        i += 2
        while (i < text.length && !isLineTerminator(text[i])) i++
      } else if (c === "/" && text[i + 1] === "*") {
        const end = text.indexOf("*/", i + 2)
        if (end === -1) stop("Unterminated /* comment; close it with */")
        i = end + 2
      } else if (c === "/") stop("Unexpected '/'; comments start with // or /*")
      else return
    }
  }

  const hex = (n: number) => {
    const digits = text.slice(i, i + n)
    if (!new RegExp(`^[0-9a-fA-F]{${n}}$`).test(digits)) stop(`Expected ${n} hexadecimal digits after the escape`)
    i += n
    return parseInt(digits, 16)
  }

  const string = (): string => {
    const quote = text[i++]
    let out = ""
    for (;;) {
      if (i >= text.length) stop(`Unterminated string; add the closing ${quote}`)
      const c = text[i]
      if (c === quote) {
        i++
        return out
      }
      if (c === "\n" || c === "\r") stop("Unterminated string; a line break inside quotes must be escaped with a backslash")
      if (c !== "\\") {
        out += c
        i++
        continue
      }
      const start = i
      i++
      const e = text[i] ?? ""
      if (!e) stop(`Unterminated string; add the closing ${quote}`)
      i++
      switch (e) {
        case "b": out += "\b"; break
        case "f": out += "\f"; break
        case "n": out += "\n"; break
        case "r": out += "\r"; break
        case "t": out += "\t"; break
        case "v": out += "\v"; break
        case "0":
          if (/[0-9]/.test(peek())) stop("Octal escapes such as \\01 are not allowed in JSON5", start)
          out += "\0"
          break
        case "x": out += String.fromCharCode(hex(2)); break
        case "u": out += String.fromCharCode(hex(4)); break
        case "\r": if (peek() === "\n") i++; break // line continuation
        case "\n": case " ": case " ": break
        default:
          if (/[1-9]/.test(e)) stop(`Invalid escape \\${e}; digits can't be escaped`, start)
          out += e
      }
    }
  }

  const identifier = (): string => {
    let name = ""
    const start = i
    for (;;) {
      let c: string
      if (text[i] === "\\") {
        if (text[i + 1] !== "u") stop("Only \\u escapes are allowed in a property name")
        i += 2
        c = String.fromCharCode(hex(4))
      } else {
        c = charAt(i)
        if (!c || !(name ? ID_PART : ID_START).test(c)) break
        i += c.length
      }
      if (!(name ? ID_PART : ID_START).test(c)) stop(`${show(c)} can't be part of an unquoted property name`, start)
      name += c
    }
    return name
  }

  const number = (): number => {
    const start = i
    let sign = 1
    if (peek() === "+" || peek() === "-") {
      if (peek() === "-") sign = -1
      i++
    }
    if (text.startsWith("Infinity", i)) {
      i += 8
      return sign * Infinity
    }
    if (text.startsWith("NaN", i)) {
      i += 3
      return NaN
    }
    if (/^0[xX]/.test(text.slice(i, i + 2))) {
      i += 2
      const m = /^[0-9a-fA-F]+/.exec(text.slice(i))
      if (!m) stop("Expected hexadecimal digits after 0x")
      i += m![0].length
      return sign * parseInt(m![0], 16)
    }
    const m = /^(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?/.exec(text.slice(i))
    if (!m) stop(i === start ? `Unexpected character ${show(peek())}` : `Expected a number after '${text[start]}'`)
    if (/^0\d/.test(m![1])) stop("Numbers can't start with a leading zero (octal is not allowed)", i)
    if (/^[eE]/.test(text.slice(i + m![0].length))) stop("Expected digits after the exponent", i + m![0].length)
    i += m![0].length
    if (ID_START.test(charAt(i)) || /\d/.test(peek())) stop(`Unexpected ${show(charAt(i))} after a number`)
    return sign * Number(m![0])
  }

  const value = (): unknown => {
    skip()
    const c = peek()
    if (!c) stop("Unexpected end of input; a value is missing")
    if (c === "{") {
      i++
      const obj: Record<string, unknown> = {}
      skip()
      if (peek() === "}") {
        i++
        return obj
      }
      for (;;) {
        skip()
        const k = peek()
        let key: string
        const quoted = k === '"' || k === "'"
        if (quoted) key = string()
        else if (k === "\\" || ID_START.test(charAt(i))) key = identifier()
        else if (!k) stop("Unexpected end of input; the object is not closed with }")
        else stop(/[0-9+\-.]/.test(k) ? "Property names can't be numbers; put the name in quotes" : `Expected a property name, found ${show(k)}`)
        skip()
        if (peek() !== ":") {
          const hint = !quoted && peek() && !/[,}{[\]"']/.test(peek()) ? `; unquoted names can't contain ${show(peek())}, so put the whole name in quotes` : ""
          stop(`Expected ':' after the property name "${key!}"${hint}`)
        }
        i++
        const v = value()
        // "__proto__" must become an ordinary key, never the object's prototype
        Object.defineProperty(obj, key!, { value: v, enumerable: true, writable: true, configurable: true })
        skip()
        if (peek() === ",") {
          i++
          skip()
          if (peek() === "}") {
            i++
            return obj
          }
          continue
        }
        if (peek() === "}") {
          i++
          return obj
        }
        stop(peek() ? "Expected ',' or '}' after a property value" : "Unexpected end of input; the object is not closed with }")
      }
    }
    if (c === "[") {
      i++
      const arr: unknown[] = []
      skip()
      if (peek() === "]") {
        i++
        return arr
      }
      for (;;) {
        if (peek() === ",") stop("Empty array element; remove the extra comma")
        arr.push(value())
        skip()
        if (peek() === ",") {
          i++
          skip()
          if (peek() === "]") {
            i++
            return arr
          }
          continue
        }
        if (peek() === "]") {
          i++
          return arr
        }
        stop(peek() ? "Expected ',' or ']' after an array element" : "Unexpected end of input; the array is not closed with ]")
      }
    }
    if (c === '"' || c === "'") return string()
    if (/[0-9+\-.]/.test(c) || text.startsWith("Infinity", i) || text.startsWith("NaN", i)) return number()
    for (const [word, v] of [["true", true], ["false", false], ["null", null]] as const) {
      if (text.startsWith(word, i) && !ID_PART.test(charAt(i + word.length))) {
        i += word.length
        return v
      }
    }
    if (ID_START.test(charAt(i))) {
      const start = i
      const word = identifier()
      if (word === "undefined") stop("undefined is not a JSON5 value; use null", start)
      if (/^(True|False|None|Null|NULL|TRUE|FALSE)$/.test(word)) stop(`${word} is not a JSON5 value; write ${word.toLowerCase() === "none" ? "null" : word.toLowerCase()} in lowercase`, start)
      stop(`Unexpected word ${word}; string values must be in quotes`, start)
    }
    stop(`Unexpected character ${show(c)}`)
  }

  const result = value()
  skip()
  if (i < text.length) stop("Unexpected text after the end of the JSON5 value")
  return result
}

/** Line and column (1-based) of a character offset; lines end at \n, \r\n or \r */
function position(text: string, at: number): string {
  const before = text.slice(0, at).split(/\r\n|\r|\n/)
  return `line ${before.length} column ${before[before.length - 1].length + 1}`
}

export function parseJson5(input: string): { ok: true; value: unknown } | { ok: false; error: string } {
  if (!input.trim()) return { ok: false, error: "Enter some JSON5 first." }
  try {
    return { ok: true, value: parse(input) }
  } catch (e) {
    const f = e as Fail
    if (typeof f?.message !== "string") throw e
    return { ok: false, error: `Invalid JSON5: ${f.message} (${position(input, f.at)})` }
  }
}

function describe(v: unknown): string {
  if (Array.isArray(v)) return `an array with ${v.length} ${v.length === 1 ? "element" : "elements"}`
  if (v === null) return "null"
  if (typeof v === "object") {
    const n = Object.keys(v as object).length
    return `an object with ${n} ${n === 1 ? "property" : "properties"}`
  }
  return typeof v === "number" ? "a number" : typeof v === "string" ? "a string" : "a boolean"
}

export function validateJson5(input: string): ToolResult {
  const r = parseJson5(input)
  if (!r.ok) return fail(r.error)
  const strict = (() => {
    try {
      JSON.parse(input)
      return true
    } catch {
      return false
    }
  })()
  return ok(
    `Valid JSON5: ${describe(r.value)}.`,
    strict ? "The input is also valid plain JSON." : "It uses JSON5 features, so a strict JSON parser would reject it; use Convert to JSON for a plain JSON copy.",
  )
}

/** First Infinity or NaN in the value, as a path like $.limits.max */
function nonFinite(v: unknown, path = "$"): string | null {
  if (typeof v === "number") return Number.isFinite(v) ? null : `${path} is ${v}`
  if (Array.isArray(v)) {
    for (let k = 0; k < v.length; k++) {
      const found = nonFinite(v[k], `${path}[${k}]`)
      if (found) return found
    }
  } else if (v && typeof v === "object") {
    for (const [k, x] of Object.entries(v)) {
      const found = nonFinite(x, /^[A-Za-z_$][\w$]*$/.test(k) ? `${path}.${k}` : `${path}[${JSON.stringify(k)}]`)
      if (found) return found
    }
  }
  return null
}

export function json5ToJson(input: string, indent: number | string = 2): ToolResult {
  const r = parseJson5(input)
  if (!r.ok) return fail(r.error)
  const bad = nonFinite(r.value)
  if (bad) return fail(`JSON has no Infinity or NaN, and ${bad}. Replace it with a number, a string or null first.`)
  return ok(JSON.stringify(r.value, null, indent), "Converted to plain JSON: comments removed, keys and strings double-quoted.")
}

/** Validates with the strict parser first (Prettier's is more lenient), then formats and keeps comments */
export async function formatJson5(input: string, indent: number | string = 2, singleQuote = false): Promise<ToolResult> {
  const r = parseJson5(input)
  if (!r.ok) return fail(r.error)
  return formatCode(input, "json5", { indent, singleQuote })
}
