"use client";

import { useState } from "react";
import { Modal, Field, FormFooter, inputCls } from "@/components/ui/Modal";
import { useTasksData, type Task } from "@/lib/data/domains/tasks";

export function TaskForm(props: {
  open: boolean;
  onClose: () => void;
  task?: Task; // edit mode when provided
  defaults?: { goalId?: string; today?: boolean; weekly?: boolean };
}) {
  if (!props.open) return null;
  return <TaskFormInner key={props.task?.id ?? "new"} {...props} />;
}

function TaskFormInner({
  open,
  onClose,
  task,
  defaults,
}: {
  open: boolean;
  onClose: () => void;
  task?: Task;
  defaults?: { goalId?: string; today?: boolean; weekly?: boolean };
}) {
  const { addTask, updateTask, deleteTask } = useTasksData();

  const [title, setTitle] = useState(task?.title ?? "");
  const [due, setDue] = useState(task?.due ?? "");
  const [today, setToday] = useState(task?.today ?? defaults?.today ?? false);
  const [weekly, setWeekly] = useState(task?.weekly ?? defaults?.weekly ?? false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const input = {
      title: title.trim(),
      priority: task?.priority ?? ("med" as const),
      goalId: task?.goalId ?? defaults?.goalId,
      due: due || undefined,
      today,
      weekly,
      estimateMin: task?.estimateMin,
    };
    if (task) await updateTask(task.id, input);
    else await addTask(input);
    onClose();
  };

  const isDirty = Boolean(title.trim() !== (task?.title ?? ""));

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={task ? "Edit task" : "New task"}
      preventBackdropClose={true}
      dirty={isDirty}
      confirmDiscardMessage="Discard unsaved changes?"
    >
      <form onSubmit={submit} className="space-y-4">
        <Field label="Task">
          <input
            autoFocus
            className={inputCls}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="What needs doing?"
          />
        </Field>

        <Field label="Due date (optional)">
          <input type="date" className={inputCls} value={due} onChange={(e) => setDue(e.target.value)} />
        </Field>

        <div className="grid grid-cols-2 gap-2.5">
          <label className="flex cursor-pointer items-center gap-2 rounded-[10px] border border-border px-3 py-2.5">
            <input
              type="checkbox"
              checked={today}
              onChange={(e) => setToday(e.target.checked)}
              className="h-4 w-4 accent-[var(--accent)]"
            />
            <span className="text-[13px] text-text">Today</span>
          </label>

          <label className="flex cursor-pointer items-center gap-2 rounded-[10px] border border-border px-3 py-2.5">
            <input
              type="checkbox"
              checked={weekly}
              onChange={(e) => setWeekly(e.target.checked)}
              className="h-4 w-4 accent-[var(--accent)]"
            />
            <span className="text-[13px] text-text">This week</span>
          </label>
        </div>

        <FormFooter
          submitLabel={task ? "Save" : "Add task"}
          disabled={!title.trim()}
          onDelete={
            task
              ? async () => {
                  try {
                    await deleteTask(task.id);
                    onClose();
                  } catch (err) {
                    console.error("Failed to delete task:", err);
                  }
                }
              : undefined
          }
        />
      </form>
    </Modal>
  );
}
