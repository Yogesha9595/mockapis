import { fail, ok, type ToolResult } from "./types"

/**
 * Number base converter for integers of any size (BigInt): binary, octal,
 * decimal and hexadecimal. The input base comes from a 0b / 0o / 0x prefix,
 * or from the "Input base" option.
 */

export type Base = 2 | 8 | 10 | 16
const ZERO = BigInt(0)
const NAMES: Record<Base, string> = { 2: "binary", 8: "octal", 10: "decimal", 16: "hexadecimal" }
const DIGITS: Record<Base, RegExp> = { 2: /^[01]+$/, 8: /^[0-7]+$/, 10: /^\d+$/, 16: /^[0-9a-f]+$/i }

function group(s: string, size: number, sep: string): string {
  const out: string[] = []
  for (let end = s.length; end > 0; end -= size) out.unshift(s.slice(Math.max(0, end - size), end))
  return out.join(sep)
}

/** Parse one integer; `base` "auto" reads the prefix and otherwise assumes decimal. */
export function parseInteger(raw: string, base: Base | "auto" = "auto"): { ok: true; value: bigint; base: Base } | { ok: false; error: string } {
  let s = raw.trim().replace(/[\s_,]/g, "")
  if (!s) return { ok: false, error: "Enter a number such as 255, 0xff or 0b1010 first." }
  let negative = false
  if (s[0] === "-" || s[0] === "+") {
    negative = s[0] === "-"
    s = s.slice(1)
  }
  let b: Base = base === "auto" ? 10 : base
  const prefix = /^0([bxo])/i.exec(s)
  if (prefix) {
    const p: Base = prefix[1].toLowerCase() === "b" ? 2 : prefix[1].toLowerCase() === "x" ? 16 : 8
    if (base !== "auto" && base !== p) return { ok: false, error: `The 0${prefix[1]} prefix means ${NAMES[p]}, but the input base is set to ${NAMES[base]}.` }
    b = p
    s = s.slice(2)
  }
  if (!s) return { ok: false, error: "The prefix has no digits after it." }
  if (s.includes(".")) return { ok: false, error: "Only whole numbers are supported." }
  if (!DIGITS[b].test(s)) {
    const bad = [...s].find((c) => !DIGITS[b].test(c))
    return { ok: false, error: `"${bad}" is not a ${NAMES[b]} digit. ${b === 10 && /[a-f]/i.test(s) ? "For hexadecimal, add 0x in front or set the input base to 16." : `Allowed digits: ${b === 16 ? "0–9 and a–f" : `0–${b - 1}`}.`}` }
  }
  const value = BigInt(b === 10 ? s : `0${b === 2 ? "b" : b === 8 ? "o" : "x"}${s}`)
  return { ok: true, value: negative ? -value : value, base: b }
}

export function convertNumberBase(input: string, base: Base | "auto" = "auto"): ToolResult {
  const lines = input.split(/\r?\n/).filter((l) => l.trim())
  if (lines.length === 0) return fail("Enter a number such as 255, 0xff or 0b1010 first.")
  if (lines.length > 1) return fail("Enter one number at a time; the input has more than one line.")
  const parsed = parseInteger(lines[0], base)
  if (!parsed.ok) return fail(parsed.error)
  const v = parsed.value
  const sign = v < ZERO ? "-" : ""
  const abs = v < ZERO ? -v : v
  const bin = abs.toString(2)
  const bits = abs === ZERO ? 1 : bin.length
  const out = [
    `Decimal:      ${sign}${group(abs.toString(10), 3, ",")}`,
    `Hexadecimal:  ${sign}0x${abs.toString(16).toUpperCase()}`,
    `Octal:        ${sign}0o${abs.toString(8)}`,
    `Binary:       ${sign}0b${group(bin, 4, " ")}`,
    `Bits needed:  ${bits}${sign ? " (plus a sign)" : ""}`,
  ]
  return ok(out.join("\n"), `Read as ${NAMES[parsed.base]}.`)
}
