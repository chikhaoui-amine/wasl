"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { Modal, Field, FormFooter, ColorDots, IconPicker, inputCls } from "@/components/ui/Modal";
import { useHabitsData, HABIT_COLORS, type Habit } from "@/lib/data/domains/habits";
import { HABIT_ICONS, DEFAULT_ICON, type IconKey } from "@/lib/icons";
import { cn } from "@/lib/utils";

export function HabitForm(props: {
  open: boolean;
  onClose: () => void;
  habit?: Habit;
}) {
  if (!props.open) return null;
  return <HabitFormInner key={props.habit?.id ?? "new"} {...props} />;
}

function HabitFormInner({
  open,
  onClose,
  habit,
}: {
  open: boolean;
  onClose: () => void;
  habit?: Habit;
}) {
  const { addHabit, updateHabit, deleteHabit } = useHabitsData();

  const [name, setName] = useState(habit?.name ?? "");
  const [icon, setIcon] = useState<IconKey>((habit?.icon as IconKey) ?? DEFAULT_ICON);
  const [target, setTarget] = useState(habit?.targetPerWeek ?? 7);
  const [color, setColor] = useState(habit?.color ?? HABIT_COLORS[0]);
  const [showStyle, setShowStyle] = useState(false);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const input = { name: name.trim(), icon, targetPerWeek: target, color };
    if (habit) updateHabit(habit.id, input);
    else addHabit(input);
    onClose();
  };

  const isDirty = Boolean(name.trim() !== (habit?.name ?? ""));

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={habit ? "Edit habit" : "New habit"}
      preventBackdropClose={true}
      dirty={isDirty}
      confirmDiscardMessage="Discard unsaved changes?"
    >
      <form onSubmit={submit} className="space-y-4">
        <Field label="Habit">
          <input
            autoFocus
            className={inputCls}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Read 20 mins"
          />
        </Field>

        <Field label="Days per week">
          <div className="flex items-center gap-3">
            <input
              type="range"
              min={1}
              max={7}
              value={target}
              onChange={(e) => setTarget(Number(e.target.value))}
              className="flex-1 accent-accent"
            />
            <span className="font-mono text-sm font-semibold text-text">{target} / 7</span>
          </div>
        </Field>

        <button
          type="button"
          onClick={() => setShowStyle((v) => !v)}
          className="flex items-center gap-1.5 text-xs font-medium text-muted hover:text-text"
        >
          <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", !showStyle && "-rotate-90")} />
          Color & icon
        </button>

        {showStyle && (
          <div className="space-y-4">
            <Field label="Color">
              <ColorDots colors={HABIT_COLORS} value={color} onChange={setColor} />
            </Field>
            <Field label="Icon">
              <IconPicker icons={HABIT_ICONS} value={icon} onChange={setIcon} />
            </Field>
          </div>
        )}

        <FormFooter
          onDelete={habit ? () => { deleteHabit(habit.id); onClose(); } : undefined}
          submitLabel={habit ? "Save" : "Create habit"}
          disabled={!name.trim()}
        />
      </form>
    </Modal>
  );
}
