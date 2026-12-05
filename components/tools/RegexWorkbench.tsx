"use client"

import { useEffect, useId, useMemo, useRef, useState } from "react"
import { Copy, Download, Eraser, FileUp, Sparkles } from "lucide-react"

import CodeEditor from "@/components/tools/CodeEditor"
import { ToolGrid, ToolPanel, ToolToolbar } from "@/components/tools/ToolLayout"
import { OptionsBar, StatsLine } from "@/components/tools/workbench/Panels"
import { useStored } from "@/components/tools/workbench/useStored"
import Button from "@/components/ui/Button"
import Alert from "@/components/ui/Alert"
import { getToolDefinition } from "@/lib/tools/engine"
import { REGEX_FLAGS, replaceNote, runRegex, splitLiteral, type RegexRequest, type RegexResponse } from "@/lib/tools/regex"
import { trackToolUsed } from "@/lib/analytics"
import { parseOptions, serializeOptions } from "@/lib/workbench/options"
import { storageKeys } from "@/lib/workbench/storage"

const TIME_LIMIT_MS = 2000
const DEBOUNCE_MS = 200
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024
const PREVIEW_CHARS = 200_000
const EDITOR_HEIGHT = 300

type Status = { kind: "idle" } | { kind: "running" } | { kind: "done"; response: RegexResponse } | { kind: "timeout" }

/**
 * Regex tester: results update as you type. The pattern runs in a Web Worker,
 * which is terminated when a run takes longer than TIME_LIMIT_MS, so a
 * catastrophically backtracking pattern cannot freeze the page.
 */
export default function RegexWorkbench({ slug, trackUsage = false }: { slug: string; trackUsage?: boolean }) {
  const definition = getToolDefinition(slug)
  const patternId = useId()
  const replaceId = useId()
  const textId = useId()
  const fileRef = useRef<HTMLInputElement>(null)
  const workerRef = useRef<Worker | null>(null)
  const runId = useRef(0)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const tracked = useRef(false)

  const [pattern, setPattern] = useState("")
  const [text, setText] = useState("")
  const [replacement, setReplacement] = useState("")
  const [status, setStatus] = useState<Status>({ kind: "idle" })
  const [notice, setNotice] = useState<{ kind: "success" | "error" | "info"; message: string } | null>(null)

  const [rawOptions, setRawOptions] = useStored(storageKeys.options(slug))
  const options = useMemo(() => parseOptions(definition?.options, rawOptions), [definition, rawOptions])
  const flags = REGEX_FLAGS.filter((f) => options[f] === true).join("")

  const track = (action: string) => {
    if (trackUsage) trackToolUsed(slug, action)
  }

  /* Run (debounced) whenever the pattern, flags, text or replacement change */
  useEffect(() => {
    if (!pattern || !text) {
      setStatus({ kind: "idle" })
      return
    }
    const id = ++runId.current
    const request: RegexRequest = { pattern, flags, text, replacement }
    const debounce = setTimeout(() => {
      setStatus({ kind: "running" })
      if (typeof Worker === "undefined") {
        setStatus({ kind: "done", response: runRegex(request) })
        return
      }
      if (!workerRef.current) {
        workerRef.current = new Worker(new URL("../../lib/tools/regex.worker.ts", import.meta.url))
      }
      const worker = workerRef.current
      worker.onmessage = (e: MessageEvent<{ id: number; response: RegexResponse }>) => {
        if (e.data.id !== runId.current) return
        clearTimeout(timer.current)
        setStatus({ kind: "done", response: e.data.response })
        if (!tracked.current && e.data.response.ok) {
          tracked.current = true
          track("test")
        }
      }
      clearTimeout(timer.current)
      timer.current = setTimeout(() => {
        // Still running: the pattern is backtracking. Stop it; a new worker is made next time.
        worker.terminate()
        workerRef.current = null
        if (id === runId.current) setStatus({ kind: "timeout" })
      }, TIME_LIMIT_MS)
      worker.postMessage({ id, request })
    }, DEBOUNCE_MS)
    return () => clearTimeout(debounce)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- track is stable enough; re-running on it would loop
  }, [pattern, flags, text, replacement])

  useEffect(
    () => () => {
      clearTimeout(timer.current)
      workerRef.current?.terminate()
    },
    [],
  )

  if (!definition?.second) return null
  const second = definition.second
  const response = status.kind === "done" ? status.response : null
  const literal = splitLiteral(pattern)

  const loadExample = () => {
    setPattern(definition.sample)
    setText(second.sample)
    setReplacement(definition.replacementSample ?? "")
    setNotice({ kind: "info", message: "Example loaded: dates are matched with named groups and rewritten as day.month.year." })
  }

  const clearAll = () => {
    setPattern("")
    setText("")
    setReplacement("")
    setNotice(null)
  }

  const readFile = (file: File) => {
    if (file.size > MAX_UPLOAD_BYTES) {
      setNotice({ kind: "error", message: `${file.name} is ${(file.size / 1024 / 1024).toFixed(1)} MB. The limit is 5 MB.` })
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      setText(typeof reader.result === "string" ? reader.result : "")
      setNotice({ kind: "info", message: `Loaded ${file.name} as the test text.` })
    }
    reader.onerror = () => setNotice({ kind: "error", message: `Could not read ${file.name}.` })
    reader.readAsText(file)
  }

  const copy = async (value: string, what: string) => {
    track("copy")
    try {
      await navigator.clipboard.writeText(value)
      setNotice({ kind: "success", message: `${what} copied to clipboard.` })
    } catch {
      setNotice({ kind: "error", message: "Your browser blocked clipboard access. Select the text and copy it manually." })
    }
  }

  const download = (value: string) => {
    track("download")
    const url = URL.createObjectURL(new Blob([value], { type: "text/plain;charset=utf-8" }))
    const a = document.createElement("a")
    a.href = url
    a.download = "regex-replaced.txt"
    a.click()
    URL.revokeObjectURL(url)
  }

  /* What the status line says */
  const message = (() => {
    if (status.kind === "timeout") {
      return {
        kind: "error" as const,
        text: `The pattern ran for more than ${TIME_LIMIT_MS / 1000} seconds and was stopped. This is usually catastrophic backtracking: a nested quantifier such as (a+)+ or (.*)* that tries exponentially many ways to match. Make the inner part more specific, for example [^,]* instead of .*.`,
      }
    }
    if (response && !response.ok) return { kind: "error" as const, text: response.error }
    if (response?.ok) return { kind: "success" as const, text: replacement ? replaceNote(response.note) : response.note }
    if (!pattern) return { kind: "info" as const, text: "Type a regular expression to start. Results update as you type." }
    if (!text) return { kind: "info" as const, text: "Add some test text to see the matches." }
    return null
  })()

  return (
    <div>
      <ToolToolbar label="Tool actions">
        <Button variant="ghost" icon={<Sparkles className="h-4 w-4" />} onClick={loadExample}>
          Load example
        </Button>
        <Button variant="ghost" icon={<FileUp className="h-4 w-4" />} onClick={() => fileRef.current?.click()}>
          Upload test text
        </Button>
        <input
          ref={fileRef}
          type="file"
          accept={definition.accept ?? ".txt,text/plain"}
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
        <Button variant="ghost" icon={<Eraser className="h-4 w-4" />} onClick={clearAll} disabled={!pattern && !text && !replacement}>
          Clear
        </Button>
      </ToolToolbar>

      <div className="mb-3 space-y-3 rounded-container border border-border bg-card p-3 shadow-card">
        <div>
          <label htmlFor={patternId} className="mb-1 block text-sm font-semibold text-foreground">
            {definition.inputLabel}
          </label>
          <div className="flex items-center rounded-control border border-input bg-card font-mono text-sm focus-within:ring-2 focus-within:ring-ring">
            <span className="select-none pl-3 text-muted" aria-hidden="true">/</span>
            <input
              id={patternId}
              value={pattern}
              onChange={(e) => setPattern(e.target.value)}
              placeholder={definition.inputPlaceholder}
              spellCheck={false}
              autoComplete="off"
              autoCapitalize="off"
              className="min-w-0 flex-1 bg-transparent px-1 py-2 text-foreground placeholder:text-muted focus:outline-none"
            />
            <span className="select-none pr-3 text-muted" aria-label={`flags ${response?.ok ? response.flags : literal.flags ?? flags}`}>
              /{response?.ok ? response.flags : literal.flags ?? flags}
            </span>
          </div>
        </div>
        {definition.options && <OptionsBar options={definition.options} values={options} onChange={(id, v) => setRawOptions(serializeOptions({ ...options, [id]: v }))} />}
        <div>
          <label htmlFor={replaceId} className="mb-1 block text-sm font-semibold text-foreground">
            Replace with <span className="font-normal text-muted">(optional: $1, $&lt;name&gt;, $&amp; for the whole match)</span>
          </label>
          <input
            id={replaceId}
            value={replacement}
            onChange={(e) => setReplacement(e.target.value)}
            placeholder="$<day>.$<month>.$<year>"
            spellCheck={false}
            autoComplete="off"
            className="w-full rounded-control border border-input bg-card px-3 py-2 font-mono text-sm text-foreground placeholder:text-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </div>
      </div>

      <div aria-live="polite" className="mb-4 min-h-12" data-testid="feedback">
        {notice && notice.kind !== "info" ? (
          <Alert variant={notice.kind}>{notice.message}</Alert>
        ) : message ? (
          <Alert variant={message.kind === "error" ? "error" : message.kind === "success" ? "success" : "info"}>
            <span className="whitespace-pre-line">{message.text}</span>
          </Alert>
        ) : status.kind === "running" ? (
          <p className="text-sm text-muted">Matching…</p>
        ) : null}
      </div>

      <ToolGrid>
        <ToolPanel title={second.label} htmlFor={textId}>
          <CodeEditor
            id={textId}
            value={text}
            onChange={(v) => {
              setText(v)
              setNotice(null)
            }}
            language="plaintext"
            ariaLabel={second.label}
            placeholder={second.placeholder}
            height={EDITOR_HEIGHT}
            theme="auto"
            bare
          />
          <StatsLine text={text} label="Test text size" />
        </ToolPanel>
        <ToolPanel title="Matches highlighted">
          <Highlighted text={text} spans={response?.ok ? response.spans : []} height={EDITOR_HEIGHT} />
        </ToolPanel>
      </ToolGrid>

      {response?.ok && replacement && response.replaced !== undefined && (
        <ToolPanel
          className="mt-4"
          title="Text after replacement"
          actions={
            <>
              <Button size="sm" variant="ghost" icon={<Copy className="h-4 w-4" />} onClick={() => copy(response.replaced ?? "", "Replaced text")}>
                <span className="sr-only sm:not-sr-only">Copy</span>
              </Button>
              <Button size="sm" variant="ghost" icon={<Download className="h-4 w-4" />} onClick={() => download(response.replaced ?? "")}>
                <span className="sr-only sm:not-sr-only">Download</span>
              </Button>
            </>
          }
        >
          <pre className="max-h-80 overflow-auto whitespace-pre-wrap break-words p-3 font-mono text-sm text-foreground" tabIndex={0} data-testid="replaced">
            {response.replaced}
          </pre>
        </ToolPanel>
      )}

      <ToolPanel
        className="mt-4"
        title={definition.outputLabel}
        actions={
          <Button size="sm" variant="ghost" icon={<Copy className="h-4 w-4" />} onClick={() => copy(response?.ok ? response.details : "", "Match details")} disabled={!response?.ok || !response.details}>
            <span className="sr-only sm:not-sr-only">Copy</span>
          </Button>
        }
      >
        <pre className="max-h-96 min-h-24 overflow-auto p-3 font-mono text-sm text-foreground" tabIndex={0} data-testid="details">
          {response?.ok ? response.details || "No matches." : <span className="text-muted">Each match, its position and its capture groups appear here.</span>}
        </pre>
      </ToolPanel>
    </div>
  )
}

/** The test text with every match marked; alternate colours keep adjacent matches apart */
function Highlighted({ text, spans, height }: { text: string; spans: [number, number][]; height: number }) {
  const shown = text.slice(0, PREVIEW_CHARS)
  const parts: React.ReactNode[] = []
  let pos = 0
  spans.forEach(([start, end], i) => {
    if (start >= shown.length) return
    if (start > pos) parts.push(shown.slice(pos, start))
    parts.push(
      start === end ? (
        <span key={i} className="inline-block h-4 w-0.5 translate-y-0.5 bg-warning" title={`empty match at ${start}`} />
      ) : (
        <mark key={i} className={`rounded-sm text-foreground ${i % 2 ? "bg-info-border" : "bg-success-border"}`}>
          {shown.slice(start, Math.min(end, shown.length))}
        </mark>
      ),
    )
    pos = Math.max(pos, Math.min(end, shown.length))
  })
  if (pos < shown.length) parts.push(shown.slice(pos))
  return (
    <div style={{ height }} className="overflow-auto">
      <pre className="whitespace-pre-wrap break-words p-3 font-mono text-sm leading-relaxed text-foreground" data-testid="highlighted">
        {text ? parts : <span className="text-muted">Matches are marked here as you type.</span>}
        {text.length > PREVIEW_CHARS && <span className="block pt-2 text-muted">Only the first 200,000 characters are shown.</span>}
      </pre>
    </div>
  )
}
