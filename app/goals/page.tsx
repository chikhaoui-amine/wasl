"use client";

import { useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Pencil, Plus, X } from "lucide-react";
import {
  useGoalsData,
  NORTH_STAR_PRESETS,
  getNorthStarMeta,
  goalYear,
  type Goal,
} from "@/lib/data/domains/goals";
import { GoalCard } from "@/components/goals/GoalCard";
import { GoalForm } from "@/components/forms/GoalForm";
import { GoalDetail } from "@/components/details/GoalDetail";
import { Modal, Field, FormFooter, ColorDots, inputCls } from "@/components/ui/Modal";
import { Hydrate } from "@/lib/hydration";
import { cn } from "@/lib/utils";

type Tab = "active" | "done";

interface CategoryMeta {
  id: string;
  title: string;
  color: string;
  isUserCreated: boolean;
  sourceGoal?: Goal;
}

const CATEGORY_COLORS = [
  "#7c9cf5",
  "#5fb36a",
  "#37c9b7",
  "#d95f6a",
  "#e0a34a",
  "#b57edc",
  "#f472b6",
  "#9aa0aa",
];

const isOutcomeGoal = (g: Goal) => g.type !== "north_star" && g.type !== "monthly_outcome";
const isDoneGoal = (g: Goal) => g.completed || g.status === "completed";

const matchesCategory = (g: Goal, catId: string) => {
  const target = catId.toLowerCase();
  if (g.northStarId?.toLowerCase() === target) return true;
  if (g.category?.toLowerCase() === target) return true;
  const meta = getNorthStarMeta(g.northStarId || g.category);
  return meta.id.toLowerCase() === target || meta.title.toLowerCase() === target;
};

const inYear = (g: Goal, year: number) => {
  const fallback = g.targetYear || goalYear(g);
  const startY = g.start ? new Date(g.start).getFullYear() : fallback;
  const endY = g.end ? new Date(g.end).getFullYear() : fallback;
  if (!startY && !endY) return true;
  if (startY && endY) return year >= startY && year <= endY;
  return (startY || endY) === year;
};

export default function GoalsPage() {
  const { goals, hiddenCategories, addGoal, updateGoal, deleteGoal, toggleMilestone, toggleGoalDone, hideCategory } =
    useGoalsData();

  const currentYear = new Date().getFullYear();
  const [selectedYear, setSelectedYear] = useState<number>(currentYear);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("active");
  const [creating, setCreating] = useState(false);
  const [categoryModal, setCategoryModal] = useState<"new" | Goal | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [quickTitle, setQuickTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const quickInputRef = useRef<HTMLInputElement>(null);

  const userCategories = useMemo(() => goals.filter((g) => g.type === "north_star"), [goals]);

  const categories: CategoryMeta[] = useMemo(() => {
    const hiddenSet = new Set(hiddenCategories.map((c) => c.toLowerCase()));
    const custom: CategoryMeta[] = userCategories.map((g) => ({
      id: g.id,
      title: g.title,
      color: g.customCategoryColor || "#b57edc",
      isUserCreated: true,
      sourceGoal: g,
    }));
    const presets: CategoryMeta[] = NORTH_STAR_PRESETS.filter(
      (p) =>
        !hiddenSet.has(p.id.toLowerCase()) &&
        !userCategories.some((u) => u.id === p.id || u.title.toLowerCase() === p.title.toLowerCase()),
    ).map((p) => ({
      id: p.id,
      title: p.title,
      color: p.color,
      isUserCreated: false,
    }));
    return [...custom, ...presets];
  }, [userCategories, hiddenCategories]);

  const handleRemoveCategory = async (cat: CategoryMeta) => {
    if (cat.isUserCreated && cat.sourceGoal) {
      await deleteGoal(cat.sourceGoal.id);
      const matchingPreset = NORTH_STAR_PRESETS.find(
        (p) => p.id === cat.id || p.title.toLowerCase() === cat.title.toLowerCase(),
      );
      if (matchingPreset) {
        await hideCategory(matchingPreset.id);
      }
    } else {
      await hideCategory(cat.id);
    }
    if (selectedCategoryId === cat.id) {
      setSelectedCategoryId(null);
    }
  };

  const outcomeGoals = useMemo(() => goals.filter(isOutcomeGoal), [goals]);
  const activeGoals = useMemo(
    () => outcomeGoals.filter((g) => !isDoneGoal(g) && inYear(g, selectedYear)),
    [outcomeGoals, selectedYear],
  );
  const doneGoals = useMemo(
    () => outcomeGoals.filter((g) => isDoneGoal(g) && inYear(g, selectedYear)),
    [outcomeGoals, selectedYear],
  );

  const tabGoals = tab === "active" ? activeGoals : doneGoals;

  const visibleGoals = useMemo(
    () => (selectedCategoryId ? tabGoals.filter((g) => matchesCategory(g, selectedCategoryId)) : tabGoals),
    [tabGoals, selectedCategoryId],
  );

  const categoryFor = (g: Goal): { id: string; title: string; color: string } => {
    const found = categories.find((c) => matchesCategory(g, c.id));
    if (found) return { id: found.id, title: found.title, color: found.color };
    const meta = getNorthStarMeta(g.northStarId || g.category, goals);
    return { id: meta.id, title: meta.title, color: meta.color };
  };

  const selectedCategory = selectedCategoryId
    ? categories.find((c) => c.id === selectedCategoryId)
    : undefined;

  const openGoal = openId ? goals.find((g) => g.id === openId) : undefined;

  const submitQuickGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = quickTitle.trim();
    if (!title || busy) return;
    setBusy(true);
    try {
      const catId = selectedCategoryId || categories[0]?.id || "personal_growth";
      await addGoal({
        title,
        type: "yearly_outcome",
        targetYear: selectedYear,
        status: "active",
        category: catId,
        northStarId: catId,
      });
      setQuickTitle("");
      quickInputRef.current?.focus();
    } finally {
      setBusy(false);
    }
  };

  const tabs: { id: Tab; label: string; count: number }[] = [
    { id: "active", label: "Active", count: activeGoals.length },
    { id: "done", label: "Done", count: doneGoals.length },
  ];

  return (
    <Hydrate>
      <div className="space-y-4 sm:space-y-5 pb-12">
        {/* Compact header */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setSelectedYear((y) => y - 1)}
              aria-label="Previous year"
              className="grid h-8 w-8 place-items-center rounded-full text-faint transition-colors hover:bg-surface-2 hover:text-text"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="font-display text-2xl font-semibold tabular-nums tracking-tight text-text">
              {selectedYear}
            </span>
            <button
              type="button"
              onClick={() => setSelectedYear((y) => y + 1)}
              aria-label="Next year"
              className="grid h-8 w-8 place-items-center rounded-full text-faint transition-colors hover:bg-surface-2 hover:text-text"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            {selectedYear !== currentYear && (
              <button
                type="button"
                onClick={() => setSelectedYear(currentYear)}
                className="ml-1 text-xs font-medium text-muted hover:text-text"
              >
                {currentYear}
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setCreating(true)}
            className="btn-hero flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12.5px] font-semibold"
          >
            <Plus className="h-3.5 w-3.5" /> New goal
          </button>
        </div>

        {/* Category pill strip */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none]">
          <button
            type="button"
            onClick={() => setSelectedCategoryId(null)}
            className={cn(
              "flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-medium transition-colors",
              selectedCategoryId === null
                ? "bg-accent text-accent-fg"
                : "bg-surface-2/70 text-muted hover:bg-surface-2 hover:text-text",
            )}
          >
            All
            {tabGoals.length > 0 && (
              <span className={cn("text-[10.5px] tabular-nums", selectedCategoryId === null ? "opacity-75" : "text-faint")}>
                {tabGoals.length}
              </span>
            )}
          </button>

          {categories.map((cat) => {
            const count = tabGoals.filter((g) => matchesCategory(g, cat.id)).length;
            const active = selectedCategoryId === cat.id;
            return (
              <span
                key={cat.id}
                className={cn(
                  "group inline-flex shrink-0 items-center gap-1 rounded-full py-1 pl-3 pr-1.5 text-[12px] font-medium transition-colors",
                  active
                    ? "bg-accent text-accent-fg"
                    : "bg-surface-2/70 text-muted hover:bg-surface-2 hover:text-text",
                )}
              >
                <button
                  type="button"
                  onClick={() => setSelectedCategoryId(active ? null : cat.id)}
                  className="flex items-center gap-1.5 outline-none"
                >
                  <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: cat.color }} />
                  <span>{cat.title}</span>
                  {count > 0 && (
                    <span className={cn("text-[10.5px] tabular-nums", active ? "opacity-75" : "text-faint")}>
                      {count}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => void handleRemoveCategory(cat)}
                  aria-label={`Remove ${cat.title}`}
                  title={`Remove ${cat.title}`}
                  className={cn(
                    "rounded-full p-0.5 transition-opacity",
                    active
                      ? "opacity-70 hover:opacity-100"
                      : "opacity-45 hover:text-danger hover:opacity-100",
                  )}
                >
                  <X className="h-2.5 w-2.5" />
                </button>
              </span>
            );
          })}

          <button
            type="button"
            onClick={() => setCategoryModal("new")}
            className="flex shrink-0 items-center gap-1 rounded-full border border-dashed border-border px-2.5 py-1 text-[11.5px] font-medium text-faint transition-colors hover:border-border-strong hover:text-text"
          >
            <Plus className="h-3 w-3" /> Category
          </button>
        </div>

        {/* Status tabs + optional edit selected custom category */}
        <div className="flex items-center justify-between gap-3 border-b border-border/70">
          <div role="tablist" aria-label="Goal status" className="flex gap-5">
            {tabs.map((t) => (
              <button
                key={t.id}
                role="tab"
                type="button"
                aria-selected={tab === t.id}
                onClick={() => setTab(t.id)}
                className={cn(
                  "-mb-px flex items-center gap-1.5 border-b-2 pb-2.5 pt-1 text-[13px] font-medium transition-colors",
                  tab === t.id ? "border-text text-text" : "border-transparent text-muted hover:text-text",
                )}
              >
                {t.label}
                {t.count > 0 && <span className="text-[11px] tabular-nums text-faint">{t.count}</span>}
              </button>
            ))}
          </div>

          {selectedCategory?.isUserCreated && selectedCategory.sourceGoal && (
            <button
              type="button"
              onClick={() => setCategoryModal(selectedCategory.sourceGoal!)}
              className="mb-1.5 flex items-center gap-1 text-[11.5px] text-faint hover:text-text"
            >
              <Pencil className="h-3 w-3" /> Edit category
            </button>
          )}
        </div>

        {/* Inline quick add */}
        {tab === "active" && (
          <form
            onSubmit={submitQuickGoal}
            className="card flex items-center gap-2 p-1.5 pl-3 focus-within:border-border-strong"
          >
            <Plus className="h-4 w-4 shrink-0 text-faint" aria-hidden />
            <input
              ref={quickInputRef}
              value={quickTitle}
              onChange={(e) => setQuickTitle(e.target.value)}
              placeholder={
                selectedCategory
                  ? `Add a goal in ${selectedCategory.title}…`
                  : `Add a goal for ${selectedYear}…`
              }
              aria-label={`Add a goal for ${selectedYear}`}
              enterKeyHint="done"
              className="min-w-0 flex-1 bg-transparent py-1.5 text-[14px] text-text outline-none placeholder:text-faint"
            />
            <button
              type="submit"
              disabled={!quickTitle.trim() || busy}
              className="btn-hero shrink-0 rounded-lg px-3 py-1.5 text-[12.5px] font-semibold transition-opacity disabled:opacity-40"
            >
              Add
            </button>
          </form>
        )}

        {/* Goals grid */}
        {visibleGoals.length === 0 ? (
          <p className="py-12 text-center text-[13px] text-faint">
            {tab === "active" ? "No active goals here." : "No completed goals here."}
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:gap-4 md:grid-cols-2">
            {visibleGoals.map((g) => (
              <GoalCard
                key={g.id}
                goal={g}
                northStarMeta={categoryFor(g)}
                showDirection={selectedCategoryId === null}
                onOpen={(goal) => setOpenId(goal.id)}
                onToggleMilestone={toggleMilestone}
                onToggleDone={(goal) => toggleGoalDone(goal.id)}
              />
            ))}
          </div>
        )}
      </div>

      <GoalForm
        open={creating}
        onClose={() => setCreating(false)}
        defaultTargetYear={selectedYear}
        initialNorthStarId={selectedCategoryId ?? undefined}
      />

      <GoalDetail goal={openGoal} onClose={() => setOpenId(null)} />

      <GoalCategoryModal
        target={categoryModal}
        onClose={() => setCategoryModal(null)}
        onSave={async (title, color, existing) => {
          if (existing) {
            await updateGoal(existing.id, { title, customCategoryColor: color });
          } else {
            const created = await addGoal({
              title,
              type: "north_star",
              category: "north_star",
              customCategoryColor: color,
              status: "active",
            });
            if (created?.id) setSelectedCategoryId(created.id);
          }
          setCategoryModal(null);
        }}
        onDelete={async (existing) => {
          await deleteGoal(existing.id);
          const matchingPreset = NORTH_STAR_PRESETS.find(
            (p) => p.id === existing.id || p.title.toLowerCase() === existing.title.toLowerCase(),
          );
          if (matchingPreset) {
            await hideCategory(matchingPreset.id);
          }
          if (selectedCategoryId === existing.id) setSelectedCategoryId(null);
          setCategoryModal(null);
        }}
      />
    </Hydrate>
  );
}

function GoalCategoryModal({
  target,
  onClose,
  onSave,
  onDelete,
}: {
  target: "new" | Goal | null;
  onClose: () => void;
  onSave: (title: string, color: string, existing?: Goal) => Promise<void>;
  onDelete: (existing: Goal) => Promise<void>;
}) {
  if (!target) return null;
  const existing = target === "new" ? undefined : target;
  return (
    <GoalCategoryModalInner
      key={existing?.id ?? "new"}
      existing={existing}
      onClose={onClose}
      onSave={onSave}
      onDelete={onDelete}
    />
  );
}

function GoalCategoryModalInner({
  existing,
  onClose,
  onSave,
  onDelete,
}: {
  existing?: Goal;
  onClose: () => void;
  onSave: (title: string, color: string, existing?: Goal) => Promise<void>;
  onDelete: (existing: Goal) => Promise<void>;
}) {
  const [title, setTitle] = useState(existing?.title ?? "");
  const [color, setColor] = useState(existing?.customCategoryColor ?? CATEGORY_COLORS[0]);

  return (
    <Modal open={true} onClose={onClose} title={existing ? "Edit category" : "New category"}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!title.trim()) return;
          void onSave(title.trim(), color, existing);
        }}
        className="space-y-4"
      >
        <Field label="Name">
          <input
            autoFocus
            className={inputCls}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Health, Career, Deen"
          />
        </Field>
        <Field label="Color">
          <ColorDots colors={CATEGORY_COLORS} value={color} onChange={setColor} />
        </Field>
        <FormFooter
          submitLabel={existing ? "Save" : "Add category"}
          disabled={!title.trim()}
          onDelete={existing ? () => void onDelete(existing) : undefined}
        />
      </form>
    </Modal>
  );
}
