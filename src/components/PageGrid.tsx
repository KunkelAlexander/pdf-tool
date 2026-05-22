import { DndContext, PointerSensor, KeyboardSensor, useSensor, useSensors, closestCenter, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, sortableKeyboardCoordinates, rectSortingStrategy, arrayMove } from '@dnd-kit/sortable';
import { PageThumbnail } from './PageThumbnail';
import type { PageItem, SourcePdf } from '../types';

interface PageGridProps {
  pages: PageItem[];
  sources: SourcePdf[];
  selectedIds: Set<string>;
  onSelect: (id: string, mode: 'replace' | 'toggle' | 'range') => void;
  onReorder: (newPages: PageItem[]) => void;
}

/**
 * Grid of all working pages with drag-to-reorder.
 *
 * We use a single sortable context across all pages (not per-source)
 * because the requirements specify pages from different PDFs can be
 * mixed in any order.
 */
export function PageGrid({ pages, sources, selectedIds, onSelect, onReorder }: PageGridProps) {
  const sensors = useSensors(
    // 5px activation distance prevents accidental drags when the user
    // is just clicking to select a thumbnail.
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = pages.findIndex((p) => p.id === active.id);
    const newIndex = pages.findIndex((p) => p.id === over.id);
    if (oldIndex < 0 || newIndex < 0) return;
    onReorder(arrayMove(pages, oldIndex, newIndex));
  };

  // Build a quick lookup for the source PDF by id so each thumbnail
  // doesn't have to scan the sources array.
  const sourceById = new Map(sources.map((s) => [s.id, s]));

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
      <SortableContext items={pages.map((p) => p.id)} strategy={rectSortingStrategy}>
        <div className="thumb-grid">
          {pages.map((p, i) => {
            const src = sourceById.get(p.sourceId);
            if (!src) return null;
            return (
              <PageThumbnail
                key={p.id}
                page={p}
                source={src}
                outputIndex={i + 1}
                selected={selectedIds.has(p.id)}
                onSelect={onSelect}
              />
            );
          })}
        </div>
      </SortableContext>
    </DndContext>
  );
}
