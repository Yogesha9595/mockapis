import { fail, ok, type ToolResult } from "./types"

/**
 * HTML viewer helpers. The preview is a sandboxed iframe (no scripts, forms,
 * popups or same-origin access) whose document starts with a Content
 * Security Policy, so by default it loads nothing from the network either.
 */

/** Policy placed in the previewed document; remote images only when asked for */
export function previewPolicy(allowRemoteImages: boolean): string {
  const remote = allowRemoteImages ? " https: http:" : ""
  return [
    "default-src 'none'",
    "script-src 'none'",
    "style-src 'unsafe-inline'",
    `img-src data: blob:${remote}`,
    "font-src data:",
    "media-src data: blob:",
    "form-action 'none'",
  ].join("; ")
}

/**
 * The document shown in the iframe: the user's HTML with the policy (and a
 * base target, so links can't navigate the frame) inserted right after any
 * doctype, which keeps the page in standards mode. The HTML parser moves both
 * elements into <head>.
 */
export function buildPreviewDocument(html: string, allowRemoteImages = false): string {
  const head = `<meta http-equiv="Content-Security-Policy" content="${previewPolicy(allowRemoteImages)}"><base target="_blank">`
  const doctype = /^\s*<!doctype[^>]*>/i.exec(html)
  return doctype ? doctype[0] + head + html.slice(doctype[0].length) : head + html
}

const count = (html: string, re: RegExp) => html.match(re)?.length ?? 0
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

/** A short report on the HTML: title, structure, and what the preview leaves out */
export function describeHtml(input: string): ToolResult {
  if (!input.trim()) return fail("Paste some HTML, or upload an .html file, to preview it.")
  const trimmed = input.trim()
  if (/^[[{]/.test(trimmed)) {
    let isJson = false
    try {
      JSON.parse(trimmed)
      isJson = true
    } catch {
      // not JSON: render it as HTML
    }
    if (isJson) return fail("This looks like JSON, not HTML. Use the JSON Formatter to view it, or paste HTML markup here.")
  }
  // Ignore comments and the contents of <script> and <style> when counting elements
  const markup = input.replace(/<!--[\s\S]*?-->/g, "").replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, (m, tag: string) => `<${tag}></${tag}>`)
  const elements = count(markup, /<[a-zA-Z][\w:-]*(?=[\s/>])/g)
  if (!elements) return fail("The input contains no HTML tags, so it would show as plain text. Paste HTML markup, such as <p>Hello</p>.")

  const title = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(markup)?.[1].replace(/\s+/g, " ").trim()
  const images = [...markup.matchAll(/<img\b[^>]*>/gi)].map((m) => /\ssrc\s*=\s*["']?([^"'\s>]+)/i.exec(m[0])?.[1] ?? "")
  const remoteImages = images.filter((src) => /^(https?:)?\/\//i.test(src)).length
  const scripts = count(markup, /<script\b/gi)
  const handlers = count(markup, /\son[a-z]+\s*=/gi)
  const styles = count(markup, /<style\b/gi)
  const stylesheets = count(markup, /<link\b[^>]*rel\s*=\s*["']?stylesheet/gi)
  const forms = count(markup, /<form\b/gi)
  const iframes = count(markup, /<iframe\b/gi)

  const lines = [
    `Title: ${title || "(none)"}`,
    `Elements: ${elements} (${plural(count(markup, /<h[1-6]\b/gi), "heading")}, ${plural(count(markup, /<a\b/gi), "link")}, ${plural(images.length, "image")}, ${plural(count(markup, /<table\b/gi), "table")})`,
    `Styles: ${plural(styles, "<style> block")}, ${plural(stylesheets, "linked stylesheet")}${stylesheets ? " (not loaded)" : ""}`,
  ]
  if (remoteImages) lines.push(`Remote images: ${remoteImages} (shown only when remote images are allowed)`)
  if (scripts || handlers) lines.push(`Scripts: ${plural(scripts, "<script> element")}, ${plural(handlers, "event handler")} (not run in the preview)`)
  if (forms) lines.push(`Forms: ${forms} (displayed, but can't be submitted)`)
  if (iframes) lines.push(`Embedded frames: ${iframes} (not loaded)`)
  return ok(lines.join("\n"), title ? `Previewing "${title}".` : "Previewing the HTML.")
}
