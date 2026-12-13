import 'tldraw';

declare module 'tldraw' {
  interface TLGlobalShapePropsMap {
    'note-panel': {
      w: number;
      h: number;
      noteId: string;
    };
  }
}
