import {
  Check,
  CheckSquare,
  Copy,
  ExternalLink,
  FileText,
  Film,
  Image as ImageIcon,
  Plus,
  Square,
  Trash2,
  Upload,
} from 'lucide-react';
import { useState, type ChangeEvent } from 'react';
import { generateObjectId, type ChecklistItem, type NoteDto } from '@visual-mind/shared';
import { apiRequest } from '@/lib/apiClient';
import { useBoardStore } from '@/store/boardStore';
import { DrawingPad, type DrawingStroke } from './DrawingPad';
import { RichTextEditor } from '@/editor/RichTextEditor';

interface PanelBodyProps {
  note: NoteDto;
  editable: boolean;
}

function getSafeExternalUrl(raw?: string): string | null {
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.toString() : null;
  } catch {
    return null;
  }
}

export function PanelBody({ note, editable }: PanelBodyProps) {
  const updateNoteLocal = useBoardStore((s) => s.updateNoteLocal);
  const addAttachmentLocal = useBoardStore((s) => s.addAttachmentLocal);
  const attachmentsById = useBoardStore((s) => s.attachmentsById);
  const [copied, setCopied] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [newTaskText, setNewTaskText] = useState('');

  const handleFileUpload = async (e: ChangeEvent<HTMLInputElement>, targetField: 'url' | 'attachment') => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const form = new FormData();
      form.append('file', file);
      form.append('boardId', note.boardId);
      form.append('noteId', note.id);
      const res = await apiRequest<{ attachment: import('@visual-mind/shared').AttachmentDto }>(
        '/attachments/upload',
        { method: 'POST', body: form }
      );
      addAttachmentLocal(res.attachment, note.id);
      updateNoteLocal(note.id, {
        content: {
          ...note.content,
          attachmentId: res.attachment.id,
          url: targetField === 'url' ? res.attachment.url : note.content.url,
          fileName: res.attachment.fileName,
          sizeBytes: res.attachment.sizeBytes,
        },
        plainText: `${note.plainText} ${res.attachment.fileName}`.trim(),
      });
    } finally {
      setUploading(false);
    }
  };

  if (note.panelType === 'checklist') {
    const items: ChecklistItem[] = Array.isArray(note.content.items) ? note.content.items : [];
    const completed = items.filter((i) => i.checked).length;
    const pct = items.length > 0 ? Math.round((completed / items.length) * 100) : 0;

    const toggleItem = (itemId: string) => {
      const next = items.map((i) => (i.id === itemId ? { ...i, checked: !i.checked } : i));
      updateNoteLocal(note.id, {
        content: { ...note.content, items: next },
        plainText: next.map((i) => i.text).join('\n'),
      });
    };

    const addItem = () => {
      if (!newTaskText.trim()) return;
      const next = [...items, { id: generateObjectId(), text: newTaskText.trim(), checked: false }];
      setNewTaskText('');
      updateNoteLocal(note.id, {
        content: { ...note.content, items: next },
        plainText: next.map((i) => i.text).join('\n'),
      });
    };

    const removeItem = (itemId: string) => {
      const next = items.filter((i) => i.id !== itemId);
      updateNoteLocal(note.id, {
        content: { ...note.content, items: next },
        plainText: next.map((i) => i.text).join('\n'),
      });
    };

    return (
      <div className="flex flex-col gap-2 text-xs">
        <div className="flex items-center justify-between text-[11px] text-muted-foreground">
          <span>Progress</span>
          <span className="font-mono text-emerald-400">
            {completed}/{items.length}
          </span>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
          <div
            className="h-full rounded-full bg-emerald-400 transition-all"
            style={{ width: `${pct}%` }}
          />
        </div>

        <div className="mt-1 space-y-1.5">
          {items.map((item) => (
            <div key={item.id} className="group flex items-center gap-2">
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  toggleItem(item.id);
                }}
                className="shrink-0 text-emerald-400 hover:opacity-80"
                aria-label={`Toggle ${item.text}`}
              >
                {item.checked ? (
                  <CheckSquare className="h-3.5 w-3.5" />
                ) : (
                  <Square className="h-3.5 w-3.5 text-muted-foreground" />
                )}
              </button>
              <span
                className={`flex-1 truncate ${
                  item.checked ? 'text-muted-foreground line-through' : 'text-foreground'
                }`}
              >
                {item.text}
              </span>
              {editable && (
                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={() => removeItem(item.id)}
                  className="opacity-100 md:opacity-0 md:group-hover:opacity-100 text-muted-foreground hover:text-destructive"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              )}
            </div>
          ))}
        </div>

        {editable && (
          <div
            className="mt-1 flex items-center gap-1"
            onPointerDown={(e) => e.stopPropagation()}
            onKeyDown={(e) => e.stopPropagation()}
          >
            <input
              value={newTaskText}
              onChange={(e) => setNewTaskText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addItem();
                }
              }}
              placeholder="Add item..."
              className="h-7 flex-1 rounded border border-border bg-background/60 px-2 text-[11px] focus:outline-none focus:ring-1 focus:ring-primary"
            />
            <button
              type="button"
              onClick={addItem}
              className="inline-flex h-7 w-7 items-center justify-center rounded border border-border bg-secondary hover:bg-accent"
              aria-label="Add checklist item"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>
    );
  }

  if (note.panelType === 'code') {
    const language = typeof note.content.language === 'string' ? note.content.language : 'ts';
    const code = typeof note.content.code === 'string' ? note.content.code : '';
    return (
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          {editable ? (
            <select
              value={language}
              onPointerDown={(e) => e.stopPropagation()}
              onChange={(e) =>
                updateNoteLocal(note.id, {
                  content: { ...note.content, language: e.target.value },
                })
              }
              className="rounded border border-border bg-background/80 px-1.5 py-0.5 text-[10px] font-mono uppercase text-primary"
            >
              <option value="typescript">TS</option>
              <option value="javascript">JS</option>
              <option value="python">PY</option>
              <option value="json">JSON</option>
              <option value="sql">SQL</option>
              <option value="bash">SH</option>
            </select>
          ) : (
            <span className="rounded bg-primary/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase text-primary">
              {language.slice(0, 4)}
            </span>
          )}
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              void navigator.clipboard?.writeText(code);
              setCopied(true);
              setTimeout(() => setCopied(false), 1200);
            }}
            className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] text-muted-foreground hover:bg-secondary hover:text-foreground"
            aria-label="Copy code"
          >
            {copied ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>

        {editable ? (
          <textarea
            value={code}
            onPointerDown={(e) => e.stopPropagation()}
            onKeyDown={(e) => e.stopPropagation()}
            onChange={(e) =>
              updateNoteLocal(note.id, {
                content: { ...note.content, code: e.target.value },
                plainText: e.target.value,
              })
            }
            rows={6}
            spellCheck={false}
            className="w-full resize-none rounded-md border border-border/80 bg-black/40 p-2 font-mono text-[11px] leading-relaxed text-amber-200 focus:outline-none focus:ring-1 focus:ring-primary"
          />
        ) : (
          <pre className="max-h-48 overflow-auto rounded-md border border-border/60 bg-black/35 p-2 font-mono text-[11px] leading-relaxed text-amber-200/95">
            <code>{code || '// Empty snippet'}</code>
          </pre>
        )}
      </div>
    );
  }

  if (note.panelType === 'image') {
    const imageUrl =
      (typeof note.content.url === 'string' && note.content.url) ||
      (typeof note.content.attachmentId === 'string' &&
        attachmentsById[note.content.attachmentId]?.url) ||
      '';
    const caption = typeof note.content.caption === 'string' ? note.content.caption : '';

    return (
      <div className="flex flex-col gap-2">
        {imageUrl ? (
          <img
            src={imageUrl}
            alt={note.title}
            className="max-h-44 w-full rounded-md border border-border/60 object-cover"
          />
        ) : (
          <div className="flex h-28 flex-col items-center justify-center gap-1.5 rounded-md border border-dashed border-border bg-black/20 text-xs text-muted-foreground">
            <ImageIcon className="h-5 w-5" />
            <span>Drop or upload an image</span>
          </div>
        )}
        {editable && (
          <div className="flex items-center gap-2" onPointerDown={(e) => e.stopPropagation()}>
            <label className="inline-flex cursor-pointer items-center gap-1 rounded border border-border bg-secondary px-2 py-1 text-[11px] hover:bg-accent">
              <Upload className="h-3 w-3" />
              {uploading ? 'Uploading...' : 'Upload'}
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => void handleFileUpload(e, 'url')}
              />
            </label>
            <input
              value={caption}
              onKeyDown={(e) => e.stopPropagation()}
              onChange={(e) =>
                updateNoteLocal(note.id, {
                  content: { ...note.content, caption: e.target.value },
                  plainText: e.target.value,
                })
              }
              placeholder="Caption..."
              className="h-7 flex-1 rounded border border-border bg-background/60 px-2 text-[11px]"
            />
          </div>
        )}
        {!editable && caption && <p className="text-[11px] text-muted-foreground">{caption}</p>}
      </div>
    );
  }

  if (note.panelType === 'pdf') {
    const fileName =
      typeof note.content.fileName === 'string' ? note.content.fileName : 'Document.pdf';
    const fileUrl =
      (typeof note.content.url === 'string' && note.content.url) ||
      (typeof note.content.attachmentId === 'string' &&
        attachmentsById[note.content.attachmentId]?.url) ||
      '';
    const sizeBytes = typeof note.content.sizeBytes === 'number' ? note.content.sizeBytes : 0;

    return (
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-2.5 rounded-md border border-border/70 bg-black/25 p-2.5">
          <div className="flex h-9 w-8 shrink-0 items-center justify-center rounded bg-amber-500/20 font-mono text-[10px] font-bold text-primary">
            PDF
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-xs font-medium">{fileName}</div>
            <div className="text-[10px] text-muted-foreground">
              {sizeBytes > 0 ? `${(sizeBytes / (1024 * 1024)).toFixed(2)} MB` : 'Attach a PDF file'}
            </div>
          </div>
          {fileUrl && (
            <a
              href={fileUrl}
              target="_blank"
              rel="noopener noreferrer"
              onPointerDown={(e) => e.stopPropagation()}
              className="rounded p-1 text-muted-foreground hover:bg-secondary hover:text-foreground"
              aria-label="Open PDF"
            >
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
        </div>
        {editable && (
          <label
            onPointerDown={(e) => e.stopPropagation()}
            className="inline-flex w-fit cursor-pointer items-center gap-1.5 rounded border border-border bg-secondary px-2.5 py-1 text-[11px] hover:bg-accent"
          >
            <FileText className="h-3 w-3" />
            {uploading ? 'Uploading...' : 'Attach PDF'}
            <input
              type="file"
              accept="application/pdf"
              className="hidden"
              onChange={(e) => void handleFileUpload(e, 'url')}
            />
          </label>
        )}
      </div>
    );
  }

  if (note.panelType === 'link') {
    const rawUrl = typeof note.content.url === 'string' ? note.content.url : '';
    const safeUrl = getSafeExternalUrl(rawUrl);
    const bookmarkTitle =
      typeof note.content.bookmarkTitle === 'string' ? note.content.bookmarkTitle : rawUrl;
    const desc =
      typeof note.content.bookmarkDescription === 'string'
        ? note.content.bookmarkDescription
        : '';

    return (
      <div className="flex flex-col gap-2 text-xs">
        {editable ? (
          <div
            className="space-y-1.5"
            onPointerDown={(e) => e.stopPropagation()}
            onKeyDown={(e) => e.stopPropagation()}
          >
            <input
              value={rawUrl}
              onChange={(e) =>
                updateNoteLocal(note.id, {
                  content: { ...note.content, url: e.target.value },
                  plainText: `${bookmarkTitle} ${e.target.value}`.trim(),
                })
              }
              placeholder="https://..."
              className="h-7 w-full rounded border border-border bg-background/60 px-2 text-[11px]"
            />
            <input
              value={bookmarkTitle}
              onChange={(e) =>
                updateNoteLocal(note.id, {
                  content: { ...note.content, bookmarkTitle: e.target.value },
                })
              }
              placeholder="Link title"
              className="h-7 w-full rounded border border-border bg-background/60 px-2 text-[11px]"
            />
          </div>
        ) : (
          <div className="rounded-md border border-border/70 bg-black/25 p-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="truncate font-medium text-foreground">
                {bookmarkTitle || 'Reference Link'}
              </span>
              {safeUrl && (
                <a
                  href={safeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onPointerDown={(e) => e.stopPropagation()}
                  className="shrink-0 text-emerald-400 hover:underline"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
            </div>
            <div className="mt-0.5 truncate font-mono text-[10px] text-emerald-400/90">
              {safeUrl ?? 'Set an https:// URL'}
            </div>
            {desc && <p className="mt-1.5 text-[11px] text-muted-foreground">{desc}</p>}
          </div>
        )}
      </div>
    );
  }

  if (note.panelType === 'video') {
    const rawUrl = typeof note.content.url === 'string' ? note.content.url : '';
    const safeUrl = getSafeExternalUrl(rawUrl);

    return (
      <div className="flex flex-col gap-2">
        {safeUrl ? (
          <video
            src={safeUrl}
            controls
            onPointerDown={(e) => e.stopPropagation()}
            className="max-h-40 w-full rounded-md border border-border bg-black"
          />
        ) : (
          <div className="flex h-24 flex-col items-center justify-center gap-1 rounded-md border border-dashed border-border bg-black/20 text-xs text-muted-foreground">
            <Film className="h-5 w-5" />
            <span>Upload MP4/WebM or paste video URL</span>
          </div>
        )}
        {editable && (
          <div className="flex items-center gap-2" onPointerDown={(e) => e.stopPropagation()}>
            <label className="inline-flex cursor-pointer items-center gap-1 rounded border border-border bg-secondary px-2 py-1 text-[11px] hover:bg-accent">
              <Upload className="h-3 w-3" />
              {uploading ? 'Uploading...' : 'Upload'}
              <input
                type="file"
                accept="video/mp4,video/webm"
                className="hidden"
                onChange={(e) => void handleFileUpload(e, 'url')}
              />
            </label>
            <input
              value={rawUrl}
              onKeyDown={(e) => e.stopPropagation()}
              onChange={(e) =>
                updateNoteLocal(note.id, {
                  content: { ...note.content, url: e.target.value },
                  plainText: e.target.value,
                })
              }
              placeholder="https://video-url..."
              className="h-7 flex-1 rounded border border-border bg-background/60 px-2 text-[11px]"
            />
          </div>
        )}
      </div>
    );
  }

  if (note.panelType === 'drawing') {
    const strokes = Array.isArray(note.content.strokes)
      ? (note.content.strokes as DrawingStroke[])
      : [];
    return (
      <DrawingPad
        strokes={strokes}
        editable={editable}
        onChange={(nextStrokes) =>
          updateNoteLocal(note.id, {
            content: { ...note.content, strokes: nextStrokes },
          })
        }
      />
    );
  }

  // 'text', 'rich_text', and 'table' all leverage TipTap ProseMirror JSON cleanly
  return (
    <RichTextEditor
      noteId={note.id}
      boardId={note.boardId}
      content={note.content.doc}
      editable={editable}
      compact
      onChange={(doc, plainText) => {
        updateNoteLocal(note.id, {
          content: { ...note.content, doc },
          plainText,
        });
      }}
    />
  );
}
