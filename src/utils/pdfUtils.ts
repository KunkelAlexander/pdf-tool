/**
 * PDF utility functions.
 *
 * Two concerns live here:
 *
 *   1. **Loading** an imported file into a `SourcePdf`. This reads the
 *      file as bytes (kept for later export with pdf-lib) AND opens it
 *      with pdf.js (kept for rendering thumbnails). Both libraries
 *      consume the bytes destructively (they take ownership of the
 *      ArrayBuffer), so we make two copies up front.
 *
 *   2. **Exporting** a new PDF from the user's page list using pdf-lib.
 *      pdf-lib's `copyPages` is the right tool here: it copies pages
 *      across documents while preserving their resources.
 */
import { PDFDocument, degrees } from 'pdf-lib';
import { pdfjsLib } from './pdfjsSetup';
import type { PageItem, SourcePdf } from '../types';

/** Generate a short random id. Good enough for in-memory keys. */
export function makeId(): string {
  return Math.random().toString(36).slice(2, 10);
}

/**
 * Load a File from the file picker / drag-drop into a SourcePdf.
 *
 * Throws a user-friendly Error if the file is encrypted or invalid so
 * the UI can surface the message directly.
 */
export async function loadPdfFile(file: File): Promise<SourcePdf> {
  const arrayBuffer = await file.arrayBuffer();

  // Two copies: pdf.js and pdf-lib both call `.transfer()` on the buffer
  // internally in some code paths, so sharing a single Uint8Array
  // between them risks one of them seeing a detached buffer later.
  const bytesForPdfLib = new Uint8Array(arrayBuffer.slice(0));
  const bytesForPdfjs = new Uint8Array(arrayBuffer.slice(0));

  let pdfjsDoc;
  try {
    const loadingTask = pdfjsLib.getDocument({ data: bytesForPdfjs });
    pdfjsDoc = await loadingTask.promise;
  } catch (err: any) {
    if (err?.name === 'PasswordException') {
      throw new Error(`"${file.name}" is password-protected. Encrypted PDFs are not supported.`);
    }
    throw new Error(`Could not read "${file.name}": ${err?.message ?? 'unknown error'}`);
  }

  return {
    id: makeId(),
    name: file.name,
    bytes: bytesForPdfLib,
    pageCount: pdfjsDoc.numPages,
    pdfjsDoc,
  };
}

/**
 * Render a single page of a SourcePdf to a data URL at the requested
 * pixel width. Used for both thumbnails and the large preview.
 *
 * `pageIndex` is 0-based to match the rest of the app; pdf.js itself
 * uses 1-based indices internally.
 */
export async function renderPageToDataUrl(
  source: SourcePdf,
  pageIndex: number,
  targetWidth: number,
  rotation: 0 | 90 | 180 | 270 = 0,
): Promise<string> {
  const page = await source.pdfjsDoc.getPage(pageIndex + 1);

  // We pass the user-applied rotation directly to pdf.js so the
  // thumbnail visually matches what the exported PDF will look like.
  // pdf.js adds it to the page's intrinsic rotation.
  const baseViewport = page.getViewport({ scale: 1, rotation });
  const scale = targetWidth / baseViewport.width;
  const viewport = page.getViewport({ scale, rotation });

  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(viewport.width);
  canvas.height = Math.ceil(viewport.height);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not get 2D canvas context');

  await page.render({ canvasContext: ctx, viewport }).promise;
  return canvas.toDataURL('image/png');
}

/**
 * Build and download a new PDF from the supplied page list.
 *
 * Strategy:
 *  - Open every distinct source PDF once with pdf-lib (caching by
 *    sourceId) so we don't reparse for every page.
 *  - Use `copyPages` to pull each page in order. pdf-lib preserves
 *    page resources (fonts, images, annotations on the page) during
 *    the copy.
 *  - Apply the user-chosen rotation. pdf-lib's setRotation REPLACES
 *    rather than adds, so we combine with the original rotation.
 */
export async function exportPdf(
  pages: PageItem[],
  sources: SourcePdf[],
  filename: string,
): Promise<void> {
  if (pages.length === 0) {
    throw new Error('No pages to export. Add at least one page first.');
  }

  const outDoc = await PDFDocument.create();
  const sourceDocCache = new Map<string, PDFDocument>();

  // Load every distinct source we'll need.
  const neededSourceIds = new Set(pages.map((p) => p.sourceId));
  for (const sid of neededSourceIds) {
    const src = sources.find((s) => s.id === sid);
    if (!src) throw new Error('Internal error: missing source PDF for export.');
    // Slice to a fresh copy because pdf-lib may detach the buffer.
    const doc = await PDFDocument.load(src.bytes.slice(0), { ignoreEncryption: false });
    sourceDocCache.set(sid, doc);
  }

  // Copy pages one by one, preserving order.
  for (const item of pages) {
    const srcDoc = sourceDocCache.get(item.sourceId)!;
    const [copied] = await outDoc.copyPages(srcDoc, [item.sourcePageIndex]);
    if (item.rotation !== 0) {
      // Combine with the page's existing rotation (some source PDFs
      // have non-zero rotation baked in for landscape pages).
      const existing = copied.getRotation().angle;
      copied.setRotation(degrees((existing + item.rotation) % 360));
    }
    outDoc.addPage(copied);
  }

  const bytes = await outDoc.save();
  triggerDownload(bytes, filename);
}

/** Trigger a browser download for the given bytes. */
function triggerDownload(bytes: Uint8Array, filename: string): void {
  // Copy into a fresh ArrayBuffer so the Blob constructor sees a
  // standard ArrayBuffer (not a SharedArrayBuffer or detached buffer).
  const buffer = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(buffer).set(bytes);
  const blob = new Blob([buffer], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  // Revoke after a tick so Safari has time to start the download.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
