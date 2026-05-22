/**
 * Type definitions for the PDF tool.
 *
 * The data model is intentionally simple:
 * - `SourcePdf` holds the raw bytes of an imported file plus a parsed
 *   pdf.js document used for rendering thumbnails.
 * - `PageItem` is a single page slot in the working timeline (the order
 *   the user is building up). A page item references its source PDF and
 *   the page index inside that source, plus a rotation in degrees.
 *
 * Keeping rendering data (`pdfjsDoc`) separate from the page list means
 * we can freely reorder, duplicate, or delete `PageItem`s without
 * re-parsing the underlying PDF.
 */

export interface SourcePdf {
  /** Stable unique id for this source PDF. */
  id: string;
  /** Original filename, e.g. "report.pdf". */
  name: string;
  /** Raw bytes — kept so pdf-lib can re-read them at export time. */
  bytes: Uint8Array;
  /** Total page count of the original document. */
  pageCount: number;
  /**
   * Parsed pdf.js document, used only for rendering thumbnails / previews.
   * Typed as `any` to avoid leaking pdfjs-dist's internal types everywhere.
   */
  pdfjsDoc: any;
}

export interface PageItem {
  /** Stable unique id for this page slot (different from the source page index). */
  id: string;
  /** Which source PDF this page comes from. */
  sourceId: string;
  /** 0-based page index inside the source PDF. */
  sourcePageIndex: number;
  /** Rotation in degrees, normalized to {0, 90, 180, 270}. */
  rotation: 0 | 90 | 180 | 270;
}
