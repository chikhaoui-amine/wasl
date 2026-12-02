"use client";

import { useState, useRef, useEffect } from "react";
import {
  BookOpen,
  ExternalLink,
  Headphones,
  Lightbulb,
  Pencil,
  Pin,
  Plus,
  Search,
  StickyNote,
  FolderPlus,
  LayoutGrid,
  Columns2,
  List as ListIcon,
  Network,
  Upload,
  Loader2,
  CheckSquare,
  Square,
} from "lucide-react";
import { importMarkdownFiles } from "@/lib/notes-import";
import { exportNotesAsFiles } from "@/lib/notes-export";
import { NotesBulkActionBar } from "@/components/notes/NotesBulkActionBar";
import { useNotesData, relTime, type Note, type NoteCategory, type NoteContentType } from "@/lib/data/domains/notes";
import { NoteForm } from "@/components/forms/NoteForm";
import { NoteDetail } from "@/components/details/NoteDetail";
import { CategoryForm } from "@/components/forms/CategoryForm";
import { NoteSplitView } from "@/components/notes/NoteSplitView";
import { NoteListView } from "@/components/notes/NoteListView";
import { NotesGraphView } from "@/components/notes/NotesGraphView";
import { isRtlText } from "@/components/ui/MarkdownRenderer";
import { Card } from "@/components/ui/primitives";
import { Hydrate } from "@/lib/hydration";
import { cn } from "@/lib/utils";
import { getEffectiveCategories } from "@/lib/notes-graph";

type ViewMode = "grid" | "split" | "list";

const TYPE_ICONS: Record<NoteContentType, typeof StickyNote> = {
  note: StickyNote,
  read: BookOpen,
  listen: Headphones,
  idea: Lightbulb,
};

const TYPE_LABELS: Record<NoteContentType, string> = {
  note: "Note",
  read: "Read",
  listen: "Listen",
  idea: "Idea",
};

function NoteCard({
  note,
  onRead,
  onEdit,
  availableSections,
  onSectionChange,
  isDragging,
  onDragStart,
  onDragEnd,
  isSelectionMode,
  isSelected,
  onToggleSelect,
}: {
  note: Note;
  onRead: () => void;
  onEdit: () => void;
  availableSections?: string[];
  onSectionChange?: (section: string | undefined) => void;
  isDragging?: boolean;
  onDragStart?: (e: React.DragEvent) => void;
  onDragEnd?: (e: React.DragEvent) => void;
  isSelectionMode?: boolean;
  isSelected?: boolean;
  onToggleSelect?: () => void;
}) {
  const { togglePin, categories } = useNotesData();
  const category = categories.find((c) => c.name.toLowerCase() === note.tag.toLowerCase());
  const categoryColor = category?.color || "var(--accent)";

  const contentType: NoteContentType = note.contentType || "note";
  const Icon = TYPE_ICONS[contentType] || StickyNote;

  return (
    <article
      draggable={!isSelectionMode && !!onDragStart}
      onDragStart={!isSelectionMode ? onDragStart : undefined}
      onDragEnd={!isSelectionMode ? onDragEnd : undefined}
      onClick={isSelectionMode ? onToggleSelect : undefined}
      className={cn(
        "card card-hover mb-3 sm:mb-4 block break-inside-avoid p-4 sm:p-5 transition-all group",
        !isSelectionMode && onDragStart && "cursor-grab active:cursor-grabbing select-none",
        isDragging && "opacity-30 scale-[0.98] border-dashed border-accent",
        isSelectionMode && "cursor-pointer",
        isSelected && "ring-2 ring-accent bg-accent/5 border-accent shadow-md",
      )}
    >
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 flex-wrap">
          {isSelectionMode && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleSelect?.();
              }}
              className="grid h-5 w-5 place-items-center text-accent shrink-0 focus:outline-none"
              aria-label={isSelected ? `Deselect ${note.title}` : `Select ${note.title}`}
            >
              {isSelected ? (
                <CheckSquare className="h-4 w-4" />
              ) : (
                <Square className="h-4 w-4 text-faint hover:text-muted" />
              )}
            </button>
          )}

          <span
            className="inline-flex items-center gap-1 rounded-pill px-2.5 py-0.5 text-[11px] font-medium"
            style={{
              background: `color-mix(in oklab, ${categoryColor} 14%, transparent)`,
              color: categoryColor,
            }}
          >
            {note.tag}
          </span>
          {contentType !== "note" && (
            <span className="inline-flex items-center gap-1 rounded-pill bg-surface-2 px-2 py-0.5 text-[11px] text-faint font-medium">
              <Icon className="h-3 w-3" />
              {TYPE_LABELS[contentType]}
            </span>
          )}

          {/* Quick-Switch Section Pill Dropdown */}
          {availableSections && availableSections.length > 0 && (
            <div
              className="relative inline-flex items-center rounded-pill border border-border/80 bg-surface-2 px-2 py-0.5 text-[11px] font-medium text-text hover:border-accent transition-colors"
              title="Click to switch section"
            >
              <span className="text-[10px] text-faint mr-1 font-semibold">§</span>
              <span className={cn("truncate max-w-[85px] text-[11px] font-semibold", note.section ? "text-accent" : "text-muted")}>
                {note.section || "Unsorted"}
              </span>
              <span className="ml-1 text-[8px] text-faint">▼</span>
              <select
                value={note.section || ""}
                onChange={(e) => {
                  e.stopPropagation();
                  onSectionChange?.(e.target.value || undefined);
                }}
                onClick={(e) => e.stopPropagation()}
                aria-label={`Change section for ${note.title}`}
                className="absolute inset-0 opacity-0 cursor-pointer w-full h-full text-xs"
              >
                <option value="">Inbox / Unsorted</option>
                {availableSections.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        <div className="flex items-center gap-0.5">
          <button
            onClick={(e) => {
              if (isSelectionMode) e.stopPropagation();
              onEdit();
            }}
            title="Edit note"
            className="grid h-6 w-6 place-items-center rounded-md text-faint opacity-60 transition-all hover:bg-surface-2 hover:text-accent hover:opacity-100"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={(e) => {
              if (isSelectionMode) e.stopPropagation();
              togglePin(note.id);
            }}
            aria-label={note.pinned ? "Unpin" : "Pin"}
            className={cn(
              "grid h-6 w-6 place-items-center rounded-md transition-colors hover:bg-surface-2",
              note.pinned ? "text-accent" : "text-faint hover:text-muted",
            )}
          >
            <Pin className={cn("h-3.5 w-3.5", note.pinned && "fill-current")} style={{ rotate: "45deg" }} />
          </button>
        </div>
      </div>

      <button
        onClick={isSelectionMode ? onToggleSelect : onRead}
        className="block w-full text-left group-hover:opacity-95 transition-opacity"
      >
        {/* Note Title - Only Title Appears */}
        <h3
          dir={isRtlText(note.title) ? "rtl" : "ltr"}
          className={cn(
            "font-display text-base sm:text-lg font-bold leading-snug text-text group-hover:text-accent transition-colors",
            isRtlText(note.title) ? "text-right" : "text-left",
          )}
        >
          {note.title}
        </h3>

        {note.author && (
          <p className="mt-1 text-[12px] font-medium text-accent">
            By {note.author}
          </p>
        )}
      </button>

      {note.sourceUrl && (
        <div className="mt-2.5 flex items-center justify-between text-[11px] text-faint border-t border-border/40 pt-2">
          <span>{relTime(note.updatedAt)}</span>
          <a
            href={note.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="inline-flex items-center gap-1 text-accent hover:underline font-medium"
          >
            Source <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      )}
    </article>
  );
}

export default function NotesPage() {
  const {
    notes,
    categories,
    addNote,
    updateNote,
    deleteNotes,
    moveNotesToCategory,
    addCategory,
    updateCategory,
    updateGraphPosition,
    graphPositions,
  } = useNotesData();
  const visibleCategories = getEffectiveCategories(notes, categories);
  const [selectedCategory, setSelectedCategory] = useState<string>("All");

  const [newNoteSection, setNewNoteSection] = useState<string | undefined>(undefined);
  const [draggedNoteId, setDraggedNoteId] = useState<string | null>(null);
  const [dragOverSection, setDragOverSection] = useState<string | null>(null);

  const [isSelectionMode, setIsSelectionMode] = useState(false);
  const [selectedNoteIds, setSelectedNoteIds] = useState<Set<string>>(new Set());

  // Escape key listener to exit selection mode
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isSelectionMode) {
        setIsSelectionMode(false);
        setSelectedNoteIds(new Set());
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isSelectionMode]);

  const handleToggleSelect = (noteId: string) => {
    setSelectedNoteIds((prev) => {
      const next = new Set(prev);
      if (next.has(noteId)) {
        next.delete(noteId);
      } else {
        next.add(noteId);
      }
      return next;
    });
  };

  const handleExitSelection = () => {
    setIsSelectionMode(false);
    setSelectedNoteIds(new Set());
  };

  const currentCategory =
    selectedCategory !== "All"
      ? visibleCategories.find((c) => c.name.toLowerCase() === selectedCategory.toLowerCase())
      : undefined;
  const categorySections = currentCategory?.sections ?? [];
  const hasSections = selectedCategory !== "All" && categorySections.length > 0;

  const handleDragStart = (e: React.DragEvent, noteId: string) => {
    setDraggedNoteId(noteId);
    e.dataTransfer.setData("text/plain", noteId);
    e.dataTransfer.setData("application/x-wasl-note-id", noteId);
    e.dataTransfer.effectAllowed = "move";
  };

  const handleDragEnd = () => {
    setDraggedNoteId(null);
    setDragOverSection(null);
  };

  const handleDropOnSection = async (e: React.DragEvent, targetSection: string | undefined) => {
    e.preventDefault();
    e.stopPropagation();
    const noteId = e.dataTransfer.getData("application/x-wasl-note-id") || draggedNoteId;
    if (noteId) {
      await updateNote(noteId, { section: targetSection });
    }
    setDraggedNoteId(null);
    setDragOverSection(null);
  };

  const handleUpdateCategoryLinks = async (
    idOrName: string,
    patch: { name?: string; color?: string; icon?: string; linkedCategoryIds?: string[] },
  ) => {
    const existing = categories.find(
      (c) => c.id === idOrName || c.name.toLowerCase().trim() === idOrName.toLowerCase().trim(),
    );
    if (existing) {
      await updateCategory(existing.id, patch);
    } else {
      await addCategory({
        name: patch.name || idOrName,
        color: patch.color || "var(--accent)",
        icon: patch.icon,
        linkedCategoryIds: patch.linkedCategoryIds,
      });
    }
  };
  const [search, setSearch] = useState("");
  const [viewMode, setViewMode] = useState<ViewMode>(() => {
    if (typeof window === "undefined") return "grid";
    try {
      const saved = (sessionStorage.getItem("wasl_notes_view_mode") || sessionStorage.getItem("lifeos_notes_view_mode")) as ViewMode;
      if (saved && (saved === "grid" || saved === "split" || saved === "list")) {
        return saved;
      }
    } catch {
      // Ignore storage errors
    }
    return "grid";
  });
  // "All Pages" can show the connection graph or the same note views as a single page.
  const [allPagesGraph, setAllPagesGraph] = useState<boolean>(() => {
    if (typeof window === "undefined") return true;
    try {
      const saved = sessionStorage.getItem("wasl_notes_all_graph");
      if (saved === "true" || saved === "false") return saved === "true";
    } catch {
      // Ignore storage errors
    }
    // The graph is unreadable at phone width; start phones on the grid.
    return typeof window.matchMedia === "function" ? window.matchMedia("(min-width: 768px)").matches : true;
  });
  const showGraph = selectedCategory === "All" && allPagesGraph;
  const chooseAllPagesGraph = (graph: boolean) => {
    setAllPagesGraph(graph);
    try {
      sessionStorage.setItem("wasl_notes_all_graph", String(graph));
    } catch {
      // Ignore storage errors
    }
  };
  const [activeSplitNoteId, setActiveSplitNoteId] = useState<string | undefined>();
  const [creatingNote, setCreatingNote] = useState(false);
  const [creatingCategory, setCreatingCategory] = useState(false);
  const [editingCategory, setEditingCategory] = useState<NoteCategory | undefined>();
  const [readingNote, setReadingNote] = useState<Note | undefined>();
  const [editing, setEditing] = useState<Note | undefined>();

  const [importing, setImporting] = useState(false);
  const [importToast, setImportToast] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleBatchImportMarkdown = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setImporting(true);
    try {
      const defaultTag = selectedCategory === "All" ? (categories[0]?.name || "Personal") : selectedCategory;
      const count = await importMarkdownFiles(files, defaultTag, async (noteData) => {
        await addNote(noteData);
      });
      setImportToast(`Successfully imported ${count} ${count === 1 ? "note" : "notes"}!`);
      setTimeout(() => setImportToast(null), 3500);
    } catch (err) {
      console.error("Batch import error:", err);
      setImportToast("Failed to import some markdown files.");
      setTimeout(() => setImportToast(null), 3500);
    } finally {
      setImporting(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleSetViewMode = (mode: ViewMode) => {
    setViewMode(mode);
    try {
      sessionStorage.setItem("wasl_notes_view_mode", mode);
    } catch {
      // Ignore storage errors
    }
  };

  const filtered = notes.filter((n) => {
    const matchCat = selectedCategory === "All" || n.tag.toLowerCase() === selectedCategory.toLowerCase();
    const q = search.toLowerCase().trim();
    const matchSearch =
      !q ||
      n.title.toLowerCase().includes(q) ||
      n.body.toLowerCase().includes(q) ||
      n.tag.toLowerCase().includes(q) ||
      (n.author && n.author.toLowerCase().includes(q));

    return matchCat && matchSearch;
  });

  const sorted = [...filtered].sort(
    (a, b) => Number(!!b.pinned) - Number(!!a.pinned) || b.updatedAt - a.updatedAt,
  );

  const handleToggleSelectAll = () => {
    if (selectedNoteIds.size === sorted.length) {
      setSelectedNoteIds(new Set());
    } else {
      setSelectedNoteIds(new Set(sorted.map((n) => n.id)));
    }
  };

  const handleBulkDelete = async () => {
    const ids = Array.from(selectedNoteIds);
    if (ids.length === 0) return;
    await deleteNotes(ids);
    setSelectedNoteIds(new Set());
    setIsSelectionMode(false);
  };

  const handleBulkMoveCategory = async (targetCategory: string) => {
    const ids = Array.from(selectedNoteIds);
    if (ids.length === 0) return;
    await moveNotesToCategory(ids, targetCategory);
    setSelectedNoteIds(new Set());
  };

  const handleBulkExport = async () => {
    const selectedNotes = notes.filter((n) => selectedNoteIds.has(n.id));
    if (selectedNotes.length === 0) return;
    await exportNotesAsFiles(selectedNotes);
  };

  return (
    <Hydrate>
      <div className="space-y-5">
        {/* Top Control Bar: Search, View Switcher & Actions */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 sm:gap-3">
          <div className="relative min-w-0 flex-1 sm:max-w-md">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-faint" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search notes, articles, podcasts, author..."
              className="w-full rounded-full border border-border bg-surface-1 py-1.5 pl-9 pr-4 text-xs sm:text-sm text-text placeholder:text-faint transition-colors focus:border-accent focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap justify-between sm:justify-end">
            {/* View switcher: Graph is offered on All Pages; Grid | Workspace | List everywhere */}
            <div role="group" aria-label="Notes view" className="flex items-center rounded-full bg-surface-1 border border-border p-0.5">
              {selectedCategory === "All" && (
                <button
                  onClick={() => chooseAllPagesGraph(true)}
                  title="Graph View"
                  aria-pressed={showGraph}
                  className={cn(
                    "flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium transition-all",
                    showGraph ? "bg-surface-2 text-accent shadow-xs" : "text-faint hover:text-muted",
                  )}
                >
                  <Network className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Graph</span>
                </button>
              )}
              {(
                [
                  { mode: "grid", label: "Grid", title: "Grid View", Icon: LayoutGrid },
                  { mode: "split", label: "Workspace", title: "Workspace Split View", Icon: Columns2 },
                  { mode: "list", label: "List", title: "List View", Icon: ListIcon },
                ] as const
              ).map(({ mode, label, title, Icon }) => {
                const active = !showGraph && viewMode === mode;
                return (
                  <button
                    key={mode}
                    onClick={() => {
                      if (selectedCategory === "All") chooseAllPagesGraph(false);
                      handleSetViewMode(mode);
                    }}
                    title={title}
                    aria-pressed={active}
                    className={cn(
                      "flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium transition-all",
                      active ? "bg-surface-2 text-accent shadow-xs" : "text-faint hover:text-muted",
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">{label}</span>
                  </button>
                );
              })}
            </div>

            {/* Hidden file input for batch markdown import */}
            <input
              ref={fileInputRef}
              type="file"
              accept=".md,.markdown,.txt"
              multiple
              onChange={handleBatchImportMarkdown}
              className="hidden"
            />

            <button
              onClick={() => fileInputRef.current?.click()}
              disabled={importing}
              title="Import markdown (.md) file(s) into current category"
              className="flex items-center gap-1.5 rounded-full border border-border bg-surface-1 px-2.5 sm:px-3.5 py-1.5 text-xs font-semibold text-muted transition-colors hover:bg-surface-hover hover:text-text disabled:opacity-50"
            >
              {importing ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-accent" />
              ) : (
                <Upload className="h-3.5 w-3.5 text-accent" />
              )}
              <span className="hidden sm:inline">{importing ? "Importing..." : "Import .md"}</span>
              <span className="sm:hidden">{importing ? "..." : "Import"}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (isSelectionMode) {
                  handleExitSelection();
                } else {
                  setIsSelectionMode(true);
                }
              }}
              title={isSelectionMode ? "Exit multi-selection mode (Esc)" : "Select multiple notes"}
              className={cn(
                "flex items-center gap-1.5 rounded-full border px-2.5 sm:px-3.5 py-1.5 text-xs font-semibold transition-colors",
                isSelectionMode
                  ? "border-accent bg-accent/15 text-accent shadow-xs"
                  : "border-border bg-surface-1 text-muted hover:bg-surface-hover hover:text-text",
              )}
            >
              <CheckSquare className="h-3.5 w-3.5" />
              <span>{isSelectionMode ? "Done" : "Select"}</span>
            </button>

            <button
              onClick={() => setCreatingCategory(true)}
              className="flex items-center gap-1.5 rounded-full border border-border bg-surface-1 px-2.5 sm:px-3.5 py-1.5 text-xs font-semibold text-muted transition-colors hover:bg-surface-hover hover:text-text"
            >
              <FolderPlus className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">+ Custom Page</span>
              <span className="sm:hidden">+ Page</span>
            </button>

            <button
              onClick={() => {
                setNewNoteSection(undefined);
                setCreatingNote(true);
              }}
              className="btn-hero flex items-center gap-1.5 rounded-full px-3 sm:px-4 py-1.5 text-xs sm:text-[13px] font-semibold"
            >
              <Plus className="h-4 w-4" /> New Item
            </button>
          </div>
        </div>

        {/* Import Toast Banner */}
        {importToast && (
          <div className="flex justify-center">
            <div className="rounded-full border border-accent/40 bg-surface-1/95 px-4 py-1.5 text-xs font-semibold text-accent shadow-xl backdrop-blur-md animate-in fade-in slide-in-from-top-2 duration-150">
              {importToast}
            </div>
          </div>
        )}

        {/* Custom Pages / Category Filter Tabs */}
        <div className="flex items-center justify-between gap-2 overflow-x-auto pb-1 scrollbar-none">
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setSelectedCategory("All")}
              className={cn(
                "rounded-full px-3 py-1 text-xs font-medium transition-colors shrink-0",
                selectedCategory === "All"
                  ? "bg-accent-soft text-accent"
                  : "text-faint hover:bg-surface-hover hover:text-muted",
              )}
            >
              All Pages
            </button>

            {visibleCategories.map((cat) => {
              const isSelected = selectedCategory === cat.name;
              return (
                <div
                  key={cat.id}
                  className={cn(
                    "group flex items-center gap-1 rounded-full pl-3 pr-1.5 py-1 text-xs font-medium transition-colors shrink-0",
                    isSelected
                      ? "bg-accent-soft text-accent"
                      : "text-faint hover:bg-surface-hover hover:text-muted",
                  )}
                >
                  <button
                    onClick={() => setSelectedCategory(cat.name)}
                    className="flex items-center gap-1.5"
                  >
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ background: cat.color || "var(--accent)" }}
                    />
                    <span>{cat.name}</span>
                  </button>

                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setEditingCategory(cat);
                    }}
                    title="Edit or Delete Custom Page"
                    className="ml-0.5 grid h-4 w-4 place-items-center rounded-full text-faint opacity-60 transition-opacity hover:opacity-100 hover:bg-surface-2"
                  >
                    <Pencil className="h-2.5 w-2.5" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Multi-View Notes Display: optional Graph on "All Pages", Grid/Split/List otherwise */}
        {showGraph ? (
          <NotesGraphView
            notes={sorted}
            categories={categories}
            graphPositions={graphPositions}
            onPersistNodePosition={updateGraphPosition}
            search={search}
            onSelectNote={(n) => setReadingNote(n)}
            onSelectCategory={(catName) => setSelectedCategory(catName)}
            onUpdateCategory={handleUpdateCategoryLinks}
            onNewNote={() => setCreatingNote(true)}
          />
        ) : (
          <>
            {viewMode === "grid" && (
              sorted.length === 0 ? (
                <Card className="p-10 text-center text-sm text-faint">
                  {notes.length === 0 ? (
                    <>No items in your Knowledge Base yet. Click <strong>+ New Item</strong> to add thoughts, articles, or podcasts.</>
                  ) : (
                    <>No matching items found for this filter.</>
                  )}
                </Card>
              ) : hasSections ? (
                <div className="space-y-6">
                  {/* Top Section: Inbox / Unsorted */}
                  <section className="space-y-3">
                    <div className="flex items-center justify-between pb-2 border-b border-border/60">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold uppercase tracking-wider text-muted flex items-center gap-1.5">
                          <span className="h-2 w-2 rounded-full bg-border" />
                          Inbox / Unsorted
                        </span>
                        <span className="inline-flex items-center justify-center rounded-full bg-surface-2 px-2 py-0.5 text-[11px] font-semibold text-faint">
                          {sorted.filter((n) => !n.section || !categorySections.includes(n.section)).length}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setNewNoteSection(undefined);
                          setCreatingNote(true);
                        }}
                        className="flex items-center gap-1 text-xs font-semibold text-accent hover:underline"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>Add note</span>
                      </button>
                    </div>

                    <div
                      onDragOver={(e) => {
                        e.preventDefault();
                        e.dataTransfer.dropEffect = "move";
                        setDragOverSection("__UNSORTED__");
                      }}
                      onDragLeave={() => setDragOverSection((curr) => (curr === "__UNSORTED__" ? null : curr))}
                      onDrop={(e) => handleDropOnSection(e, undefined)}
                      className={cn(
                        "min-h-[72px] rounded-2xl p-3 sm:p-4 transition-all",
                        dragOverSection === "__UNSORTED__"
                          ? "ring-2 ring-accent border border-accent bg-accent/5"
                          : "border border-dashed border-border/60 bg-surface-1/30",
                      )}
                    >
                      {sorted.filter((n) => !n.section || !categorySections.includes(n.section)).length === 0 ? (
                        <div className="py-4 text-center text-xs text-faint">
                          {dragOverSection === "__UNSORTED__"
                            ? "Drop here to move to Inbox"
                            : "No unsorted notes in this page."}
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
                          {sorted
                            .filter((n) => !n.section || !categorySections.includes(n.section))
                            .map((n) => (
                              <NoteCard
                                key={n.id}
                                note={n}
                                availableSections={categorySections}
                                onSectionChange={(sec) => updateNote(n.id, { section: sec })}
                                onRead={() => setReadingNote(n)}
                                onEdit={() => setEditing(n)}
                                isDragging={draggedNoteId === n.id}
                                onDragStart={(e) => handleDragStart(e, n.id)}
                                onDragEnd={handleDragEnd}
                                isSelectionMode={isSelectionMode}
                                isSelected={selectedNoteIds.has(n.id)}
                                onToggleSelect={() => handleToggleSelect(n.id)}
                              />
                            ))}
                        </div>
                      )}
                    </div>
                  </section>

                  {/* Configured Sections in Order */}
                  {categorySections.map((secName) => {
                    const secNotes = sorted.filter((n) => n.section === secName);
                    return (
                      <section key={secName} className="space-y-3 pt-2">
                        <div className="flex items-center justify-between pb-2 border-b border-border/60">
                          <div className="flex items-center gap-2">
                            <span
                              className="text-xs font-bold uppercase tracking-wider flex items-center gap-1.5"
                              style={{ color: currentCategory?.color || "var(--accent)" }}
                            >
                              <span
                                className="h-2 w-2 rounded-full"
                                style={{ background: currentCategory?.color || "var(--accent)" }}
                              />
                              {secName}
                            </span>
                            <span className="inline-flex items-center justify-center rounded-full bg-surface-2 px-2 py-0.5 text-[11px] font-semibold text-faint">
                              {secNotes.length}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setNewNoteSection(secName);
                              setCreatingNote(true);
                            }}
                            className="flex items-center gap-1 text-xs font-semibold text-accent hover:underline"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            <span>Add note</span>
                          </button>
                        </div>

                        <div
                          onDragOver={(e) => {
                            e.preventDefault();
                            e.dataTransfer.dropEffect = "move";
                            setDragOverSection(secName);
                          }}
                          onDragLeave={() => setDragOverSection((curr) => (curr === secName ? null : curr))}
                          onDrop={(e) => handleDropOnSection(e, secName)}
                          className={cn(
                            "min-h-[72px] rounded-2xl p-3 sm:p-4 transition-all",
                            dragOverSection === secName
                              ? "ring-2 ring-accent border border-accent bg-accent/5"
                              : "border border-dashed border-border/60 bg-surface-1/30",
                          )}
                        >
                          {secNotes.length === 0 ? (
                            <div className="py-6 text-center text-xs text-faint">
                              {dragOverSection === secName
                                ? `Drop here to move to ${secName}`
                                : `No notes in "${secName}" yet. Drag notes here or use the card status pill.`}
                            </div>
                          ) : (
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
                              {secNotes.map((n) => (
                                <NoteCard
                                  key={n.id}
                                  note={n}
                                  availableSections={categorySections}
                                  onSectionChange={(sec) => updateNote(n.id, { section: sec })}
                                  onRead={() => setReadingNote(n)}
                                  onEdit={() => setEditing(n)}
                                  isDragging={draggedNoteId === n.id}
                                  onDragStart={(e) => handleDragStart(e, n.id)}
                                  onDragEnd={handleDragEnd}
                                  isSelectionMode={isSelectionMode}
                                  isSelected={selectedNoteIds.has(n.id)}
                                  onToggleSelect={() => handleToggleSelect(n.id)}
                                />
                              ))}
                            </div>
                          )}
                        </div>
                      </section>
                    );
                  })}
                </div>
              ) : (
                <div className="columns-1 gap-4 sm:columns-2 lg:columns-3">
                  {sorted.map((n) => (
                    <NoteCard
                      key={n.id}
                      note={n}
                      availableSections={categorySections}
                      onSectionChange={(sec) => updateNote(n.id, { section: sec })}
                      onRead={() => setReadingNote(n)}
                      onEdit={() => setEditing(n)}
                      isDragging={draggedNoteId === n.id}
                      onDragStart={(e) => handleDragStart(e, n.id)}
                      onDragEnd={handleDragEnd}
                      isSelectionMode={isSelectionMode}
                      isSelected={selectedNoteIds.has(n.id)}
                      onToggleSelect={() => handleToggleSelect(n.id)}
                    />
                  ))}
                </div>
              )
            )}

            {viewMode === "split" && (
              <NoteSplitView
                notes={sorted}
                categories={visibleCategories}
                activeNoteId={activeSplitNoteId}
                onSelectNote={(note) => setActiveSplitNoteId(note.id)}
                onNewNote={() => setCreatingNote(true)}
                isSelectionMode={isSelectionMode}
                selectedNoteIds={selectedNoteIds}
                onToggleSelect={handleToggleSelect}
              />
            )}

            {viewMode === "list" && (
              <NoteListView
                notes={sorted}
                categories={visibleCategories}
                onRead={(note) => setReadingNote(note)}
                onEdit={(note) => setEditing(note)}
                onNewNote={() => setCreatingNote(true)}
                isSelectionMode={isSelectionMode}
                selectedNoteIds={selectedNoteIds}
                onToggleSelect={handleToggleSelect}
              />
            )}
          </>
        )}
      </div>

      {isSelectionMode && (
        <NotesBulkActionBar
          selectedCount={selectedNoteIds.size}
          totalCount={sorted.length}
          allSelected={sorted.length > 0 && selectedNoteIds.size === sorted.length}
          onToggleSelectAll={handleToggleSelectAll}
          onDeleteSelected={handleBulkDelete}
          onMoveCategory={handleBulkMoveCategory}
          onExportSelected={handleBulkExport}
          onExitSelection={handleExitSelection}
          categories={categories}
        />
      )}

      {/* Read Mode Detail Modal */}
      <NoteDetail
        note={readingNote}
        onClose={() => setReadingNote(undefined)}
        onEdit={() => {
          const target = readingNote;
          setReadingNote(undefined);
          setEditing(target);
        }}
      />

      {/* Edit Mode Modal */}
      <NoteForm
        open={creatingNote}
        onClose={() => {
          setCreatingNote(false);
          setNewNoteSection(undefined);
        }}
        defaultTag={selectedCategory !== "All" ? selectedCategory : undefined}
        defaultSection={newNoteSection}
      />
      <NoteForm open={!!editing} onClose={() => setEditing(undefined)} note={editing} />
      <CategoryForm
        open={creatingCategory}
        onClose={() => setCreatingCategory(false)}
        onSaved={(saved) => {
          setSelectedCategory(saved.name);
        }}
      />
      <CategoryForm
        open={!!editingCategory}
        onClose={() => setEditingCategory(undefined)}
        category={editingCategory}
        onSaved={(saved, oldName) => {
          if (oldName && selectedCategory.toLowerCase() === oldName.toLowerCase()) {
            setSelectedCategory(saved.name);
          }
        }}
        onDeleted={(_deletedId, deletedName) => {
          if (selectedCategory.toLowerCase() === deletedName.toLowerCase()) {
            setSelectedCategory("All");
          }
        }}
      />
    </Hydrate>
  );
}
