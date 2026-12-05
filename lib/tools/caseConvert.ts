import { fail, ok, type ToolResult } from "./types"

/**
 * Text case conversion. UPPER, lower, Title and Sentence case keep the text's
 * spacing and punctuation; the programming cases (camelCase, snake_case …)
 * split each line into words and join them again.
 */

export const CASES = [
  { id: "upper", label: "UPPER CASE" },
  { id: "lower", label: "lower case" },
  { id: "title", label: "Title Case" },
  { id: "sentence", label: "Sentence case" },
  { id: "camel", label: "camelCase" },
  { id: "pascal", label: "PascalCase" },
  { id: "snake", label: "snake_case" },
  { id: "kebab", label: "kebab-case" },
  { id: "constant", label: "CONSTANT_CASE" },
] as const
export type CaseId = (typeof CASES)[number]["id"]

/** Words of one line: split on anything that isn't a letter or digit, and at camelCase / acronym boundaries. */
export function splitWords(line: string): string[] {
  return line
    .replace(/(\p{L})['’](\p{L})/gu, "$1$2") // apostrophes inside words: don't → dont, user's → users
    .replace(/(\p{Ll}|\p{N})(\p{Lu})/gu, "$1 $2") // fooBar → foo Bar, v2Api → v2 Api
    .replace(/(\p{Lu})(\p{Lu}\p{Ll})/gu, "$1 $2") // HTMLParser → HTML Parser
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
}

const cap = (w: string) => w.charAt(0).toLocaleUpperCase() + w.slice(1).toLocaleLowerCase()

function convertLine(line: string, to: CaseId): string {
  switch (to) {
    case "upper":
      return line.toLocaleUpperCase()
    case "lower":
      return line.toLocaleLowerCase()
    case "title":
      // Each word starts with a capital; apostrophes stay inside words (don't → Don't)
      return line.toLocaleLowerCase().replace(/[\p{L}\p{N}][\p{L}\p{N}'’]*/gu, (w) => w.charAt(0).toLocaleUpperCase() + w.slice(1))
    case "sentence":
      return line.toLocaleLowerCase().replace(/(^\s*|[.!?]\s+)(\p{L})/gu, (_, pre: string, l: string) => pre + l.toLocaleUpperCase())
  }
  const words = splitWords(line)
  switch (to) {
    case "camel":
      return words.map((w, i) => (i === 0 ? w.toLocaleLowerCase() : cap(w))).join("")
    case "pascal":
      return words.map(cap).join("")
    case "snake":
      return words.map((w) => w.toLocaleLowerCase()).join("_")
    case "kebab":
      return words.map((w) => w.toLocaleLowerCase()).join("-")
    case "constant":
      return words.map((w) => w.toLocaleUpperCase()).join("_")
  }
}

/** Convert every line of the input separately, so a list of names converts in one go. */
export function convertCase(input: string, to: CaseId = "title"): ToolResult {
  if (!input.trim()) return fail("Enter some text to convert first.")
  const lines = input.split(/\r?\n/)
  const label = CASES.find((c) => c.id === to)?.label ?? to
  const count = lines.filter((l) => l.trim()).length
  return ok(lines.map((l) => convertLine(l, to)).join("\n"), `Converted ${count.toLocaleString("en-US")} ${count === 1 ? "line" : "lines"} to ${label}.`)
}
