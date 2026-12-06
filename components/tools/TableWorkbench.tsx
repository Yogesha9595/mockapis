"use client"

import { useDeferredValue, useEffect, useId, useMemo, useRef, useState } from "react"
import { ArrowDown, ArrowUp, ArrowUpDown, Copy, Download, Eraser, FileUp, Sparkles } from "lucide-react"

import CodeEditor from "@/components/tools/CodeEditor"
import { ToolPanel, ToolToolbar } from "@/components/tools/ToolLayout"
import { OptionsBar, StatsLine } from "@/components/tools/workbench/Panels"
import { useStored } from "@/components/tools/workbench/useStored"
import Button from "@/components/ui/Button"
import Alert from "@/components/ui/Alert"
import { getToolDefinition } from "@/lib/tools/engine"
import { filterRows, readCsvTable, sortRows, tableSummary, toCsv, toMarkdownTable, type DelimiterOption } from "@/lib/tools/csvView"
import { trackToolUsed } from "@/lib/analytics"
import { parseOptions, serializeOptions } from "@/lib/workbench/options"
import { storageKeys } from "@/lib/workbench/storage"

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024
const MAX_RENDERED_ROWS = 1000
const EDITOR_HEIGHT = 220

type Notice = { kind: "success" | "error" | "info"; message: string } | null
type Sort = { column: number; direction: "asc" | "desc" } | null

/**
 * CSV viewer: the table updates as you type. Columns sort on click, rows can
 * be filtered, and the current view copies as Markdown or downloads as CSV.
 * Everything runs in the browser.
 */
export default function TableWorkbench({ slug, trackUsage = false }: { slug: string; trackUsage?: boolean }) {
  const definition = getToolDefinition(slug)
  const inputId = useId()
  const filterId = useId()
  const fileRef = useRef<HTMLInputElement>(null)
  const tracked = useRef(false)

  const [input, setInput] = useState("")
  const [fileName, setFileName] = useState<string | null>(null)
  const [filter, setFilter] = useState("")
  const [sort, setSort] = useState<Sort>(null)
  const [notice, setNotice] = useState<Notice>(null)

  const [rawOptions, setRawOptions] = useStored(storageKeys.options(slug))
  const options = useMemo(() => parseOptions(definition?.options, rawOptions), [definition, rawOptions])
  const delimiter = (typeof options.delimiter === "string" ? options.delimiter : "auto") as DelimiterOption
  const header = options.header !== false

  // Large pastes parse in the background without blocking typing
  const deferredInput = useDeferredValue(input)
  const deferredFilter = useDeferredValue(filter)
  const parsed = useMemo(() => (deferredInput.trim() ? readCsvTable(deferredInput, { delimiter, header }) : null), [deferredInput, delimiter, header])
  const table = parsed?.ok ? parsed.table : null

  const view = useMemo(() => {
    if (!table) return []
    const rows = table.rows.map((r, i) => ({ r, n: i + 1 }))
    const filtered = deferredFilter.trim() ? filterRows(table.rows, deferredFilter) : table.rows
    const keep = new Set(filtered)
    let shown = rows.filter((x) => keep.has(x.r))
    if (sort && sort.column < table.headers.length) {
      const order = sortRows(shown.map((x) => x.r), sort.column, sort.direction, table.numeric[sort.column])
      const index = new Map(shown.map((x) => [x.r, x]))
      shown = order.map((r) => index.get(r)!)
    }
    return shown
  }, [table, deferredFilter, sort])

  const track = (action: string) => {
    if (trackUsage) trackToolUsed(slug, action)
  }
  useEffect(() => {
    if (table && !tracked.current) {
      tracked.current = true
      if (trackUsage) trackToolUsed(slug, "view")
    }
  }, [table, slug, trackUsage])

  if (!definition) return null

  const edit = (text: string, name: string | null = null) => {
    setInput(text)
    setFileName(name)
    setSort(null)
    setNotice(null)
  }

  const loadExample = () => {
    edit(definition.sample)
    setFilter("")
    setNotice({ kind: "info", message: "Example loaded. Click a column heading to sort, or type in the filter box." })
  }

  const clearAll = () => {
    edit("")
    setFilter("")
  }

  /* Files are read locally, never uploaded */
  const readFile = (file: File) => {
    if (file.size > MAX_UPLOAD_BYTES) {
      setNotice({ kind: "error", message: `${file.name} is ${(file.size / 1024 / 1024).toFixed(1)} MB. The limit is 5 MB.` })
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      edit(typeof reader.result === "string" ? reader.result : "", file.name)
      setNotice({ kind: "info", message: `Loaded ${file.name}.` })
    }
    reader.onerror = () => setNotice({ kind: "error", message: `Could not read ${file.name}.` })
    reader.readAsText(file)
  }

  const viewRows = view.map((x) => x.r)
  const markdown = () => (table ? toMarkdownTable(table.headers, viewRows, table.numeric) : "")
  const csv = () => (table ? toCsv(table.headers, viewRows) : "")

  const copyMarkdown = async () => {
    track("copy")
    try {
      await navigator.clipboard.writeText(markdown())
      setNotice({ kind: "success", message: `Copied ${viewRows.length.toLocaleString("en-US")} ${viewRows.length === 1 ? "row" : "rows"} as a Markdown table.` })
    } catch {
      setNotice({ kind: "error", message: "Your browser blocked clipboard access. Use Download instead." })
    }
  }

  const download = (kind: "md" | "csv") => {
    track(`download-${kind}`)
    const text = kind === "md" ? markdown() : csv()
    const type = kind === "md" ? "text/markdown;charset=utf-8" : "text/csv;charset=utf-8"
    const url = URL.createObjectURL(new Blob([text], { type }))
    const a = document.createElement("a")
    a.href = url
    const base = fileName ? fileName.replace(/\.[^.]+$/, "") : "table"
    a.download = `${base}${kind === "csv" && (filter || sort) ? "-view" : ""}.${kind}`
    a.click()
    URL.revokeObjectURL(url)
  }

  const toggleSort = (column: number) =>
    setSort((s) => (!s || s.column !== column ? { column, direction: "asc" } : s.direction === "asc" ? { column, direction: "desc" } : null))

  const status: Notice = notice && notice.kind !== "info"
    ? notice
    : parsed && !parsed.ok
      ? { kind: "error", message: parsed.error }
      : table
        ? { kind: "success", message: tableSummary(table) }
        : notice ?? { kind: "info", message: "Paste CSV or upload a file. The table appears as you type." }

  const rendered = view.slice(0, MAX_RENDERED_ROWS)

  return (
    <div>
      <ToolToolbar label="Tool actions">
        <Button variant="ghost" icon={<Sparkles className="h-4 w-4" />} onClick={loadExample}>
          Load example
        </Button>
        <Button variant="ghost" icon={<FileUp className="h-4 w-4" />} onClick={() => fileRef.current?.click()}>
          Upload file
        </Button>
        <input
          ref={fileRef}
          type="file"
          accept={definition.accept ?? ".csv,text/csv"}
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
        <Button variant="ghost" icon={<Eraser className="h-4 w-4" />} onClick={clearAll} disabled={!input && !filter}>
          Clear
        </Button>
      </ToolToolbar>

      {definition.options && (
        <OptionsBar options={definition.options} values={options} onChange={(id, v) => setRawOptions(serializeOptions({ ...options, [id]: v }))} />
      )}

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
        <StatsLine text={input} label="CSV size" />
      </ToolPanel>

      <div aria-live="polite" className="my-4" data-testid="feedback">
        <Alert variant={status.kind}>
          <span className="whitespace-pre-line">{status.message}</span>
        </Alert>
      </div>

      <ToolPanel
        title={definition.outputLabel}
        actions={
          <>
            <Button size="sm" variant="ghost" icon={<Copy className="h-4 w-4" />} onClick={copyMarkdown} disabled={!table}>
              <span className="sr-only sm:not-sr-only">Copy Markdown</span>
            </Button>
            <Button size="sm" variant="ghost" icon={<Download className="h-4 w-4" />} onClick={() => download("md")} disabled={!table}>
              <span>.md</span>
              <span className="sr-only"> download Markdown</span>
            </Button>
            <Button size="sm" variant="ghost" icon={<Download className="h-4 w-4" />} onClick={() => download("csv")} disabled={!table}>
              <span>.csv</span>
              <span className="sr-only"> download CSV</span>
            </Button>
          </>
        }
      >
        {table ? (
          <>
            <div className="flex flex-wrap items-center gap-3 border-b border-border p-3">
              <label htmlFor={filterId} className="text-sm font-medium text-foreground">
                Filter rows
              </label>
              <input
                id={filterId}
                type="search"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                placeholder="Text in any cell"
                className="min-w-0 flex-1 rounded-control border border-input bg-card px-3 py-1.5 text-sm text-foreground placeholder:text-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:max-w-xs"
              />
              <span className="text-sm text-muted" data-testid="row-count">
                {view.length === table.rows.length
                  ? `${table.rows.length.toLocaleString("en-US")} rows`
                  : `${view.length.toLocaleString("en-US")} of ${table.rows.length.toLocaleString("en-US")} rows`}
              </span>
            </div>
            <div className="max-h-[36rem] overflow-auto" tabIndex={0} role="region" aria-label="CSV table">
              <table className="w-full border-collapse text-sm" data-testid="csv-table">
                <thead className="sticky top-0 z-10 bg-surface">
                  <tr>
                    <th scope="col" className="border-b border-border px-3 py-2 text-right font-medium text-muted">#</th>
                    {table.headers.map((h, i) => {
                      const active = sort?.column === i
                      const Icon = !active ? ArrowUpDown : sort.direction === "asc" ? ArrowUp : ArrowDown
                      return (
                        <th
                          key={i}
                          scope="col"
                          aria-sort={active ? (sort.direction === "asc" ? "ascending" : "descending") : "none"}
                          className={`border-b border-border px-1 py-1 font-semibold text-foreground ${table.numeric[i] ? "text-right" : "text-left"}`}
                        >
                          <button
                            type="button"
                            onClick={() => toggleSort(i)}
                            className={`inline-flex w-full items-center gap-1 whitespace-nowrap rounded px-2 py-1 hover:bg-card focus:outline-none focus-visible:ring-2 focus-visible:ring-ring ${table.numeric[i] ? "justify-end" : ""}`}
                          >
                            {h}
                            <Icon className={`h-3.5 w-3.5 shrink-0 ${active ? "text-foreground" : "text-muted"}`} aria-hidden="true" />
                          </button>
                        </th>
                      )
                    })}
                  </tr>
                </thead>
                <tbody>
                  {rendered.map(({ r, n }) => (
                    <tr key={n} className="odd:bg-card even:bg-surface/50">
                      <td className="border-b border-border px-3 py-1.5 text-right font-mono text-xs text-muted">{n}</td>
                      {r.map((c, i) => (
                        <td key={i} className={`max-w-xs border-b border-border px-3 py-1.5 align-top text-foreground ${table.numeric[i] ? "text-right font-mono tabular-nums" : ""}`}>
                          <span className="line-clamp-3 whitespace-pre-wrap break-words" title={c.length > 80 ? c : undefined}>
                            {c}
                          </span>
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
              {view.length === 0 && <p className="p-3 text-sm text-muted">No rows contain “{filter}”.</p>}
              {view.length > MAX_RENDERED_ROWS && (
                <p className="p-3 text-sm text-muted">
                  Showing the first {MAX_RENDERED_ROWS.toLocaleString("en-US")} of {view.length.toLocaleString("en-US")} rows. Filter to narrow them down; copy and download include every row.
                </p>
              )}
            </div>
          </>
        ) : (
          <p className="min-h-40 p-3 text-sm text-muted">The table appears here.</p>
        )}
      </ToolPanel>
    </div>
  )
}
