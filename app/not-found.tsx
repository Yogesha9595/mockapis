import type { Metadata } from "next"
import Link from "next/link"
import { ArrowRight } from "lucide-react"
import ToolSearch from "@/components/home/ToolSearch"
import { liveToolLinks } from "@/data/tools"

/*
 * Custom 404. The static export writes it to out/404.html, which Cloudflare Pages
 * serves (with status 404) for any path that has no page.
 */
export const metadata: Metadata = {
  title: "Page not found",
  description: "This page doesn't exist. Search the free developer tools or open one of the most used ones.",
  // Overrides the root layout's "index, follow"; Next.js adds its own noindex too
  robots: { index: false, follow: true },
}

const POPULAR = [
  "json-formatter",
  "json-validator",
  "jwt-decoder",
  "base64-decoder",
  "url-encoder",
  "timestamp-converter",
  "uuid-generator",
  "sql-formatter",
  "json-to-csv",
]

export default function NotFound() {
  const live = liveToolLinks()
  const popular = POPULAR.map((slug) => live.find((t) => t.slug === slug)).filter((t) => t !== undefined)

  return (
    <div className="mx-auto max-w-3xl space-y-10 py-12">
      <header className="space-y-3">
        <p className="font-mono text-sm font-semibold text-primary">404</p>
        <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">Page not found</h1>
        <p className="text-lg leading-relaxed text-muted">
          The page you asked for doesn&apos;t exist or has moved. Search for the tool you need, or start from one of
          the most used ones below.
        </p>
      </header>

      <ToolSearch tools={live} />

      <section aria-labelledby="popular" className="space-y-4">
        <h2 id="popular" className="text-xl font-semibold tracking-tight text-foreground">Popular tools</h2>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {popular.map((t) => (
            <li key={t.slug}>
              <Link
                href={t.href}
                className="block h-full rounded-xl border border-border bg-card p-4 transition-colors hover:border-primary"
              >
                <span className="block font-medium text-foreground">{t.name}</span>
                <span className="mt-1 block text-sm text-muted line-clamp-2">{t.description}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <nav aria-label="Other pages" className="flex flex-wrap gap-x-6 gap-y-2 border-t border-border pt-6 text-sm">
        {[
          { href: "/", label: "Home" },
          { href: "/tools", label: `All ${live.length} tools` },
          { href: "/learn", label: "Developer guides" },
          { href: "/http-status-codes", label: "HTTP status codes" },
        ].map((l) => (
          <Link key={l.href} href={l.href} className="inline-flex items-center gap-1 font-medium text-primary hover:underline">
            {l.label} <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        ))}
      </nav>
    </div>
  )
}
