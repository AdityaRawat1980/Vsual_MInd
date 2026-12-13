import type { Editor } from '@tiptap/react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  CheckSquare,
  Code2,
  Heading1,
  Heading2,
  Highlighter,
  Italic,
  Link2,
  List,
  ListOrdered,
  Quote,
  Redo2,
  Strikethrough,
  Table2,
  Underline,
  Undo2,
  X,
} from 'lucide-react';
import { useState } from 'react';
import type { NoteDto } from '@visual-mind/shared';
import { Button } from '@/components/ui/button';
import { RichTextEditor } from '@/editor/RichTextEditor';
import { useBoardStore } from '@/store/boardStore';

interface EditorModalProps {
  note: NoteDto;
  onClose: () => void;
}

export function EditorModal({ note, onClose }: EditorModalProps) {
  const updateNoteLocal = useBoardStore((s) => s.updateNoteLocal);
  const [editor, setEditor] = useState<Editor | null>(null);

  const addLink = () => {
    if (!editor) return;
    const url = window.prompt('Enter URL (https://...)');
    if (!url) return;
    try {
      const parsed = new URL(url);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return;
      editor.chain().focus().setLink({ href: parsed.toString() }).run();
    } catch {
      // Ignore invalid URL
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-2 backdrop-blur-sm sm:p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') onClose();
      }}
    >
      <div className="flex h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-border bg-card shadow-2xl sm:h-[82vh]">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 border-b px-3 py-2.5 sm:px-4 sm:py-3">
          <input
            value={note.title}
            onChange={(e) => updateNoteLocal(note.id, { title: e.target.value })}
            className="min-w-0 flex-1 bg-transparent text-base font-semibold focus:outline-none"
            placeholder="Note title..."
          />
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close editor">
            <X className="h-4 w-4" />
          </Button>
        </div>

        {/* Full TipTap Formatting Toolbar */}
        {editor && (
          <div className="flex flex-wrap items-center gap-1 border-b bg-muted/30 px-2.5 py-1.5 sm:px-3">
            <ToolbarBtn
              active={editor.isActive('bold')}
              onClick={() => editor.chain().focus().toggleBold().run()}
              title="Bold"
            >
              <Bold className="h-3.5 w-3.5" />
            </ToolbarBtn>
            <ToolbarBtn
              active={editor.isActive('italic')}
              onClick={() => editor.chain().focus().toggleItalic().run()}
              title="Italic"
            >
              <Italic className="h-3.5 w-3.5" />
            </ToolbarBtn>
            <ToolbarBtn
              active={editor.isActive('underline')}
              onClick={() => editor.chain().focus().toggleUnderline().run()}
              title="Underline"
            >
              <Underline className="h-3.5 w-3.5" />
            </ToolbarBtn>
            <ToolbarBtn
              active={editor.isActive('strike')}
              onClick={() => editor.chain().focus().toggleStrike().run()}
              title="Strikethrough"
            >
              <Strikethrough className="h-3.5 w-3.5" />
            </ToolbarBtn>
            <ToolbarBtn
              active={editor.isActive('highlight')}
              onClick={() => editor.chain().focus().toggleHighlight().run()}
              title="Highlight"
            >
              <Highlighter className="h-3.5 w-3.5" />
            </ToolbarBtn>
            <div className="mx-1 h-4 w-px bg-border" />
            <ToolbarBtn
              active={editor.isActive('heading', { level: 1 })}
              onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
              title="Heading 1"
            >
              <Heading1 className="h-3.5 w-3.5" />
            </ToolbarBtn>
            <ToolbarBtn
              active={editor.isActive('heading', { level: 2 })}
              onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
              title="Heading 2"
            >
              <Heading2 className="h-3.5 w-3.5" />
            </ToolbarBtn>
            <ToolbarBtn
              active={editor.isActive('bulletList')}
              onClick={() => editor.chain().focus().toggleBulletList().run()}
              title="Bullet list"
            >
              <List className="h-3.5 w-3.5" />
            </ToolbarBtn>
            <ToolbarBtn
              active={editor.isActive('orderedList')}
              onClick={() => editor.chain().focus().toggleOrderedList().run()}
              title="Numbered list"
            >
              <ListOrdered className="h-3.5 w-3.5" />
            </ToolbarBtn>
            <ToolbarBtn
              active={editor.isActive('taskList')}
              onClick={() => editor.chain().focus().toggleTaskList().run()}
              title="Checklist"
            >
              <CheckSquare className="h-3.5 w-3.5" />
            </ToolbarBtn>
            <ToolbarBtn
              active={editor.isActive('blockquote')}
              onClick={() => editor.chain().focus().toggleBlockquote().run()}
              title="Blockquote"
            >
              <Quote className="h-3.5 w-3.5" />
            </ToolbarBtn>
            <ToolbarBtn
              active={editor.isActive('codeBlock')}
              onClick={() => editor.chain().focus().toggleCodeBlock().run()}
              title="Code block"
            >
              <Code2 className="h-3.5 w-3.5" />
            </ToolbarBtn>
            <ToolbarBtn
              active={editor.isActive('table')}
              onClick={() =>
                editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()
              }
              title="Insert table"
            >
              <Table2 className="h-3.5 w-3.5" />
            </ToolbarBtn>
            <ToolbarBtn active={editor.isActive('link')} onClick={addLink} title="Insert link">
              <Link2 className="h-3.5 w-3.5" />
            </ToolbarBtn>
            <div className="mx-1 h-4 w-px bg-border" />
            <ToolbarBtn
              active={editor.isActive({ textAlign: 'left' })}
              onClick={() => editor.chain().focus().setTextAlign('left').run()}
              title="Align left"
            >
              <AlignLeft className="h-3.5 w-3.5" />
            </ToolbarBtn>
            <ToolbarBtn
              active={editor.isActive({ textAlign: 'center' })}
              onClick={() => editor.chain().focus().setTextAlign('center').run()}
              title="Align center"
            >
              <AlignCenter className="h-3.5 w-3.5" />
            </ToolbarBtn>
            <ToolbarBtn
              active={editor.isActive({ textAlign: 'right' })}
              onClick={() => editor.chain().focus().setTextAlign('right').run()}
              title="Align right"
            >
              <AlignRight className="h-3.5 w-3.5" />
            </ToolbarBtn>
            <div className="ml-auto flex items-center gap-1">
              <ToolbarBtn
                active={false}
                onClick={() => editor.chain().focus().undo().run()}
                title="Undo"
              >
                <Undo2 className="h-3.5 w-3.5" />
              </ToolbarBtn>
              <ToolbarBtn
                active={false}
                onClick={() => editor.chain().focus().redo().run()}
                title="Redo"
              >
                <Redo2 className="h-3.5 w-3.5" />
              </ToolbarBtn>
            </div>
          </div>
        )}

        {/* Document Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          <RichTextEditor
            noteId={note.id}
            boardId={note.boardId}
            content={note.content.doc}
            editable
            onEditorReady={setEditor}
            onChange={(doc, plainText) => {
              updateNoteLocal(note.id, {
                content: { ...note.content, doc },
                plainText,
              });
            }}
          />
        </div>
      </div>
    </div>
  );
}

function ToolbarBtn({
  active,
  onClick,
  title,
  children,
}: {
  active: boolean;
  onClick: () => void;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      className={`inline-flex h-8 w-8 items-center justify-center rounded text-xs transition-colors sm:h-7 sm:w-7 ${
        active ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
      }`}
    >
      {children}
    </button>
  );
}
