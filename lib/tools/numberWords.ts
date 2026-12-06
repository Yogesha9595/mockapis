import { fail, ok, type ToolResult } from "./types"

/**
 * Numbers → English words (cardinal, ordinal or cheque style), and the
 * A1Z26 letter code (1 = A … 26 = Z) in both directions. Integers are
 * handled as BigInt, so long numbers are exact. One number per line.
 */

export type WordStyle = "words" | "ordinal" | "cheque"
export type WordCase = "lower" | "sentence" | "title" | "upper"
export type WordOptions = { style?: WordStyle; letterCase?: WordCase; british?: boolean }

const ONES = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"]
const TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"]
// Short scale, as used in US and modern British English
const SCALES = ["", "thousand", "million", "billion", "trillion", "quadrillion", "quintillion", "sextillion", "septillion", "octillion", "nonillion", "decillion"]
const MAX_DIGITS = SCALES.length * 3

function belowHundred(n: number): string {
  if (n < 20) return ONES[n]
  return TENS[Math.floor(n / 10)] + (n % 10 ? `-${ONES[n % 10]}` : "")
}

function belowThousand(n: number, british: boolean): string {
  const h = Math.floor(n / 100)
  const rest = n % 100
  if (!h) return belowHundred(rest)
  return `${ONES[h]} hundred${rest ? `${british ? " and" : ""} ${belowHundred(rest)}` : ""}`
}

/** Words for a non-negative integer written as digits */
export function integerWords(digits: string, british = false): string {
  const clean = digits.replace(/^0+(?=\d)/, "")
  if (/^0+$/.test(clean)) return "zero"
  const groups: number[] = []
  for (let end = clean.length; end > 0; end -= 3) groups.unshift(Number(clean.slice(Math.max(0, end - 3), end)))
  const parts: string[] = []
  groups.forEach((g, idx) => {
    if (!g) return
    const scale = SCALES[groups.length - 1 - idx]
    // British: "one thousand and five" when the last group is below 100
    const and = british && idx === groups.length - 1 && g < 100 && groups.length > 1 ? "and " : ""
    parts.push(`${and}${belowThousand(g, british)}${scale ? ` ${scale}` : ""}`)
  })
  return parts.join(" ")
}

const IRREGULAR_ORDINALS: Record<string, string> = { one: "first", two: "second", three: "third", five: "fifth", eight: "eighth", nine: "ninth", twelve: "twelfth" }

function ordinal(words: string): string {
  const m = /^(.*?)([a-z]+)$/.exec(words)!
  const [, head, last] = m
  const word = IRREGULAR_ORDINALS[last] ?? (last.endsWith("y") ? `${last.slice(0, -1)}ieth` : `${last}th`)
  return head + word
}

function applyCase(text: string, c: WordCase): string {
  switch (c) {
    case "upper": return text.toUpperCase()
    case "sentence": return text.charAt(0).toUpperCase() + text.slice(1)
    // "and" stays lowercase, as cheques write it: One Hundred and 00/100
    case "title": return text.replace(/(^|[\s-])([a-z])([a-z]*)/g, (w, sep: string, ch: string, rest: string) => (w.trim() === "and" && sep ? w : sep + ch.toUpperCase() + rest))
    default: return text
  }
}

const NUMBER = /^([+-])?(\d{1,3}(?:,\d{3})+|\d+)?(?:\.(\d+))?$/

function lineWords(raw: string, style: WordStyle, british: boolean): string {
  const text = raw.trim().replace(/[−–]/g, "-").replace(/_/g, "")
  const m = NUMBER.exec(text)
  if (!m || (m[2] === undefined && m[3] === undefined)) {
    if (/^[+-]?\d+(\.\d+)?e[+-]?\d+$/i.test(text)) throw `"${raw.trim()}" is in scientific notation; write the number out in digits`
    if (/^[+-]?\d{1,3}(\.\d{3})+(,\d+)?$/.test(text)) throw `"${raw.trim()}" uses dots between thousands; use commas for thousands and a dot for decimals`
    throw `"${raw.trim()}" is not a number`
  }
  const negative = m[1] === "-"
  let int = (m[2] ?? "0").replace(/,/g, "")
  let frac = m[3] ?? ""
  if (int.replace(/^0+/, "").length > MAX_DIGITS) throw `"${raw.trim()}" is too large; the limit is ${MAX_DIGITS} digits before the decimal point (up to the decillions)`

  if (style === "cheque") {
    if (negative) throw "A cheque amount can't be negative"
    // round to whole cents, half up
    let cents = BigInt(int + (frac + "00").slice(0, 2))
    if (frac.length > 2 && Number(frac[2]) >= 5) cents += BigInt(1)
    int = (cents / BigInt(100)).toString()
    if (int.length > MAX_DIGITS) throw `"${raw.trim()}" is too large; the limit is ${MAX_DIGITS} digits before the decimal point (up to the decillions)`
    frac = (cents % BigInt(100)).toString().padStart(2, "0")
    return `${integerWords(int, british)} and ${frac}/100`
  }
  if (style === "ordinal") {
    if (frac && /[1-9]/.test(frac)) throw `"${raw.trim()}" has a fraction; ordinals (first, second, …) exist only for whole numbers`
    if (negative) throw `"${raw.trim()}" is negative; ordinals exist only for zero and positive whole numbers`
    return ordinal(integerWords(int, british))
  }
  const sign = negative && /[1-9]/.test(int + frac) ? "minus " : ""
  const decimals = frac ? ` point ${[...frac].map((d) => ONES[Number(d)]).join(" ")}` : ""
  return `${sign}${integerWords(int, british)}${decimals}`
}

export function numbersToWords(input: string, options: WordOptions = {}): ToolResult {
  const { style = "words", letterCase = "lower", british = false } = options
  if (!input.trim()) return fail("Enter a number first, or several numbers on separate lines.")
  const lines = input.split(/\r?\n/)
  const out: string[] = []
  let count = 0
  for (let n = 0; n < lines.length; n++) {
    if (!lines[n].trim()) {
      out.push("")
      continue
    }
    try {
      out.push(applyCase(lineWords(lines[n], style, british), letterCase))
      count++
    } catch (message) {
      return fail(lines.length > 1 ? `Line ${n + 1}: ${message}.` : `${message}.`)
    }
  }
  const what = style === "ordinal" ? "ordinal" : style === "cheque" ? "cheque amount" : "number"
  return ok(out.join("\n"), `Converted ${count} ${what}${count === 1 ? "" : "s"} to words.`)
}

/* ---------------- A1Z26: 1 = A … 26 = Z ---------------- */

export function numbersToLetters(input: string): ToolResult {
  if (!input.trim()) return fail("Enter numbers from 1 to 26, such as 8 5 12 12 15.")
  try {
    return ok(decodeLetters(input), "Converted with 1 = A, 2 = B … 26 = Z.")
  } catch (message) {
    return fail(String(message))
  }
}

function decodeLetters(input: string): string {
  const lines = input.split(/\r?\n/)
  const out: string[] = []
  for (let n = 0; n < lines.length; n++) {
    const line = lines[n].trim()
    const where = lines.length > 1 ? `Line ${n + 1}: ` : ""
    if (!line) {
      out.push("")
      continue
    }
    // With hyphens, hyphens join the letters of a word and spaces separate words; otherwise a slash separates words
    const words = line.includes("-") ? line.split(/\s*[/|]\s*|\s+/) : line.split(/\s*[/|]\s*/)
    const decoded = words.filter(Boolean).map((word) =>
      word
        .split(/[\s,.\-]+/)
        .filter(Boolean)
        .map((token) => {
          if (!/^\d+$/.test(token)) throw `${where}"${token}" is not a number; use only numbers from 1 to 26 and separators.`
          const v = Number(token)
          if (token.length > 2 && v > 26) throw `${where}"${token}" has no separators between its numbers; write them apart, such as 8 5 12.`
          if (v < 1 || v > 26) throw `${where}${token} is outside 1 to 26; each number stands for one letter (1 = A, 26 = Z).`
          return String.fromCharCode(64 + v)
        })
        .join(""),
    )
    out.push(decoded.join(" "))
  }
  return out.join("\n")
}

export function lettersToNumbers(input: string): ToolResult {
  if (!input.trim()) return fail("Enter some text to turn into numbers.")
  let skipped = 0
  const out = input.split(/\r?\n/).map((line) =>
    line
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .map((word) => {
        const nums: number[] = []
        for (const ch of word.normalize("NFD")) {
          const c = ch.toUpperCase()
          if (c >= "A" && c <= "Z") nums.push(c.charCodeAt(0) - 64)
          else if (!/\p{M}/u.test(ch)) skipped++
        }
        return nums.join("-")
      })
      .filter(Boolean)
      .join(" "),
  )
  if (!out.some(Boolean)) return fail("The text has no letters from A to Z to convert.")
  const note = skipped ? ` ${skipped} other ${skipped === 1 ? "character was" : "characters were"} skipped.` : ""
  return ok(out.join("\n"), `Converted with A = 1 … Z = 26; accents are dropped (é = e).${note}`)
}
