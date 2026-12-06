"use client"

import { useDeferredValue, useId, useMemo, useRef, useState } from "react"
import { Download, Eraser, FileUp, Sparkles } from "lucide-react"

import CodeEditor from "@/components/tools/CodeEditor"
import { ToolPanel, ToolToolbar } from "@/components/tools/ToolLayout"
import { StatsLine } from "@/components/tools/workbench/Panels"
import Button from "@/components/ui/Button"
import Alert from "@/components/ui/Alert"
import { getToolDefinition } from "@/lib/tools/engine"
import { buildPreviewDocument, describeHtml } from "@/lib/tools/htmlPreview"
import { trackToolUsed } from "@/lib/analytics"

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024
const EDITOR_HEIGHT = 420
const WIDTHS = [
  { value: "full", label: "Full width", px: null },
  { value: "tablet", label: "Tablet (768 px)", px: 768 },
  { value: "phone", label: "Phone (375 px)", px: 375 },
] as const

type Notice = { kind: "success" | "error" | "info"; message: string } | null

/**
 * HTML viewer: the preview follows the editor as you type. It is an iframe
 * with an empty sandbox (no scripts, forms, popups or access to this page)
 * and a Content Security Policy that blocks network requests unless remote
 * images are switched on. Nothing is uploaded.
 */
export default function HtmlPreviewWorkbench({ slug, trackUsage = false }: { slug: string; trackUsage?: boolean }) {
  const definition = getToolDefinition(slug)
  const inputId = useId()
  const remoteId = useId()
  const widthId = useId()
  const fileRef = useRef<HTMLInputElement>(null)

  const [input, setInput] = useState("")
  const [fileName, setFileName] = useState<string | null>(null)
  const [notice, setNotice] = useState<Notice>(null)
  const [remoteImages, setRemoteImages] = useState(false)
  const [width, setWidth] = useState<(typeof WIDTHS)[number]["value"]>("full")

  const deferred = useDeferredValue(input)
  const report = useMemo(() => (deferred.trim() ? describeHtml(deferred) : null), [deferred])
  const srcDoc = useMemo(() => (deferred.trim() ? buildPreviewDocument(deferred, remoteImages) : ""), [deferred, remoteImages])

  if (!definition) return null

  const track = (action: string) => {
    if (trackUsage) trackToolUsed(slug, action)
  }
  const edit = (text: string, name: string | null = null) => {
    setInput(text)
    setFileName(name)
    setNotice(null)
  }

  const readFile = (file: File) => {
    if (file.size > MAX_UPLOAD_BYTES) {
      setNotice({ kind: "error", message: `${file.name} is ${(file.size / 1024 / 1024).toFixed(1)} MB. The limit is 5 MB.` })
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      edit(String(reader.result ?? ""), file.name)
      track("upload")
    }
    reader.onerror = () => setNotice({ kind: "error", message: `Could not read ${file.name}.` })
    reader.readAsText(file)
  }

  const download = () => {
    if (!input) return
    track("download")
    const url = URL.createObjectURL(new Blob([input], { type: "text/html;charset=utf-8" }))
    const a = document.createElement("a")
    a.href = url
    a.download = fileName ?? "page.html"
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 0)
  }

  const status: Notice =
    notice && notice.kind === "error"
      ? notice
      : report && !report.ok
        ? { kind: "error", message: report.error }
        : report?.ok
          ? { kind: "success", message: report.output }
          : (notice ?? { kind: "info", message: "Paste HTML or upload an .html file; the preview updates as you type." })

  const frameWidth = WIDTHS.find((w) => w.value === width)?.px

  return (
    <div>
      <ToolToolbar label="Tool actions">
        <Button
          variant="ghost"
          icon={<Sparkles className="h-4 w-4" />}
          onClick={() => {
            edit(definition.sample)
            setNotice({ kind: "info", message: "Example loaded." })
          }}
        >
          Load example
        </Button>
        <Button variant="ghost" icon={<FileUp className="h-4 w-4" />} onClick={() => fileRef.current?.click()}>
          Upload file
        </Button>
        <input
          ref={fileRef}
          type="file"
          accept={definition.accept}
          onChange={(e) => {
            const file = e.target.files?.[0]
            e.target.value = ""
            if (file) readFile(file)
          }}
          className="hidden"
          tabIndex={-1}
          aria-hidden="true"
          data-testid="file-input"
        />
        <Button variant="ghost" icon={<Download className="h-4 w-4" />} onClick={download} disabled={!input}>
          Download .html
        </Button>
        <Button variant="ghost" icon={<Eraser className="h-4 w-4" />} onClick={() => edit("")} disabled={!input}>
          Clear
        </Button>
      </ToolToolbar>

      <div className="mb-4 flex flex-wrap items-center gap-x-6 gap-y-3 text-sm">
        <label htmlFor={widthId} className="flex items-center gap-2">
          <span className="text-muted">Width</span>
          <select
            id={widthId}
            value={width}
            onChange={(e) => setWidth(e.target.value as typeof width)}
            className="rounded-md border border-border bg-card px-2 py-1 text-foreground"
          >
            {WIDTHS.map((w) => (
              <option key={w.value} value={w.value}>
                {w.label}
              </option>
            ))}
          </select>
        </label>
        <label htmlFor={remoteId} className="flex items-center gap-2">
          <input id={remoteId} type="checkbox" checked={remoteImages} onChange={(e) => setRemoteImages(e.target.checked)} className="h-4 w-4" />
          <span>Load remote images</span>
        </label>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ToolPanel title={definition.inputLabel} htmlFor={inputId}>
          <CodeEditor
            id={inputId}
            value={input}
            onChange={(v) => edit(v, fileName)}
            language="html"
            ariaLabel={definition.inputLabel}
            placeholder={definition.inputPlaceholder}
            height={EDITOR_HEIGHT}
            theme="auto"
            bare
          />
          <StatsLine text={input} label="Input size" />
        </ToolPanel>

        <ToolPanel title={definition.outputLabel}>
          {/* White like a browser tab, whatever the site theme, because most HTML assumes a white page */}
          <div className="overflow-auto bg-white" style={{ height: EDITOR_HEIGHT }} data-testid="html-preview">
            {srcDoc ? (
              <iframe
                title="HTML preview"
                sandbox=""
                srcDoc={srcDoc}
                referrerPolicy="no-referrer"
                className="mx-auto block h-full border-0 bg-white"
                style={{ width: frameWidth ? `${frameWidth}px` : "100%", minWidth: frameWidth ? `${frameWidth}px` : undefined }}
              />
            ) : (
              <p className="flex h-full items-center justify-center p-4 text-sm text-gray-500">The rendered page appears here.</p>
            )}
          </div>
        </ToolPanel>
      </div>

      <div aria-live="polite" className="mt-4" data-testid="feedback">
        <Alert variant={status.kind}>
          <span className="whitespace-pre-line">{status.message}</span>
        </Alert>
      </div>
    </div>
  )
}
