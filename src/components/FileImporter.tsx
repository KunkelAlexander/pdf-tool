import { useRef, useState, useCallback } from 'react';

interface FileImporterProps {
  onFiles: (files: File[]) => void;
  /** Render as a full dropzone (when nothing imported) or invisible (toolbar-only)? */
  variant: 'dropzone' | 'invisible';
  /** External ref so the toolbar button can trigger the picker. */
  pickerRef?: React.MutableRefObject<(() => void) | null>;
}

/**
 * Handles both the visible drag-and-drop zone (shown on first load)
 * and the hidden file input that the toolbar's "Add PDFs" button
 * triggers. We expose an imperative "open picker" function via
 * `pickerRef` so the parent can wire it to the toolbar button without
 * lifting all the file-input plumbing up.
 */
export function FileImporter({ onFiles, variant, pickerRef }: FileImporterProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragActive, setDragActive] = useState(false);

  // Expose the picker-open function via the ref provided by the parent.
  if (pickerRef) {
    pickerRef.current = () => inputRef.current?.click();
  }

  const handleFiles = useCallback(
    (filelist: FileList | null) => {
      if (!filelist) return;
      const files = Array.from(filelist).filter((f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf'));
      if (files.length > 0) onFiles(files);
    },
    [onFiles],
  );

  const onDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragActive(false);
      handleFiles(e.dataTransfer.files);
    },
    [handleFiles],
  );

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept="application/pdf"
        multiple
        style={{ display: 'none' }}
        onChange={(e) => {
          handleFiles(e.target.files);
          // Reset so selecting the same file twice still triggers onChange.
          e.target.value = '';
        }}
      />
      {variant === 'dropzone' && (
        <div
          className={`dropzone ${dragActive ? 'active' : ''}`}
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={onDrop}
          onClick={() => inputRef.current?.click()}
          role="button"
          tabIndex={0}
        >
          <strong>Drop PDF files here or click to browse</strong>
          <span>Everything stays on your device — nothing is uploaded.</span>
        </div>
      )}
    </>
  );
}
