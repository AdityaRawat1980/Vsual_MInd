import {
  ArrowDownLeft,
  ArrowUpRight,
  History,
  Paperclip,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import { useState, type ChangeEvent } from 'react';
import {
  CONNECTION_DIRECTIONS,
  CURVE_TYPES,
  PANEL_COLOR_PALETTE,
  PANEL_TYPES,
  RELATIONSHIP_LABELS,
  RELATIONSHIP_TYPES,
  STROKE_STYLES,
  type PanelType,
  type RelationshipType,
  type VersionHistoryDto,
} from '@visual-mind/shared';
import { useCanvasController } from '@/canvas/canvasController';
import { Button } from '@/components/ui/button';
import { apiRequest } from '@/lib/apiClient';
import { useBoardStore } from '@/store/boardStore';
import { useUiStore } from '@/store/uiStore';

export function RightPropertiesPanel({
  onOpenFullEditor,
}: {
  onOpenFullEditor: (noteId: string) => void;
}) {
  const notesById = useBoardStore((s) => s.notesById);
  const connectionsById = useBoardStore((s) => s.connectionsById);
  const attachmentsById = useBoardStore((s) => s.attachmentsById);
  const selectedNoteIds = useBoardStore((s) => s.selectedNoteIds);
  const selectedConnectionIds = useBoardStore((s) => s.selectedConnectionIds);
  const updateNoteLocal = useBoardStore((s) => s.updateNoteLocal);
  const updateConnectionLocal = useBoardStore((s) => s.updateConnectionLocal);
  const deleteConnectionLocal = useBoardStore((s) => s.deleteConnectionLocal);
  const addAttachmentLocal = useBoardStore((s) => s.addAttachmentLocal);
  const setSelectedNotes = useBoardStore((s) => s.setSelectedNotes);
  const centerOnPoint = useCanvasController((s) => s.centerOnPoint);
  const setPropertiesOpen = useUiStore((s) => s.setPropertiesOpen);

  const [newTag, setNewTag] = useState('');
  const [versionsOpen, setVersionsOpen] = useState(false);
  const [versions, setVersions] = useState<VersionHistoryDto[]>([]);
  const [loadingVersions, setLoadingVersions] = useState(false);

  const selectedNote =
    selectedNoteIds.length === 1 ? notesById[selectedNoteIds[0]!] ?? null : null;
  const selectedConnection =
    selectedConnectionIds.length === 1 ? connectionsById[selectedConnectionIds[0]!] ?? null : null;

  const handleAddTag = () => {
    if (!selectedNote || !newTag.trim()) return;
    const tag = newTag.trim().toLowerCase();
    if (!selectedNote.tags.includes(tag)) {
      updateNoteLocal(selectedNote.id, { tags: [...selectedNote.tags, tag] });
    }
    setNewTag('');
  };

  const handleUploadAttachment = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedNote) return;
    const form = new FormData();
    form.append('file', file);
    form.append('boardId', selectedNote.boardId);
    form.append('noteId', selectedNote.id);
    const res = await apiRequest<{ attachment: import('@visual-mind/shared').AttachmentDto }>(
      '/attachments/upload',
      { method: 'POST', body: form }
    );
    addAttachmentLocal(res.attachment, selectedNote.id);
  };

  const loadVersions = async () => {
    if (!selectedNote) return;
    setVersionsOpen((prev) => !prev);
    if (!versionsOpen) {
      setLoadingVersions(true);
      try {
        const res = await apiRequest<{ versions: VersionHistoryDto[] }>(
          `/notes/${selectedNote.id}/versions`
        );
        setVersions(res.versions);
      } catch {
        setVersions([]);
      } finally {
        setLoadingVersions(false);
      }
    }
  };

  const handleRestoreVersion = async (versionId: string) => {
    if (!selectedNote) return;
    const res = await apiRequest<{ note: import('@visual-mind/shared').NoteDto }>(
      `/notes/${selectedNote.id}/versions/${versionId}/restore`,
      { method: 'POST' }
    );
    useBoardStore.getState().applyRemoteSync({ notesUpserted: [res.note] });
    setVersionsOpen(false);
  };

  return (
    <>
      <div
        aria-hidden="true"
        onClick={() => setPropertiesOpen(false)}
        className="fixed inset-0 z-40 bg-black/50 backdrop-blur-[1px] lg:hidden"
      />
      <aside className="fixed inset-y-0 right-0 z-50 flex w-80 max-w-[90vw] shrink-0 flex-col border-l border-border bg-card shadow-2xl lg:static lg:z-auto lg:w-72 lg:shadow-none">
        <div className="flex h-12 items-center justify-between border-b border-border px-4">
          <span className="flex items-center gap-2 text-xs font-semibold tracking-wide text-foreground">
            <SlidersHorizontal className="h-3.5 w-3.5 text-[#E5B84B]" />
            Properties
          </span>
          <button
            type="button"
            onClick={() => setPropertiesOpen(false)}
            className="rounded-md p-1 text-muted-foreground hover:bg-secondary hover:text-foreground lg:hidden"
            aria-label="Close properties panel"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

      {/* Connection Inspector */}
      {selectedConnection && (
        <div className="flex-1 space-y-4 overflow-y-auto p-4 text-xs">
          <div>
            <label className="mb-1.5 block text-[11px] text-muted-foreground">
              Relationship Type
            </label>
            <select
              value={selectedConnection.relationshipType}
              onChange={(e) => {
                const rel = e.target.value as RelationshipType;
                updateConnectionLocal(selectedConnection.id, {
                  relationshipType: rel,
                  label: RELATIONSHIP_LABELS[rel],
                });
              }}
              className="h-8 w-full rounded-md border border-border bg-secondary/50 px-2 text-xs"
            >
              {RELATIONSHIP_TYPES.map((type) => (
                <option key={type} value={type}>
                  {RELATIONSHIP_LABELS[type]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-[11px] text-muted-foreground">Label</label>
            <input
              value={selectedConnection.label}
              onChange={(e) =>
                updateConnectionLocal(selectedConnection.id, { label: e.target.value })
              }
              className="h-8 w-full rounded-md border border-border bg-secondary/50 px-2.5 text-xs"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-[11px] text-muted-foreground">Direction</label>
            <div className="grid grid-cols-3 gap-1">
              {CONNECTION_DIRECTIONS.map((dir) => (
                <button
                  key={dir}
                  type="button"
                  onClick={() => updateConnectionLocal(selectedConnection.id, { direction: dir })}
                  className={`rounded py-1 text-[11px] capitalize ${
                    selectedConnection.direction === dir
                      ? 'bg-[#E5B84B] text-[#0B1210] font-semibold'
                      : 'bg-secondary/60 text-muted-foreground'
                  }`}
                >
                  {dir}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-[11px] text-muted-foreground">Curve Style</label>
            <div className="grid grid-cols-3 gap-1">
              {CURVE_TYPES.map((curveType) => (
                <button
                  key={curveType}
                  type="button"
                  onClick={() =>
                    updateConnectionLocal(selectedConnection.id, {
                      lineStyle: { ...selectedConnection.lineStyle, curveType },
                    })
                  }
                  className={`rounded py-1 text-[11px] capitalize ${
                    selectedConnection.lineStyle.curveType === curveType
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                      : 'bg-secondary/60 text-muted-foreground'
                  }`}
                >
                  {curveType}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-[11px] text-muted-foreground">Stroke Style</label>
            <div className="grid grid-cols-3 gap-1">
              {STROKE_STYLES.map((strokeStyle) => (
                <button
                  key={strokeStyle}
                  type="button"
                  onClick={() =>
                    updateConnectionLocal(selectedConnection.id, {
                      lineStyle: { ...selectedConnection.lineStyle, strokeStyle },
                    })
                  }
                  className={`rounded py-1 text-[11px] capitalize ${
                    selectedConnection.lineStyle.strokeStyle === strokeStyle
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                      : 'bg-secondary/60 text-muted-foreground'
                  }`}
                >
                  {strokeStyle}
                </button>
              ))}
            </div>
          </div>

          <Button
            variant="destructive"
            size="sm"
            className="w-full"
            onClick={() => deleteConnectionLocal(selectedConnection.id)}
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete connection
          </Button>
        </div>
      )}

      {/* Note Inspector */}
      {!selectedConnection && selectedNote && (
        <>
          <div className="flex-1 space-y-5 overflow-y-auto p-4 text-xs">
            {/* Title */}
            <div>
              <label className="mb-1.5 block text-[11px] text-muted-foreground">Note title</label>
              <input
                value={selectedNote.title}
                onChange={(e) => updateNoteLocal(selectedNote.id, { title: e.target.value })}
                className="h-8 w-full rounded-md border border-border bg-secondary/50 px-2.5 text-xs font-medium focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>

            {/* Note type */}
            <div className="flex items-center justify-between">
              <span className="text-[11px] text-muted-foreground">Note type</span>
              <select
                value={selectedNote.panelType}
                onChange={(e) =>
                  updateNoteLocal(selectedNote.id, { panelType: e.target.value as PanelType })
                }
                className="rounded-md border border-border bg-secondary px-2 py-1 text-[11px] font-medium capitalize"
              >
                {PANEL_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type.replace('_', ' ')}
                  </option>
                ))}
              </select>
            </div>

            {/* Background colour */}
            <div>
              <div className="mb-2 text-[11px] text-muted-foreground">Background colour</div>
              <div className="flex flex-wrap items-center gap-2">
                {PANEL_COLOR_PALETTE.map((swatch) => {
                  const active = selectedNote.style.backgroundColor === swatch.darkValue;
                  return (
                    <button
                      key={swatch.name}
                      type="button"
                      title={swatch.name}
                      onClick={() =>
                        updateNoteLocal(selectedNote.id, {
                          style: { ...selectedNote.style, backgroundColor: swatch.darkValue },
                        })
                      }
                      style={{ backgroundColor: swatch.darkValue }}
                      className={`h-6 w-6 rounded-full border transition-transform ${
                        active
                          ? 'scale-110 border-[#E5B84B] ring-2 ring-[#E5B84B]/50'
                          : 'border-border hover:scale-105'
                      }`}
                    />
                  );
                })}
              </div>
            </div>

            {/* Tags */}
            <div>
              <div className="mb-2 text-[11px] text-muted-foreground">Tags</div>
              <div className="flex flex-wrap gap-1.5">
                {selectedNote.tags.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1 rounded-full border border-[#E5B84B]/30 bg-[#E5B84B]/10 px-2 py-0.5 text-[11px] text-[#E5B84B]"
                  >
                    {tag}
                    <button
                      type="button"
                      onClick={() =>
                        updateNoteLocal(selectedNote.id, {
                          tags: selectedNote.tags.filter((t) => t !== tag),
                        })
                      }
                      aria-label={`Remove tag ${tag}`}
                    >
                      <X className="h-2.5 w-2.5" />
                    </button>
                  </span>
                ))}
              </div>
              <div className="mt-2 flex items-center gap-1">
                <input
                  value={newTag}
                  onChange={(e) => setNewTag(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddTag();
                    }
                  }}
                  placeholder="+ Add tag"
                  className="h-7 flex-1 rounded-md border border-border bg-secondary/40 px-2 text-[11px]"
                />
                <Button size="icon" variant="secondary" className="h-7 w-7" onClick={handleAddTag}>
                  <Plus className="h-3 w-3" />
                </Button>
              </div>
            </div>

            {/* Connected notes */}
            {(() => {
              const linked = Object.values(connectionsById).filter(
                (c) => c.sourceNoteId === selectedNote.id || c.targetNoteId === selectedNote.id
              );
              return (
                <div>
                  <div className="mb-2 flex items-center justify-between text-[11px]">
                    <span className="text-muted-foreground">Connected notes</span>
                    <span className="font-mono text-[#E5B84B]">{linked.length} links</span>
                  </div>
                  <div className="space-y-1.5">
                    {linked.map((conn) => {
                      const isOutgoing = conn.sourceNoteId === selectedNote.id;
                      const other = notesById[isOutgoing ? conn.targetNoteId : conn.sourceNoteId];
                      if (!other) return null;
                      return (
                        <button
                          key={conn.id}
                          type="button"
                          onClick={() => {
                            setSelectedNotes([other.id]);
                            centerOnPoint(
                              other.geometry.x + other.geometry.width / 2,
                              other.geometry.y + other.geometry.height / 2
                            );
                          }}
                          className="flex w-full items-center justify-between gap-2 rounded-md border border-border/70 bg-secondary/40 px-2.5 py-1.5 text-left hover:border-[#E5B84B]/50"
                        >
                          <span className="flex min-w-0 items-center gap-1.5">
                            {isOutgoing ? (
                              <ArrowUpRight className="h-3 w-3 shrink-0 text-[#E5B84B]" />
                            ) : (
                              <ArrowDownLeft className="h-3 w-3 shrink-0 text-emerald-400" />
                            )}
                            <span className="truncate font-medium">{other.title}</span>
                          </span>
                          <span className="shrink-0 rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] text-emerald-300">
                            {conn.label || conn.relationshipType}
                          </span>
                        </button>
                      );
                    })}
                    {linked.length === 0 && (
                      <div className="text-[11px] text-muted-foreground">No connections yet.</div>
                    )}
                  </div>
                </div>
              );
            })()}

            {/* Attachments */}
            <div>
              <div className="mb-2 flex items-center justify-between">
                <span className="text-[11px] text-muted-foreground">Attachments</span>
                <label className="inline-flex cursor-pointer items-center gap-1 text-[11px] text-[#E5B84B] hover:underline">
                  <Paperclip className="h-3 w-3" />
                  Attach
                  <input type="file" className="hidden" onChange={(e) => void handleUploadAttachment(e)} />
                </label>
              </div>
              <div className="space-y-1">
                {selectedNote.attachmentIds.map((attId) => {
                  const att = attachmentsById[attId];
                  if (!att) return null;
                  return (
                    <a
                      key={att.id}
                      href={att.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between rounded-md border border-border/70 bg-secondary/40 px-2.5 py-1.5 hover:border-emerald-400/50"
                    >
                      <span className="truncate text-[11px]">{att.fileName}</span>
                      <span className="shrink-0 font-mono text-[10px] text-muted-foreground">
                        {(att.sizeBytes / 1024).toFixed(0)} KB
                      </span>
                    </a>
                  );
                })}
              </div>
            </div>

            {/* Metadata + Version History */}
            <div className="space-y-1 border-t border-border pt-3 text-[11px] text-muted-foreground">
              <div className="flex justify-between">
                <span>Created</span>
                <span>{new Date(selectedNote.createdAt).toLocaleDateString()}</span>
              </div>
              <div className="flex justify-between">
                <span>Last modified</span>
                <span>{new Date(selectedNote.updatedAt).toLocaleTimeString()}</span>
              </div>
              <button
                type="button"
                onClick={() => void loadVersions()}
                className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-md border border-border bg-secondary/50 py-1.5 text-[11px] text-foreground hover:bg-secondary"
              >
                <History className="h-3 w-3" />
                Version history (v{selectedNote.version})
              </button>

              {versionsOpen && (
                <div className="mt-2 max-h-40 space-y-1 overflow-y-auto rounded-md border border-border bg-background/60 p-2">
                  {loadingVersions && <div>Loading revisions...</div>}
                  {!loadingVersions && versions.length === 0 && (
                    <div>No saved server revisions yet.</div>
                  )}
                  {versions.map((v) => (
                    <div
                      key={v.id}
                      className="flex items-center justify-between rounded px-1.5 py-1 hover:bg-secondary"
                    >
                      <div>
                        <div className="font-medium text-foreground">
                          v{v.versionNumber} · {v.changeSummary}
                        </div>
                        <div className="text-[10px]">
                          {new Date(v.createdAt).toLocaleString()}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleRestoreVersion(v.id)}
                        title="Restore this version"
                        className="rounded p-1 text-[#E5B84B] hover:bg-white/10"
                      >
                        <RotateCcw className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Bottom Sticky CTA */}
          <div className="border-t border-border p-3">
            <button
              type="button"
              onClick={() => {
                if (typeof window !== 'undefined' && window.innerWidth < 1024) {
                  setPropertiesOpen(false);
                }
                onOpenFullEditor(selectedNote.id);
              }}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#E5B84B]/50 bg-[#E5B84B]/12 py-2 text-xs font-semibold text-[#E5B84B] transition-colors hover:bg-[#E5B84B]/20"
            >
              Open in editor
            </button>
          </div>
        </>
      )}

      {!selectedConnection && !selectedNote && (
        <div className="flex flex-1 flex-col items-center justify-center p-6 text-center text-xs text-muted-foreground">
          Select any floating panel or relationship line to inspect properties, tags, and links.
        </div>
      )}
    </aside>
    </>
  );
}
