/**
 * Empty stand-in for Node's fs in browser bundles (see turbopack.resolveAlias in next.config.ts).
 * @prettier/plugin-php imports fs only to look for a composer.json when phpVersion is "auto";
 * lib/tools/codeFormat.ts always passes an explicit phpVersion, so it is never called.
 */
const empty = {}
export default empty
