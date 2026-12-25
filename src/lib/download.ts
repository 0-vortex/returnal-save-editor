import { zip } from './zip'

// Hands a file to the browser as a download. What happens to it next is the user's call.
export function download(name: string, data: Uint8Array | string, type = 'application/octet-stream'): void {
  const blob = new Blob([typeof data === 'string' ? data : data.slice()], { type })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** One file as itself; several as one zip, since browsers hold back (or block) every download
 *  after the first that a single click starts. Returns the name of what was downloaded. */
export function downloadFiles(zipName: string, files: Map<string, Uint8Array>): string {
  if (files.size === 1) {
    const [[name, bytes]] = [...files]
    download(name, bytes)
    return name
  }
  download(zipName, zip([...files].map(([name, data]) => ({ name, data }))), 'application/zip')
  return zipName
}
