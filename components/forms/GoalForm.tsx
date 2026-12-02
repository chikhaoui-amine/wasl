"use client";

import { useState } from "react";
import { Modal, Field, FormFooter, inputCls } from "@/components/ui/Modal";
import {
  useGoalsData,
  type Goal,
  type GoalType,
  type Milestone,
} from "@/lib/data/domains/goals";
import { MilestoneList } from "@/components/details/parts";

export function GoalForm(props: {
  open: boolean;
  onClose: () => void;
  goal?: Goal;
  initialPeriod?: { start: string; end: string };
  initialType?: GoalType;
  initialNorthStarId?: string;
  defaultTargetYear?: number;
}) {
  if (!props.open) return null;
  return <GoalFormInner key={props.goal?.id ?? "new"} {...props} />;
}

function GoalFormInner({
  open,
  onClose,
  goal,
  initialPeriod,
  defaultTargetYear,
}: {
  open: boolean;
  onClose: () => void;
  goal?: Goal;
  initialPeriod?: { start: string; end: string };
  initialType?: GoalType;
  initialNorthStarId?: string;
  defaultTargetYear?: number;
}) {
  const { addGoal, updateGoal, deleteGoal } = useGoalsData();

  const [title, setTitle] = useState(goal?.title ?? "");
  const [end, setEnd] = useState(goal?.end ?? initialPeriod?.end ?? "");
  const [milestones, setMilestones] = useState<Milestone[]>(goal?.milestones ? [...goal.milestones] : []);

  const valid = title.trim().length > 0;
  const isDirty = Boolean(
    title.trim() !== (goal?.title ?? "") ||
      end !== (goal?.end ?? initialPeriod?.end ?? "") ||
      milestones.length !== (goal?.milestones?.length ?? 0),
  );

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid) return;

    const targetYear = end
      ? new Date(end).getFullYear()
      : (goal?.targetYear ?? defaultTargetYear ?? new Date().getFullYear());

    const input = {
      title: title.trim(),
      why: goal?.why,
      start: goal?.start ?? initialPeriod?.start,
      end: end || undefined,
      targetYear,
      manualProgress: goal?.manualProgress ?? 0,
      category: goal?.category ?? "personal_growth",
      customCategoryColor: goal?.customCategoryColor,
      type: goal?.type ?? ("yearly_outcome" as GoalType),
      status: goal?.status ?? (goal?.completed ? "completed" : "active"),
      northStarId: goal?.northStarId,
      isCurrentFocus: goal?.isCurrentFocus ?? false,
      linkedOutcomeId: goal?.linkedOutcomeId,
      milestones,
    };

    if (goal) updateGoal(goal.id, input);
    else addGoal(input);

    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={goal ? "Edit goal" : "New goal"}
      preventBackdropClose={true}
      dirty={isDirty}
      confirmDiscardMessage="Discard unsaved changes?"
    >
      <form onSubmit={submit} className="space-y-4">
        <Field label="Goal">
          <input
            autoFocus
            className={inputCls}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="What do you want to achieve?"
          />
        </Field>

        <Field label="Target date (optional)">
          <input type="date" className={inputCls} value={end} onChange={(e) => setEnd(e.target.value)} />
        </Field>

        <Field label="Milestones (optional)">
          <MilestoneList
            milestones={milestones}
            onAdd={(text) =>
              setMilestones((prev) => [...prev, { id: `ms_${Date.now()}_${prev.length}`, title: text, done: false }])
            }
            onToggle={(id) =>
              setMilestones((prev) => prev.map((m) => (m.id === id ? { ...m, done: !m.done } : m)))
            }
            onDelete={(id) => setMilestones((prev) => prev.filter((m) => m.id !== id))}
            onUpdate={(id, text) =>
              setMilestones((prev) => prev.map((m) => (m.id === id ? { ...m, title: text } : m)))
            }
            onMove={(id, dir) =>
              setMilestones((prev) => {
                const i = prev.findIndex((m) => m.id === id);
                const j = dir === "up" ? i - 1 : i + 1;
                if (i < 0 || j < 0 || j >= prev.length) return prev;
                const copy = [...prev];
                [copy[i], copy[j]] = [copy[j], copy[i]];
                return copy;
              })
            }
          />
        </Field>

        <FormFooter
          submitLabel={goal ? "Save" : "Create goal"}
          disabled={!valid}
          onDelete={
            goal
              ? () => {
                  deleteGoal(goal.id);
                  onClose();
                }
              : undefined
          }
        />
      </form>
    </Modal>
  );
}
