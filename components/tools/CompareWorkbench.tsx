"use client"

import { useId, useMemo, useRef, useState } from "react"
import { ArrowLeftRight, Copy, Download, Eraser, FileUp, Sparkles } from "lucide-react"

import CodeEditor from "@/components/tools/CodeEditor"
import { ToolGrid, ToolPanel, ToolToolbar } from "@/components/tools/ToolLayout"
import { OptionsBar, StatsLine } from "@/components/tools/workbench/Panels"
import { useStored } from "@/components/tools/workbench/useStored"
import Button from "@/components/ui/Button"
import Alert from "@/components/ui/Alert"
import { getToolDefinition } from "@/lib/tools/engine"
import type { ToolResult } from "@/lib/tools/types"
import { trackToolUsed } from "@/lib/analytics"
import { parseOptions, serializeOptions } from "@/lib/workbench/options"
import { storageKeys } from "@/lib/workbench/storage"
import { downloadFileName } from "@/lib/workbench/text"

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024
const EDITOR_HEIGHT = 300

type Feedback = { kind: "error" | "success" | "info"; message: string } | null
type Side = "left" | "right"

/**
 * Working area of a compare tool (a definition with `second`): the original on
 * the left, the changed version on the right, the differences below.
 * Everything runs in the browser; nothing is stored except the options.
 */
export default function CompareWorkbench({ slug, trackUsage = false }: { slug: string; trackUsage?: boolean }) {
  const definition = getToolDefinition(slug)
  const leftId = useId()
  const rightId = useId()
  const fileRefs = { left: useRef<HTMLInputElement>(null), right: useRef<HTMLInputElement>(null) }
  const latestRun = useRef(0)

  const [left, setLeft] = useState("")
  const [right, setRight] = useState("")
  const [names, setNames] = useState<{ left: string | null; right: string | null }>({ left: null, right: null })
  const [output, setOutput] = useState("")
  const [feedback, setFeedback] = useState<Feedback>(null)

  const [rawOptions, setRawOptions] = useStored(storageKeys.options(slug))
  const options = useMemo(() => parseOptions(definition?.options, rawOptions), [definition, rawOptions])

  if (!definition?.second) return null
  const second = definition.second
  // Two-input tools that aren't comparisons (schema + data) name their own result and verb
  const noun = second.result?.noun ?? "differences"
  const verb = second.result?.verb ?? "compare"

  /* Analytics: tool slug + action name only — never the input or output */
  const track = (action: string) => {
    if (trackUsage) trackToolUsed(slug, action)
  }

  const edited = (side: Side, text: string) => {
    latestRun.current++
    if (side === "left") setLeft(text)
    else setRight(text)
  }

  const compare = async () => {
    track(definition.primary.label)
    const runId = ++latestRun.current
    const pending = definition.primary.run(left, options, right)
    const result: ToolResult = pending instanceof Promise ? await pending : pending
    if (runId !== latestRun.current) return
    if (result.ok) {
      setOutput(result.output)
      setFeedback(result.note ? { kind: "success", message: result.note } : null)
    } else {
      setOutput("")
      setFeedback({ kind: "error", message: result.error })
    }
  }

  const loadExample = () => {
    latestRun.current++
    setLeft(definition.sample)
    setRight(second.sample)
    setNames({ left: null, right: null })
    setOutput("")
    setFeedback({ kind: "info", message: `Example loaded. Press ${definition.primary.label} to see the ${noun}.` })
  }

  const swap = () => {
    latestRun.current++
    setLeft(right)
    setRight(left)
    setNames({ left: names.right, right: names.left })
    setOutput("")
    setFeedback({ kind: "info", message: "Sides swapped. Compare again to see the differences the other way round." })
  }

  const clearAll = () => {
    latestRun.current++
    setLeft("")
    setRight("")
    setNames({ left: null, right: null })
    setOutput("")
    setFeedback(null)
  }

  /* Files are read locally, never uploaded */
  const readFile = (side: Side, file: File) => {
    if (file.size > MAX_UPLOAD_BYTES) {
      setFeedback({ kind: "error", message: `${file.name} is ${(file.size / 1024 / 1024).toFixed(1)} MB. The limit is 5 MB.` })
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      edited(side, typeof reader.result === "string" ? reader.result : "")
      setNames((n) => ({ ...n, [side]: file.name }))
      setOutput("")
      setFeedback({ kind: "info", message: `Loaded ${file.name} on the ${side}.` })
    }
    reader.onerror = () => setFeedback({ kind: "error", message: `Could not read ${file.name}.` })
    reader.readAsText(file)
  }

  const copyOutput = async () => {
    track("copy")
    try {
      await navigator.clipboard.writeText(output)
      setFeedback({ kind: "success", message: `${noun[0].toUpperCase()}${noun.slice(1)} copied to clipboard.` })
    } catch {
      setFeedback({ kind: "error", message: `Your browser blocked clipboard access. Select the ${noun} and copy ${second.result ? "it" : "them"} manually.` })
    }
  }

  const downloadOutput = () => {
    track("download")
    const url = URL.createObjectURL(new Blob([output], { type: "text/plain;charset=utf-8" }))
    const a = document.createElement("a")
    a.href = url
    a.download = downloadFileName({ sourceName: names.left, slug, action: second.result ? "result" : "diff", extension: output.startsWith("--- ") ? "diff" : "txt" })
    a.click()
    URL.revokeObjectURL(url)
  }

  /* Ctrl/⌘+Enter compares, even inside the editors */
  const onKeyDownCapture = (e: React.KeyboardEvent) => {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
      e.preventDefault()
      e.stopPropagation()
      compare()
    }
  }

  const panel = (side: Side) => {
    const isLeft = side === "left"
    const id = isLeft ? leftId : rightId
    const label = isLeft ? definition.inputLabel : second.label
    return (
      <ToolPanel
        title={label}
        htmlFor={definition.inputLanguage === "plaintext" ? id : undefined}
        actions={
          <>
            <Button size="sm" variant="ghost" icon={<FileUp className="h-4 w-4" />} onClick={() => fileRefs[side].current?.click()}>
              <span className="sr-only sm:not-sr-only">Upload</span>
              <span className="sr-only"> {second.result ? label : isLeft ? "original" : "changed"} file</span>
            </Button>
            <input
              ref={fileRefs[side]}
              type="file"
              accept={definition.accept ?? ".txt,text/plain"}
              onChange={(e) => {
                const file = e.target.files?.[0]
                e.target.value = ""
                if (file) readFile(side, file)
              }}
              className="hidden"
              tabIndex={-1}
              aria-hidden="true"
              data-testid={`file-input-${side}`}
            />
          </>
        }
      >
        <CodeEditor
          id={id}
          value={isLeft ? left : right}
          onChange={(text) => edited(side, text)}
          language={isLeft ? definition.inputLanguage : (second.language ?? definition.inputLanguage)}
          ariaLabel={label}
          placeholder={isLeft ? definition.inputPlaceholder : second.placeholder}
          height={EDITOR_HEIGHT}
          theme="auto"
          bare
        />
        <StatsLine text={isLeft ? left : right} label={`${label} size`} />
      </ToolPanel>
    )
  }

  return (
    <div onKeyDownCapture={onKeyDownCapture}>
      <ToolToolbar label="Tool actions">
        <Button variant="primary" onClick={compare} aria-keyshortcuts="Control+Enter Meta+Enter">
          {definition.primary.label}
        </Button>
        <span className="mx-1 hidden h-6 w-px bg-border sm:block" aria-hidden="true" />
        <Button variant="ghost" icon={<Sparkles className="h-4 w-4" />} onClick={loadExample}>
          Load example
        </Button>
        {!second.result && (
          <Button variant="ghost" icon={<ArrowLeftRight className="h-4 w-4" />} onClick={swap} disabled={!left && !right}>
            Swap sides
          </Button>
        )}
        <Button variant="ghost" icon={<Eraser className="h-4 w-4" />} onClick={clearAll} disabled={!left && !right && !output && !feedback}>
          Clear
        </Button>
      </ToolToolbar>

      {definition.options && definition.options.length > 0 && (
        <OptionsBar options={definition.options} values={options} onChange={(id, value) => setRawOptions(serializeOptions({ ...options, [id]: value }))} />
      )}

      <p className="mb-3 hidden text-xs text-muted sm:block">
        Tip: press <kbd className="rounded border border-border bg-surface px-1 font-mono">Ctrl</kbd>+
        <kbd className="rounded border border-border bg-surface px-1 font-mono">Enter</kbd> to {verb}.
      </p>

      <div aria-live="polite" className={feedback ? "mb-4" : undefined} data-testid="feedback">
        {feedback && (
          <Alert variant={feedback.kind === "error" ? "error" : feedback.kind === "success" ? "success" : "info"}>
            <span className="whitespace-pre-line">{feedback.message}</span>
          </Alert>
        )}
      </div>

      <ToolGrid>
        {panel("left")}
        {panel("right")}
      </ToolGrid>

      <ToolPanel
        className="mt-4"
        title={definition.outputLabel}
        actions={
          <>
            <Button size="sm" variant="ghost" icon={<Copy className="h-4 w-4" />} onClick={copyOutput} disabled={!output}>
              <span className="sr-only sm:not-sr-only">Copy</span>
            </Button>
            <Button size="sm" variant="ghost" icon={<Download className="h-4 w-4" />} onClick={downloadOutput} disabled={!output}>
              <span className="sr-only sm:not-sr-only">Download</span>
            </Button>
          </>
        }
      >
        <DiffView text={output} placeholder={`Press ${definition.primary.label} to see the ${noun} here.`} />
      </ToolPanel>
    </div>
  )
}

/* ---------------- RESULT ---------------- */

const LINE_STYLE: Record<string, string> = {
  "+": "bg-success-bg text-foreground",
  "-": "bg-danger-bg text-foreground",
  "~": "bg-warning-bg text-foreground",
  "@": "bg-info-bg text-info",
  header: "font-semibold text-muted",
}
const MARK_STYLE: Record<string, string> = { "+": "bg-success-border", "-": "bg-danger-border" }

/** The part of `a` that differs from `b` once their common start and end are removed */
function changedSpan(a: string, b: string): [number, number] {
  let start = 0
  while (start < a.length && start < b.length && a[start] === b[start]) start++
  let end = 0
  while (end < a.length - start && end < b.length - start && a[a.length - 1 - end] === b[b.length - 1 - end]) end++
  return [start, a.length - end]
}

function DiffView({ text, placeholder }: { text: string; placeholder: string }) {
  const lines = useMemo(() => (text ? text.split("\n") : []), [text])
  const unified = lines[0]?.startsWith("--- ") && lines[1]?.startsWith("+++ ")

  // Pair each run of removed lines with the added lines after it, to mark the changed characters
  const marks = useMemo(() => {
    const m = new Map<number, [number, number]>()
    if (!unified) return m
    for (let i = 2; i < lines.length; ) {
      let d = i
      while (d < lines.length && lines[d][0] === "-") d++
      let p = d
      while (p < lines.length && lines[p][0] === "+") p++
      const removed = d - i
      const added = p - d
      if (removed > 0 && removed === added) {
        for (let k = 0; k < removed; k++) {
          const a = lines[i + k].slice(1)
          const b = lines[d + k].slice(1)
          m.set(i + k, changedSpan(a, b))
          m.set(d + k, changedSpan(b, a))
        }
      }
      i = Math.max(p, i + 1)
    }
    return m
  }, [lines, unified])

  if (!text) return <p className="min-h-40 p-3 font-mono text-sm text-muted">{placeholder}</p>
  return (
    <pre className="max-h-[32rem] min-h-40 overflow-auto p-0 font-mono text-sm leading-relaxed" tabIndex={0} data-testid="diff-view">
      <code className="block min-w-max py-2">
        {lines.map((line, i) => {
          const kind = unified && i < 2 ? "header" : line[0]
          const style = LINE_STYLE[kind] ?? "text-foreground"
          const span = marks.get(i)
          const body = line.slice(1)
          return (
            <span key={i} className={`block whitespace-pre px-3 ${style}`}>
              {span && span[1] > span[0] ? (
                <>
                  {line[0]}
                  {body.slice(0, span[0])}
                  <mark className={`rounded-sm text-foreground ${MARK_STYLE[line[0]]}`}>{body.slice(span[0], span[1])}</mark>
                  {body.slice(span[1])}
                </>
              ) : (
                line || " "
              )}
            </span>
          )
        })}
      </code>
    </pre>
  )
}
