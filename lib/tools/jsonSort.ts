import { fail, ok, type ToolResult } from "./types"
import { parseJson } from "./json"

/**
 * Sort the keys of every JSON object, at every depth. Arrays keep their order
 * (it is part of the data). Keys are compared by Unicode code point, like
 * jq --sort-keys, so the result is the same in every browser.
 *
 * JavaScript objects always list integer-like keys ("2", "10") first, so the
 * sorted output is written from [key, value] pairs instead of JSON.stringify.
 */

type Direction = "asc" | "desc"

const compare = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)

function write(value: unknown, dir: Direction, unit: string, pad: string, count: { keys: number }): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value)
  const inner = pad + unit
  const nl = unit ? "\n" : ""
  if (Array.isArray(value)) {
    if (value.length === 0) return "[]"
    return `[${nl}${value.map((v) => inner + write(v, dir, unit, inner, count)).join(`,${nl}`)}${nl}${pad}]`
  }
  const keys = Object.keys(value).sort((a, b) => (dir === "asc" ? compare(a, b) : compare(b, a)))
  if (keys.length === 0) return "{}"
  count.keys += keys.length
  const sep = unit ? ": " : ":"
  const items = keys.map((k) => `${inner}${JSON.stringify(k)}${sep}${write((value as Record<string, unknown>)[k], dir, unit, inner, count)}`)
  return `{${nl}${items.join(`,${nl}`)}${nl}${pad}}`
}

export function sortJsonKeys(input: string, dir: Direction = "asc", indent: number | string = 2): ToolResult {
  const parsed = parseJson(input)
  if (!parsed.ok) return fail(parsed.error)
  const unit = typeof indent === "number" ? " ".repeat(indent) : indent
  const count = { keys: 0 }
  try {
    const output = write(parsed.value, dir, unit, "", count)
    if (count.keys === 0) return ok(output, "There are no object keys to sort; arrays keep their order.")
    return ok(output, `Sorted ${count.keys.toLocaleString("en-US")} ${count.keys === 1 ? "key" : "keys"} ${dir === "asc" ? "A → Z" : "Z → A"} at every level.`)
  } catch {
    return fail("This JSON is valid, but nested too deeply for the browser to write it out.")
  }
}
