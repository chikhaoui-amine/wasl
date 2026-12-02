"use client";

import { useState } from "react";
import { CircleCheck, Pencil, RotateCcw } from "lucide-react";
import {
  useGoalsData,
  goalProgress,
  type Goal,
} from "@/lib/data/domains/goals";
import { Modal } from "@/components/ui/Modal";
import { ProgressBar } from "@/components/ui/primitives";
import { GoalForm } from "@/components/forms/GoalForm";
import { DetailSection, MilestoneList } from "@/components/details/parts";

export function GoalDetail({ goal, onClose }: { goal?: Goal; onClose: () => void }) {
  const {
    updateGoal,
    toggleGoalDone,
    addMilestone,
    toggleMilestone,
    deleteMilestone,
    updateMilestone,
    moveMilestone,
  } = useGoalsData();
  const [editing, setEditing] = useState(false);

  if (!goal) return <Modal open={false} onClose={onClose} title="">{null}</Modal>;

  const isDone = goal.completed || goal.status === "completed";
  const progress = isDone ? 100 : goalProgress(goal);
  const milestones = goal.milestones ?? [];

  return (
    <>
      <Modal open={!!goal} onClose={onClose} size="lg" title={goal.title}>
        <div className="space-y-5">
          {/* Progress + quick actions */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-display text-2xl font-semibold tabular-nums text-text">
                {progress}%
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => toggleGoalDone(goal.id)}
                  className="flex items-center gap-1.5 rounded-lg border border-border px-2.5 py-1.5 text-xs font-medium text-muted transition-colors hover:bg-surface-hover hover:text-text"
                >
                  {isDone ? <RotateCcw className="h-3.5 w-3.5" /> : <CircleCheck className="h-3.5 w-3.5" />}
                  {isDone ? "Reopen" : "Complete"}
                </button>
                <button
                  type="button"
                  onClick={() => setEditing(true)}
                  aria-label="Edit goal"
                  className="grid h-8 w-8 place-items-center rounded-lg border border-border text-muted transition-colors hover:bg-surface-hover hover:text-text"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
            <ProgressBar value={progress} color={isDone ? "var(--success)" : "var(--accent)"} />
            {milestones.length === 0 && !isDone && (
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={goal.manualProgress ?? 0}
                onChange={(e) => updateGoal(goal.id, { manualProgress: Number(e.target.value) })}
                aria-label="Goal progress"
                className="w-full accent-[var(--accent)]"
              />
            )}
          </div>

          <DetailSection
            title="Milestones"
            count={milestones.length ? `${milestones.filter((m) => m.done).length}/${milestones.length}` : undefined}
          >
            <MilestoneList
              milestones={milestones}
              onAdd={(title) => addMilestone(goal.id, title)}
              onToggle={(id) => toggleMilestone(goal.id, id)}
              onDelete={(id) => deleteMilestone(goal.id, id)}
              onUpdate={(id, title) => updateMilestone(goal.id, id, title)}
              onMove={(id, dir) => moveMilestone(goal.id, id, dir)}
            />
          </DetailSection>
        </div>
      </Modal>

      <GoalForm open={editing} onClose={() => setEditing(false)} goal={goal} />
    </>
  );
}
