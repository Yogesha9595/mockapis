import type { Metadata } from "next"
import { pageMetadata } from "@/lib/site"
import ToolsHub from "./ToolsHub"

/* Server wrapper so /tools has its own metadata; the interactive hub is a client component. */
export const metadata: Metadata = pageMetadata({
  title: "All Developer Tools",
  description:
    "Every free tool on DevUtilities Lab: JSON formatter and validator, JSON/CSV/XML converters, Base64, URL and HTML encoders, JWT decoder, UUIDs and minifiers.",
  path: "/tools",
})

export default function ToolsPage() {
  return <ToolsHub />
}
