import CodeBlockLowlight from '@tiptap/extension-code-block-lowlight';
import Highlight from '@tiptap/extension-highlight';
import Image from '@tiptap/extension-image';
import Link from '@tiptap/extension-link';
import Placeholder from '@tiptap/extension-placeholder';
import { Table, TableCell, TableHeader, TableRow } from '@tiptap/extension-table';
import TaskItem from '@tiptap/extension-task-item';
import TaskList from '@tiptap/extension-task-list';
import TextAlign from '@tiptap/extension-text-align';
import Underline from '@tiptap/extension-underline';
import { EditorContent, useEditor, type Editor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { common, createLowlight } from 'lowlight';
import { useEffect, useRef } from 'react';
import { apiRequest } from '@/lib/apiClient';
import { useBoardStore } from '@/store/boardStore';

const lowlight = createLowlight(common);

interface RichTextEditorProps {
  noteId: string;
  boardId: string;
  content: Record<string, unknown> | undefined;
  editable: boolean;
  placeholder?: string;
  compact?: boolean;
  onChange: (doc: Record<string, unknown>, plainText: string) => void;
  onEditorReady?: (editor: Editor | null) => void;
}

export function RichTextEditor({
  noteId,
  boardId,
  content,
  editable,
  placeholder = 'Write your note, paste an image, or type Markdown...',
  compact = false,
  onChange,
  onEditorReady,
}: RichTextEditorProps) {
  const addAttachmentLocal = useBoardStore((s) => s.addAttachmentLocal);

  const uploadImageFile = async (file: File): Promise<string | null> => {
    try {
      const form = new FormData();
      form.append('file', file);
      form.append('boardId', boardId);
      form.append('noteId', noteId);
      const res = await apiRequest<{
        attachment: import('@visual-mind/shared').AttachmentDto;
      }>('/attachments/upload', {
        method: 'POST',
        body: form,
      });
      addAttachmentLocal(res.attachment, noteId);
      return res.attachment.url;
    } catch {
      return null;
    }
  };

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        codeBlock: false,
        link: false,
        underline: false,
      }),
      Underline,
      Highlight.configure({ multicolor: true }),
      TextAlign.configure({ types: ['heading', 'paragraph'] }),
      Link.configure({
        openOnClick: !editable,
        HTMLAttributes: {
          class: 'text-emerald-400 underline underline-offset-2 cursor-pointer',
          rel: 'noopener noreferrer nofollow',
        },
      }),
      Image.configure({
        HTMLAttributes: {
          class: 'rounded-md max-h-56 object-contain my-2 border border-border',
        },
      }),
      Table.configure({ resizable: false }),
      TableRow,
      TableHeader,
      TableCell,
      TaskList,
      TaskItem.configure({ nested: true }),
      CodeBlockLowlight.configure({ lowlight }),
      Placeholder.configure({ placeholder }),
    ],
    content: (content as Record<string, unknown>) ?? { type: 'doc', content: [{ type: 'paragraph' }] },
    editable,
    editorProps: {
      attributes: {
        class: compact
          ? 'prose prose-sm dark:prose-invert max-w-none text-xs leading-relaxed focus:outline-none'
          : 'prose prose-sm dark:prose-invert max-w-none text-sm leading-relaxed focus:outline-none min-h-[240px]',
      },
      handleDrop(view, event) {
        if (!editable) return false;
        const files = event.dataTransfer?.files;
        if (!files || files.length === 0) return false;
        const imageFile = Array.from(files).find((f) => f.type.startsWith('image/'));
        if (!imageFile) return false;
        event.preventDefault();
        void uploadImageFile(imageFile).then((url) => {
          if (url && !view.isDestroyed) {
            const { schema } = view.state;
            const node = schema.nodes.image?.create({ src: url, alt: imageFile.name });
            if (node) {
              view.dispatch(view.state.tr.replaceSelectionWith(node));
            }
          }
        });
        return true;
      },
      handlePaste(view, event) {
        if (!editable) return false;
        const items = event.clipboardData?.items;
        if (!items) return false;
        for (const item of items) {
          if (item.type.startsWith('image/')) {
            const file = item.getAsFile();
            if (!file) continue;
            event.preventDefault();
            void uploadImageFile(file).then((url) => {
              if (url && !view.isDestroyed) {
                const { schema } = view.state;
                const node = schema.nodes.image?.create({ src: url, alt: 'Pasted image' });
                if (node) {
                  view.dispatch(view.state.tr.replaceSelectionWith(node));
                }
              }
            });
            return true;
          }
        }
        return false;
      },
    },
    onUpdate({ editor: ed }) {
      onChange(ed.getJSON() as Record<string, unknown>, ed.getText());
    },
  });

  const wasEditableRef = useRef(editable);

  useEffect(() => {
    if (!editor) return;
    editor.setEditable(editable);
    onEditorReady?.(editor);
    if (editable && !wasEditableRef.current) {
      requestAnimationFrame(() => {
        if (!editor.isDestroyed) {
          editor.commands.focus('end');
        }
      });
    }
    wasEditableRef.current = editable;
  }, [editor, editable, onEditorReady]);

  useEffect(() => {
    if (!editor || !content) return;
    const currentJson = JSON.stringify(editor.getJSON());
    const nextJson = JSON.stringify(content);
    if (currentJson !== nextJson && !editor.isFocused) {
      editor.commands.setContent(content, { emitUpdate: false });
    }
  }, [editor, content]);

  return (
    <div
      onPointerDown={(e) => {
        if (editable) e.stopPropagation();
      }}
      onKeyDown={(e) => {
        if (editable) e.stopPropagation();
      }}
      onWheel={(e) => {
        if (editable) e.stopPropagation();
      }}
      className="w-full"
    >
      <EditorContent editor={editor} />
    </div>
  );
}
