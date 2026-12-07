import type { Metadata } from "next"

/**
 * Single source of truth for the site's public identity.
 * Every canonical URL, sitemap entry, Open Graph URL and JSON-LD URL
 * must be built from these values.
 */
export const SITE_URL = "https://devutilitieslab.com"
export const SITE_NAME = "DevUtilities Lab"
export const DEFAULT_OG_IMAGE = "/og-image.png"

/**
 * Homepage title and site description: defined here only.
 * Used by the root layout (site-wide defaults) and the homepage.
 * Describe only tools that are live today (status "live" in data/tools.ts).
 */
export const HOME_TITLE = `${SITE_NAME} – Free Developer Tools & Utilities`
export const SITE_DESCRIPTION =
  "Free browser-based developer tools: format and validate JSON, convert JSON, CSV and XML, encode Base64 and URLs, decode JWTs, generate UUIDs and minify code."

/** Absolute URL for a site path, e.g. absoluteUrl("/learn") */
export function absoluteUrl(path = "/"): string {
  if (path === "/" || path === "") return SITE_URL
  return `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`
}

/** Public contact address (shown with <PlainEmail> so Cloudflare doesn't obfuscate it). */
export const CONTACT_EMAIL = "hello@devutilitieslab.com"

/** The person who runs the site (shown on /about, referenced as founder and author). */
export const OWNER = {
  name: "Yogesh Athawale",
  jobTitle: "Software Test Engineer (QA)",
  locality: "Mumbai",
  region: "Maharashtra",
  country: "IN",
  github: "https://github.com/devutilitieslab",
} as const

/** Stable JSON-LD id for the owner, so other schema blocks can point to the same Person. */
export const OWNER_ID = `${SITE_URL}/about#person`

/** Short Person reference for founder/author fields. The full Person is on /about. */
export const ownerRef = { "@type": "Person", "@id": OWNER_ID, name: OWNER.name, url: absoluteUrl("/about") } as const

type PageMetadataInput = {
  title: string
  description: string
  /** Site-relative path of the page, e.g. "/about" */
  path: string
  ogType?: "website" | "article"
  /** Keep the page reachable but out of search results: robots "noindex, follow" */
  noindex?: boolean
  /** With noindex: also tell crawlers not to follow links: robots "noindex, nofollow" */
  nofollow?: boolean
  /** With ogType "article": ISO dates and section for the Open Graph article tags */
  article?: { publishedTime?: string; modifiedTime?: string; section?: string }
  /** Page-specific social image (site-relative URL); defaults to DEFAULT_OG_IMAGE */
  image?: { url: string; alt: string; width?: number; height?: number }
}

/**
 * Page metadata with a self-referencing canonical URL plus complete
 * Open Graph / Twitter blocks (Next.js replaces, not merges, these objects
 * from the parent layout, so each page must supply them in full).
 */
export function pageMetadata({
  title,
  description,
  path,
  ogType = "website",
  noindex = false,
  nofollow = false,
  article,
  image,
}: PageMetadataInput): Metadata {
  const ogImage = image ?? { url: DEFAULT_OG_IMAGE, alt: SITE_NAME }
  return {
    title,
    description,
    // No meta keywords anywhere on the site (search engines ignore them)
    ...(noindex ? { robots: { index: false, follow: !nofollow } } : {}),
    alternates: { canonical: path },
    openGraph: {
      type: ogType,
      url: path,
      siteName: SITE_NAME,
      title,
      description,
      images: [ogImage],
      ...(ogType === "article" && article ? article : {}),
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImage.url],
    },
  }
}
