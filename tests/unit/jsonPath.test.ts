import { test } from "node:test"
import assert from "node:assert/strict"
import { jsonPathQuery, normalizedPath, parseJsonPath } from "@/lib/tools/jsonPath"

/* The bookstore document from RFC 9535, section 1.5 */
const store = JSON.stringify({
  store: {
    book: [
      { category: "reference", author: "Nigel Rees", title: "Sayings of the Century", price: 8.95 },
      { category: "fiction", author: "Evelyn Waugh", title: "Sword of Honour", price: 12.99 },
      { category: "fiction", author: "Herman Melville", title: "Moby Dick", isbn: "0-553-21311-3", price: 8.99 },
      { category: "fiction", author: "J. R. R. Tolkien", title: "The Lord of the Rings", isbn: "0-395-19395-8", price: 22.99 },
    ],
    bicycle: { color: "red", price: 399 },
  },
})

const q = (query: string, doc = store, output: "values" | "paths" | "both" = "values") => {
  const r = jsonPathQuery(doc, query, output)
  assert.ok(r.ok, r.ok ? "" : r.error)
  return JSON.parse(r.output)
}
const titles = (query: string) => q(query)

test("jsonpath: RFC 9535 bookstore examples", () => {
  assert.deepEqual(q("$.store.book[*].author"), ["Nigel Rees", "Evelyn Waugh", "Herman Melville", "J. R. R. Tolkien"])
  assert.deepEqual(q("$..author"), ["Nigel Rees", "Evelyn Waugh", "Herman Melville", "J. R. R. Tolkien"])
  assert.equal(q("$.store.*").length, 2)
  assert.deepEqual(q("$.store..price"), [8.95, 12.99, 8.99, 22.99, 399])
  assert.equal(q("$..book[2]")[0].title, "Moby Dick")
  assert.equal(q("$..book[-1]")[0].title, "The Lord of the Rings")
  assert.deepEqual(q("$..book[0,1].title"), ["Sayings of the Century", "Sword of Honour"])
  assert.deepEqual(q("$..book[:2].title"), ["Sayings of the Century", "Sword of Honour"])
  assert.deepEqual(titles("$..book[?@.isbn].title"), ["Moby Dick", "The Lord of the Rings"])
  assert.deepEqual(titles("$..book[?@.price<10].title"), ["Sayings of the Century", "Moby Dick"])
  assert.equal(q("$..*").length, 27)
})

test("jsonpath: slices, unions, filters, functions and Goessner syntax", () => {
  assert.deepEqual(q("$.store.book[::-1].price"), [22.99, 8.99, 12.99, 8.95])
  assert.deepEqual(q("$.store.book[1:3].price"), [12.99, 8.99])
  assert.deepEqual(q("$.store.book[0:4:2].price"), [8.95, 8.99])
  assert.deepEqual(q("$.store.book[0:4:0]"), [])
  assert.deepEqual(titles("$..book[?(@.price < 10)].title"), ["Sayings of the Century", "Moby Dick"])
  assert.deepEqual(titles("$.store.book[?@.category=='fiction' && @.price < 20].title"), ["Sword of Honour", "Moby Dick"])
  assert.deepEqual(titles("$..book[?!@.isbn || @.price > 20].title"), ["Sayings of the Century", "Sword of Honour", "The Lord of the Rings"])
  assert.deepEqual(titles("$..book[?@.price > $.store.book[0].price].title"), ["Sword of Honour", "Moby Dick", "The Lord of the Rings"])
  assert.deepEqual(titles("$..book[?match(@.author, 'J.*')].title"), ["The Lord of the Rings"])
  assert.deepEqual(titles("$..book[?search(@.title, 'of')].title"), ["Sayings of the Century", "Sword of Honour", "The Lord of the Rings"])
  assert.deepEqual(titles("$..book[?length(@.title) > 15].title"), ["Sayings of the Century", "The Lord of the Rings"])
  assert.deepEqual(titles("$.store.book[?count(@.*) == 5].title"), ["Moby Dick", "The Lord of the Rings"])
  assert.deepEqual(titles("$.store.book[?value(@.price) == 8.99].title"), ["Moby Dick"])
  assert.deepEqual(q("$['store']['bicycle'].color"), ["red"])
  assert.deepEqual(q("$.store[?@.color]"), [{ color: "red", price: 399 }])
  // comparisons follow RFC 9535: no type coercion, missing values compare equal only to missing values
  assert.deepEqual(q('$[?@.a == "1"]', '[{"a":1},{"a":"1"}]'), [{ a: "1" }])
  assert.deepEqual(q("$[?@.a == @.b]", '[{"a":1},{"c":2},{"a":[1,{"x":2}],"b":[1,{"x":2}]}]'), [{ c: 2 }, { a: [1, { x: 2 }], b: [1, { x: 2 }] }])
  assert.deepEqual(q("$[?@ >= 'b']", '["a","b","c",2]'), ["b", "c"])
})

test("jsonpath: Unicode keys, paths output and normalized paths", () => {
  const doc = JSON.stringify({ "naïve 🚀": { "it's": [10, { "a-b": "Zoë" }] } })
  assert.deepEqual(q("$['naïve 🚀'][\"it's\"][1]['a-b']", doc), ["Zoë"])
  assert.deepEqual(q("$..['a-b']", doc, "paths"), ["$['naïve 🚀']['it\\'s'][1]['a-b']"])
  assert.deepEqual(q("$..[0]", doc, "both"), [{ path: "$['naïve 🚀']['it\\'s'][0]", value: 10 }])
  assert.equal(normalizedPath(["a\nb", 3]), "$['a\\u000ab'][3]")
  assert.deepEqual(jsonPathQuery(store, "$.nothing"), { ok: true, output: "[]", note: "No matches: the query is valid but selects nothing in this document." })
  assert.equal((jsonPathQuery(store, "$..price") as { note: string }).note, "5 matches.")
})

test("jsonpath: syntax errors name the position and the fix", () => {
  const err = (query: string) => {
    const r = parseJsonPath(query)
    assert.ok(!r.ok)
    return r.error
  }
  assert.equal(err(""), "Enter a JSONPath query, such as $.store.book[*].title.")
  assert.equal(err("store.book"), "A JSONPath query starts with $ (the root), for example $.store.book.")
  assert.equal(err(".a"), "A JSONPath query starts with $ (the root), for example $.a.")
  assert.equal(err("$.a["), 'Invalid JSONPath at character 5: Missing "]" to close the bracket.')
  assert.equal(err("$.a[b]"), "Invalid JSONPath at character 5: Key names in brackets must be quoted: ['b'].")
  assert.equal(err("$.my-key"), "Invalid JSONPath at character 5: Keys containing \"-\" need bracket notation: ['my-key'].")
  assert.equal(err("$[?@.a = 1]"), 'Invalid JSONPath at character 8: Use "==" to compare, not "=".')
  assert.equal(err("$[?a > 1]"), 'Invalid JSONPath at character 4: "a" is not a value or path; paths inside a filter start with @ (the current item) or $ (the root), as in @.a.')
  assert.equal(err("$[?@.* > 1]"), "Invalid JSONPath at character 4: Only a single-value path such as @.price can be compared; wildcards, slices, filters and .. can return several.")
  assert.equal(err("$[?nope(@)]"), "Invalid JSONPath at character 4: Unknown function nope(); the available ones are length, count, value, match and search.")
  assert.equal(err("$[?length(@, 1)]"), "Invalid JSONPath at character 16: length() takes 1 argument.")
  assert.equal(err("$[01]"), "Invalid JSONPath at character 3: \"01\" is not a valid index; leading zeros and -0 aren't allowed.")
  assert.equal(err("$['a"), "Invalid JSONPath at character 3: The string starting here is never closed with '.")
  assert.equal(err("$[?(@.a > 1]"), 'Invalid JSONPath at character 12: Expected a closing ")".')
  assert.equal(err("$[?true]"), "Invalid JSONPath at character 8: A literal on its own is not a test; compare it with a value, as in @.active == true.")
  assert.equal(err("$.a b"), 'Invalid JSONPath at character 5: Unexpected "b".')
})

test("jsonpath: input errors and deep documents", () => {
  assert.deepEqual(jsonPathQuery("", "$"), { ok: false, error: "Paste the JSON you want to query first." })
  assert.match((jsonPathQuery("{bad", "$") as { error: string }).error, /^Invalid JSON: /)
  // 3,000 levels deep: recursive descent uses an explicit stack, and paths stay small enough to show
  const deep = "[".repeat(3000) + "1" + "]".repeat(3000)
  assert.equal(q("$..*", deep, "paths").length, 3000)
  // but every match repeating its whole subtree is refused instead of crashing the tab
  assert.deepEqual(jsonPathQuery(deep, "$..*"), {
    ok: false,
    error: "The 3,000 matches are too large to show, because matches nested inside other matches repeat their content. Narrow the query, or set Show to Paths.",
  })
})
