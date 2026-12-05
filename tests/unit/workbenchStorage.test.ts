import { test } from "node:test"
import assert from "node:assert/strict"

import { createStore, type StorageBackend } from "@/lib/workbench/storage"
import {
  addToHistory,
  HISTORY_LIMIT,
  historyEnabled,
  historyPreview,
  MAX_HISTORY_ENTRY_BYTES,
  parseHistory,
  serializeHistory,
} from "@/lib/workbench/history"

function memoryBackend(): StorageBackend & { data: Map<string, string> } {
  const data = new Map<string, string>()
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  }
}

const throwing: StorageBackend = {
  getItem: () => {
    throw new Error("SecurityError")
  },
  setItem: () => {
    throw new Error("QuotaExceededError")
  },
  removeItem: () => {
    throw new Error("SecurityError")
  },
}

/* ---------------- store ---------------- */

test("store: reads and writes through to storage and notifies subscribers", () => {
  const backend = memoryBackend()
  const store = createStore(() => backend)
  let calls = 0
  const unsubscribe = store.subscribe(() => calls++)
  assert.equal(store.get("k"), null)
  assert.equal(store.set("k", "v"), true)
  assert.equal(backend.data.get("k"), "v")
  assert.equal(store.get("k"), "v")
  store.remove("k")
  assert.equal(store.get("k"), null)
  assert.equal(backend.data.has("k"), false)
  assert.equal(calls, 2)
  unsubscribe()
  store.set("k", "w")
  assert.equal(calls, 2)
})

test("store: blocked or full storage never throws and keeps values in memory for this page", () => {
  for (const getBackend of [() => throwing, () => null, () => { throw new Error("no access") }]) {
    const store = createStore(getBackend)
    assert.equal(store.get("k"), null)
    assert.equal(store.set("k", "v"), false)
    assert.equal(store.get("k"), "v")
    assert.doesNotThrow(() => store.remove("k"))
    assert.equal(store.get("k"), null)
  }
})

/* ---------------- history ---------------- */

test("history: newest first, at most 10, duplicates move to the top", () => {
  let entries = parseHistory(null)
  for (let i = 0; i < 12; i++) {
    const r = addToHistory(entries, `input ${i}`, 1000 + i)
    assert.equal(r.saved, true)
    entries = r.entries
  }
  assert.equal(entries.length, HISTORY_LIMIT)
  assert.equal(entries[0].input, "input 11")
  assert.equal(entries.at(-1)?.input, "input 2")

  const again = addToHistory(entries, "input 5", 5000).entries
  assert.equal(again.length, HISTORY_LIMIT)
  assert.deepEqual(again[0], { input: "input 5", savedAt: 5000 })
  assert.equal(again.filter((e) => e.input === "input 5").length, 1)
})

test("history: empty input and inputs over 200 KB are not saved", () => {
  assert.deepEqual(addToHistory([], "   \n"), { saved: false, reason: "empty", entries: [] })
  const big = addToHistory([], "x".repeat(MAX_HISTORY_ENTRY_BYTES + 1))
  assert.equal(big.saved, false)
  // 70,000 emoji are 140,000 UTF-16 units but 280,000 UTF-8 bytes
  const emoji = addToHistory([], "🚀".repeat(70_000))
  assert.ok(!emoji.saved && emoji.reason === "too-large")
  assert.equal(addToHistory([], "x".repeat(MAX_HISTORY_ENTRY_BYTES)).saved, true)
})

test("history: Unicode survives storage round trip; corrupt data reads as empty", () => {
  const entries = addToHistory([], '{"emoji":"🚀","hi":"नमस्ते"}', 1).entries
  assert.deepEqual(parseHistory(serializeHistory(entries)), entries)
  for (const bad of ["not json", "{}", '[{"input":1}]', '"x"', "null"]) assert.deepEqual(parseHistory(bad), [])
  assert.equal(parseHistory(JSON.stringify(Array.from({ length: 30 }, (_, i) => ({ input: `${i}`, savedAt: i })))).length, HISTORY_LIMIT)
})

test("history: off by default only for tools that often hold credentials", () => {
  for (const slug of ["jwt-decoder", "base64-encoder", "base64-decoder"]) {
    assert.equal(historyEnabled(slug, null), false, slug)
    assert.equal(historyEnabled(slug, "1"), true, slug)
  }
  for (const slug of ["json-formatter", "uuid-generator", "url-decoder"]) {
    assert.equal(historyEnabled(slug, null), true, slug)
    assert.equal(historyEnabled(slug, "0"), false, slug)
  }
})

test("history: previews are one line and cut at a whole character", () => {
  assert.equal(historyPreview('{\n  "a": 1\n}'), '{ "a": 1 }')
  const p = historyPreview("🚀".repeat(100), 10)
  assert.equal(Array.from(p).length, 10)
  assert.ok(p.endsWith("…"))
})
