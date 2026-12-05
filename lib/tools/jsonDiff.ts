import { fail, ok, type ToolResult } from "./types"
import { parseJson } from "./json"

/**
 * JSON compare: parses both documents and lists every difference by its path,
 * so formatting and key order never count as changes.
 *
 *   ~ $.version: 1 → 2          changed
 *   - $.owner.email: "a@b.c"    only in the original
 *   + $.tags[2]: "new"          only in the changed document
 */

export type JsonDiffOptions = {
  /** Compare arrays as unordered lists of values instead of position by position */
  ignoreArrayOrder?: boolean
}

type Change = { kind: "~" | "-" | "+"; path: string; text: string }

const isObject = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === "object" && !Array.isArray(v)
const has = (o: object, k: string) => Object.prototype.hasOwnProperty.call(o, k)
const typeName = (v: unknown) => (v === null ? "null" : Array.isArray(v) ? "array" : typeof v)
const show = (v: unknown) => JSON.stringify(v)

/** Canonical form: same data → same string, whatever the key order */
function canonical(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(canonical).join(",")}]`
  if (isObject(v)) return `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${canonical(v[k])}`).join(",")}}`
  return JSON.stringify(v)
}

const keyPath = (path: string, key: string) => (/^[A-Za-z_$][\w$]*$/.test(key) ? `${path}.${key}` : `${path}[${JSON.stringify(key)}]`)

function walk(a: unknown, b: unknown, path: string, options: JsonDiffOptions, out: Change[]): void {
  if (isObject(a) && isObject(b)) {
    for (const k of Object.keys(a)) {
      if (!has(b, k)) out.push({ kind: "-", path: keyPath(path, k), text: show(a[k]) })
      else walk(a[k], b[k], keyPath(path, k), options, out)
    }
    for (const k of Object.keys(b)) if (!has(a, k)) out.push({ kind: "+", path: keyPath(path, k), text: show(b[k]) })
    return
  }
  if (Array.isArray(a) && Array.isArray(b)) {
    if (options.ignoreArrayOrder) {
      // Multiset difference: each value counts as often as it occurs
      const left = new Map<string, number>()
      for (const x of a) left.set(canonical(x), (left.get(canonical(x)) ?? 0) + 1)
      const extra: unknown[] = []
      for (const y of b) {
        const c = canonical(y)
        const n = left.get(c) ?? 0
        if (n > 0) left.set(c, n - 1)
        else extra.push(y)
      }
      for (const x of a) {
        const c = canonical(x)
        const n = left.get(c) ?? 0
        if (n > 0) {
          out.push({ kind: "-", path: `${path}[*]`, text: show(x) })
          left.set(c, n - 1)
        }
      }
      for (const y of extra) out.push({ kind: "+", path: `${path}[*]`, text: show(y) })
      return
    }
    const n = Math.max(a.length, b.length)
    for (let i = 0; i < n; i++) {
      if (i >= b.length) out.push({ kind: "-", path: `${path}[${i}]`, text: show(a[i]) })
      else if (i >= a.length) out.push({ kind: "+", path: `${path}[${i}]`, text: show(b[i]) })
      else walk(a[i], b[i], `${path}[${i}]`, options, out)
    }
    return
  }
  if (canonical(a) === canonical(b)) return
  const types = typeName(a) === typeName(b) ? "" : ` (${typeName(a)} → ${typeName(b)})`
  out.push({ kind: "~", path, text: `${show(a)} → ${show(b)}${types}` })
}

export function compareJson(original: string, changed: string | undefined, options: JsonDiffOptions = {}): ToolResult {
  if (!original.trim()) return fail("Paste the original JSON in the left box first.")
  if (changed === undefined || !changed.trim()) return fail("Paste the changed JSON in the right box to compare it with the original.")
  const a = parseJson(original)
  if (!a.ok) return fail(`Original (left): ${a.error}`)
  const b = parseJson(changed)
  if (!b.ok) return fail(`Changed (right): ${b.error}`)

  const changes: Change[] = []
  walk(a.value, b.value, "$", options, changes)
  if (changes.length === 0) {
    const sameText = original.trim() === changed.trim()
    return ok(sameText ? "The two JSON documents are identical." : "The two JSON documents hold the same data; only formatting or key order differs.")
  }
  const count = (k: Change["kind"]) => changes.filter((c) => c.kind === k).length
  const parts = [
    count("~") && `${count("~")} changed`,
    count("-") && `${count("-")} removed`,
    count("+") && `${count("+")} added`,
  ].filter(Boolean)
  const output = changes.map((c) => `${c.kind} ${c.path}: ${c.text}`).join("\n")
  return ok(output, `${changes.length} ${changes.length === 1 ? "difference" : "differences"}: ${parts.join(", ")}.`)
}
