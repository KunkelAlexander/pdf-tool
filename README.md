# PDF Tool

A browser-based PDF editor inspired by PDFsam Basic. Merge, split, reorder, rotate, and delete pages — all locally, in your browser. **Nothing is ever uploaded.**

Built with React + Vite + TypeScript, using `pdf-lib` for PDF manipulation, `pdfjs-dist` for previews, and `@dnd-kit` for drag-and-drop.

## Features

- **Import** one or more PDFs via drag-and-drop or file picker
- **Per-page thumbnails** for every page of every imported PDF
- **Larger preview** of the focused page
- **Reorder** pages by dragging
- **Rotate** pages clockwise or counter-clockwise (90° steps)
- **Delete** pages
- **Multi-select** with click, ⇧-click (range), and ⌘/Ctrl-click (toggle)
- **Mix pages from different PDFs** in any order
- **Export merged PDF** or **export only selected pages** as a separate PDF
- Works entirely offline once loaded — no backend, no telemetry

## Local development

```bash
npm install
npm run dev
```

Then open the URL Vite prints (usually `http://localhost:5173`).

To build a production bundle:

```bash
npm run build
npm run preview   # serve the built bundle locally
```

## Deploying to GitHub Pages

There are two ways:

### Option A — GitHub Actions (recommended)

A workflow is included at `.github/workflows/deploy.yml`. It:

1. Builds the site with `VITE_BASE=/<repo-name>/`
2. Uploads the `dist/` folder as a Pages artifact
3. Deploys it

To enable it:

1. Push the repo to GitHub.
2. In the repo settings → **Pages**, set the source to **GitHub Actions**.
3. Push to `main` (or run the workflow manually). The site will be live at `https://<your-user>.github.io/<repo-name>/`.

### Option B — `gh-pages` branch

```bash
# Replace "pdf-tool" with your repo name if it's different
VITE_BASE=/your-repo-name/ npm run build
npx gh-pages -d dist
```

Then in repo settings → **Pages**, set the source to the `gh-pages` branch.

### About the base path

GitHub Pages serves project sites under `/<repo-name>/`, so asset URLs need that prefix. `vite.config.ts` reads `VITE_BASE` at build time, defaulting to `/pdf-tool/`. Either pass the correct value via env var (as the workflow does), or change the default in `vite.config.ts` to match your repo.

## Project structure

```
├── index.html                 # Vite entry HTML
├── package.json
├── tsconfig.json
├── vite.config.ts             # Reads VITE_BASE for GH Pages paths
├── .github/workflows/deploy.yml
└── src/
    ├── main.tsx               # React bootstrap
    ├── styles.css             # All app styles
    ├── types/
    │   └── index.ts           # SourcePdf, PageItem
    ├── utils/
    │   ├── pdfjsSetup.ts      # Configures the pdf.js worker
    │   └── pdfUtils.ts        # loadPdfFile, renderPageToDataUrl, exportPdf
    └── components/
        ├── App.tsx            # State container + layout
        ├── Toolbar.tsx        # Top toolbar
        ├── FileImporter.tsx   # Drag-drop + file picker
        ├── PageGrid.tsx       # Sortable grid (dnd-kit)
        ├── PageThumbnail.tsx  # Single page card
        └── PreviewPanel.tsx   # Right-side large preview
```

## How it works internally

The app keeps two parallel data structures:

- **`sources`** — every PDF the user has imported, with its raw bytes (kept for re-reading at export time) and a parsed pdf.js document (used for rendering thumbnails).
- **`pages`** — the working *timeline*. Each entry is a slot referring to `(sourceId, sourcePageIndex, rotation)`. This is what gets reordered, rotated, deleted, and ultimately exported.

This separation means rearranging the output is a trivial array operation — we never copy or rewrite PDF bytes until you click Export.

Export uses pdf-lib's `copyPages` to pull each page from its source document in the timeline order. Rotation is combined with the page's intrinsic rotation so landscape source pages stay correct.

## Known limitations

This is an MVP focused on basic page-level operations. The following are intentionally out of scope for this version:

- **Encrypted/password-protected PDFs**: rejected at import with a clear error message.
- **Form fields, annotations attached at the document level, bookmarks/outlines, document metadata**: pdf-lib's `copyPages` preserves per-page content (including annotations on those pages), but it does **not** carry over outlines, document-level form state, or the document's metadata into the merged output.
- **Large PDFs**: every page is rendered to a thumbnail at import time, which can be slow for files with hundreds of pages. Thumbnails are cached per `(source, page, rotation)` combination; rotating a page re-renders only that thumbnail.
- **Memory**: source PDFs are kept fully in memory as `Uint8Array`s for the lifetime of the session. Importing many large PDFs may push browser memory limits.
- **No OCR, compression, signing, or page-content editing.** Those are explicitly out of the MVP scope.
- **Mobile layout** is functional but cramped. The app targets desktop and tablet.

## License

MIT. Use freely.
