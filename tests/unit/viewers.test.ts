import { test } from "node:test"
import assert from "node:assert/strict"
import { getToolDefinition } from "@/lib/tools/engine"

const tree = (slug: string) => getToolDefinition(slug)!.tree!

test("xml viewer: the tree gets attributes, repeated elements and Unicode", async () => {
  const r = await tree("xml-viewer").parse('<feed v="2"><e>Grüße 👋</e><e><t a="1">x</t></e></feed>')
  assert.deepEqual(r, { ok: true, value: { feed: { "@v": "2", e: ["Grüße 👋", { t: { "@a": "1", "#text": "x" } }] } } })
  assert.deepEqual(await tree("xml-viewer").parse("<a><b></a>"), { ok: false, error: "Closing tag </a> does not match <b> opened on line 1 (line 1)." })
  assert.equal(tree("xml-viewer").label, "XML tree")
})

test("yaml viewer: the tree resolves anchors and merge keys and lists documents", async () => {
  const r = await tree("yaml-viewer").parse("base: &b\n  x: 1\nprod:\n  <<: *b\n  name: Zoë 🚀")
  assert.deepEqual(r, { ok: true, value: { base: { x: 1 }, prod: { x: 1, name: "Zoë 🚀" } } })
  assert.deepEqual(await tree("yaml-viewer").parse("a: 1\n---\nb: 2"), { ok: true, value: [{ a: 1 }, { b: 2 }] })
  const bad = await tree("yaml-viewer").parse("a: [1")
  assert.ok(!bad.ok && bad.error.startsWith("YAML error: "))
})

test("viewers open on the tree and their samples parse", async () => {
  for (const slug of ["xml-viewer", "yaml-viewer"]) {
    const def = getToolDefinition(slug)!
    assert.equal(def.treeView, true)
    assert.equal((await def.tree!.parse(def.sample)).ok, true, slug)
  }
})
