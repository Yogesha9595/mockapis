import { fail, ok, type ToolResult } from "./types"

/**
 * Lorem ipsum placeholder text. The words come from the classic passage
 * (Cicero, De finibus, 45 BC, as scrambled by typesetters). Output is
 * pseudo-random but repeatable: the same request always gives the same text,
 * so a layout can be compared before and after a change.
 */

const WORDS = (
  "lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua " +
  "ut enim ad minim veniam quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat duis aute irure " +
  "dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur excepteur sint occaecat cupidatat non " +
  "proident sunt in culpa qui officia deserunt mollit anim id est laborum curabitur pretium tincidunt lacus nulla gravida orci " +
  "a odio nullam varius turpis et commodo pharetra est eros bibendum elit nec luctus magna felis sollicitudin mauris integer " +
  "in mauris eu nibh euismod gravida duis ac tellus et risus vulputate vehicula donec lobortis risus a elit etiam tempor"
).split(" ")

const OPENING = "Lorem ipsum dolor sit amet, consectetur adipiscing elit"

export type LoremUnit = "paragraphs" | "sentences" | "words"
const LIMITS: Record<LoremUnit, number> = { paragraphs: 50, sentences: 200, words: 2000 }

/** Small deterministic generator (mulberry32) */
function rng(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function generateLorem(input: string, unit: LoremUnit = "paragraphs", startWithLorem = true): ToolResult {
  const text = input.trim()
  const n = text === "" ? 3 : Number(text)
  const limit = LIMITS[unit]
  if (!/^\d+$/.test(text || "3") || n < 1 || n > limit) return fail(`Enter a whole number of ${unit} from 1 to ${limit.toLocaleString("en-US")}.`)

  const rand = rng(n * 31 + unit.length)
  const pick = (k: number) => Array.from({ length: k }, () => WORDS[Math.floor(rand() * WORDS.length)])
  const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
  const sentence = () => {
    const words = pick(6 + Math.floor(rand() * 9))
    if (words.length > 7 && rand() < 0.5) words[3 + Math.floor(rand() * 3)] += ","
    return `${cap(words.join(" "))}.`
  }

  let output: string
  if (unit === "words") {
    const words = pick(n)
    if (startWithLorem) OPENING.toLowerCase().replace(",", "").split(" ").slice(0, n).forEach((w, i) => (words[i] = w))
    output = cap(words.join(" "))
  } else {
    const sentences = (count: number) => Array.from({ length: count }, sentence)
    const blocks = unit === "sentences" ? [sentences(n)] : Array.from({ length: n }, () => sentences(4 + Math.floor(rand() * 4)))
    if (startWithLorem) blocks[0][0] = `${OPENING}.`
    output = blocks.map((b) => b.join(" ")).join("\n\n")
  }
  const words = output.split(/\s+/).length
  const what = `${n.toLocaleString("en-US")} ${n === 1 ? unit.replace(/s$/, "") : unit}`
  return ok(output, unit === "words" ? `${what}.` : `${what}, ${words.toLocaleString("en-US")} words.`)
}
