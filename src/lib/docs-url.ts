const defaultDocsUrl = 'https://docs.godoxy.dev'

/**
 * URL of the docs for the running GoDoxy version.
 *
 * The docs site serves each GoDoxy release line at the same URLs and picks the
 * line from `?version=`, falling back to the latest docs for versions it does
 * not know (such as nightly builds). An empty version opens the latest docs.
 */
export function docsUrl(
  version: string,
  base = import.meta.env.VITE_DOCS_URL || defaultDocsUrl
): string {
  if (!version) return base
  const url = new URL(base)
  url.searchParams.set('version', version)
  return url.toString()
}
