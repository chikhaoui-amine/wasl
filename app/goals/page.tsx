"use client";

import { useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import {
  useGoalsData,
  goalYear,
  type Goal,
} from "@/lib/data/domains/goals";
import { GoalCard } from "@/components/goals/GoalCard";
import { GoalForm } from "@/components/forms/GoalForm";
import { GoalDetail } from "@/components/details/GoalDetail";
import { Hydrate } from "@/lib/hydration";
import { cn } from "@/lib/utils";

type Tab = "active" | "done";

const isOutcomeGoal = (g: Goal) => g.type !== "north_star";
const isDoneGoal = (g: Goal) => g.completed || g.status === "completed";

const inYear = (g: Goal, year: number) => {
  const fallback = g.targetYear || goalYear(g);
  const startY = g.start ? new Date(g.start).getFullYear() : fallback;
  const endY = g.end ? new Date(g.end).getFullYear() : fallback;
  if (!startY && !endY) return true;
  if (startY && endY) return year >= startY && year <= endY;
  return (startY || endY) === year;
};

export default function GoalsPage() {
  const { goals, addGoal, toggleMilestone, toggleGoalDone } = useGoalsData();

  const currentYear = new Date().getFullYear();
  const [selectedYear, setSelectedYear] = useState<number>(currentYear);
  const [tab, setTab] = useState<Tab>("active");
  const [creating, setCreating] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [quickTitle, setQuickTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const quickInputRef = useRef<HTMLInputElement>(null);

  const outcomeGoals = useMemo(() => goals.filter(isOutcomeGoal), [goals]);
  const activeGoals = useMemo(
    () => outcomeGoals.filter((g) => !isDoneGoal(g) && inYear(g, selectedYear)),
    [outcomeGoals, selectedYear],
  );
  const doneGoals = useMemo(
    () => outcomeGoals.filter((g) => isDoneGoal(g) && inYear(g, selectedYear)),
    [outcomeGoals, selectedYear],
  );

  const visibleGoals = tab === "active" ? activeGoals : doneGoals;
  const openGoal = openId ? goals.find((g) => g.id === openId) : undefined;

  const submitQuickGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = quickTitle.trim();
    if (!title || busy) return;
    setBusy(true);
    try {
      await addGoal({
        title,
        type: "yearly_outcome",
        targetYear: selectedYear,
        status: "active",
        category: "personal_growth",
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

        {/* Status tabs */}
        <div role="tablist" aria-label="Goal status" className="flex gap-5 border-b border-border/70">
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
              placeholder={`Add a goal for ${selectedYear}…`}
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
            {tab === "active" ? `No active goals for ${selectedYear}.` : `No completed goals for ${selectedYear}.`}
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:gap-4 md:grid-cols-2">
            {visibleGoals.map((g) => (
              <GoalCard
                key={g.id}
                goal={g}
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
      />

      <GoalDetail goal={openGoal} onClose={() => setOpenId(null)} />
    </Hydrate>
  );
}
