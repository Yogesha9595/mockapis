"use client"

import { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from "react"
import type { OnMount } from "@monaco-editor/react"
import dynamic from "next/dynamic"
import { Copy, Download, Eraser, FileUp, Globe, History, Link2, Sparkles, Upload } from "lucide-react"

import CodeEditor from "@/components/tools/CodeEditor"
import { ToolGrid, ToolPanel, ToolToolbar } from "@/components/tools/ToolLayout"
import { HistoryPanel, OptionsBar, SharePanel, StatsLine, UrlPanel } from "@/components/tools/workbench/Panels"
import JsonVerdict, { errorDetail, type Verdict } from "@/components/tools/workbench/JsonVerdict"
import { useStored } from "@/components/tools/workbench/useStored"
import Button from "@/components/ui/Button"
import Alert from "@/components/ui/Alert"
import { getToolDefinition, type EditorLanguage, type ToolAction } from "@/lib/tools/engine"
import type { ToolResult } from "@/lib/tools/types"
import { jsonErrorLocation, type JsonErrorLocation } from "@/lib/tools/json"
import { trackToolUsed } from "@/lib/analytics"
import { addToHistory, historyEnabled, parseHistory, serializeHistory, type HistoryEntry } from "@/lib/workbench/history"
import { parseOptions, serializeOptions } from "@/lib/workbench/options"
import { isShareHash, readShareHash } from "@/lib/workbench/share"
import { storageKeys } from "@/lib/workbench/storage"
import { downloadFileName } from "@/lib/workbench/text"

/* The tree is only needed when its tab is opened */
const JsonTreeView = dynamic(() => import("@/components/tools/workbench/JsonTreeView"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full items-center justify-center p-4 text-sm text-muted" role="status">
      Loading tree…
    </div>
  ),
})

const FILE_EXTENSION: Record<EditorLanguage, string> = {
  json: "json",
  plaintext: "txt",
  html: "html",
  css: "css",
  xml: "xml",
  yaml: "yaml",
  javascript: "js",
  typescript: "ts",
  scss: "scss",
  less: "less",
  markdown: "md",
  graphql: "graphql",
  go: "go",
  java: "java",
  php: "php",
  sql: "sql",
  csharp: "cs",
  python: "py",
  kotlin: "kt",
  swift: "swift",
  rust: "rs",
  dart: "dart",
  json5: "json5",
  handlebars: "hbs",
}

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024
const EDITOR_HEIGHT = 380
const DEFAULT_ACCEPT = ".txt,text/plain"

/** "editor" layout: shorter editors when the panels are stacked, so the result stays close */
const STACKED_HEIGHT = 280
const STACKED_QUERY = "(max-width: 1023px)"
/** Larger inputs show a "Working" message before the (synchronous) run */
const LARGE_INPUT = 500_000

type Feedback = { kind: "error" | "success" | "info"; message: string; location?: JsonErrorLocation | null } | null
type OpenPanel = "url" | "share" | "history" | null

function subscribeStacked(onChange: () => void) {
  const query = window.matchMedia(STACKED_QUERY)
  query.addEventListener("change", onChange)
  return () => query.removeEventListener("change", onChange)
}

declare global {
  interface Window {
    /** Share hash moved out of the address bar by SHARE_CAPTURE_SCRIPT (lib/workbench/share.ts) */
    __dulShare?: string
  }
}

/**
 * The interactive part of a tool page: actions, input/output panels and
 * feedback. Behaviour comes from the tool's definition in lib/tools/engine.ts.
 * Everything runs in the browser; input is only ever stored in this browser
 * (recent inputs) or put into a link the user creates (share).
 */
export default function ToolWorkbench({
  slug,
  trackUsage = false,
  example,
}: {
  slug: string
  trackUsage?: boolean
  /** A worked example from the page content, shown in the editors until they load */
  example?: { input: string; output: string }
}) {
  const definition = getToolDefinition(slug)
  const inputId = useId()
  const outputId = useId()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const dragDepth = useRef(0)
  const rootRef = useRef<HTMLDivElement>(null)

  const [input, setInput] = useState("")
  const [output, setOutput] = useState("")
  const [outputAction, setOutputAction] = useState<string | null>(null)
  const [sourceName, setSourceName] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<Feedback>(null)
  const [panel, setPanel] = useState<OpenPanel>(null)
  const [view, setView] = useState<"text" | "tree">(definition?.tree ? "tree" : "text")
  const [dragging, setDragging] = useState(false)
  const [verdict, setVerdict] = useState<Verdict | null>(null)
  const editorRef = useRef<Parameters<OnMount>[0] | null>(null)
  const resultRef = useRef<HTMLDivElement>(null)
  const feedbackRef = useRef<HTMLDivElement>(null)
  const pendingRun = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  /* Increases with every run and edit, so a slow (async) result never overwrites a newer one */
  const latestRun = useRef(0)
  const stacked = useSyncExternalStore(subscribeStacked, () => window.matchMedia(STACKED_QUERY).matches, () => false)

  /* Remembered in localStorage (see lib/workbench/storage.ts) */
  const [rawOptions, setRawOptions] = useStored(storageKeys.options(slug))
  const [rawHistory, setRawHistory] = useStored(storageKeys.history(slug))
  const [rawHistoryFlag, setRawHistoryFlag] = useStored(storageKeys.historyEnabled(slug))
  const options = useMemo(() => parseOptions(definition?.options, rawOptions), [definition, rawOptions])
  const history = useMemo(() => parseHistory(rawHistory), [rawHistory])
  const saveHistory = historyEnabled(slug, rawHistoryFlag)

  /* Restore input from a share link (#s=…). The head script already removed it from the address bar. */
  useEffect(() => {
    const fromHead = window.__dulShare
    delete window.__dulShare
    const hash = fromHead ?? (isShareHash(window.location.hash) ? window.location.hash : null)
    if (hash) {
      if (!fromHead) window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search)
      readShareHash(hash).then((r) => {
        if (r.ok) {
          setInput(r.input)
          setOutput("")
          setSourceName(null)
          setVerdict(null)
          setFeedback({ kind: "info", message: "Input restored from the share link. Nothing was run yet." })
        } else {
          setFeedback({ kind: "error", message: r.error })
        }
      })
    }
    // A share link opened in the same tab only changes the hash: reload so the
    // head script strips it before any third-party script can read it
    const onHashChange = () => {
      if (isShareHash(window.location.hash)) window.location.reload()
    }
    window.addEventListener("hashchange", onHashChange)
    return () => window.removeEventListener("hashchange", onHashChange)
  }, [])

  useEffect(() => () => clearTimeout(pendingRun.current), [])

  if (!definition) return null

  const actions = [definition.primary, ...(definition.extra ?? [])]
  const editorLayout = definition.layout === "editor"
  const primaryText = definition.buttonLabel ?? definition.primary.label
  const exampleText = editorLayout ? "Load sample" : "Load example"
  const height = editorLayout && stacked ? STACKED_HEIGHT : EDITOR_HEIGHT
  const acceptsFiles = definition.inputKind !== "count"

  /* Analytics: tool slug + action name only — never the input, output or a URL */
  const track = (action: string) => {
    if (trackUsage) trackToolUsed(slug, action)
  }

  const togglePanel = (next: Exclude<OpenPanel, null>) => setPanel((p) => (p === next ? null : next))

  /* Close the open panel and put keyboard focus back on the button that opened it */
  const closePanel = () => {
    const which = panel
    setPanel(null)
    if (which) {
      requestAnimationFrame(() => rootRef.current?.querySelector<HTMLElement>(`[data-panel-toggle="${which}"]`)?.focus())
    }
  }

  const loadInput = (text: string, name: string | null, message: string) => {
    setInput(text)
    setOutput("")
    setOutputAction(null)
    setSourceName(name)
    setVerdict(null)
    setFeedback({ kind: "info", message })
  }

  /* An edit makes an earlier error or verdict out of date */
  const onInputChange = (text: string) => {
    setInput(text)
    latestRun.current++
    if (!editorLayout) return
    clearTimeout(pendingRun.current)
    setVerdict(null)
    setFeedback(null)
  }

  const run = (action: ToolAction) => {
    track(action.label)
    clearTimeout(pendingRun.current)
    if (editorLayout && input.length > LARGE_INPUT) {
      // Let the message appear before the synchronous work starts
      setFeedback({ kind: "info", message: "Working on a large input…" })
      pendingRun.current = setTimeout(() => runNow(action), 30)
    } else {
      runNow(action)
    }
  }

  const runNow = async (action: ToolAction) => {
    const runId = ++latestRun.current
    const pending = action.run(input, options)
    let result: ToolResult
    if (pending instanceof Promise) {
      // Code formatters load their parser on first use
      setFeedback({ kind: "info", message: "Formatting…" })
      result = await pending
      // A newer run, or an edit, has started since: drop this result
      if (runId !== latestRun.current) return
    } else {
      result = pending
    }
    if (result.ok) {
      setOutput(result.output)
      setOutputAction(action.label)
      const note = result.note ?? definition.successNote?.(input, result.output)
      let message = note ?? null
      if (definition.verdict) setVerdict({ valid: true, summary: result.output.replace(/^✓ Valid JSON — /, "The top-level value is ") })
      if (saveHistory) {
        const added = addToHistory(history, input)
        if (added.saved) setRawHistory(serializeHistory(added.entries))
        else if (added.reason === "too-large" && !message) message = "Not added to recent inputs, because it is larger than 200 KB."
      }
      // Tools may report a short summary (e.g. bytes saved)
      setFeedback(message ? { kind: note ? "success" : "info", message } : null)
    } else {
      setOutput("")
      setOutputAction(null)
      const location = editorLayout ? jsonErrorLocation(input, result.error) : null
      if (definition.verdict) {
        setVerdict({ valid: false, error: result.error, location })
        setFeedback(null)
      } else {
        setFeedback({ kind: "error", message: result.error, location })
      }
    }
    // Viewers open on the tree; an action's result is shown in the text tab
    if (definition.tree) setView("text")
    if (editorLayout) {
      setView("text")
      if (stacked) {
        // Panels are stacked: bring the result, or the error message above the input, into view
        const target = result.ok || definition.verdict ? resultRef : feedbackRef
        requestAnimationFrame(() => target.current?.scrollIntoView({ block: "nearest" }))
      }
    }
  }

  const goToError = ({ line, column }: JsonErrorLocation) => {
    const editor = editorRef.current
    if (!editor) return
    const position = { lineNumber: line, column }
    editor.setPosition(position)
    editor.revealPositionInCenter(position)
    editor.focus()
  }

  const loadExample = () => {
    loadInput(definition.sample, null, `${editorLayout ? "Sample" : "Example"} loaded. Press ${primaryText} to run it.`)
  }

  const clearAll = () => {
    setInput("")
    setOutput("")
    setOutputAction(null)
    setSourceName(null)
    setVerdict(null)
    clearTimeout(pendingRun.current)
    setFeedback(null)
  }

  const copyOutput = async () => {
    track("copy")
    try {
      await navigator.clipboard.writeText(output)
      setFeedback({ kind: "success", message: "Output copied to clipboard." })
    } catch {
      setFeedback({ kind: "error", message: "Your browser blocked clipboard access. Select the output and copy it manually." })
    }
  }

  const downloadOutput = () => {
    track("download")
    const url = URL.createObjectURL(new Blob([output], { type: "text/plain;charset=utf-8" }))
    const a = document.createElement("a")
    a.href = url
    a.download = downloadFileName({ sourceName, slug, action: outputAction, extension: definition.fileExtension ?? FILE_EXTENSION[definition.outputLanguage] })
    a.click()
    URL.revokeObjectURL(url)
  }

  /* Upload and drag-and-drop: the file is read locally, never sent anywhere */
  const readFile = (file: File) => {
    if (file.size > MAX_UPLOAD_BYTES) {
      setFeedback({ kind: "error", message: `${file.name} is ${(file.size / 1024 / 1024).toFixed(1)} MB. The limit is 5 MB.` })
      return
    }
    const reader = new FileReader()
    reader.onload = () => loadInput(typeof reader.result === "string" ? reader.result : "", file.name, `Loaded ${file.name}.`)
    reader.onerror = () => setFeedback({ kind: "error", message: `Could not read ${file.name}.` })
    reader.readAsText(file)
  }

  const onFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ""
    if (file) readFile(file)
  }

  const hasFiles = (e: React.DragEvent) => Array.from(e.dataTransfer.types).includes("Files")
  const dropHandlers = acceptsFiles
    ? {
        onDragEnterCapture: (e: React.DragEvent) => {
          if (!hasFiles(e)) return
          e.preventDefault()
          dragDepth.current++
          setDragging(true)
        },
        onDragOverCapture: (e: React.DragEvent) => {
          if (!hasFiles(e)) return
          e.preventDefault()
          e.stopPropagation()
          e.dataTransfer.dropEffect = "copy"
        },
        onDragLeaveCapture: (e: React.DragEvent) => {
          if (!hasFiles(e)) return
          dragDepth.current = Math.max(0, dragDepth.current - 1)
          if (dragDepth.current === 0) setDragging(false)
        },
        onDropCapture: (e: React.DragEvent) => {
          if (!hasFiles(e)) return
          // Capture phase: stop the code editor from inserting the file itself
          e.preventDefault()
          e.stopPropagation()
          dragDepth.current = 0
          setDragging(false)
          const files = e.dataTransfer.files
          if (files.length > 1) setFeedback({ kind: "info", message: "Only the first file was loaded." })
          if (files[0]) readFile(files[0])
        },
      }
    : {}

  const setOption = (id: string, value: string | boolean) => {
    setRawOptions(serializeOptions({ ...options, [id]: value }))
  }

  const restoreHistory = (entry: HistoryEntry) => {
    loadInput(entry.input, null, "Restored from recent inputs.")
    closePanel()
  }

  const setHistorySaving = (enabled: boolean) => {
    setRawHistoryFlag(enabled ? "1" : "0")
    if (!enabled) {
      setRawHistory(null)
      setFeedback({ kind: "info", message: "Inputs on this tool are no longer saved, and its history was cleared." })
    }
  }

  /* ← → switch between the output tabs (ARIA tabs pattern) */
  const onTabKey = (e: React.KeyboardEvent<HTMLElement>) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return
    e.preventDefault()
    const next = view === "text" ? "tree" : "text"
    setView(next)
    document.getElementById(`${outputId}-${next}-tab`)?.focus()
  }

  /* Ctrl/⌘+Enter runs the primary action, even inside the code editor */
  const onKeyDownCapture = (e: React.KeyboardEvent) => {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
      e.preventDefault()
      e.stopPropagation()
      run(definition.primary)
    }
  }

  const clearButton = (
    <Button variant="ghost" icon={<Eraser className="h-4 w-4" />} onClick={clearAll} disabled={!input && !output && !feedback && !verdict}>
      Clear
    </Button>
  )

  // A located error is titled by its own prefix ("Invalid JSON", "Invalid JSON5"), which the text then leaves out
  const errorTitle = feedback?.location ? (/^(Invalid [^:\s]+): /.exec(feedback.message)?.[1] ?? "Invalid JSON") : undefined
  const message = feedback && (
    <Alert
      variant={feedback.kind === "error" ? "error" : feedback.kind === "success" ? "success" : "info"}
      title={errorTitle}
      live={!editorLayout}
    >
      {/* pre-line: multi-line messages, such as the YAML validator's error list, keep their line breaks */}
      {feedback.location ? errorDetail(feedback.message).replace(/^Invalid JSON5: /, "") : <span className="whitespace-pre-line">{feedback.message}</span>}
    </Alert>
  )

  return (
    <div ref={rootRef} onKeyDownCapture={onKeyDownCapture}>
      <Actions editorLayout={editorLayout}>
        {actions.map((action, i) => (
          <Button
            key={action.label}
            variant={i === 0 ? "primary" : "secondary"}
            onClick={() => run(action)}
            aria-keyshortcuts={i === 0 ? "Control+Enter Meta+Enter" : undefined}
          >
            {i === 0 ? primaryText : action.label}
          </Button>
        ))}
        <span className="mx-1 hidden h-6 w-px bg-border sm:block" aria-hidden="true" />
        <Button variant="ghost" icon={<Sparkles className="h-4 w-4" />} onClick={loadExample}>
          {exampleText}
        </Button>
        {editorLayout && clearButton}
        {editorLayout && <span className="hidden flex-1 lg:block" aria-hidden="true" />}
        {acceptsFiles && (
          <>
            <Button variant="ghost" size={editorLayout ? "sm" : "md"} icon={<FileUp className="h-4 w-4" />} onClick={() => fileInputRef.current?.click()}>
              Upload file
            </Button>
            <input
              ref={fileInputRef}
              type="file"
              accept={definition.accept ?? DEFAULT_ACCEPT}
              onChange={onFile}
              className="hidden"
              tabIndex={-1}
              aria-hidden="true"
              data-testid="file-input"
            />
            <Button
              variant="ghost"
              size={editorLayout ? "sm" : "md"}
              icon={<Globe className="h-4 w-4" />}
              onClick={() => togglePanel("url")}
              aria-expanded={panel === "url"}
              data-panel-toggle="url"
            >
              Load URL
            </Button>
          </>
        )}
        <Button
          variant="ghost"
          size={editorLayout ? "sm" : "md"}
          icon={<Link2 className="h-4 w-4" />}
          onClick={() => {
            if (panel !== "share") track("share")
            togglePanel("share")
          }}
          aria-expanded={panel === "share"}
          data-panel-toggle="share"
        >
          Share
        </Button>
        <Button
          variant="ghost"
          size={editorLayout ? "sm" : "md"}
          icon={<History className="h-4 w-4" />}
          onClick={() => togglePanel("history")}
          aria-expanded={panel === "history"}
          data-panel-toggle="history"
        >
          Recent{history.length > 0 && <span className="text-muted">{` (${history.length})`}</span>}
        </Button>
        {!editorLayout && clearButton}
      </Actions>

      {definition.options && definition.options.length > 0 && (
        <OptionsBar options={definition.options} values={options} onChange={setOption} />
      )}

      {panel === "url" && (
        <UrlPanel
          onClose={closePanel}
          onLoaded={(text, name) => {
            track("load_url")
            loadInput(text, name, `Loaded ${name} from the URL.`)
            closePanel()
          }}
          onError={(message) => setFeedback({ kind: "error", message })}
        />
      )}
      {panel === "share" && (
        <SharePanel
          input={input}
          onClose={closePanel}
          onCopied={(ok) =>
            setFeedback(
              ok
                ? { kind: "success", message: "Share link copied to clipboard." }
                : { kind: "error", message: "Your browser blocked clipboard access. Select the link and copy it manually." },
            )
          }
        />
      )}
      {panel === "history" && (
        <HistoryPanel
          entries={history}
          enabled={saveHistory}
          onRestore={restoreHistory}
          onClear={() => {
            setRawHistory(null)
            setFeedback({ kind: "info", message: "Recent inputs for this tool were cleared." })
          }}
          onSetEnabled={setHistorySaving}
          onClose={closePanel}
        />
      )}

      {/* Keyboard tip is irrelevant on touch-only phones */}
      <p className="mb-3 hidden text-xs text-muted sm:block">
        Tip: press <kbd className="rounded border border-border bg-surface px-1 font-mono">Ctrl</kbd>+
        <kbd className="rounded border border-border bg-surface px-1 font-mono">Enter</kbd> to {definition.primary.label.toLowerCase()}
        {acceptsFiles && <>, or drop a file on the input</>}.
      </p>

      {/* Feedback region is always present so screen readers announce changes */}
      {editorLayout ? (
        <div ref={feedbackRef} className={feedback ? "mb-4 scroll-mt-20" : undefined} data-testid="feedback">
          <div role="status">{feedback?.kind !== "error" && message}</div>
          <div role="alert">{feedback?.kind === "error" && message}</div>
          {feedback?.location && (
            <Button size="sm" variant="secondary" className="mt-2" onClick={() => goToError(feedback.location!)}>
              Go to line {feedback.location.line}
            </Button>
          )}
        </div>
      ) : (
        <div aria-live="polite" className={feedback ? "mb-4" : undefined} data-testid="feedback">
          {message}
        </div>
      )}

      <ToolGrid>
        <div className="relative min-w-0" {...dropHandlers} data-testid="input-dropzone">
          <ToolPanel title={definition.inputLabel} htmlFor={definition.inputLanguage === "plaintext" ? inputId : undefined} titleAs={editorLayout ? "label-text" : undefined}>
            <CodeEditor
              id={inputId}
              value={input}
              onChange={onInputChange}
              onReady={(editor) => {
                editorRef.current = editor
              }}
              tabMovesFocus={editorLayout}
              language={definition.inputLanguageFor?.(input) ?? definition.inputLanguage}
              ariaLabel={definition.inputLabel}
              placeholder={definition.inputPlaceholder}
              example={example?.input}
              height={height}
              theme="auto"
              bare
            />
            <StatsLine text={input} label="Input size" />
          </ToolPanel>
          {dragging && (
            <div
              className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center rounded-container border-2 border-dashed border-primary bg-card/90"
              aria-hidden="true"
            >
              <span className="flex items-center gap-2 text-sm font-medium text-foreground">
                <Upload className="h-5 w-5" /> Drop the file to load it (read in your browser, up to 5 MB)
              </span>
            </div>
          )}
        </div>

        <div ref={resultRef} className="min-w-0 scroll-mt-20">
        <ToolPanel
          titleAs={definition.treeView ? "div" : editorLayout ? "label-text" : undefined}
          title={
            definition.treeView ? (
              <span role="tablist" aria-label="Output view" className="flex items-center gap-1" onKeyDown={onTabKey}>
                <ViewTab selected={view === "text"} onSelect={() => setView("text")} id={`${outputId}-text-tab`} controls={`${outputId}-view`}>
                  {definition.outputLabel}
                </ViewTab>
                <ViewTab selected={view === "tree"} onSelect={() => setView("tree")} id={`${outputId}-tree-tab`} controls={`${outputId}-view`}>
                  Tree
                </ViewTab>
              </span>
            ) : (
              definition.outputLabel
            )
          }
          htmlFor={!definition.treeView && definition.outputLanguage === "plaintext" ? outputId : undefined}
          actions={definition.verdict ? undefined :
            <>
              {/* Icon-only on phones; the text stays available to screen readers */}
              <Button size="sm" variant="ghost" icon={<Copy className="h-4 w-4" />} onClick={copyOutput} disabled={!output}>
                <span className="sr-only sm:not-sr-only">Copy</span>
              </Button>
              <Button size="sm" variant="ghost" icon={<Download className="h-4 w-4" />} onClick={downloadOutput} disabled={!output}>
                <span className="sr-only sm:not-sr-only">Download</span>
              </Button>
            </>
          }
        >
          <div
            id={`${outputId}-view`}
            role={definition.treeView ? "tabpanel" : undefined}
            aria-labelledby={definition.treeView ? `${outputId}-${view}-tab` : undefined}
          >
          {view === "tree" && definition.treeView ? (
            <JsonTreeView json={input} source={definition.tree} height={height} notify={(kind, message) => setFeedback({ kind, message })} />
          ) : definition.verdict ? (
            <JsonVerdict verdict={verdict} minHeight={stacked ? 160 : height} prompt={`Press ${primaryText} to check the input.`} onGoToError={goToError} />
          ) : (
            <CodeEditor
              id={outputId}
              value={output}
              readOnly
              language={definition.outputLanguage}
              ariaLabel={editorLayout ? `${definition.outputLabel}, read only` : definition.outputLabel}
              tabMovesFocus={editorLayout}
              placeholder={`Press ${primaryText} to see the result here.`}
              example={example?.output}
              height={height}
              theme="auto"
              bare
            />
          )}
          </div>
          {!definition.verdict && (
            <StatsLine text={view === "tree" && definition.treeView ? input : output} label={view === "tree" ? "Input size" : "Output size"} />
          )}
        </ToolPanel>
        </div>
      </ToolGrid>
    </div>
  )
}

/** Action row: the standard toolbar, or a bordered bar with the main button set apart ("editor" layout). */
function Actions({ editorLayout, children }: { editorLayout: boolean; children: React.ReactNode }) {
  if (!editorLayout) return <ToolToolbar label="Tool actions">{children}</ToolToolbar>
  return (
    <div
      role="group"
      aria-label="Tool actions"
      className="mb-3 flex flex-wrap items-center gap-x-1 gap-y-2 rounded-container border border-border bg-card p-2 shadow-card"
    >
      {children}
    </div>
  )
}

function ViewTab({
  id,
  selected,
  onSelect,
  controls,
  children,
}: {
  id: string
  selected: boolean
  onSelect: () => void
  controls: string
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      role="tab"
      id={id}
      tabIndex={selected ? 0 : -1}
      aria-selected={selected}
      aria-controls={controls}
      onClick={onSelect}
      className={`rounded-control px-2 py-1 text-sm font-semibold ${
        selected ? "bg-card text-foreground shadow-card" : "text-muted hover:text-foreground"
      }`}
    >
      {children}
    </button>
  )
}
