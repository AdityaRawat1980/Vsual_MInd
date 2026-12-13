import type { Editor } from 'tldraw';
import { create } from 'zustand';

interface CanvasControllerState {
  editor: Editor | null;
  zoomPercent: number;
  setEditor: (editor: Editor | null) => void;
  setZoomPercent: (zoomPercent: number) => void;
  getViewportCenter: () => { x: number; y: number } | null;
  fitToScreen: () => void;
  zoomIn: () => void;
  zoomOut: () => void;
  resetZoom: () => void;
  centerOnPoint: (x: number, y: number) => void;
}

export const useCanvasController = create<CanvasControllerState>((set, get) => ({
  editor: null,
  zoomPercent: 100,
  setEditor: (editor) => set({ editor }),
  setZoomPercent: (zoomPercent) => set({ zoomPercent }),
  getViewportCenter: () => {
    const editor = get().editor;
    if (!editor) return null;
    const bounds = editor.getViewportPageBounds();
    return { x: bounds.midX, y: bounds.midY };
  },
  fitToScreen: () => {
    const editor = get().editor;
    if (!editor) return;
    if (editor.getCurrentPageShapeIds().size > 0) {
      editor.zoomToFit({ animation: { duration: 250 } });
    } else {
      editor.resetZoom();
    }
  },
  zoomIn: () => {
    get().editor?.zoomIn(undefined, { animation: { duration: 150 } });
  },
  zoomOut: () => {
    get().editor?.zoomOut(undefined, { animation: { duration: 150 } });
  },
  resetZoom: () => {
    get().editor?.resetZoom(undefined, { animation: { duration: 150 } });
  },
  centerOnPoint: (x, y) => {
    get().editor?.centerOnPoint({ x, y }, { animation: { duration: 250 } });
  },
}));
