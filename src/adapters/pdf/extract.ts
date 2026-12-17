import { getDocument, GlobalWorkerOptions, PDFWorker, Util, type PDFPageProxy } from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { PreviewError, linesOf, type Token } from './rows'

GlobalWorkerOptions.workerSrc = workerUrl
export const limits = { mib: 10, pages: 100, rows: 25000 }
export const prepareWorker = () => new PDFWorker({ verbosity: 0 })

async function tokensFor(page: PDFPageProxy): Promise<Token[]> {
  const content = await page.getTextContent()
  const items = content.items.filter(item => 'str' in item && item.str.trim())
  const view = page.getViewport({ scale: 1 })
  const tokens: Token[] = []
  for (const item of items) {
    if (!('str' in item)) continue
    const [a,b,,,left,top] = Util.transform(view.transform, item.transform)
    // Undo residual quarter turns when the page and the text have different orientations.
    const angle = Math.round(Math.atan2(b,a) * 2 / Math.PI)
    const { width:w, height:h } = view
    const [x,y,width,height] = angle === 1 ? [top,w-left,h,w]
      : angle === -1 ? [h-top,left,h,w]
      : angle === 0 ? [left,top,w,h] : [w-left,h-top,w,h]
    const token = {
      page: page.pageNumber, text: item.str.trim(), transform: item.transform,
      x: x / width, y: y / height,
      width: item.width * page.userUnit / width, height: item.height * page.userUnit / height,
    }
    if (![token.x,token.y,token.width,token.height].every(Number.isFinite) ||
        token.height <= 0 || token.text.includes('\uFFFD')) {
      throw new PreviewError('Page ' + page.pageNumber + ' — Unreadable text. Try a different export.')
    }
    tokens.push(token)
  }
  return tokens
}

export async function extract(file: File, worker: PDFWorker, signal: AbortSignal,
  report: (progress: string) => void, max = limits) {
  if (!/\.pdf$/i.test(file.name)) throw new PreviewError('Select a .pdf file.')
  if (file.size > max.mib * 1024 ** 2) throw new PreviewError('File too large. Choose a smaller statement.')
  const bytes = new Uint8Array(await file.arrayBuffer())
  signal.throwIfAborted()
  if (String.fromCharCode(...bytes.subarray(0,5)) !== '%PDF-') throw new PreviewError('Invalid PDF signature. Export the statement again.')
  const hash = await crypto.subtle.digest("SHA-256",bytes)
  const fileHash = Array.from(new Uint8Array(hash),n => n.toString(16).padStart(2,"0")).join("")
  signal.throwIfAborted()
  const task = getDocument({ data: bytes, worker, stopAtErrors: true, verbosity: 0,
    useSystemFonts: true, useWorkerFetch: false, useWasm: false, disableFontFace: true })
  let disposal: Promise<void> | undefined
  const dispose = () => { disposal ??= task.destroy().catch(() => {}) }
  signal.addEventListener('abort', dispose, { once: true })
  let number = 0
  try {
    const pdf = await task.promise
    if (!pdf.numPages || pdf.numPages > max.pages) throw new PreviewError('Invalid page count. Choose a shorter statement.')
    const pages: Token[][][] = []
    for (number = 1; number <= pdf.numPages; number++) {
      signal.throwIfAborted()
      report('Reading page ' + number + ' of ' + pdf.numPages)
      const page = await pdf.getPage(number)
      try {
        const tokens = await tokensFor(page)
        signal.throwIfAborted()
        if (!tokens.length) throw new PreviewError("Page " + number + " — No selectable text. Choose a text PDF.")
        pages.push(linesOf(tokens))
      } finally {
        page.cleanup()
      }
    }
    return {pages,fileHash}
  } catch (error) {
    signal.throwIfAborted()
    if (error instanceof PreviewError) throw error
    if (error instanceof Error && error.name === 'PasswordException') {
      throw new PreviewError('Protected PDF. Choose a password-free export.')
    }
    throw new PreviewError((number ? 'Page ' + number + ' — ' : '') + 'Cannot read this PDF. Try a fresh text export.')
  } finally {
    signal.removeEventListener('abort', dispose)
    dispose()
    await disposal
  }
}
