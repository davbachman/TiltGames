import {readFileSync} from 'node:fs'

// The page and its styles share a directory, so font and art URLs stay
// relative to the same location. Preserve the original cascade order.
export function renderPage(file, version) {
  const html = readFileSync(file,'utf8').replace(
    /<link rel="stylesheet" href="([a-z-]+\.css)">/g,
    (_,css) => '<style>\n' + readFileSync(css,'utf8') + '\n</style>'
  )
  // Keep game links and scripts tied to the same Pages release.
  if (!version) return html
  return html.replace(/(src="assets\/[a-z]+\.js|href="[a-z]+\.html)"/g, '$1?v=' + version + '"')
}
