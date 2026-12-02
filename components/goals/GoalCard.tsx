"use client";

import { Check, CircleCheck, RotateCcw } from "lucide-react";
import { goalProgress, nextMilestone, type Goal } from "@/lib/data/domains/goals";
import { ProgressBar } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";

interface GoalCardProps {
  goal: Goal;
  northStarMeta?: { id: string; title: string; color?: string };
  showDirection?: boolean;
  linkedTaskCount?: number;
  onOpen: (goal: Goal) => void;
  onToggleMilestone: (goalId: string, milestoneId: string) => void;
  onToggleFocus?: (goal: Goal) => void;
  onToggleDone?: (goal: Goal) => void;
  className?: string;
}

export function GoalCard({
  goal,
  northStarMeta,
  showDirection = true,
  onOpen,
  onToggleMilestone,
  onToggleDone,
  className,
}: GoalCardProps) {
  const milestones = goal.milestones ?? [];
  const doneMilestones = milestones.filter((m) => m.done).length;
  const next = nextMilestone(goal);
  const isDone = goal.completed || goal.status === "completed";
  const progress = isDone ? 100 : goalProgress(goal);
  const color = northStarMeta?.color || "var(--accent)";

  return (
    <article
      role="button"
      tabIndex={0}
      aria-label={`Open goal ${goal.title}`}
      onClick={() => onOpen(goal)}
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget) return;
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onOpen(goal);
        }
      }}
      className={cn(
        "card card-hover group relative flex cursor-pointer flex-col gap-3 p-4 sm:p-5 outline-none focus-visible:ring-2 focus-visible:ring-ring",
        isDone && "opacity-75",
        className,
      )}
    >
      {/* Category + Title + quick done toggle */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          {showDirection && northStarMeta?.title && (
            <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-faint">
              <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: color }} />
              <span className="truncate">{northStarMeta.title}</span>
            </span>
          )}
          <h3
            className={cn(
              "font-display text-[15.5px] sm:text-[16.5px] font-semibold leading-snug tracking-tight text-text",
              isDone && "text-muted line-through decoration-faint",
            )}
          >
            {goal.title}
          </h3>
        </div>

        {onToggleDone && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleDone(goal);
            }}
            aria-label={isDone ? "Reopen goal" : "Mark goal complete"}
            title={isDone ? "Reopen goal" : "Mark goal complete"}
            className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-faint transition-colors hover:bg-surface-2 hover:text-success active:scale-95"
          >
            {isDone ? <RotateCcw className="h-3.5 w-3.5" /> : <CircleCheck className="h-3.5 w-3.5" />}
          </button>
        )}
      </div>

      {/* Next open milestone — one tap to complete */}
      {next && !isDone && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleMilestone(goal.id, next.id);
          }}
          title="Mark milestone done"
          className="group/m flex items-center gap-2.5 rounded-xl bg-surface-2/60 px-2.5 py-2 text-left transition-colors hover:bg-surface-2"
        >
          <span className="grid h-4 w-4 shrink-0 place-items-center rounded-[5px] border border-border-strong text-transparent transition-colors group-hover/m:border-success group-hover/m:text-success">
            <Check className="h-3 w-3" strokeWidth={3} />
          </span>
          <span className="min-w-0 flex-1 truncate text-[12.5px] text-text">{next.title}</span>
          <span className="shrink-0 text-[11px] tabular-nums text-faint">
            {doneMilestones}/{milestones.length}
          </span>
        </button>
      )}

      {/* Clean progress bar */}
      <div className="mt-auto space-y-1.5">
        <div className="flex items-center justify-between text-[12px] tabular-nums">
          <span className="font-semibold text-text">{progress}%</span>
          {milestones.length > 0 && (isDone || !next) && (
            <span className="text-[11px] text-faint">
              {doneMilestones}/{milestones.length}
            </span>
          )}
        </div>
        <ProgressBar
          value={progress}
          color={isDone ? "var(--success)" : color}
          label={`${goal.title} progress`}
        />
      </div>
    </article>
  );
}
