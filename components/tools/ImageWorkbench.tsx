"use client"

import { useDeferredValue, useEffect, useId, useMemo, useRef, useState } from "react"
import { Copy, Download, Eraser, ImageUp, Sparkles } from "lucide-react"

import CodeEditor from "@/components/tools/CodeEditor"
import { ToolPanel, ToolToolbar } from "@/components/tools/ToolLayout"
import { StatsLine } from "@/components/tools/workbench/Panels"
import Button from "@/components/ui/Button"
import Alert from "@/components/ui/Alert"
import { getToolDefinition } from "@/lib/tools/engine"
import { decodeImage, describeImage, toDataUri } from "@/lib/tools/base64Image"
import { trackToolUsed } from "@/lib/analytics"

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024
const EDITOR_HEIGHT = 260

type Notice = { kind: "success" | "error" | "info"; message: string } | null

/**
 * Base64 ⇄ image: the preview updates as you type. Pasted Base64 or a data
 * URI is decoded to an image you can download; an uploaded image becomes a
 * data URI you can copy. Files are read in the browser, never uploaded.
 */
export default function ImageWorkbench({ slug, trackUsage = false }: { slug: string; trackUsage?: boolean }) {
  const definition = getToolDefinition(slug)
  const inputId = useId()
  const fileRef = useRef<HTMLInputElement>(null)

  const [input, setInput] = useState("")
  const [fileName, setFileName] = useState<string | null>(null)
  const [notice, setNotice] = useState<Notice>(null)

  const deferred = useDeferredValue(input)
  const decoded = useMemo(() => (deferred.trim() ? decodeImage(deferred) : null), [deferred])
  const image = decoded?.ok ? decoded.image : null

  // The preview is a blob: URL of the decoded bytes (allowed by the CSP's img-src), released when it changes
  const previewUrl = useMemo(() => (image ? URL.createObjectURL(new Blob([image.bytes as BlobPart], { type: image.format.mime })) : null), [image])
  useEffect(() => () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl)
  }, [previewUrl])
  // Keyed by URL, so a new image clears the "couldn't display" state by itself
  const [failedUrl, setFailedUrl] = useState<string | null>(null)
  const renderFailed = previewUrl !== null && failedUrl === previewUrl

  if (!definition) return null

  const track = (action: string) => {
    if (trackUsage) trackToolUsed(slug, action)
  }

  const edit = (text: string, name: string | null = null) => {
    setInput(text)
    setFileName(name)
    setNotice(null)
  }

  /* An uploaded image becomes a data URI in the input box */
  const readFile = (file: File) => {
    if (file.size > MAX_UPLOAD_BYTES) {
      setNotice({ kind: "error", message: `${file.name} is ${(file.size / 1024 / 1024).toFixed(1)} MB. The limit is 5 MB.` })
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      const bytes = new Uint8Array(reader.result as ArrayBuffer)
      const probe = decodeImage(toDataUri(bytes, file.type || "application/octet-stream"))
      if (!probe.ok) {
        setNotice({ kind: "error", message: `${file.name} isn't an image this tool can read. Upload a PNG, JPEG, GIF, WebP, BMP, ICO, AVIF or SVG file.` })
        return
      }
      edit(toDataUri(bytes, probe.image.format.mime), file.name)
      track("upload")
      setNotice({ kind: "success", message: `Converted ${file.name} to a data URI. Copy it, or copy just the Base64.` })
    }
    reader.onerror = () => setNotice({ kind: "error", message: `Could not read ${file.name}.` })
    reader.readAsArrayBuffer(file)
  }

  const base64Only = () => (image ? toDataUri(image.bytes, image.format.mime).split(",")[1] : "")
  const dataUri = () => (image ? toDataUri(image.bytes, image.format.mime) : "")

  const copy = async (what: "uri" | "base64") => {
    track(what === "uri" ? "copy-data-uri" : "copy-base64")
    try {
      await navigator.clipboard.writeText(what === "uri" ? dataUri() : base64Only())
      setNotice({ kind: "success", message: what === "uri" ? "Data URI copied to clipboard." : "Base64 copied to clipboard (without the data: prefix)." })
    } catch {
      setNotice({ kind: "error", message: "Your browser blocked clipboard access. Select the text in the input box and copy it manually." })
    }
  }

  const download = () => {
    if (!image || !previewUrl) return
    track("download")
    const a = document.createElement("a")
    a.href = previewUrl
    const base = fileName ? fileName.replace(/\.[^.]+$/, "") : "image"
    a.download = `${base}.${image.format.ext}`
    a.click()
  }

  const status: Notice =
    notice && notice.kind !== "info"
      ? notice
      : decoded && !decoded.ok
        ? { kind: "error", message: decoded.error }
        : image
          ? { kind: "success", message: describeImage(image) }
          : (notice ?? { kind: "info", message: "Paste Base64 or a data:image/… URI to preview it, or upload an image to get its Base64." })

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
        <Button variant="ghost" icon={<ImageUp className="h-4 w-4" />} onClick={() => fileRef.current?.click()}>
          Upload image
        </Button>
        <input
          ref={fileRef}
          type="file"
          accept={definition.accept ?? "image/*"}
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
        <Button variant="ghost" icon={<Eraser className="h-4 w-4" />} onClick={() => edit("")} disabled={!input}>
          Clear
        </Button>
      </ToolToolbar>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ToolPanel title={definition.inputLabel} htmlFor={inputId}>
          <CodeEditor
            id={inputId}
            value={input}
            onChange={(v) => edit(v, fileName)}
            language="plaintext"
            ariaLabel={definition.inputLabel}
            placeholder={definition.inputPlaceholder}
            height={EDITOR_HEIGHT}
            theme="auto"
            bare
          />
          <StatsLine text={input} label="Input size" />
        </ToolPanel>

        <ToolPanel
          title={definition.outputLabel}
          actions={
            <>
              {/* Short visible labels at every width: the two copy buttons share an icon */}
              <Button size="sm" variant="ghost" icon={<Download className="h-4 w-4" />} onClick={download} disabled={!image}>
                <span className="sr-only">Download </span>
                <span>.{image?.format.ext ?? "img"}</span>
              </Button>
              <Button size="sm" variant="ghost" icon={<Copy className="h-4 w-4" />} onClick={() => copy("uri")} disabled={!image}>
                <span className="sr-only">Copy data </span>
                <span>URI</span>
              </Button>
              <Button size="sm" variant="ghost" icon={<Copy className="h-4 w-4" />} onClick={() => copy("base64")} disabled={!image}>
                <span className="sr-only">Copy </span>
                <span>Base64</span>
              </Button>
            </>
          }
        >
          <div
            className="flex items-center justify-center overflow-auto p-4"
            style={{
              height: EDITOR_HEIGHT,
              // checkerboard, so transparent areas are visible
              backgroundImage: "repeating-conic-gradient(var(--color-surface) 0% 25%, var(--color-card) 0% 50%)",
              backgroundSize: "16px 16px",
            }}
            data-testid="image-preview"
          >
            {previewUrl && !renderFailed ? (
              // eslint-disable-next-line @next/next/no-img-element -- a local blob: preview, not an optimisable asset
              <img
                src={previewUrl}
                alt={`Decoded ${image?.format.name ?? ""} image${image?.width ? `, ${image.width} × ${image.height} pixels` : ""}`}
                className="max-h-full max-w-full object-contain"
                style={{ imageRendering: image && image.width !== null && image.width <= 64 ? "pixelated" : "auto", minWidth: image && image.width !== null && image.width <= 64 ? 128 : undefined }}
                onError={() => setFailedUrl(previewUrl)}
              />
            ) : (
              <p className="text-sm text-muted">
                {renderFailed ? "The data looks like an image, but your browser couldn't display it; the file may be truncated." : "The image preview appears here."}
              </p>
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
