import { Children, isValidElement, type ReactNode } from "react"
import Link from "next/link"
import Image from "next/image"
import { headingId } from "@/lib/blog/content"
import { liveToolLinks } from "@/data/tools"
import AdSlot from "@/components/ads/AdSlot"
import { ARTICLE_ADS } from "@/lib/ads"

/*
 * Components available inside content/learn/*.mdx.
 *
 * next-mdx-remote v6 removes JavaScript expressions ({...}) from MDX by default,
 * so every component here takes plain string props or children only.
 * All are server components: no client JavaScript, nothing loaded from third parties.
 */

/* ---------------- HEADINGS WITH ANCHORS ---------------- */

/** Plain text of rendered children (for heading ids). */
function textOf(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node)
  if (Array.isArray(node)) return node.map(textOf).join("")
  if (isValidElement<{ children?: ReactNode }>(node)) return textOf(node.props.children)
  return ""
}

function H2({ children }: { children?: ReactNode }) {
  return <h2 id={headingId(textOf(children))}>{children}</h2>
}

function H3({ children }: { children?: ReactNode }) {
  return <h3 id={headingId(textOf(children))}>{children}</h3>
}

/** Wide tables scroll sideways on phones instead of breaking the layout. */
function Table({ children }: { children?: ReactNode }) {
  return (
    <div className="overflow-x-auto">
      <table>{children}</table>
    </div>
  )
}

/* ---------------- CALLOUTS ---------------- */

const CALLOUT_STYLES = {
  info: { box: "border-info-border bg-info-bg", title: "text-info", label: "Note" },
  tip: { box: "border-success-border bg-success-bg", title: "text-success", label: "Tip" },
  warning: { box: "border-warning-border bg-warning-bg", title: "text-warning", label: "Warning" },
  danger: { box: "border-danger-border bg-danger-bg", title: "text-danger", label: "Security" },
} as const

/** <Callout type="tip" title="Optional title">Markdown…</Callout> */
function Callout({ type = "info", title, children }: { type?: keyof typeof CALLOUT_STYLES; title?: string; children?: ReactNode }) {
  const s = CALLOUT_STYLES[type] ?? CALLOUT_STYLES.info
  return (
    <aside className={`callout my-6 rounded-xl border px-5 py-4 ${s.box}`}>
      <p className={`mb-1! text-sm! font-semibold ${s.title}`}>{title ?? s.label}</p>
      <div className="callout-body">{children}</div>
    </aside>
  )
}

/** Short answer-first summary at the top of a guide. */
function KeyTakeaways({ children }: { children?: ReactNode }) {
  return (
    <section aria-label="Key takeaways" className="callout my-8 rounded-xl border border-border bg-card px-5 py-4 shadow-card">
      <p className="mb-2! text-sm! font-semibold uppercase tracking-wide text-foreground">Key takeaways</p>
      <div className="callout-body">{children}</div>
    </section>
  )
}

/* ---------------- FIGURE ---------------- */

/** Wraps a diagram with a caption: <Figure caption="…"><Sequence …/></Figure> */
function Figure({ caption, children }: { caption?: string; children?: ReactNode }) {
  return (
    <figure className="my-8">
      <div className="rounded-xl border border-border bg-card p-4 sm:p-6">{children}</div>
      {caption && <figcaption className="mt-2 text-center text-sm text-muted">{caption}</figcaption>}
    </figure>
  )
}

/* ---------------- IMAGE ---------------- */

/**
 * A screenshot or diagram from public/learn/<slug>/, lazy-loaded with fixed
 * dimensions (no layout shift). Props are strings because MDX expressions are off:
 * <GuideImage src="/learn/jwt-explained/jwt-parts.svg" width="960" height="420" alt="…" caption="…" />
 */
function GuideImage({ src, alt, width, height, caption }: { src: string; alt: string; width: string; height: string; caption?: string }) {
  return (
    <figure className="my-8">
      {/* Links to the full-size file: wide diagrams are small on phones */}
      <a href={src} target="_blank" rel="noopener" className="block">
        <Image
          src={src}
          alt={alt}
          width={Number(width)}
          height={Number(height)}
          loading="lazy"
          sizes="(min-width: 768px) 768px, 100vw"
          className="h-auto w-full rounded-xl border border-border"
        />
        <span className="sr-only"> (opens full size in a new tab)</span>
      </a>
      {caption && (
        <figcaption className="mt-2 text-center text-sm text-muted">
          {caption}
          <span className="sm:hidden"> Tap the image to enlarge it.</span>
        </figcaption>
      )}
    </figure>
  )
}

/* ---------------- FLOW DIAGRAM ---------------- */

/** One box in a <Flow>: <Step title="Client">What happens here</Step> */
function Step({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <>
      <span className="block text-sm font-semibold text-foreground">{title}</span>
      {children && <span className="mt-1 block text-xs leading-snug text-muted">{children}</span>}
    </>
  )
}

/**
 * Boxes connected by arrows: left to right on wide screens, top to bottom on phones.
 * <Flow title="Accessible name"><Step title="A">…</Step><Step title="B">…</Step></Flow>
 */
function Flow({ title, children }: { title?: string; children?: ReactNode }) {
  const steps = Children.toArray(children).filter(isValidElement)
  return (
    <ol aria-label={title} className="flow-diagram m-0! flex list-none! flex-col items-stretch gap-0 p-0! md:flex-row md:items-center">
      {steps.map((step, i) => (
        <li key={i} className="m-0! flex flex-col items-center md:flex-1 md:flex-row">
          <div className="w-full rounded-lg border border-border bg-surface px-3 py-3 text-center">{step}</div>
          {i < steps.length - 1 && (
            <span aria-hidden="true" className="px-2 py-1 text-lg leading-none text-muted">
              <span className="md:hidden">↓</span>
              <span className="hidden md:inline">→</span>
            </span>
          )}
        </li>
      ))}
    </ol>
  )
}

/* ---------------- SEQUENCE DIAGRAM ---------------- */

type MsgProps = { from: string; to: string; reply?: boolean; children?: ReactNode }

/** One arrow in a <Sequence>: <Msg from="Client" to="API">POST /login</Msg>, add `reply` for a dashed return arrow. */
const Msg = (() => null) as (props: MsgProps) => null // drawn by <Sequence>, which reads its props

/**
 * Sequence diagram as inline SVG (scales to the column width, follows the theme).
 * <Sequence actors="Client,API,Database" title="…"><Msg from="Client" to="API">GET /users</Msg>…</Sequence>
 */
function Sequence({ actors, title, children }: { actors: string; title?: string; children?: ReactNode }) {
  const names = actors.split(",").map((a) => a.trim()).filter(Boolean)
  const messages = Children.toArray(children)
    .filter((c): c is React.ReactElement<MsgProps> => isValidElement(c))
    .map((c) => ({ ...c.props, label: textOf(c.props.children) }))

  const COL = 200
  const width = names.length * COL
  const top = 60
  const ROW = 48
  const height = top + messages.length * ROW + 24
  const x = (name: string) => {
    const i = names.indexOf(name)
    return (i < 0 ? 0 : i) * COL + COL / 2
  }

  const describe = messages.map((m) => `${m.from} to ${m.to}: ${m.label}`).join(". ")

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={`${title ? `${title}. ` : ""}${describe}`}
      className="h-auto w-full"
      style={{ maxWidth: width, margin: "0 auto", display: "block" }}
    >
      {names.map((name) => (
        <g key={name}>
          <line x1={x(name)} y1={44} x2={x(name)} y2={height - 8} style={{ stroke: "var(--border)" }} strokeWidth={2} strokeDasharray="4 4" />
          <rect x={x(name) - 80} y={6} width={160} height={38} rx={8} style={{ fill: "var(--surface)", stroke: "var(--border)" }} />
          <text x={x(name)} y={30} textAnchor="middle" fontSize={14} fontWeight={600} style={{ fill: "var(--foreground)" }}>
            {name}
          </text>
        </g>
      ))}
      {messages.map((m, i) => {
        const y = top + i * ROW + 26
        const x1 = x(m.from)
        const x2 = x(m.to)
        const dir = x2 >= x1 ? 1 : -1
        const tip = x2 - dir * 2
        const colour = m.reply ? "var(--muted)" : "var(--primary)"
        if (x1 === x2) {
          // Self-message: a small loop beside the lifeline (on the left for the last actor, so the label fits)
          const s = names.indexOf(m.from) === names.length - 1 ? -1 : 1
          return (
            <g key={i}>
              <path d={`M ${x1} ${y - 12} h ${s * 28} v 18 h ${-s * 18}`} fill="none" style={{ stroke: colour }} strokeWidth={2} />
              <polygon points={`${x1 + s * 2},${y + 6} ${x1 + s * 12},${y + 1} ${x1 + s * 12},${y + 11}`} style={{ fill: colour }} />
              <text x={x1 + s * 36} y={y + 2} textAnchor={s === 1 ? "start" : "end"} fontSize={12} style={{ fill: "var(--foreground)" }}>
                {m.label}
              </text>
            </g>
          )
        }
        return (
          <g key={i}>
            <text x={(x1 + x2) / 2} y={y - 8} textAnchor="middle" fontSize={12} style={{ fill: "var(--foreground)" }}>
              {m.label}
            </text>
            <line x1={x1} y1={y} x2={tip - dir * 8} y2={y} style={{ stroke: colour }} strokeWidth={2} strokeDasharray={m.reply ? "6 4" : undefined} />
            <polygon points={`${tip},${y} ${tip - dir * 10},${y - 5} ${tip - dir * 10},${y + 5}`} style={{ fill: colour }} />
          </g>
        )
      })}
    </svg>
  )
}

/* ---------------- TOOL LINK ---------------- */

/**
 * Card linking to one of our live tools: <ToolCTA slug="json-formatter">Why it helps here</ToolCTA>.
 * Renders nothing for a tool that isn't live, so an article can never link to a 404.
 */
function ToolCTA({ slug, children }: { slug: string; children?: ReactNode }) {
  const tool = liveToolLinks().find((t) => t.slug === slug)
  if (!tool) return null
  return (
    <aside className="callout my-6 flex flex-col gap-3 rounded-xl border border-success-border bg-success-bg px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p className="mb-1! text-sm! font-semibold text-foreground">Try it: {tool.name}</p>
        <div className="callout-body text-sm">{children ?? <p>{tool.description}</p>}</div>
      </div>
      <Link
        href={tool.href}
        className="inline-flex shrink-0 items-center justify-center rounded-control bg-primary px-4 py-2 text-sm font-medium text-primary-foreground! no-underline! hover:bg-primary-hover hover:text-primary-foreground!"
      >
        Open the tool
      </Link>
    </aside>
  )
}

/** Options for one article's render: where in-content ads go (see articleAdPositions in lib/ads.ts). */
type MdxOptions = { adBeforeHeadings?: string[]; adPreview?: boolean }

/**
 * Components for one article. `##` headings listed in adBeforeHeadings get the
 * in-content ad unit placed immediately before them.
 */
export function createMdxComponents({ adBeforeHeadings = [], adPreview = false }: MdxOptions = {}) {
  const adIds = new Set(adBeforeHeadings)
  function H2WithAd({ children }: { children?: ReactNode }) {
    const heading = <H2>{children}</H2>
    if (!adIds.has(headingId(textOf(children)))) return heading
    return (
      <>
        <AdSlot {...ARTICLE_ADS.articleInContent} name="articleInContent" preview={adPreview} />
        {heading}
      </>
    )
  }
  return { ...mdxComponents, h2: H2WithAd }
}

export const mdxComponents = {
  h2: H2,
  h3: H3,
  table: Table,
  Table,
  Callout,
  KeyTakeaways,
  Figure,
  GuideImage,
  Flow,
  Step,
  Sequence,
  Msg,
  ToolCTA,
}
