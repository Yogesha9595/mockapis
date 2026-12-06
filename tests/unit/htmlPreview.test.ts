import { test } from "node:test"
import assert from "node:assert/strict"
import { buildPreviewDocument, describeHtml, previewPolicy } from "@/lib/tools/htmlPreview"
import { formatCode } from "@/lib/tools/codeFormat"

test("html viewer: the preview policy blocks scripts and the network unless remote images are allowed", () => {
  const strict = previewPolicy(false)
  assert.match(strict, /default-src 'none'/)
  assert.match(strict, /script-src 'none'/)
  assert.match(strict, /img-src data: blob:;/)
  assert.doesNotMatch(strict, /https:/)
  assert.match(previewPolicy(true), /img-src data: blob: https: http:;/)
})

test("html viewer: the policy goes after the doctype, so standards mode is kept", () => {
  const doc = buildPreviewDocument('<!DOCTYPE html>\n<html lang="de"><body>Grüße 👋</body></html>')
  assert.ok(doc.startsWith('<!DOCTYPE html><meta http-equiv="Content-Security-Policy" content="default-src \'none\';'))
  assert.ok(doc.endsWith('<base target="_blank">\n<html lang="de"><body>Grüße 👋</body></html>'))
  assert.ok(buildPreviewDocument("<p>Hi</p>").startsWith('<meta http-equiv="Content-Security-Policy"'))
  assert.match(buildPreviewDocument("<p>Hi</p>", true), /img-src data: blob: https: http:/)
})

test("html viewer: the summary counts elements and lists what the sandbox skips", () => {
  const html = `<!doctype html><title> Café   menu ☕ </title><style>p{color:red}</style>
<!-- <img src="x.png"> commented out -->
<h1>Menu</h1><a href="/">Home</a><img src="https://cdn.example.com/a.png"><img src="data:image/png;base64,iVBOR">
<script>document.write("<b>not counted</b>")</script><button onclick="go()">Go</button>
<link rel="stylesheet" href="https://x.test/s.css"><form><input></form><iframe src="https://x.test"></iframe>`
  assert.deepEqual(describeHtml(html), {
    ok: true,
    output: [
      "Title: Café menu ☕",
      "Elements: 12 (1 heading, 1 link, 2 images, 0 tables)",
      "Styles: 1 <style> block, 1 linked stylesheet (not loaded)",
      "Remote images: 1 (shown only when remote images are allowed)",
      "Scripts: 1 <script> element, 1 event handler (not run in the preview)",
      "Forms: 1 (displayed, but can't be submitted)",
      "Embedded frames: 1 (not loaded)",
    ].join("\n"),
    note: 'Previewing "Café menu ☕".',
  })
  assert.deepEqual(describeHtml("<p>Hello</p>"), {
    ok: true,
    output: "Title: (none)\nElements: 1 (0 headings, 0 links, 0 images, 0 tables)\nStyles: 0 <style> blocks, 0 linked stylesheets",
    note: "Previewing the HTML.",
  })
})

test("html viewer: errors for empty input, JSON and plain text", () => {
  assert.deepEqual(describeHtml("  "), { ok: false, error: "Paste some HTML, or upload an .html file, to preview it." })
  assert.equal((describeHtml('{"html": "<p>Hi</p>"}') as { error: string }).error, "This looks like JSON, not HTML. Use the JSON Formatter to view it, or paste HTML markup here.")
  assert.ok(describeHtml("{{#if x}}<p>template</p>{{/if}}").ok, "text that starts with { but isn't JSON is still HTML")
  assert.equal((describeHtml("just text 🚀 < 5") as { error: string }).error, "The input contains no HTML tags, so it would show as plain text. Paste HTML markup, such as <p>Hello</p>.")
})

test("template formatters: Vue, Angular, LWC, MDX, Flow and Handlebars", async () => {
  assert.deepEqual(await formatCode("<template><p>{{msg}} 👋</p></template>", "vue"), { ok: true, output: "<template>\n  <p>{{ msg }} 👋</p>\n</template>" })
  assert.deepEqual(await formatCode('<p *ngIf="a&&b">{{x|date}}</p>', "angular"), { ok: true, output: '<p *ngIf="a && b">{{ x | date }}</p>' })
  // LWC keeps {bindings} unquoted where the HTML parser would quote them
  assert.deepEqual(await formatCode("<template><c-card title={t}></c-card></template>", "lwc", { whitespace: "ignore" }), { ok: true, output: "<template><c-card title={t}></c-card></template>" })
  assert.deepEqual(await formatCode("<template><c-card title={t}></c-card></template>", "html"), { ok: true, output: '<template><c-card title="{t}"></c-card></template>' })
  assert.deepEqual(await formatCode("import {A} from './a'\n\n# Hi\n\n<A x={[1,2]}/>", "mdx"), { ok: true, output: 'import { A } from "./a";\n\n# Hi\n\n<A x={[1, 2]} />' })
  assert.deepEqual(await formatCode("type T={|a:?string|}", "flow", { singleQuote: true, semicolons: false }), { ok: true, output: "type T = {| a: ?string |}" })
  assert.deepEqual(await formatCode("{{#if a}}\n<b>Grüße</b>\n{{/if}}", "handlebars"), { ok: true, output: "{{#if a}}\n  <b>Grüße</b>\n{{/if}}" })
  for (const lang of ["vue", "angular", "lwc", "mdx", "flow", "handlebars"] as const) {
    const r = await formatCode(" \n", lang)
    assert.ok(!r.ok && /^Enter /.test(r.error), lang)
  }
  assert.equal((await formatCode("type A = {| a: number", "flow")).ok, false)
  assert.equal((await formatCode("{{> partial}}", "handlebars")).ok, false)
})
