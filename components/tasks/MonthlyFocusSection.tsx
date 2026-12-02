"use client";

import { useState } from "react";
import { Check, ChevronLeft, ChevronRight, Pencil, Plus } from "lucide-react";
import { useGoalsData, type Goal } from "@/lib/data/domains/goals";
import { Card } from "@/components/ui/primitives";
import { MonthlyOutcomeModal } from "@/components/forms/MonthlyOutcomeModal";
import { cn } from "@/lib/utils";

export function MonthlyFocusSection() {
  const { goals, addGoal, toggleGoalDone } = useGoalsData();

  const [editingOutcome, setEditingOutcome] = useState<Goal | undefined>();
  const [currentDate, setCurrentDate] = useState(() => new Date());
  const [quickTitle, setQuickTitle] = useState("");
  const [busy, setBusy] = useState(false);

  const year = currentDate.getFullYear();
  const monthIndex = currentDate.getMonth();
  const monthName = currentDate.toLocaleString("en-US", { month: "long" });
  const currentYear = new Date().getFullYear();
  const targetMonthISO = `${year}-${String(monthIndex + 1).padStart(2, "0")}`;

  const monthlyOutcomes = goals.filter((g) => {
    if (g.type !== "monthly_outcome") return false;
    if (g.targetMonth) return g.targetMonth === targetMonthISO;
    return true;
  });

  const maxReached = monthlyOutcomes.length >= 5;

  const handleQuickAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = quickTitle.trim();
    if (!title || busy || maxReached) return;
    setBusy(true);
    try {
      await addGoal({
        title,
        type: "monthly_outcome",
        targetMonth: targetMonthISO,
        targetYear: year,
        status: "active",
      });
      setQuickTitle("");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setCurrentDate(new Date(year, monthIndex - 1, 1))}
            aria-label="Previous month"
            className="grid h-6 w-6 place-items-center rounded-full text-faint transition-colors hover:bg-surface-2 hover:text-text"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
          <span className="text-[12px] font-semibold uppercase tracking-[0.12em] text-muted select-none">
            {monthName} {year !== currentYear ? year : ""}
          </span>
          <button
            type="button"
            onClick={() => setCurrentDate(new Date(year, monthIndex + 1, 1))}
            aria-label="Next month"
            className="grid h-6 w-6 place-items-center rounded-full text-faint transition-colors hover:bg-surface-2 hover:text-text"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <span className="tabular text-[11px] text-faint">
          {monthlyOutcomes.filter((o) => o.completed || o.status === "completed").length}/{monthlyOutcomes.length}
        </span>
      </div>

      <Card className="p-1.5">
        {monthlyOutcomes.map((outcome) => {
          const done = outcome.completed || outcome.status === "completed";
          return (
            <div
              key={outcome.id}
              className="group flex items-center gap-2.5 rounded-[10px] px-2 py-1.5 transition-colors hover:bg-surface-2 sm:gap-3"
            >
              <button
                type="button"
                onClick={() => toggleGoalDone(outcome.id)}
                aria-label={done ? "Mark incomplete" : "Mark complete"}
                className={cn(
                  "grid h-5 w-5 shrink-0 place-items-center rounded-md border transition-all",
                  done
                    ? "border-success bg-success text-bg"
                    : "border-border-strong text-transparent hover:border-accent",
                )}
              >
                <Check className="h-3.5 w-3.5" strokeWidth={3} />
              </button>

              <button
                type="button"
                onClick={() => setEditingOutcome(outcome)}
                className={cn(
                  "min-w-0 flex-1 truncate text-left text-[13.5px] sm:text-sm transition-colors",
                  done ? "text-faint line-through" : "text-text font-medium",
                )}
              >
                {outcome.title}
              </button>

              <button
                type="button"
                onClick={() => setEditingOutcome(outcome)}
                aria-label={`Edit ${outcome.title}`}
                className="grid h-6 w-6 shrink-0 place-items-center rounded-md text-faint opacity-70 transition-opacity hover:bg-surface-3 hover:text-muted sm:opacity-0 sm:group-hover:opacity-100"
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        })}

        {!maxReached && (
          <form onSubmit={handleQuickAdd} className="flex items-center gap-2 px-2 py-1">
            <Plus className="h-3.5 w-3.5 shrink-0 text-faint" aria-hidden />
            <input
              value={quickTitle}
              onChange={(e) => setQuickTitle(e.target.value)}
              placeholder={`Add a ${monthName} task…`}
              aria-label={`Add a ${monthName} task`}
              enterKeyHint="done"
              className="min-w-0 flex-1 bg-transparent py-1 text-[13px] text-text outline-none placeholder:text-faint"
            />
            {quickTitle.trim() && (
              <button
                type="submit"
                disabled={busy}
                className="rounded-md bg-accent px-2.5 py-1 text-[11.5px] font-semibold text-accent-fg"
              >
                Add
              </button>
            )}
          </form>
        )}
      </Card>

      <MonthlyOutcomeModal
        isOpen={!!editingOutcome}
        onClose={() => setEditingOutcome(undefined)}
        outcomeToEdit={editingOutcome}
        defaultMonth={targetMonthISO}
      />
    </section>
  );
}
