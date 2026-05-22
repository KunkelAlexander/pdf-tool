interface ToolbarProps {
  pageCount: number;
  selectionCount: number;
  canExport: boolean;
  onAddPdfs: () => void;
  onRotate: (direction: 'cw' | 'ccw') => void;
  onDelete: () => void;
  onExportAll: () => void;
  onExportSelected: () => void;
  onClear: () => void;
}

/**
 * Top toolbar. Buttons enable/disable based on whether there are any
 * pages, and whether any are selected.
 */
export function Toolbar({
  pageCount,
  selectionCount,
  canExport,
  onAddPdfs,
  onRotate,
  onDelete,
  onExportAll,
  onExportSelected,
  onClear,
}: ToolbarProps) {
  const hasSelection = selectionCount > 0;

  return (
    <header className="toolbar">
      <h1>PDF Tool</h1>
      <span className="tagline">Local • Private • No upload</span>

      <span className="spacer" />

      <div className="group">
        <button className="btn" onClick={onAddPdfs}>+ Add PDFs</button>
      </div>

      <div className="group">
        <button className="btn" onClick={() => onRotate('ccw')} disabled={!hasSelection} title="Rotate counter-clockwise">↺ Rotate left</button>
        <button className="btn" onClick={() => onRotate('cw')} disabled={!hasSelection} title="Rotate clockwise">↻ Rotate right</button>
        <button className="btn danger" onClick={onDelete} disabled={!hasSelection}>Delete</button>
        {hasSelection && <span className="selection-pill">{selectionCount} selected</span>}
      </div>

      <div className="group">
        <button className="btn" onClick={onClear} disabled={pageCount === 0}>Clear all</button>
        <button className="btn" onClick={onExportSelected} disabled={!hasSelection}>Export selected</button>
        <button className="btn primary" onClick={onExportAll} disabled={!canExport}>Export PDF</button>
      </div>
    </header>
  );
}
