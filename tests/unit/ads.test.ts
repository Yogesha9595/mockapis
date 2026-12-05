import { test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync, readdirSync } from "node:fs"
import { createElement as h } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { ADSENSE_CLIENT, ARTICLE_ADS, adPreviewEnabled, articleAdPositions } from "@/lib/ads"
import { extractHeadings } from "@/lib/blog/content"
import AdSlot from "@/components/ads/AdSlot"

const ids = (n: number) => Array.from({ length: n }, (_, i) => `s${i}`)

test("in-content ad positions follow the placement rules", () => {
  assert.deepEqual(articleAdPositions(ids(3)), [], "short guides get no in-content ads")
  assert.deepEqual(articleAdPositions(ids(4)), ["s1"], "never above the first section")
  assert.deepEqual(articleAdPositions(ids(6)), ["s1"], "second ad only in long guides")
  assert.deepEqual(articleAdPositions(ids(7)), ["s1", "s4"])
  assert.deepEqual(articleAdPositions(ids(13)), ["s1", "s8"])
  for (let n = 0; n <= 30; n++) {
    const pos = articleAdPositions(ids(n)).map((id) => Number(id.slice(1)))
    assert.ok(pos.length <= 2, `${n} sections: at most 2 in-content ads`)
    assert.ok(!pos.includes(0), `${n} sections: no ad before the first section`)
    if (pos.length === 2) assert.ok(pos[1] - pos[0] >= 3, `${n} sections: ads at least 3 sections apart`)
  }
})

test("every guide gets 1 or 2 in-content ads, before headings that exist", () => {
  for (const file of readdirSync("content/learn").filter((f) => f.endsWith(".mdx"))) {
    const body = readFileSync(`content/learn/${file}`, "utf-8").replace(/^---[\s\S]*?\n---/, "")
    const headings = extractHeadings(body).map((x) => x.id)
    const positions = articleAdPositions(headings)
    assert.ok(positions.length >= 1 && positions.length <= 2, `${file}: ${positions.length} in-content ads`)
    for (const id of positions) assert.ok(headings.includes(id), `${file}: ${id} is not a heading`)
  }
})

test("ad configuration is valid", () => {
  assert.match(ADSENSE_CLIENT, /^ca-pub-\d{10,20}$/)
  const adsTxt = readFileSync("public/ads.txt", "utf-8")
  assert.ok(adsTxt.includes(ADSENSE_CLIENT.replace("ca-", "")), "public/ads.txt must list the same publisher ID")
  for (const [name, p] of Object.entries(ARTICLE_ADS)) {
    assert.match(p.slot, /^(\d{6,20})?$/, `${name}: slot must be empty or the numeric data-ad-slot from AdSense`)
    assert.ok(p.minHeight >= 90, `${name}: reserve space to avoid layout shift`)
  }
})

test("preview mode only in development or with NEXT_PUBLIC_AD_PREVIEW=1", () => {
  assert.equal(adPreviewEnabled({ NODE_ENV: "production" }), false)
  assert.equal(adPreviewEnabled({ NODE_ENV: "development" }), true)
  assert.equal(adPreviewEnabled({ NODE_ENV: "production", NEXT_PUBLIC_AD_PREVIEW: "1" }), true)
})

test("AdSlot renders nothing without a slot ID, a placeholder in preview, and a labelled unit with one", () => {
  const empty = renderToStaticMarkup(h(AdSlot, { slot: "", format: "display", minHeight: 250, name: "x" }))
  assert.equal(empty, "")

  const preview = renderToStaticMarkup(h(AdSlot, { slot: "", format: "display", minHeight: 250, name: "articleEnd", preview: true }))
  assert.match(preview, /Advertisement/)
  assert.match(preview, /articleEnd/)
  assert.doesNotMatch(preview, /adsbygoogle/)

  const real = renderToStaticMarkup(h(AdSlot, { slot: "1234567890", format: "in-article", minHeight: 250, name: "x" }))
  assert.match(real, /class="adsbygoogle"/)
  assert.match(real, /data-ad-slot="1234567890"/)
  assert.match(real, /data-ad-layout="in-article"/)
  assert.match(real, new RegExp(`data-ad-client="${ADSENSE_CLIENT}"`))
  assert.match(real, /aria-label="Advertisement"/)
})
