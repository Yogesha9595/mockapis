import Link from "next/link"
import { OWNER } from "@/lib/site"
import { formatDate } from "@/lib/blog/content"

/*
 * Byline under a guide's H1: author (links to /about), published and updated
 * dates, and reading time. Dates come from the guide's frontmatter
 * (publishedAt / updatedAt, taken from git history).
 */
export function ArticleMeta({
  published,
  updated,
  readingTime,
  category,
}: {
  published: string
  updated: string
  readingTime: string
  category?: string
}) {
  const items = [
    <>
      By{" "}
      <Link href="/about" rel="author" className="font-medium text-foreground hover:text-primary hover:underline">
        {OWNER.name}
      </Link>
    </>,
    <>
      Published <time dateTime={published}>{formatDate(published)}</time>
    </>,
    // Only when it differs: "Updated" with the same date adds nothing
    ...(updated !== published
      ? [
          <>
            Updated <time dateTime={updated}>{formatDate(updated)}</time>
          </>,
        ]
      : []),
    <>{readingTime}</>,
    ...(category ? [<span key="category" className="capitalize">{category}</span>] : []),
  ]

  return (
    <p className="mb-8 flex flex-wrap items-center gap-x-2 gap-y-1 border-b border-border pb-4 text-sm text-muted">
      {items.map((item, i) => (
        <span key={i} className="inline-flex items-center gap-x-2">
          {i > 0 && <span aria-hidden="true">·</span>}
          <span>{item}</span>
        </span>
      ))}
    </p>
  )
}

/* Short author note at the end of a guide. */
export function AuthorBox() {
  return (
    <aside aria-label="About the author" className="mt-12 flex gap-4 rounded-xl border border-border bg-card p-5">
      <span
        aria-hidden="true"
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground"
      >
        {OWNER.name
          .split(" ")
          .map((w) => w[0])
          .join("")}
      </span>
      <div className="text-sm leading-relaxed">
        <p className="font-semibold text-foreground">
          <Link href="/about" rel="author" className="hover:text-primary hover:underline">
            {OWNER.name}
          </Link>
        </p>
        <p className="mt-1 text-muted">
          Software test engineer (QA) in {OWNER.locality}. I test APIs and the data they send every day, and build the
          tools on this site to make that work faster.{" "}
          <Link href="/about" className="font-medium text-primary hover:underline">
            More about me →
          </Link>
        </p>
      </div>
    </aside>
  )
}
