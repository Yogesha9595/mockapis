/**
 * JSON tree view model. The parsed value is walked lazily: only children of
 * expanded nodes become rows, so a 5 MB document with the root expanded yields
 * just its top-level entries. The walk uses an explicit stack (no recursion),
 * so deeply nested input cannot overflow the call stack.
 */

export type JsonType = "object" | "array" | "string" | "number" | "boolean" | "null"

export type TreeRow = {
  /** JSONPath-style path, unique per node: $, $.owner.id, $.tags[0], $["odd key"] */
  path: string
  parentPath: string | null
  /** Object key or array index; null for the root */
  label: string | null
  isIndex: boolean
  depth: number
  type: JsonType
  value: unknown
  /** Number of direct children (objects and arrays), 0 for primitives */
  count: number
  expanded: boolean
}

export const ROOT_PATH = "$"

export function jsonType(value: unknown): JsonType {
  if (value === null) return "null"
  if (Array.isArray(value)) return "array"
  const t = typeof value
  return t === "object" || t === "string" || t === "number" || t === "boolean" ? t : "null"
}

const IDENTIFIER = /^[A-Za-z_$][A-Za-z0-9_$]*$/

export function childPath(parent: string, key: string | number): string {
  if (typeof key === "number") return `${parent}[${key}]`
  return IDENTIFIER.test(key) ? `${parent}.${key}` : `${parent}[${JSON.stringify(key)}]`
}

function childCount(value: unknown, type: JsonType): number {
  if (type === "array") return (value as unknown[]).length
  if (type === "object") return Object.keys(value as object).length
  return 0
}

type Frame = { value: unknown; keys: string[] | null; length: number; index: number; path: string; depth: number }

/** Rows for every visible node, in display order. */
export function flattenTree(root: unknown, expanded: ReadonlySet<string>): TreeRow[] {
  const rows: TreeRow[] = []
  const rootType = jsonType(root)
  const rootCount = childCount(root, rootType)
  const rootExpanded = rootCount > 0 && expanded.has(ROOT_PATH)
  rows.push({ path: ROOT_PATH, parentPath: null, label: null, isIndex: false, depth: 0, type: rootType, value: root, count: rootCount, expanded: rootExpanded })
  if (!rootExpanded) return rows

  const frameFor = (value: unknown, type: JsonType, path: string, depth: number): Frame => {
    const keys = type === "object" ? Object.keys(value as object) : null
    return { value, keys, length: keys ? keys.length : (value as unknown[]).length, index: 0, path, depth }
  }
  const stack: Frame[] = [frameFor(root, rootType, ROOT_PATH, 1)]

  while (stack.length) {
    const frame = stack[stack.length - 1]
    if (frame.index >= frame.length) {
      stack.pop()
      continue
    }
    const i = frame.index++
    const key = frame.keys ? frame.keys[i] : i
    const value = frame.keys ? (frame.value as Record<string, unknown>)[key as string] : (frame.value as unknown[])[i]
    const type = jsonType(value)
    const count = childCount(value, type)
    const path = childPath(frame.path, key)
    const isExpanded = count > 0 && expanded.has(path)
    rows.push({ path, parentPath: frame.path, label: String(key), isIndex: !frame.keys, depth: frame.depth, type, value, count, expanded: isExpanded })
    if (isExpanded) stack.push(frameFor(value, type, path, frame.depth + 1))
  }
  return rows
}

/**
 * Paths to expand for "Expand all", level by level, stopping before the
 * visible rows would pass `maxRows`. Returns the paths and whether every
 * container could be expanded.
 */
export function expandAllPaths(root: unknown, maxRows = 20_000): { paths: Set<string>; complete: boolean } {
  const paths = new Set<string>()
  let visible = 1
  let level: { value: unknown; path: string }[] = [{ value: root, path: ROOT_PATH }]
  while (level.length) {
    const next: { value: unknown; path: string }[] = []
    let levelRows = 0
    for (const node of level) {
      const type = jsonType(node.value)
      levelRows += childCount(node.value, type)
    }
    if (levelRows === 0) return { paths, complete: true }
    if (visible + levelRows > maxRows) return { paths, complete: false }
    for (const node of level) {
      const type = jsonType(node.value)
      if (type === "array") {
        const arr = node.value as unknown[]
        if (arr.length) paths.add(node.path)
        arr.forEach((v, i) => next.push({ value: v, path: childPath(node.path, i) }))
      } else if (type === "object") {
        const obj = node.value as Record<string, unknown>
        const keys = Object.keys(obj)
        if (keys.length) paths.add(node.path)
        for (const k of keys) next.push({ value: obj[k], path: childPath(node.path, k) })
      }
    }
    visible += levelRows
    level = next
  }
  return { paths, complete: true }
}

/** Short display text for a row's value: {3}, [120], "text…", 42, true, null. */
export function valuePreview(row: Pick<TreeRow, "type" | "value" | "count">, max = 120): string {
  switch (row.type) {
    case "object":
      return `{${row.count.toLocaleString("en-US")}}`
    case "array":
      return `[${row.count.toLocaleString("en-US")}]`
    case "string": {
      const s = row.value as string
      const cut = s.length > max ? `${s.slice(0, max)}…` : s
      return JSON.stringify(cut)
    }
    default:
      return String(row.value)
  }
}

/** "3 keys", "1 item": spoken description of a container's size. */
export function countLabel(row: Pick<TreeRow, "type" | "count">): string {
  const n = row.count.toLocaleString("en-US")
  if (row.type === "object") return `${n} ${row.count === 1 ? "key" : "keys"}`
  if (row.type === "array") return `${n} ${row.count === 1 ? "item" : "items"}`
  return ""
}
