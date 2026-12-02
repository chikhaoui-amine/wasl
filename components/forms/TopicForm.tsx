"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { Modal, Field, FormFooter, ColorDots, IconPicker, inputCls } from "@/components/ui/Modal";
import { useTopicsData, TOPIC_COLORS, type Topic } from "@/lib/data/domains/topics";
import { TOPIC_ICONS, DEFAULT_ICON, type IconKey } from "@/lib/icons";
import { cn } from "@/lib/utils";

export function TopicForm(props: {
  open: boolean;
  onClose: () => void;
  topic?: Topic;
  onCreated?: (id: string) => void;
}) {
  if (!props.open) return null;
  return <TopicFormInner key={props.topic?.id ?? "new"} {...props} />;
}

function TopicFormInner({
  open,
  onClose,
  topic,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  topic?: Topic;
  onCreated?: (id: string) => void;
}) {
  const { addTopic, updateTopic, deleteTopic } = useTopicsData();

  const [name, setName] = useState(topic?.name ?? "");
  const [icon, setIcon] = useState<IconKey>(topic?.icon ?? DEFAULT_ICON);
  const [description, setDescription] = useState(topic?.description ?? "");
  const [color, setColor] = useState(topic?.color ?? TOPIC_COLORS[0]);
  const [showMore, setShowMore] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const input = {
      name: name.trim(),
      icon,
      description: description.trim(),
      color,
    };
    if (topic) {
      await updateTopic(topic.id, input);
    } else {
      const t = await addTopic(input);
      onCreated?.(t.id);
    }
    onClose();
  };

  const isDirty = Boolean(name.trim() !== (topic?.name ?? "") || description.trim() !== (topic?.description ?? ""));

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={topic ? "Edit topic" : "New topic"}
      preventBackdropClose={true}
      dirty={isDirty}
      confirmDiscardMessage="Discard unsaved changes?"
    >
      <form onSubmit={submit} className="space-y-4">
        <Field label="Topic">
          <input
            autoFocus
            className={inputCls}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="What are you learning?"
          />
        </Field>

        <button
          type="button"
          onClick={() => setShowMore((v) => !v)}
          className="flex items-center gap-1.5 text-xs font-medium text-muted hover:text-text"
        >
          <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", !showMore && "-rotate-90")} />
          Customize
        </button>

        {showMore && (
          <div className="space-y-4">
            <Field label="Description (optional)">
              <textarea
                rows={2}
                className={`${inputCls} resize-none`}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Short note"
              />
            </Field>
            <Field label="Color">
              <ColorDots value={color} onChange={setColor} colors={TOPIC_COLORS} />
            </Field>
            <Field label="Icon">
              <IconPicker value={icon} onChange={setIcon} icons={TOPIC_ICONS} accent={color} />
            </Field>
          </div>
        )}

        <FormFooter
          submitLabel={topic ? "Save" : "Create topic"}
          disabled={!name.trim()}
          onDelete={
            topic
              ? () => {
                  deleteTopic(topic.id);
                  onClose();
                }
              : undefined
          }
        />
      </form>
    </Modal>
  );
}
