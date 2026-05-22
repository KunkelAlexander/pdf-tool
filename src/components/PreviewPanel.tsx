import { useEffect, useState } from 'react';
import { renderPageToDataUrl } from '../utils/pdfUtils';
import type { PageItem, SourcePdf } from '../types';

interface PreviewPanelProps {
  page: PageItem | null;
  source: SourcePdf | null;
}

/**
 * Larger render of the currently focused page. Re-renders on
 * rotation change. We render at 800px target width which gives a
 * sharp preview without being wasteful.
 */
export function PreviewPanel({ page, source }: PreviewPanelProps) {
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!page || !source) {
      setDataUrl(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    renderPageToDataUrl(source, page.sourcePageIndex, 800, page.rotation)
      .then((url) => {
        if (!cancelled) {
          setDataUrl(url);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [page, source]);

  return (
    <aside className="preview">
      <div className="preview-header">
        {page && source ? (
          <>Page {page.sourcePageIndex + 1} of <strong>{source.name}</strong>{page.rotation !== 0 && <> · rotated {page.rotation}°</>}</>
        ) : (
          'Preview'
        )}
      </div>
      <div className="preview-body">
        {!page ? (
          <div className="empty">Select a page thumbnail to preview it here.</div>
        ) : loading ? (
          <div className="empty">Rendering…</div>
        ) : dataUrl ? (
          <img src={dataUrl} alt="" />
        ) : (
          <div className="empty">Could not render this page.</div>
        )}
      </div>
    </aside>
  );
}
