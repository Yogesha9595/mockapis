"use client"

import dynamic from "next/dynamic"
import { useState, useSyncExternalStore } from "react"
import type { BeforeMount, OnMount } from "@monaco-editor/react"

/*
 * Monaco is large; load it only when a code editor is actually rendered.
 * Until it has mounted, CodeEditor shows its own static text (EditorFallback),
 * so the prerendered HTML holds real content instead of a loading message.
 */
const MonacoEditor = dynamic(() => import("@monaco-editor/react"), { ssr: false, loading: () => null })

/*
 * Static stand-in for Monaco: in the server-rendered HTML and on screen until the
 * editor mounts. Shows the current value, else the example, else the placeholder.
 * aria-hidden: the editor itself is the accessible control once it loads.
 */
function EditorFallback({ value, example, placeholder }: { value: string; example?: string; placeholder?: string }) {
  return (
    <pre
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 m-0 overflow-hidden whitespace-pre-wrap wrap-break-word p-3 pl-4 font-mono text-sm leading-relaxed ${
        value ? "text-foreground" : "text-muted"
      }`}
    >
      {value || example || placeholder || ""}
    </pre>
  )
}

/* Site theme = "dark" class on <html> (see ThemeToggle) */
function subscribeTheme(onChange: () => void) {
  const observer = new MutationObserver(onChange)
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] })
  return () => observer.disconnect()
}
const siteIsDark = () => document.documentElement.classList.contains("dark")

/*
 * JSON5 has no Monaco language, and JSON mode marks its comments and unquoted
 * keys as errors. This highlight-only definition reuses the JSON colours and
 * never validates (the tool's own parser reports errors).
 */
type Monarch = Parameters<Parameters<BeforeMount>[0]["languages"]["setMonarchTokensProvider"]>[1]
const ID = "[A-Za-z_$\\u00c0-\\uffff][\\w$\\u00c0-\\uffff]*"
const JSON5_TOKENS: Monarch = {
  tokenizer: {
    root: [
      [/\/\/.*$/, "comment"],
      [/\/\*/, "comment", "@comment"],
      [/"(?:[^"\\]|\\.)*"(?=\s*:)/, "string.key.json"],
      [/'(?:[^'\\]|\\.)*'(?=\s*:)/, "string.key.json"],
      [new RegExp(`${ID}(?=\\s*:)`), "string.key.json"],
      [/"/, "string.value.json", "@dquote"],
      [/'/, "string.value.json", "@squote"],
      [/[+-]?(?:0[xX][0-9a-fA-F]+|(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?|Infinity|NaN)/, "number"],
      [/\b(?:true|false|null)\b/, "keyword"],
      [/[{}[\]]/, "@brackets"],
      [/[,:]/, "delimiter"],
    ],
    comment: [
      [/[^*]+/, "comment"],
      [/\*\//, "comment", "@pop"],
      [/\*/, "comment"],
    ],
    dquote: [
      [/[^\\"]+/, "string.value.json"],
      [/\\./, "string.escape"],
      [/\\$/, "string.escape"],
      [/"/, "string.value.json", "@pop"],
    ],
    squote: [
      [/[^\\']+/, "string.value.json"],
      [/\\./, "string.escape"],
      [/\\$/, "string.escape"],
      [/'/, "string.value.json", "@pop"],
    ],
  },
}
const registerLanguages: BeforeMount = (monaco) => {
  if (monaco.languages.getLanguages().some((l: { id: string }) => l.id === "json5")) return
  monaco.languages.register({ id: "json5", extensions: [".json5"] })
  monaco.languages.setMonarchTokensProvider("json5", JSON5_TOKENS)
  monaco.languages.setLanguageConfiguration("json5", {
    comments: { lineComment: "//", blockComment: ["/*", "*/"] },
    brackets: [["{", "}"], ["[", "]"]],
    autoClosingPairs: [{ open: "{", close: "}" }, { open: "[", close: "]" }, { open: '"', close: '"' }, { open: "'", close: "'" }],
  })
}

interface Props {
  value: string
  onChange?: (value: string) => void
  language?: string
  readOnly?: boolean
  /** Accessible name for the editor */
  ariaLabel: string
  /** id for the plain-text <textarea>, so a visible <label htmlFor> can name it */
  id?: string
  placeholder?: string
  /** Editor height in px (default 420) */
  height?: number
  /** "dark" (default, unchanged behaviour) or "auto" to follow the site theme */
  theme?: "dark" | "auto"
  /** Render without its own border (when placed inside a bordered panel) */
  bare?: boolean
  /** Tab leaves the editor instead of inserting a tab (no keyboard trap) */
  tabMovesFocus?: boolean
  /** Called with the code editor once it is ready */
  onReady?: OnMount
  /** Shown muted while the editor loads and there is no value, e.g. the tool's worked example */
  example?: string
}

const frame =
  "rounded-lg border border-gray-300 bg-white overflow-hidden dark:border-gray-700 dark:bg-gray-950"

export default function CodeEditor({
  value,
  onChange,
  language = "json",
  readOnly = false,
  ariaLabel,
  id,
  placeholder,
  height = 420,
  theme = "dark",
  bare = false,
  tabMovesFocus = false,
  onReady,
  example,
}: Props) {
  const dark = useSyncExternalStore(subscribeTheme, siteIsDark, () => false)
  const [mounted, setMounted] = useState(false)
  const box = bare ? "bg-card" : frame

  /* Plain text: a native textarea is lighter, mobile-friendly and accessible */
  if (language === "plaintext") {
    return (
      <textarea
        id={id}
        value={value}
        onChange={(e) => onChange?.(e.target.value)}
        readOnly={readOnly}
        // A visible <label htmlFor={id}> names it when present; otherwise aria-label
        aria-label={id ? undefined : ariaLabel}
        placeholder={placeholder}
        spellCheck={false}
        style={{ height }}
        className={`${box} block w-full resize-y p-3 font-mono text-sm leading-relaxed text-foreground placeholder:text-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
          readOnly ? "bg-surface" : ""
        }`}
      />
    )
  }

  return (
    <div className={`${box} relative`} style={{ height }}>
      {!mounted && <EditorFallback value={value} example={example} placeholder={placeholder} />}
      <MonacoEditor
        loading={null}
        height="100%"
        language={language}
        theme={theme === "auto" ? (dark ? "vs-dark" : "vs") : "vs-dark"}
        value={value}
        onChange={(v) => onChange?.(v ?? "")}
        beforeMount={registerLanguages}
        onMount={(editor, monaco) => {
          setMounted(true)
          onReady?.(editor, monaco)
        }}
        options={{
          readOnly,
          ariaLabel,
          placeholder,
          minimap: { enabled: false },
          fontSize: 14,
          wordWrap: "on",
          automaticLayout: true,
          scrollBeyondLastLine: false,
          tabFocusMode: tabMovesFocus,
        }}
      />
    </div>
  )
}
