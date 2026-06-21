import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Toolbar } from './Toolbar';
import { FileImporter } from './FileImporter';
import { PageGrid } from './PageGrid';
import { PreviewPanel } from './PreviewPanel';
import { exportPdf, loadPdfFile, makeId } from '../utils/pdfUtils';
import type { PageItem, SourcePdf } from '../types';

/**
 * Top-level state container.
 *
 * State shape:
 *   - `sources`: every PDF the user has imported.
 *   - `pages`: the current working timeline — an ordered list of page
 *     slots. Each slot is a reference to (sourceId, sourcePageIndex)
 *     plus a rotation.
 *   - `selectedIds`: which page slots are selected (multi-select).
 *   - `focusedId`: which page is shown in the large preview panel.
 *
 * Why two separate collections (sources vs pages)?
 *   - It lets the same source page appear multiple times in the
 *     output (e.g. duplicate a cover page) without copying bytes.
 *   - It cleanly separates "what files exist" from "what the output
 *     looks like", which makes reorder/delete/rotate trivial state
 *     updates.
 */
export function App() {
  const [sources, setSources] = useState<SourcePdf[]>([]);
  const [pages, setPages] = useState<PageItem[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [banner, setBanner] = useState<{ kind: 'info' | 'error'; text: string } | null>(null);

  // Track the last clicked id for shift-range selection.
  const lastClickedRef = useRef<string | null>(null);
  // Allow the toolbar's "Add PDFs" button to trigger the hidden file picker
  // that lives inside the FileImporter component.
  const pickerRef = useRef<(() => void) | null>(null);

  /** Add one or more PDFs to the working set. */
  const handleAddFiles = useCallback(async (files: File[]) => {
    setLoading(true);
    setBanner(null);
    const newSources: SourcePdf[] = [];
    const newPages: PageItem[] = [];
    const errors: string[] = [];

    for (const file of files) {
      try {
        const src = await loadPdfFile(file);
        newSources.push(src);
        for (let i = 0; i < src.pageCount; i++) {
          newPages.push({
            id: makeId(),
            sourceId: src.id,
            sourcePageIndex: i,
            rotation: 0,
          });
        }
      } catch (err: any) {
        errors.push(err?.message ?? `Could not load ${file.name}`);
      }
    }

    if (newSources.length > 0) {
      setSources((prev) => [...prev, ...newSources]);
      setPages((prev) => [...prev, ...newPages]);
    }
    if (errors.length > 0) {
      setBanner({ kind: 'error', text: errors.join('  ·  ') });
    }
    setLoading(false);
  }, []);

  /** Click handler with shift / cmd / plain modes. */
  const handleSelect = useCallback(
    (id: string, mode: 'replace' | 'toggle' | 'range') => {
      // Capture before the async setSelectedIds callback runs — by the time
      // React invokes the updater function, lastClickedRef.current has already
      // been overwritten to `id` at the bottom of this function.
      const lastId = lastClickedRef.current;
      setFocusedId(id);
      setSelectedIds((prev) => {
        const next = new Set(prev);
        if (mode === 'toggle') {
          if (next.has(id)) next.delete(id);
          else next.add(id);
        } else if (mode === 'range' && lastId) {
          // Select everything between lastClicked and id in the current page list.
          const a = pages.findIndex((p) => p.id === lastId);
          const b = pages.findIndex((p) => p.id === id);
          if (a >= 0 && b >= 0) {
            const [from, to] = a < b ? [a, b] : [b, a];
            for (let i = from; i <= to; i++) next.add(pages[i].id);
          } else {
            next.clear();
            next.add(id);
          }
        } else {
          next.clear();
          next.add(id);
        }
        return next;
      });
      lastClickedRef.current = id;
    },
    [pages],
  );

  const handleReorder = useCallback((newPages: PageItem[]) => {
    setPages(newPages);
  }, []);

  /** Rotate every selected page. */
  const handleRotate = useCallback(
    (direction: 'cw' | 'ccw') => {
      setPages((prev) =>
        prev.map((p) => {
          if (!selectedIds.has(p.id)) return p;
          const delta = direction === 'cw' ? 90 : 270; // ccw == +270 mod 360
          const next = ((p.rotation + delta) % 360) as 0 | 90 | 180 | 270;
          return { ...p, rotation: next };
        }),
      );
    },
    [selectedIds],
  );

  /** Delete every selected page. */
  const handleDelete = useCallback(() => {
    setPages((prev) => prev.filter((p) => !selectedIds.has(p.id)));
    setSelectedIds(new Set());
    setFocusedId(null);
  }, [selectedIds]);

  /** Clear everything — pages AND imported sources. */
  const handleClear = useCallback(() => {
    if (!confirm('Remove all pages and imported PDFs?')) return;
    setPages([]);
    setSources([]);
    setSelectedIds(new Set());
    setFocusedId(null);
  }, []);

  const handleExportAll = useCallback(async () => {
    try {
      setBanner(null);
      await exportPdf(pages, sources, 'merged.pdf');
    } catch (err: any) {
      setBanner({ kind: 'error', text: err?.message ?? 'Export failed' });
    }
  }, [pages, sources]);

  const handleExportSelected = useCallback(async () => {
    try {
      setBanner(null);
      // Preserve the user's current ordering, not click order.
      const selected = pages.filter((p) => selectedIds.has(p.id));
      await exportPdf(selected, sources, 'selection.pdf');
    } catch (err: any) {
      setBanner({ kind: 'error', text: err?.message ?? 'Export failed' });
    }
  }, [pages, sources, selectedIds]);

  // Keyboard shortcuts: Delete/Backspace → delete selection, Arrow keys → navigate pages.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      // Ignore when focus is inside an input/textarea/button so shortcuts
      // don't fire while the user is typing or activating controls.
      const tag = (e.target as HTMLElement).tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'BUTTON' || tag === 'SELECT') return;

      if (e.key === 'Delete' || e.key === 'Backspace') {
        setPages((prev) => prev.filter((p) => !selectedIds.has(p.id)));
        setSelectedIds(new Set());
        setFocusedId(null);
        return;
      }

      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault();
        setPages((prev) => {
          if (prev.length === 0) return prev;
          const currentIdx = focusedId ? prev.findIndex((p) => p.id === focusedId) : -1;
          const nextIdx =
            e.key === 'ArrowRight'
              ? Math.min(prev.length - 1, currentIdx + 1)
              : Math.max(0, currentIdx - 1);
          const target = prev[nextIdx];
          setFocusedId(target.id);
          setSelectedIds(new Set([target.id]));
          return prev;
        });
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [selectedIds, focusedId]);

  // Group pages by source for the labelled section display. We
  // preserve source insertion order, not page order, because the
  // "section headers" are really showing "here are the files you
  // imported" — separate from the working timeline grid below.
  const pagesBySource = useMemo(() => {
    const map = new Map<string, PageItem[]>();
    for (const p of pages) {
      const arr = map.get(p.sourceId) ?? [];
      arr.push(p);
      map.set(p.sourceId, arr);
    }
    return map;
  }, [pages]);

  const focusedPage = focusedId ? pages.find((p) => p.id === focusedId) ?? null : null;
  const focusedSource = focusedPage ? sources.find((s) => s.id === focusedPage.sourceId) ?? null : null;

  return (
    <div className="app">
      <Toolbar
        pageCount={pages.length}
        selectionCount={selectedIds.size}
        canExport={pages.length > 0}
        onAddPdfs={() => pickerRef.current?.()}
        onRotate={handleRotate}
        onDelete={handleDelete}
        onExportAll={handleExportAll}
        onExportSelected={handleExportSelected}
        onClear={handleClear}
      />

      {/* Hidden file input lives here so it isn't conditional on the dropzone being visible. */}
      <FileImporter onFiles={handleAddFiles} variant="invisible" pickerRef={pickerRef} />

      {banner && (
        <div className={`banner ${banner.kind}`} role="alert">
          <span>{banner.text}</span>
          <button onClick={() => setBanner(null)} aria-label="Dismiss">×</button>
        </div>
      )}
      {loading && (
        <div className="banner">
          <span>Reading PDFs…</span>
        </div>
      )}

      <div className="body">
        <div className="page-grid-wrap">
          {sources.length === 0 ? (
            <FileImporter onFiles={handleAddFiles} variant="dropzone" />
          ) : (
            <>
              <div style={{ fontSize: 12, color: '#6b6b66', marginBottom: 8 }}>
                {pages.length} page{pages.length === 1 ? '' : 's'} · drag to reorder · click to select · ⇧-click for range · ⌘/Ctrl-click to toggle
              </div>

              {/* List of imported PDFs with summary counts, then the unified grid. */}
              {sources.map((src) => {
                const count = pagesBySource.get(src.id)?.length ?? 0;
                return (
                  <div key={src.id} className="source-section" style={{ marginTop: 8, marginBottom: 0 }}>
                    <h2>{src.name} <span className="count">· {count} of {src.pageCount} page{src.pageCount === 1 ? '' : 's'} remaining</span></h2>
                  </div>
                );
              })}

              <div className="source-section">
                <PageGrid
                  pages={pages}
                  sources={sources}
                  selectedIds={selectedIds}
                  onSelect={handleSelect}
                  onReorder={handleReorder}
                />
              </div>
            </>
          )}
        </div>

        <PreviewPanel page={focusedPage} source={focusedSource} />
      </div>
    </div>
  );
}
