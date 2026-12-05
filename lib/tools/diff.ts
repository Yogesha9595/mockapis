import { fail, ok, type ToolResult } from "./types"

/**
 * Line diff (Myers' O((N+M)·D) algorithm) and a text compare tool that writes
 * the result as a unified diff, the format of git diff and patch.
 */

export type DiffOp = { type: "equal" | "delete" | "insert"; a: number; b: number } // a, b: line indexes

/** Above this many differing lines the texts are treated as completely rewritten */
const MAX_EDIT_DISTANCE = 4000

/**
 * Myers diff over two lists of keys. Returns one op per line: "equal" (in both),
 * "delete" (only in a) or "insert" (only in b), in output order.
 */
export function diffKeys(a: readonly string[], b: readonly string[]): { ops: DiffOp[]; exact: boolean } {
  // Common prefix and suffix need no search, and they are most of a typical file
  let start = 0
  while (start < a.length && start < b.length && a[start] === b[start]) start++
  let endA = a.length
  let endB = b.length
  while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) {
    endA--
    endB--
  }

  const ops: DiffOp[] = []
  for (let i = 0; i < start; i++) ops.push({ type: "equal", a: i, b: i })
  const middle = myers(a, b, start, endA, start, endB)
  const exact = middle !== null
  if (middle) ops.push(...middle)
  else {
    for (let i = start; i < endA; i++) ops.push({ type: "delete", a: i, b: start })
    for (let j = start; j < endB; j++) ops.push({ type: "insert", a: endA, b: j })
  }
  for (let i = endA, j = endB; i < a.length; i++, j++) ops.push({ type: "equal", a: i, b: j })
  return { ops, exact }
}

function myers(a: readonly string[], b: readonly string[], a0: number, a1: number, b0: number, b1: number): DiffOp[] | null {
  const n = a1 - a0
  const m = b1 - b0
  if (n === 0 && m === 0) return []
  const max = Math.min(n + m, MAX_EDIT_DISTANCE)
  const offset = max + 1
  const v = new Int32Array(2 * max + 3)
  const trace: Int32Array[] = []
  let found = -1
  for (let d = 0; d <= max && found < 0; d++) {
    trace.push(v.slice())
    for (let k = -d; k <= d; k += 2) {
      let x = k === -d || (k !== d && v[offset + k - 1] < v[offset + k + 1]) ? v[offset + k + 1] : v[offset + k - 1] + 1
      let y = x - k
      while (x < n && y < m && a[a0 + x] === b[b0 + y]) {
        x++
        y++
      }
      v[offset + k] = x
      if (x >= n && y >= m) {
        found = d
        break
      }
    }
  }
  if (found < 0) return null

  // Walk back through the saved frontiers to recover the path
  const ops: DiffOp[] = []
  let x = n
  let y = m
  for (let d = found; d > 0; d--) {
    const vd = trace[d]
    const k = x - y
    const prevK = k === -d || (k !== d && vd[offset + k - 1] < vd[offset + k + 1]) ? k + 1 : k - 1
    const prevX = vd[offset + prevK]
    const prevY = prevX - prevK
    while (x > prevX && y > prevY) {
      x--
      y--
      ops.push({ type: "equal", a: a0 + x, b: b0 + y })
    }
    if (x === prevX) ops.push({ type: "insert", a: a0 + x, b: b0 + prevY })
    else ops.push({ type: "delete", a: a0 + prevX, b: b0 + y })
    x = prevX
    y = prevY
  }
  while (x > 0 && y > 0) {
    x--
    y--
    ops.push({ type: "equal", a: a0 + x, b: b0 + y })
  }
  return ops.reverse()
}

/* ---------------- TEXT COMPARE ---------------- */

export type TextDiffOptions = {
  ignoreWhitespace?: boolean
  ignoreCase?: boolean
  /** Unchanged lines shown around each change; "all" shows the whole text */
  context?: number | "all"
}

const splitLines = (s: string) => {
  const text = s.replace(/\r\n?/g, "\n")
  const lines = text.split("\n")
  const finalBreak = text.endsWith("\n")
  if (finalBreak) lines.pop()
  return { lines, finalBreak }
}

const range = (start: number, count: number) => (count === 1 ? `${start}` : `${count === 0 ? start - 1 : start},${count}`)

export function compareText(original: string, changed: string | undefined, options: TextDiffOptions = {}): ToolResult {
  if (!original) return fail("Paste the original text in the left box first.")
  if (changed === undefined || changed === "") return fail("Paste the changed text in the right box to compare it with the original.")
  const context = options.context ?? 3
  const A = splitLines(original)
  const B = splitLines(changed)
  const key = (line: string) => {
    // like git diff -w: spaces and tabs anywhere in the line don't count
    let k = options.ignoreWhitespace ? line.replace(/\s+/g, "") : line
    if (options.ignoreCase) k = k.toLowerCase()
    return k
  }
  const { ops, exact } = diffKeys(A.lines.map(key), B.lines.map(key))
  const added = ops.filter((o) => o.type === "insert").length
  const removed = ops.filter((o) => o.type === "delete").length

  if (added === 0 && removed === 0) {
    const ignored = [options.ignoreWhitespace && "whitespace", options.ignoreCase && "letter case"].filter(Boolean).join(" and ")
    const same = original.replace(/\r\n?/g, "\n") === changed.replace(/\r\n?/g, "\n")
    if (A.finalBreak !== B.finalBreak && (same || !ignored)) {
      return ok(`The lines are identical; only the ${A.finalBreak ? "original" : "changed"} text ends with a line break.`)
    }
    return ok(same || !ignored ? "No differences: the two texts are identical." : `No differences apart from ${ignored}.`)
  }

  // Group the changes into hunks with `context` unchanged lines around them
  const show = new Array<boolean>(ops.length).fill(context === "all")
  if (context !== "all") {
    ops.forEach((o, i) => {
      if (o.type === "equal") return
      for (let j = Math.max(0, i - context); j <= Math.min(ops.length - 1, i + context); j++) show[j] = true
    })
  }
  const out = ["--- Original", "+++ Changed"]
  let hunks = 0
  for (let i = 0; i < ops.length; ) {
    if (!show[i]) {
      i++
      continue
    }
    let j = i
    while (j < ops.length && show[j]) j++
    const part = ops.slice(i, j)
    const aStart = part[0].a + 1
    const bStart = part[0].b + 1
    const aCount = part.filter((o) => o.type !== "insert").length
    const bCount = part.filter((o) => o.type !== "delete").length
    out.push(`@@ -${range(aStart, aCount)} +${range(bStart, bCount)} @@`)
    for (const o of part) {
      if (o.type === "equal") out.push(` ${B.lines[o.b]}`)
      else if (o.type === "delete") out.push(`-${A.lines[o.a]}`)
      else out.push(`+${B.lines[o.b]}`)
    }
    hunks++
    i = j
  }
  const plural = (n: number, w: string) => `${n.toLocaleString("en-US")} ${w}${n === 1 ? "" : "s"}`
  const counts = [added && `${plural(added, "line")} added`, removed && `${plural(removed, "line")} removed`].filter(Boolean).join(" and ")
  const notes = [`${counts}, in ${plural(hunks, "block")}.`]
  if (!exact) notes.push("The texts differ in too many places for a line-by-line match, so the changed part is shown as removed and re-added.")
  if (A.finalBreak !== B.finalBreak) notes.push(`Only the ${A.finalBreak ? "original" : "changed"} text ends with a line break.`)
  return ok(out.join("\n"), notes.join(" "))
}
