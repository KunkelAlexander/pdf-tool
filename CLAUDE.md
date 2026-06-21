# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev        # Dev server with HMR at http://localhost:5173
npm run build      # TypeScript type-check (tsc -b) + Vite bundle
npm run preview    # Serve the built dist/ locally
npm run deploy     # build + push dist/ to gh-pages branch
```

No test suite exists. Type checking is the primary correctness gate (`tsc -b` runs as part of `build`).

## Architecture

**pdf-tool** is a browser-only PDF editor (merge, split, reorder, rotate, delete pages). No server — all processing runs in the browser.

### Data model (the core mental model)

Two parallel arrays in `App.tsx` represent everything:

- **`sources: SourcePdf[]`** — imported PDFs, each holding raw `bytes: Uint8Array` (for pdf-lib export) and a `pdfjsDoc` handle (for rendering). Defined in [src/types/index.ts](src/types/index.ts).
- **`pages: PageItem[]`** — the working timeline. Each slot references a source by `sourceId` + `sourcePageIndex` and carries an applied `rotation`. Reordering is just array mutation; pages can be duplicated without copying bytes.

This separation keeps export cheap (pdf-lib reads from source bytes on demand) and keeps renders independent of export state.

### Key modules

| File | Role |
|------|------|
| [src/components/App.tsx](src/components/App.tsx) | Root: owns `sources`, `pages`, `selectedIds`, `focusedId`, loading/banner state; all selection logic (click, shift-click, ctrl-click range) |
| [src/utils/pdfUtils.ts](src/utils/pdfUtils.ts) | `loadPdfFile()` → SourcePdf, `renderPageToDataUrl()` → PNG dataURL via pdf.js, `exportPdf()` → download via pdf-lib |
| [src/utils/pdfjsSetup.ts](src/utils/pdfjsSetup.ts) | Configures pdf.js Web Worker (must be done before any pdf.js call) |
| [src/components/PageGrid.tsx](src/components/PageGrid.tsx) | @dnd-kit sortable context; 5px pointer activation distance to avoid accidental drags |
| [src/components/PageThumbnail.tsx](src/components/PageThumbnail.tsx) | Renders single page card; thumbnails are cached per `(sourceId, pageIndex, rotation)` |
| [src/components/PreviewPanel.tsx](src/components/PreviewPanel.tsx) | Large 800px preview of focused page |

### Libraries

- **pdf-lib** — export: copies pages from source bytes, applies rotation, triggers download
- **pdfjs-dist** — rendering only: decodes pages to canvas/PNG for thumbnails and preview; runs off-main-thread via Web Worker
- **@dnd-kit** — drag-and-drop reordering

### Deployment

GitHub Actions workflow (`.github/workflows/deploy.yml`) builds on push to `main` with `VITE_BASE` set to the repo path, then deploys to GitHub Pages. The `vite.config.ts` reads `VITE_BASE` so the same source works at `/` locally and `/<repo>/` on Pages.
