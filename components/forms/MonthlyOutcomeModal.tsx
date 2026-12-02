"use client";

import { useState } from "react";
import { Modal, Field, FormFooter, inputCls } from "@/components/ui/Modal";
import { useGoalsData, type Goal } from "@/lib/data/domains/goals";

interface MonthlyOutcomeModalProps {
  isOpen: boolean;
  onClose: () => void;
  outcomeToEdit?: Goal;
  defaultMonth?: string;
}

export function MonthlyOutcomeModal(props: MonthlyOutcomeModalProps) {
  if (!props.isOpen) return null;
  return <MonthlyOutcomeModalInner key={props.outcomeToEdit?.id ?? "new"} {...props} />;
}

function MonthlyOutcomeModalInner({
  isOpen,
  onClose,
  outcomeToEdit,
  defaultMonth,
}: MonthlyOutcomeModalProps) {
  const { addGoal, updateGoal, deleteGoal } = useGoalsData();
  const currentYear = new Date().getFullYear();
  const targetMonth = defaultMonth || `${currentYear}-${String(new Date().getMonth() + 1).padStart(2, "0")}`;

  const [title, setTitle] = useState(outcomeToEdit?.title ?? "");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = title.trim();
    if (!clean) return;
    if (outcomeToEdit) {
      await updateGoal(outcomeToEdit.id, { title: clean });
    } else {
      await addGoal({
        title: clean,
        type: "monthly_outcome",
        targetMonth,
        targetYear: currentYear,
        status: "active",
      });
    }
    onClose();
  };

  return (
    <Modal
      open={isOpen}
      onClose={onClose}
      title={outcomeToEdit ? "Edit monthly task" : "New monthly task"}
      preventBackdropClose={true}
      dirty={title.trim() !== (outcomeToEdit?.title ?? "")}
      confirmDiscardMessage="Discard unsaved changes?"
    >
      <form onSubmit={submit} className="space-y-4">
        <Field label="Monthly task">
          <input
            autoFocus
            className={inputCls}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="What matters most this month?"
          />
        </Field>
        <FormFooter
          submitLabel={outcomeToEdit ? "Save" : "Add"}
          disabled={!title.trim()}
          onDelete={
            outcomeToEdit
              ? async () => {
                  await deleteGoal(outcomeToEdit.id);
                  onClose();
                }
              : undefined
          }
        />
      </form>
    </Modal>
  );
}
