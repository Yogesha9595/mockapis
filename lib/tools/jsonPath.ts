import { fail, ok, type ToolResult } from "./types"
import { parseJson } from "./json"

/**
 * JSONPath (RFC 9535) query evaluator, written without eval so it runs under
 * the site's Content Security Policy. Supports names, wildcards, indexes
 * (negative too), slices, unions, recursive descent (..) and filters with
 * comparisons, && || !, existence tests and the functions length(), count(),
 * value(), match() and search(). Parenthesised Goessner-style filters such as
 * [?(@.price < 10)] are accepted as well.
 */

type Json = null | boolean | number | string | Json[] | { [k: string]: Json }
type Node = { value: Json; path: (string | number)[] }

/* ---------------- AST ---------------- */

type Selector =
  | { kind: "name"; name: string }
  | { kind: "wild" }
  | { kind: "index"; index: number }
  | { kind: "slice"; start: number | null; end: number | null; step: number | null }
  | { kind: "filter"; expr: Expr }
type Segment = { descendant: boolean; selectors: Selector[] }
type Query = { root: "$" | "@"; segments: Segment[] }

type Expr =
  | { kind: "or" | "and"; items: Expr[] }
  | { kind: "not"; expr: Expr }
  | { kind: "cmp"; op: string; left: Expr; right: Expr }
  | { kind: "query"; query: Query }
  | { kind: "literal"; value: Json }
  | { kind: "func"; name: string; args: Expr[] }

class SyntaxErr extends Error {
  constructor(message: string, public pos: number) {
    super(message)
  }
}

/* ---------------- Parser ---------------- */

const NAME_FIRST = /[A-Za-z_\u0080-\uffff]/
const NAME_CHAR = /[A-Za-z0-9_\u0080-\uffff]/
const FUNCTIONS: Record<string, number> = { length: 1, count: 1, value: 1, match: 2, search: 2 }

class Parser {
  i = 0
  constructor(private s: string) {}

  ws() {
    while (this.i < this.s.length && " \t\n\r".includes(this.s[this.i])) this.i++
  }
  peek(n = 0) {
    return this.s[this.i + n]
  }
  eat(text: string) {
    if (this.s.startsWith(text, this.i)) {
      this.i += text.length
      return true
    }
    return false
  }
  expect(text: string, what: string) {
    if (!this.eat(text)) throw new SyntaxErr(`Expected ${what}`, this.i)
  }

  parseQuery(root: "$" | "@"): Query {
    const segments: Segment[] = []
    for (;;) {
      const save = this.i
      this.ws()
      if (this.eat("..")) {
        if (this.peek() === "[") segments.push({ descendant: true, selectors: this.bracket() })
        else if (this.eat("*")) segments.push({ descendant: true, selectors: [{ kind: "wild" }] })
        else segments.push({ descendant: true, selectors: [{ kind: "name", name: this.dotName() }] })
      } else if (this.peek() === "." ) {
        this.i++
        if (this.eat("*")) segments.push({ descendant: false, selectors: [{ kind: "wild" }] })
        else segments.push({ descendant: false, selectors: [{ kind: "name", name: this.dotName() }] })
      } else if (this.peek() === "[") {
        segments.push({ descendant: false, selectors: this.bracket() })
      } else {
        this.i = save
        return { root, segments }
      }
    }
  }

  dotName(): string {
    const start = this.i
    if (!NAME_FIRST.test(this.peek() ?? "")) {
      const c = this.peek()
      throw new SyntaxErr(c === undefined ? "Expected a key name after the dot" : `A key name can't start with "${c}" after a dot; write ['…'] instead`, this.i)
    }
    while (this.i < this.s.length && NAME_CHAR.test(this.s[this.i])) this.i++
    const c = this.peek()
    if (c === "-") {
      const key = /^[\w\u0080-￿-]+/.exec(this.s.slice(start))![0]
      throw new SyntaxErr(`Keys containing "-" need bracket notation: ['${key}']`, this.i)
    }
    return this.s.slice(start, this.i)
  }

  bracket(): Selector[] {
    this.expect("[", '"["')
    const selectors: Selector[] = []
    for (;;) {
      this.ws()
      selectors.push(this.selector())
      this.ws()
      if (this.eat("]")) return selectors
      if (!this.eat(",")) throw new SyntaxErr(this.i >= this.s.length ? 'Missing "]" to close the bracket' : 'Expected "," or "]" in the bracket', this.i)
    }
  }

  selector(): Selector {
    const c = this.peek()
    if (c === "'" || c === '"') return { kind: "name", name: this.string() }
    if (c === "*") {
      this.i++
      return { kind: "wild" }
    }
    if (c === "?") {
      this.i++
      this.ws()
      return { kind: "filter", expr: this.orExpr() }
    }
    if (c === ":" || c === "-" || /\d/.test(c ?? "")) {
      const start = this.optInt()
      this.ws()
      if (!this.eat(":")) {
        if (start === null) throw new SyntaxErr("Expected an index", this.i)
        return { kind: "index", index: start }
      }
      this.ws()
      const end = this.optInt()
      this.ws()
      let step: number | null = null
      if (this.eat(":")) {
        this.ws()
        step = this.optInt()
      }
      return { kind: "slice", start, end, step }
    }
    if (c !== undefined && NAME_FIRST.test(c)) {
      const start = this.i
      while (this.i < this.s.length && NAME_CHAR.test(this.s[this.i])) this.i++
      throw new SyntaxErr(`Key names in brackets must be quoted: ['${this.s.slice(start, this.i)}']`, start)
    }
    throw new SyntaxErr(c === undefined ? 'Missing "]" to close the bracket' : `Unexpected "${c}" in the bracket`, this.i)
  }

  optInt(): number | null {
    const m = /^-?\d+/.exec(this.s.slice(this.i))
    if (!m) return null
    if (/^-?0\d/.test(m[0]) || m[0] === "-0") throw new SyntaxErr(`"${m[0]}" is not a valid index; leading zeros and -0 aren't allowed`, this.i)
    this.i += m[0].length
    const n = Number(m[0])
    if (!Number.isSafeInteger(n)) throw new SyntaxErr(`The index ${m[0]} is too large`, this.i - m[0].length)
    return n
  }

  string(): string {
    const q = this.s[this.i]
    const start = this.i
    this.i++
    let out = ""
    while (this.i < this.s.length) {
      const c = this.s[this.i]
      if (c === q) {
        this.i++
        return out
      }
      if (c === "\\") {
        const n = this.s[this.i + 1]
        const simple: Record<string, string> = { b: "\b", f: "\f", n: "\n", r: "\r", t: "\t", "/": "/", "\\": "\\", "'": "'", '"': '"' }
        if (n === "u" && /^[0-9a-fA-F]{4}$/.test(this.s.slice(this.i + 2, this.i + 6))) {
          out += String.fromCharCode(parseInt(this.s.slice(this.i + 2, this.i + 6), 16))
          this.i += 6
        } else if (n !== undefined && n in simple) {
          out += simple[n]
          this.i += 2
        } else throw new SyntaxErr(`Invalid escape "\\${n ?? ""}" in a string`, this.i)
        continue
      }
      out += c
      this.i++
    }
    throw new SyntaxErr(`The string starting here is never closed with ${q}`, start)
  }

  orExpr(): Expr {
    const items = [this.andExpr()]
    for (;;) {
      this.ws()
      if (!this.eat("||")) break
      items.push(this.andExpr())
    }
    return items.length === 1 ? items[0] : { kind: "or", items }
  }

  andExpr(): Expr {
    const items = [this.unary()]
    for (;;) {
      this.ws()
      if (!this.eat("&&")) break
      items.push(this.unary())
    }
    return items.length === 1 ? items[0] : { kind: "and", items }
  }

  unary(): Expr {
    this.ws()
    if (this.peek() === "!" && this.peek(1) !== "=") {
      this.i++
      return { kind: "not", expr: this.unary() }
    }
    const leftAt = this.i
    const left = this.primary()
    this.ws()
    const op = ["==", "!=", "<=", ">=", "<", ">"].find((o) => this.s.startsWith(o, this.i))
    if (op) {
      this.i += op.length
      this.ws()
      const rightAt = this.i
      const right = this.primary()
      for (const [side, at] of [[left, leftAt], [right, rightAt]] as const) {
        if (side.kind === "query" && !isSingular(side.query)) throw new SyntaxErr("Only a single-value path such as @.price can be compared; wildcards, slices, filters and .. can return several", at)
      }
      return { kind: "cmp", op, left, right }
    }
    if (this.peek() === "=" && this.peek(1) !== "=") throw new SyntaxErr('Use "==" to compare, not "="', this.i)
    if (left.kind === "literal") throw new SyntaxErr("A literal on its own is not a test; compare it with a value, as in @.active == true", this.i)
    return left
  }

  /** A function argument: a value (literal, path, function) or a test such as @.a == 1 or !@.b */
  argument(): Expr {
    this.ws()
    const save = this.i
    if (this.peek() === "!" && this.peek(1) !== "=") return this.unary()
    const value = this.primary()
    this.ws()
    if (["==", "!=", "<", ">", "&&", "||"].some((o) => this.s.startsWith(o, this.i))) {
      this.i = save
      return this.orExpr()
    }
    return value
  }

  primary(): Expr {
    this.ws()
    const c = this.peek()
    if (c === "(") {
      this.i++
      const e = this.orExpr()
      this.ws()
      this.expect(")", 'a closing ")"')
      return e
    }
    if (c === "@" || c === "$") {
      this.i++
      return { kind: "query", query: this.parseQuery(c) }
    }
    if (c === "'" || c === '"') return { kind: "literal", value: this.string() }
    const num = /^-?(0|[1-9]\d*)(\.\d+)?([eE][-+]?\d+)?/.exec(this.s.slice(this.i))
    if (num) {
      this.i += num[0].length
      return { kind: "literal", value: Number(num[0]) }
    }
    for (const [word, value] of [["true", true], ["false", false], ["null", null]] as const) {
      if (this.s.startsWith(word, this.i) && !NAME_CHAR.test(this.s[this.i + word.length] ?? "")) {
        this.i += word.length
        return { kind: "literal", value }
      }
    }
    const fn = /^[a-z][a-z0-9_]*(?=\s*\()/.exec(this.s.slice(this.i))
    if (fn) {
      const name = fn[0]
      if (!(name in FUNCTIONS)) throw new SyntaxErr(`Unknown function ${name}(); the available ones are length, count, value, match and search`, this.i)
      this.i += name.length
      this.ws()
      this.expect("(", '"("')
      const args: Expr[] = []
      this.ws()
      if (!this.eat(")")) {
        for (;;) {
          args.push(this.argument())
          this.ws()
          if (this.eat(")")) break
          this.expect(",", '"," or ")" in the function call')
        }
      }
      if (args.length !== FUNCTIONS[name]) throw new SyntaxErr(`${name}() takes ${FUNCTIONS[name]} argument${FUNCTIONS[name] === 1 ? "" : "s"}`, this.i)
      return { kind: "func", name, args }
    }
    if (c !== undefined && /[A-Za-z_]/.test(c)) {
      const word = /^[A-Za-z_]\w*/.exec(this.s.slice(this.i))![0]
      throw new SyntaxErr(`"${word}" is not a value or path; paths inside a filter start with @ (the current item) or $ (the root), as in @.${word}`, this.i)
    }
    throw new SyntaxErr(c === undefined ? "The filter expression is incomplete" : `Unexpected "${c}" in the filter`, this.i)
  }
}

function isSingular(q: Query): boolean {
  return q.segments.every((s) => !s.descendant && s.selectors.length === 1 && (s.selectors[0].kind === "name" || s.selectors[0].kind === "index"))
}

/* ---------------- Evaluation ---------------- */

const isObj = (v: Json): v is { [k: string]: Json } => v !== null && typeof v === "object" && !Array.isArray(v)
const NOTHING = Symbol("nothing")
type Value = Json | typeof NOTHING

function select(node: Node, sel: Selector, root: Json, out: Node[]) {
  const v = node.value
  switch (sel.kind) {
    case "name":
      if (isObj(v) && Object.prototype.hasOwnProperty.call(v, sel.name)) out.push({ value: v[sel.name], path: [...node.path, sel.name] })
      return
    case "wild":
      if (Array.isArray(v)) v.forEach((x, i) => out.push({ value: x, path: [...node.path, i] }))
      else if (isObj(v)) for (const k of Object.keys(v)) out.push({ value: v[k], path: [...node.path, k] })
      return
    case "index":
      if (Array.isArray(v)) {
        const i = sel.index < 0 ? v.length + sel.index : sel.index
        if (i >= 0 && i < v.length) out.push({ value: v[i], path: [...node.path, i] })
      }
      return
    case "slice": {
      if (!Array.isArray(v)) return
      const len = v.length
      const step = sel.step ?? 1
      if (step === 0) return
      const norm = (n: number) => (n < 0 ? len + n : n)
      if (step > 0) {
        const lo = Math.min(Math.max(norm(sel.start ?? 0), 0), len)
        const hi = Math.min(Math.max(norm(sel.end ?? len), 0), len)
        for (let i = lo; i < hi; i += step) out.push({ value: v[i], path: [...node.path, i] })
      } else {
        const hi = Math.min(Math.max(norm(sel.start ?? len - 1), -1), len - 1)
        const lo = Math.min(Math.max(norm(sel.end ?? -len - 1), -1), len - 1)
        for (let i = hi; i > lo; i += step) out.push({ value: v[i], path: [...node.path, i] })
      }
      return
    }
    case "filter":
      if (Array.isArray(v)) v.forEach((x, i) => truthy(sel.expr, x, root) && out.push({ value: x, path: [...node.path, i] }))
      else if (isObj(v)) for (const k of Object.keys(v)) if (truthy(sel.expr, v[k], root)) out.push({ value: v[k], path: [...node.path, k] })
  }
}

function descendants(node: Node, out: Node[]) {
  // explicit stack, document order, so deep documents can't overflow the call stack
  const stack: Node[] = [node]
  while (stack.length) {
    const n = stack.pop()!
    out.push(n)
    const v = n.value
    const kids: Node[] = Array.isArray(v) ? v.map((x, i) => ({ value: x, path: [...n.path, i] })) : isObj(v) ? Object.keys(v).map((k) => ({ value: v[k], path: [...n.path, k] })) : []
    for (let i = kids.length - 1; i >= 0; i--) stack.push(kids[i])
  }
}

function run(q: Query, current: Json, root: Json): Node[] {
  let nodes: Node[] = [{ value: q.root === "$" ? root : current, path: [] }]
  for (const seg of q.segments) {
    const next: Node[] = []
    for (const n of nodes) {
      const targets: Node[] = []
      if (seg.descendant) descendants(n, targets)
      else targets.push(n)
      for (const t of targets) for (const sel of seg.selectors) select(t, sel, root, next)
    }
    nodes = next
  }
  return nodes
}

/** Value of a comparable: a literal, a singular query (or nothing), or a value-returning function. */
function valueOf(e: Expr, current: Json, root: Json): Value {
  if (e.kind === "literal") return e.value
  if (e.kind === "query") {
    const r = run(e.query, current, root)
    return r.length === 1 ? r[0].value : NOTHING
  }
  if (e.kind === "func") {
    if (e.name === "length") {
      const v = valueOf(e.args[0], current, root)
      if (typeof v === "string") return [...v].length
      if (Array.isArray(v)) return v.length
      if (v !== NOTHING && isObj(v)) return Object.keys(v).length
      return NOTHING
    }
    if (e.name === "count") return e.args[0].kind === "query" ? run(e.args[0].query, current, root).length : NOTHING
    if (e.name === "value") {
      if (e.args[0].kind !== "query") return valueOf(e.args[0], current, root)
      const r = run(e.args[0].query, current, root)
      return r.length === 1 ? r[0].value : NOTHING
    }
  }
  return truthy(e, current, root)
}

function equal(a: Value, b: Value): boolean {
  if (a === NOTHING || b === NOTHING) return a === b
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => equal(x, b[i]))
  if (isObj(a) && isObj(b)) {
    const ka = Object.keys(a)
    return ka.length === Object.keys(b).length && ka.every((k) => k in b && equal(a[k], b[k]))
  }
  return a === b
}

function compare(op: string, a: Value, b: Value): boolean {
  if (op === "==") return equal(a, b)
  if (op === "!=") return !equal(a, b)
  if (op === "<=" || op === ">=") return compare(op[0], a, b) || equal(a, b)
  const lt = (x: Value, y: Value) => (typeof x === "number" && typeof y === "number") || (typeof x === "string" && typeof y === "string") ? x < y : false
  return op === "<" ? lt(a, b) : lt(b, a)
}

const regexCache = new Map<string, RegExp | null>()
function regex(pattern: string, anchored: boolean): RegExp | null {
  const key = `${anchored ? "^" : ""}${pattern}`
  if (!regexCache.has(key)) {
    try {
      regexCache.set(key, new RegExp(anchored ? `^(?:${pattern})$` : pattern, "u"))
    } catch {
      regexCache.set(key, null)
    }
  }
  return regexCache.get(key)!
}

function truthy(e: Expr, current: Json, root: Json): boolean {
  switch (e.kind) {
    case "or":
      return e.items.some((x) => truthy(x, current, root))
    case "and":
      return e.items.every((x) => truthy(x, current, root))
    case "not":
      return !truthy(e.expr, current, root)
    case "cmp":
      return compare(e.op, valueOf(e.left, current, root), valueOf(e.right, current, root))
    case "query":
      return run(e.query, current, root).length > 0
    case "func": {
      if (e.name === "match" || e.name === "search") {
        const s = valueOf(e.args[0], current, root)
        const p = valueOf(e.args[1], current, root)
        if (typeof s !== "string" || typeof p !== "string") return false
        return regex(p, e.name === "match")?.test(s) ?? false
      }
      const v = valueOf(e, current, root)
      return v !== NOTHING && v !== false && v !== null
    }
    default:
      return e.value !== false && e.value !== null
  }
}

/* ---------------- Public API ---------------- */

/** Normalized path as RFC 9535 writes it: $['store']['book'][0] */
export function normalizedPath(path: (string | number)[]): string {
  return "$" + path.map((p) => (typeof p === "number" ? `[${p}]` : `['${p.replace(/\\/g, "\\\\").replace(/'/g, "\\'").replace(/[\u0000-\u001f]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, "0")}`)}']`)).join("")
}

export type JsonPathOutput = "values" | "paths" | "both"

export function parseJsonPath(query: string): { ok: true; query: Query } | { ok: false; error: string } {
  const text = query.trim()
  if (!text) return { ok: false, error: "Enter a JSONPath query, such as $.store.book[*].title." }
  if (text[0] !== "$") return { ok: false, error: `A JSONPath query starts with $ (the root), for example $${text[0] === "." || text[0] === "[" ? "" : "."}${text.slice(0, 30)}.` }
  const p = new Parser(text)
  try {
    p.i = 1
    const q = p.parseQuery("$")
    p.ws()
    if (p.i < text.length) throw new SyntaxErr(`Unexpected "${text[p.i]}"`, p.i)
    return { ok: true, query: q }
  } catch (e) {
    if (e instanceof SyntaxErr) return { ok: false, error: `Invalid JSONPath at character ${e.pos + 1}: ${e.message}.` }
    throw e
  }
}

export function jsonPathQuery(json: string, query: string, output: JsonPathOutput = "values"): ToolResult {
  if (!json.trim()) return fail("Paste the JSON you want to query first.")
  const q = parseJsonPath(query)
  if (!q.ok) return fail(q.error)
  const parsed = parseJson(json)
  if (!parsed.ok) return fail(parsed.error)
  const root = parsed.value as Json
  let nodes: Node[]
  try {
    nodes = run(q.query, root, root)
  } catch (e) {
    if (e instanceof RangeError) return fail("The document is nested too deeply to evaluate this filter.")
    throw e
  }
  const result =
    output === "paths" ? nodes.map((n) => normalizedPath(n.path)) : output === "both" ? nodes.map((n) => ({ path: normalizedPath(n.path), value: n.value })) : nodes.map((n) => n.value)
  // Matches nested inside other matches repeat their content, so $..* on a big or deep document can explode
  const tooLarge = fail(
    `The ${nodes.length.toLocaleString("en-US")} matches are too large to show, because matches nested inside other matches repeat their content. Narrow the query, or set Show to Paths.`,
  )
  let text: string
  try {
    text = JSON.stringify(result, null, 2)
  } catch (e) {
    if (e instanceof RangeError) return tooLarge
    throw e
  }
  if (text.length > MAX_OUTPUT) return tooLarge
  const note = nodes.length === 0 ? "No matches: the query is valid but selects nothing in this document." : `${nodes.length.toLocaleString("en-US")} ${nodes.length === 1 ? "match" : "matches"}.`
  return ok(text, note)
}

const MAX_OUTPUT = 20_000_000 // characters; far beyond any 5 MB input's normal result
