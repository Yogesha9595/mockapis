"use client"

import { useDeferredValue, useEffect, useId, useMemo, useRef, useState } from "react"
import { Copy, Download, Eraser, FileSpreadsheet, FileUp, Sparkles } from "lucide-react"

import CodeEditor from "@/components/tools/CodeEditor"
import { ToolPanel, ToolToolbar } from "@/components/tools/ToolLayout"
import { OptionsBar, StatsLine } from "@/components/tools/workbench/Panels"
import { useStored } from "@/components/tools/workbench/useStored"
import Button from "@/components/ui/Button"
import Alert from "@/components/ui/Alert"
import { getToolDefinition, type ToolDefinition } from "@/lib/tools/engine"
import { normaliseRows, planSheet, type Cell } from "@/lib/tools/spreadsheet"
import { parseOptions, serializeOptions } from "@/lib/workbench/options"
import { storageKeys } from "@/lib/workbench/storage"
import { trackToolUsed } from "@/lib/analytics"
import type { ToolResult } from "@/lib/tools/types"

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024
const PANEL_HEIGHT = 360

type Notice = { kind: "success" | "error" | "info"; message: string } | null
type Sheet = { name: string; rows: Cell[][] }

const isoDate = /^\d{4}-\d{2}-\d{2}$/

/** Cells → write-excel-file rows: a bold header, ISO dates as real Excel dates, everything else as typed */
async function buildXlsx(header: string[] | null, rows: Cell[][], datesAsDates: boolean): Promise<Blob> {
  const { default: writeXlsxFile } = await import("write-excel-file/browser")
  const toCell = (c: Cell) =>
    datesAsDates && typeof c === "string" && isoDate.test(c) && !isNaN(Date.parse(c))
      ? { value: new Date(`${c}T00:00:00Z`), type: Date, format: "yyyy-mm-dd" }
      : c
  const width = Math.max(header?.length ?? 0, ...rows.map((r) => r.length))
  const columns = Array.from({ length: width }, (_, i) => {
    const longest = Math.max(String(header?.[i] ?? "").length, ...rows.slice(0, 200).map((r) => String(r[i] ?? "").length))
    return { width: Math.min(60, Math.max(8, longest + 2)) }
  })
  const data = [...(header ? [header.map((h) => ({ value: h, fontWeight: "bold" as const }))] : []), ...rows.map((r) => r.map(toCell))]
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- the cell union is wider than the library's overloads accept
  return writeXlsxFile(data as any, { columns, stickyRowsCount: header ? 1 : 0 }).toBlob()
}

function saveBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

const baseName = (name: string | null, fallback: string) => (name ? name.replace(/\.[^.]+$/, "") : fallback)

/**
 * Excel ⇄ JSON / CSV. "read": an uploaded .xlsx is unzipped and parsed in the
 * browser (read-excel-file), and the chosen sheet is converted by the tool's
 * engine function. "write": JSON is previewed as a table and saved as .xlsx
 * (write-excel-file). Files never leave the browser.
 */
export default function SpreadsheetWorkbench({ slug, trackUsage = false }: { slug: string; trackUsage?: boolean }) {
  const definition = getToolDefinition(slug)
  if (!definition) return null
  return definition.spreadsheet === "write" ? (
    <WriteWorkbench slug={slug} definition={definition} trackUsage={trackUsage} />
  ) : (
    <ReadWorkbench slug={slug} definition={definition} trackUsage={trackUsage} />
  )
}

function useToolOptions(slug: string, definition: ToolDefinition) {
  const [raw, setRaw] = useStored(storageKeys.options(slug))
  const options = useMemo(() => parseOptions(definition.options, raw), [definition, raw])
  const setOption = (id: string, value: string | boolean) => setRaw(serializeOptions({ ...options, [id]: value }))
  return [options, setOption] as const
}

/* ---------------- .xlsx → JSON / CSV ---------------- */

function ReadWorkbench({ slug, definition, trackUsage }: { slug: string; definition: ToolDefinition; trackUsage: boolean }) {
  const fileRef = useRef<HTMLInputElement>(null)
  const sheetGroup = useId()
  const [options, setOption] = useToolOptions(slug, definition)
  const [fileName, setFileName] = useState<string | null>(null)
  const [sheets, setSheets] = useState<Sheet[]>([])
  const [active, setActive] = useState(0)
  const [notice, setNotice] = useState<Notice>(null)
  const [result, setResult] = useState<ToolResult | null>(null)
  const [busy, setBusy] = useState(false)
  const [dragging, setDragging] = useState(false)

  const sheet = sheets[active] ?? null
  const extension = definition.fileExtension ?? (definition.outputLanguage === "json" ? "json" : "txt")
  const track = (action: string) => {
    if (trackUsage) trackToolUsed(slug, action)
  }

  // Convert the chosen sheet whenever it or an option changes
  useEffect(() => {
    let cancelled = false
    if (!sheet) {
      setResult(null)
      return
    }
    Promise.resolve(definition.primary.run(JSON.stringify(sheet.rows), options)).then((r) => {
      if (!cancelled) setResult(r)
    })
    return () => {
      cancelled = true
    }
  }, [sheet, options, definition])

  const load = async (source: Blob, name: string, kind: "upload" | "example") => {
    setBusy(true)
    setNotice({ kind: "info", message: `Reading ${name}…` })
    try {
      const { default: readXlsxFile } = await import("read-excel-file/browser")
      const read = await readXlsxFile(source)
      const parsed = read.map((s) => ({ name: s.sheet, rows: normaliseRows(s.data) }))
      setSheets(parsed)
      setActive(0)
      setFileName(name)
      setNotice(null)
      track(kind)
    } catch {
      setNotice({
        kind: "error",
        message: `${name} couldn't be read as an Excel workbook. Only .xlsx files are supported: save older .xls files and .ods files as .xlsx in Excel or LibreOffice first.`,
      })
    } finally {
      setBusy(false)
    }
  }

  const readFile = (file: File) => {
    if (file.size > MAX_UPLOAD_BYTES) {
      setNotice({ kind: "error", message: `${file.name} is ${(file.size / 1024 / 1024).toFixed(1)} MB. The limit is 10 MB.` })
      return
    }
    if (/\.(csv|tsv|txt)$/i.test(file.name)) {
      setNotice({ kind: "error", message: `${file.name} is a text file, not a workbook. Use the CSV to JSON converter for CSV files.` })
      return
    }
    if (/\.(xls|ods|numbers)$/i.test(file.name)) {
      setNotice({ kind: "error", message: `${file.name} is in an older or different spreadsheet format. Save it as .xlsx (Excel Workbook) first, then upload that file.` })
      return
    }
    void load(file, file.name, "upload")
  }

  const loadExample = async () => {
    // A real .xlsx built from the sample rows, so the example goes through the same reader as an upload
    const rows = JSON.parse(definition.sample) as Cell[][]
    const [header, ...data] = rows
    const blob = await buildXlsx(header.map(String), data, true)
    await load(blob, "orders-example.xlsx", "example")
  }

  const clear = () => {
    setSheets([])
    setFileName(null)
    setNotice(null)
  }

  const output = result?.ok ? result.output : ""
  const copy = async () => {
    track("copy")
    try {
      await navigator.clipboard.writeText(output)
      setNotice({ kind: "success", message: "Copied to clipboard." })
    } catch {
      setNotice({ kind: "error", message: "Your browser blocked clipboard access. Select the output and copy it manually." })
    }
  }
  const download = () => {
    track("download")
    const sheetPart = sheets.length > 1 && sheet ? `-${sheet.name.replace(/[^\p{L}\p{N}_-]+/gu, "-")}` : ""
    saveBlob(new Blob([output], { type: "text/plain;charset=utf-8" }), `${baseName(fileName, "sheet")}${sheetPart}.${extension}`)
  }

  const status: Notice =
    notice ??
    (result && !result.ok
      ? { kind: "error", message: result.error }
      : result?.ok && sheet
        ? {
            kind: "success",
            message: `Sheet "${sheet.name}" of ${fileName}: ${result.note ?? "converted."}${sheets.length > 1 ? ` The workbook has ${sheets.length} sheets; pick another one on the left.` : ""}`,
          }
        : { kind: "info", message: "Upload an .xlsx file or drop it on the box. It is read in your browser and never uploaded." })

  return (
    <div>
      <ToolToolbar label="Tool actions">
        <Button variant="ghost" icon={<FileUp className="h-4 w-4" />} onClick={() => fileRef.current?.click()} disabled={busy}>
          Upload .xlsx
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
        <Button variant="ghost" icon={<Sparkles className="h-4 w-4" />} onClick={() => void loadExample()} disabled={busy}>
          Load example
        </Button>
        <Button variant="ghost" icon={<Eraser className="h-4 w-4" />} onClick={clear} disabled={!fileName}>
          Clear
        </Button>
      </ToolToolbar>

      {definition.options && <OptionsBar options={definition.options} values={options} onChange={setOption} />}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ToolPanel title="Excel file">
          <div
            className={`flex flex-col gap-3 overflow-auto p-4 ${dragging ? "bg-surface outline-2 outline-dashed outline-primary" : ""}`}
            style={{ height: PANEL_HEIGHT }}
            onDragOver={(e) => {
              if (!Array.from(e.dataTransfer.types).includes("Files")) return
              e.preventDefault()
              setDragging(true)
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault()
              setDragging(false)
              const file = e.dataTransfer.files?.[0]
              if (file) readFile(file)
            }}
            data-testid="input-dropzone"
          >
            {!fileName ? (
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="flex flex-1 flex-col items-center justify-center gap-2 rounded-control border-2 border-dashed border-border p-6 text-center text-sm text-muted hover:border-primary hover:text-foreground"
              >
                <FileSpreadsheet className="h-8 w-8" aria-hidden="true" />
                <span className="font-medium text-foreground">Drop an .xlsx file here, or choose one</span>
                <span>Read in your browser, up to 10 MB</span>
              </button>
            ) : (
              <>
                <p className="flex items-center gap-2 text-sm font-medium text-foreground">
                  <FileSpreadsheet className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <span className="break-all">{fileName}</span>
                </p>
                <fieldset>
                  <legend className="mb-2 text-sm text-muted">{sheets.length === 1 ? "Sheet" : `Sheets (${sheets.length})`}</legend>
                  <div className="flex flex-col gap-1">
                    {sheets.map((s, i) => (
                      <label key={`${s.name}-${i}`} className="flex cursor-pointer items-center gap-2 rounded-control px-2 py-1.5 text-sm text-foreground hover:bg-surface">
                        <input type="radio" name={sheetGroup} checked={i === active} onChange={() => setActive(i)} className="accent-[var(--primary)]" />
                        <span className="break-all">{s.name}</span>
                        <span className="ml-auto shrink-0 text-xs text-muted">{s.rows.length.toLocaleString("en-US")} rows</span>
                      </label>
                    ))}
                  </div>
                </fieldset>
              </>
            )}
          </div>
        </ToolPanel>

        <ToolPanel
          title={definition.outputLabel}
          actions={
            <>
              <Button size="sm" variant="ghost" icon={<Copy className="h-4 w-4" />} onClick={copy} disabled={!output}>
                <span className="sr-only sm:not-sr-only">Copy</span>
              </Button>
              <Button size="sm" variant="ghost" icon={<Download className="h-4 w-4" />} onClick={download} disabled={!output}>
                <span className="sr-only">Download </span>
                <span>.{extension}</span>
              </Button>
            </>
          }
        >
          <CodeEditor value={output} language={definition.outputLanguage} ariaLabel={definition.outputLabel} height={PANEL_HEIGHT} theme="auto" readOnly bare />
          <StatsLine text={output} label="Output size" />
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

/* ---------------- JSON → .xlsx ---------------- */

function WriteWorkbench({ slug, definition, trackUsage }: { slug: string; definition: ToolDefinition; trackUsage: boolean }) {
  const inputId = useId()
  const fileRef = useRef<HTMLInputElement>(null)
  const [input, setInput] = useState("")
  const [fileName, setFileName] = useState<string | null>(null)
  const [notice, setNotice] = useState<Notice>(null)
  const [saving, setSaving] = useState(false)

  const deferred = useDeferredValue(input)
  const planned = useMemo(() => (deferred.trim() ? planSheet(deferred) : null), [deferred])
  const preview = useMemo(() => (deferred.trim() ? (definition.primary.run(deferred) as ToolResult) : null), [deferred, definition])
  const plan = planned?.ok ? planned.plan : null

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
      setNotice({ kind: "error", message: `${file.name} is ${(file.size / 1024 / 1024).toFixed(1)} MB. The limit is 10 MB.` })
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      edit(typeof reader.result === "string" ? reader.result : "", file.name)
      track("upload")
    }
    reader.onerror = () => setNotice({ kind: "error", message: `Could not read ${file.name}.` })
    reader.readAsText(file)
  }

  const download = async () => {
    if (!plan) return
    setSaving(true)
    try {
      const blob = await buildXlsx(plan.header, plan.rows, false)
      saveBlob(blob, `${baseName(fileName, "data")}.xlsx`)
      track("download")
      setNotice({ kind: "success", message: "Saved the .xlsx file. It was created in your browser." })
    } catch {
      setNotice({ kind: "error", message: "The .xlsx file couldn't be created. Try a smaller input." })
    } finally {
      setSaving(false)
    }
  }

  const width = plan ? Math.max(plan.header?.length ?? 0, ...plan.rows.map((r) => r.length)) : 0
  const shown = plan ? plan.rows.slice(0, 50) : []
  const status: Notice =
    notice ??
    (preview && !preview.ok
      ? { kind: "error", message: preview.error }
      : preview?.ok
        ? { kind: "success", message: preview.note ?? "Ready." }
        : { kind: "info", message: "Paste a JSON array of objects, or upload a .json file, to preview the sheet and download it as .xlsx." })

  return (
    <div>
      <ToolToolbar label="Tool actions">
        <Button
          variant="ghost"
          icon={<Sparkles className="h-4 w-4" />}
          onClick={() => {
            edit(definition.sample)
            track("example")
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
            language="json"
            ariaLabel={definition.inputLabel}
            placeholder={definition.inputPlaceholder}
            height={PANEL_HEIGHT}
            theme="auto"
            bare
          />
          <StatsLine text={input} label="Input size" />
        </ToolPanel>

        <ToolPanel
          title={definition.outputLabel}
          actions={
            <Button size="sm" variant="ghost" icon={<Download className="h-4 w-4" />} onClick={() => void download()} disabled={!plan || saving}>
              <span className="sr-only">Download </span>
              <span>.xlsx</span>
            </Button>
          }
        >
          <div className="overflow-auto" style={{ height: PANEL_HEIGHT }} data-testid="sheet-preview">
            {plan ? (
              <table className="w-full border-collapse text-left text-xs">
                {plan.header && (
                  <thead className="sticky top-0 bg-surface">
                    <tr>
                      {plan.header.map((h, i) => (
                        <th key={i} scope="col" className="whitespace-nowrap border border-border px-2 py-1 font-semibold text-foreground">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                )}
                <tbody>
                  {shown.map((r, ri) => (
                    <tr key={ri}>
                      {Array.from({ length: width }, (_, ci) => {
                        const c = r[ci] ?? null
                        return (
                          <td key={ci} className={`max-w-64 truncate border border-border px-2 py-1 text-foreground ${typeof c === "number" ? "text-right tabular-nums" : ""}`} title={c === null ? undefined : String(c)}>
                            {c === null ? "" : String(c)}
                          </td>
                        )
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="p-4 text-sm text-muted">The sheet preview appears here.</p>
            )}
            {plan && plan.rows.length > shown.length && (
              <p className="p-2 text-xs text-muted">Showing the first {shown.length} of {plan.rows.length.toLocaleString("en-US")} rows; the file contains all of them.</p>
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
