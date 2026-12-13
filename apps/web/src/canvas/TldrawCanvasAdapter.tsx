import { useEffect, useMemo, useRef } from 'react';
import { createShapeId, Tldraw, type Editor, type TLComponents, type TLShapeId } from 'tldraw';
import 'tldraw/tldraw.css';
import { webEnv } from '@/config/env';
import { useBoardStore } from '@/store/boardStore';
import { useUiStore } from '@/store/uiStore';
import { useCanvasController } from './canvasController';
import { CanvasOverlays } from './overlays/CanvasOverlays';
import { NotePanelShapeUtil, type NotePanelShape } from './shapes/NotePanelShapeUtil';

const SHAPE_UTILS = [NotePanelShapeUtil];

interface TldrawCanvasAdapterProps {
  onOpenFullEditor: (noteId: string) => void;
}

export function TldrawCanvasAdapter({ onOpenFullEditor }: TldrawCanvasAdapterProps) {
  const board = useBoardStore((s) => s.board);
  const notesById = useBoardStore((s) => s.notesById);
  const selectedNoteIds = useBoardStore((s) => s.selectedNoteIds);
  const editingNoteId = useBoardStore((s) => s.editingNoteId);
  const setSelectedNotes = useBoardStore((s) => s.setSelectedNotes);
  const setEditingNoteId = useBoardStore((s) => s.setEditingNoteId);
  const updateNoteLocal = useBoardStore((s) => s.updateNoteLocal);
  const setViewport = useBoardStore((s) => s.setViewport);
  const deleteNotesLocal = useBoardStore((s) => s.deleteNotesLocal);
  const deleteConnectionLocal = useBoardStore((s) => s.deleteConnectionLocal);
  const copySelectedNotes = useBoardStore((s) => s.copySelectedNotes);
  const pasteClipboardNotes = useBoardStore((s) => s.pasteClipboardNotes);
  const undo = useBoardStore((s) => s.undo);
  const redo = useBoardStore((s) => s.redo);

  const theme = useUiStore((s) => s.theme);
  const setEditorRef = useCanvasController((s) => s.setEditor);
  const setZoomPercent = useCanvasController((s) => s.setZoomPercent);

  const editorInstanceRef = useRef<Editor | null>(null);
  const syncingFromStoreRef = useRef(false);
  const viewportTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const backgroundStyle = board?.backgroundStyle ?? 'dots';

  const components = useMemo<TLComponents>(
    () => ({
      Background: () => (
        <div
          className={`h-full w-full ${
            backgroundStyle === 'grid'
              ? 'canvas-bg-grid'
              : backgroundStyle === 'plain'
                ? 'canvas-bg-plain'
                : 'canvas-bg-dots'
          }`}
        />
      ),
      InFrontOfTheCanvas: () => <CanvasOverlays onOpenFullEditor={onOpenFullEditor} />,
    }),
    [backgroundStyle, onOpenFullEditor]
  );

  // Sync store notes -> tldraw shapes
  useEffect(() => {
    const editor = editorInstanceRef.current;
    if (!editor) return;

    syncingFromStoreRef.current = true;
    try {
      const existingShapes = editor
        .getCurrentPageShapes()
        .filter((s): s is NotePanelShape => s.type === 'note-panel');
      const existingByNoteId = new Map(existingShapes.map((s) => [s.props.noteId, s]));

      const toCreate: Array<{
        id: TLShapeId;
        type: 'note-panel';
        x: number;
        y: number;
        props: { w: number; h: number; noteId: string };
      }> = [];
      const toUpdate: Array<{
        id: TLShapeId;
        type: 'note-panel';
        x: number;
        y: number;
        props: { w: number; h: number; noteId: string };
      }> = [];
      const toDelete: TLShapeId[] = [];

      for (const note of Object.values(notesById)) {
        const shapeId = createShapeId(note.id);
        const existing = existingByNoteId.get(note.id);
        const targetH = note.isCollapsed ? 52 : note.geometry.height;

        if (!existing) {
          toCreate.push({
            id: shapeId,
            type: 'note-panel',
            x: note.geometry.x,
            y: note.geometry.y,
            props: { w: note.geometry.width, h: targetH, noteId: note.id },
          });
        } else if (
          Math.abs(existing.x - note.geometry.x) > 0.5 ||
          Math.abs(existing.y - note.geometry.y) > 0.5 ||
          Math.abs(existing.props.w - note.geometry.width) > 0.5 ||
          Math.abs(existing.props.h - targetH) > 0.5
        ) {
          toUpdate.push({
            id: existing.id,
            type: 'note-panel',
            x: note.geometry.x,
            y: note.geometry.y,
            props: { w: note.geometry.width, h: targetH, noteId: note.id },
          });
        }
      }

      for (const shape of existingShapes) {
        if (!notesById[shape.props.noteId]) {
          toDelete.push(shape.id);
        }
      }

      if (toDelete.length > 0) editor.deleteShapes(toDelete);
      if (toCreate.length > 0) editor.createShapes(toCreate);
      if (toUpdate.length > 0) editor.updateShapes(toUpdate);
    } finally {
      syncingFromStoreRef.current = false;
    }
  }, [notesById]);

  // Sync store selection -> tldraw selection
  useEffect(() => {
    const editor = editorInstanceRef.current;
    if (!editor) return;
    const targetIds = selectedNoteIds.map((id) => createShapeId(id));
    const currentIds = editor.getSelectedShapeIds();
    const same =
      targetIds.length === currentIds.length &&
      targetIds.every((id) => currentIds.includes(id));
    if (!same) {
      editor.select(...targetIds);
    }
  }, [selectedNoteIds]);

  // Sync store editingNoteId -> tldraw editing shape
  useEffect(() => {
    const editor = editorInstanceRef.current;
    if (!editor) return;
    const currentEditing = editor.getEditingShapeId();
    if (!editingNoteId) {
      if (currentEditing) editor.setEditingShape(null);
      return;
    }
    const targetShapeId = createShapeId(editingNoteId);
    if (currentEditing !== targetShapeId && editor.getShape(targetShapeId)) {
      editor.setEditingShape(targetShapeId);
    }
  }, [editingNoteId, notesById]);

  // Sync board viewport & theme changes to tldraw
  useEffect(() => {
    const editor = editorInstanceRef.current;
    if (!editor || !board?.viewport) return;
    editor.setCamera({
      x: board.viewport.x,
      y: board.viewport.y,
      z: board.viewport.zoom,
    });
    setZoomPercent(Math.round(board.viewport.zoom * 100));
  }, [board?.id, setZoomPercent]);

  useEffect(() => {
    const editor = editorInstanceRef.current;
    if (!editor) return;
    const prefersDark =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-color-scheme: dark)').matches;
    const isDark = theme === 'dark' || (theme === 'system' && prefersDark);
    editor.user.updateUserPreferences({ colorScheme: isDark ? 'dark' : 'light' });
  }, [theme]);

  // Keyboard shortcuts for canvas productivity
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTextInput =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT' ||
        target?.isContentEditable ||
        Boolean(editingNoteId);

      if (e.key === 'Escape') {
        setEditingNoteId(null);
        editorInstanceRef.current?.setEditingShape(null);
        useBoardStore.getState().setConnectingFromNoteId(null);
        useBoardStore.getState().setSelectedConnections([]);
        return;
      }

      if (isTextInput) return;

      if (!e.metaKey && !e.ctrlKey && !e.altKey) {
        if (e.key.toLowerCase() === 'v') {
          editorInstanceRef.current?.setCurrentTool('select');
          return;
        }
        if (e.key.toLowerCase() === 'h') {
          editorInstanceRef.current?.setCurrentTool('hand');
          return;
        }
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'c') {
        e.preventDefault();
        copySelectedNotes();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'v') {
        e.preventDefault();
        pasteClipboardNotes();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        undo();
      } else if (
        ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') ||
        ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 'z')
      ) {
        e.preventDefault();
        redo();
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        const state = useBoardStore.getState();
        if (state.selectedNoteIds.length > 0) {
          e.preventDefault();
          deleteNotesLocal(state.selectedNoteIds);
        } else if (state.selectedConnectionIds.length > 0) {
          e.preventDefault();
          for (const connId of state.selectedConnectionIds) {
            deleteConnectionLocal(connId);
          }
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    copySelectedNotes,
    deleteConnectionLocal,
    deleteNotesLocal,
    editingNoteId,
    pasteClipboardNotes,
    redo,
    setEditingNoteId,
    undo,
  ]);

  const handleMount = (editor: Editor) => {
    editorInstanceRef.current = editor;
    setEditorRef(editor);

    const prefersDark =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-color-scheme: dark)').matches;
    const isDark = theme === 'dark' || (theme === 'system' && prefersDark);
    editor.user.updateUserPreferences({ colorScheme: isDark ? 'dark' : 'light' });

    if (board?.viewport) {
      editor.setCamera({
        x: board.viewport.x,
        y: board.viewport.y,
        z: board.viewport.zoom,
      });
      setZoomPercent(Math.round(board.viewport.zoom * 100));
    }

    // Listen to user drag/resize/selection changes inside tldraw
    const unsubStore = editor.store.listen(
      (entry) => {
        if (syncingFromStoreRef.current) return;

        for (const [, to] of Object.values(entry.changes.updated)) {
          if (to.typeName === 'shape' && (to as NotePanelShape).type === 'note-panel') {
            const shape = to as NotePanelShape;
            const existing = useBoardStore.getState().notesById[shape.props.noteId];
            if (!existing) continue;
            const changed =
              Math.abs(existing.geometry.x - shape.x) > 0.5 ||
              Math.abs(existing.geometry.y - shape.y) > 0.5 ||
              Math.abs(existing.geometry.width - shape.props.w) > 0.5 ||
              (!existing.isCollapsed && Math.abs(existing.geometry.height - shape.props.h) > 0.5);
            if (changed) {
              updateNoteLocal(existing.id, {
                geometry: {
                  ...existing.geometry,
                  x: Math.round(shape.x),
                  y: Math.round(shape.y),
                  width: Math.round(shape.props.w),
                  height: existing.isCollapsed ? existing.geometry.height : Math.round(shape.props.h),
                },
              });
            }
          }
        }
      },
      { scope: 'document', source: 'user' }
    );

    const unsubSession = editor.store.listen(
      () => {
        const selectedShapes = editor.getSelectedShapes();
        const noteIds = selectedShapes
          .filter((s): s is NotePanelShape => s.type === 'note-panel')
          .map((s) => s.props.noteId);

        const currentSelected = useBoardStore.getState().selectedNoteIds;
        if (
          noteIds.length !== currentSelected.length ||
          noteIds.some((id, idx) => currentSelected[idx] !== id)
        ) {
          setSelectedNotes(noteIds);
        }

        const editingShapeId = editor.getEditingShapeId();
        const editingNote = editingShapeId
          ? (editor.getShape(editingShapeId) as NotePanelShape | undefined)?.props.noteId ?? null
          : null;
        if (editingNote !== useBoardStore.getState().editingNoteId) {
          setEditingNoteId(editingNote);
        }

        const cam = editor.getCamera();
        setZoomPercent(Math.round(cam.z * 100));
        if (viewportTimerRef.current) clearTimeout(viewportTimerRef.current);
        viewportTimerRef.current = setTimeout(() => {
          setViewport({ x: cam.x, y: cam.y, zoom: cam.z }, true);
        }, 1200);
      },
      { scope: 'session' }
    );

    return () => {
      unsubStore();
      unsubSession();
      setEditorRef(null);
    };
  };

  const handleCanvasDoubleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const editor = editorInstanceRef.current;
    if (!editor) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('.tl-shape') || target?.closest('[data-canvas-ui]')) {
      return;
    }
    const pagePoint = editor.screenToPage({ x: e.clientX, y: e.clientY });
    const created = useBoardStore.getState().createPanel('rich_text', {
      x: Math.round(pagePoint.x - 170),
      y: Math.round(pagePoint.y - 130),
    });
    if (created) {
      setEditingNoteId(created.id);
    }
  };

  return (
    <div className="relative h-full w-full" onDoubleClick={handleCanvasDoubleClick}>
      <Tldraw
        hideUi
        shapeUtils={SHAPE_UTILS}
        components={components}
        licenseKey={webEnv.tldrawLicenseKey || undefined}
        onMount={handleMount}
      />
    </div>
  );
}
