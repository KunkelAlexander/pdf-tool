import { useEffect, useState } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { renderPageToDataUrl } from '../utils/pdfUtils';
import type { PageItem, SourcePdf } from '../types';

interface PageThumbnailProps {
  page: PageItem;
  source: SourcePdf;
  /** 1-based position in the overall output (for the page-number label). */
  outputIndex: number;
  selected: boolean;
  onSelect: (id: string, mode: 'replace' | 'toggle' | 'range') => void;
}

/**
 * Renders a single page as a thumbnail and registers it with dnd-kit's
 * sortable context so it can be dragged to reorder.
 *
 * Rendering happens lazily inside an effect: we only render once per
 * (source, page, rotation) combination and cache the data URL in
 * component state. With many pages this still amounts to a lot of
 * rendering work — see README notes about performance.
 */
export function PageThumbnail({ page, source, outputIndex, selected, onSelect }: PageThumbnailProps) {
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: page.id });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  useEffect(() => {
    let cancelled = false;
    setDataUrl(null);
    setError(null);
    renderPageToDataUrl(source, page.sourcePageIndex, 200, page.rotation)
      .then((url) => {
        if (!cancelled) setDataUrl(url);
      })
      .catch((err) => {
        if (!cancelled) setError(err?.message ?? 'Render failed');
      });
    return () => {
      cancelled = true;
    };
  }, [source, page.sourcePageIndex, page.rotation]);

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`thumb ${selected ? 'selected' : ''} ${isDragging ? 'dragging' : ''}`}
      onClick={(e) => {
        const mode = e.shiftKey ? 'range' : e.metaKey || e.ctrlKey ? 'toggle' : 'replace';
        onSelect(page.id, mode);
      }}
    >
      <span className="thumb-handle" {...attributes} {...listeners} title="Drag to reorder">⋮⋮</span>
      <div className={`thumb-img-wrap ${!dataUrl && !error ? 'loading' : ''}`}>
        {error ? <span style={{ color: '#b00020', fontSize: 10 }}>Error</span>
          : dataUrl ? <img src={dataUrl} alt={`Page ${page.sourcePageIndex + 1} of ${source.name}`} />
          : <span>Rendering…</span>}
      </div>
      <div className="thumb-meta">
        <span>{outputIndex} · p.{page.sourcePageIndex + 1}{page.rotation !== 0 ? ` · ${page.rotation}°` : ''}</span>
        <span className="filename" title={source.name}>{source.name}</span>
      </div>
    </div>
  );
}
