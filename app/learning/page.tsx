"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { useTopicsData, topicProgress } from "@/lib/data/domains/topics";
import { Card, ProgressBar } from "@/components/ui/primitives";
import { TopicForm } from "@/components/forms/TopicForm";
import { Hydrate } from "@/lib/hydration";
import { DynamicIcon } from "@/lib/icons";

export default function LearningPage() {
  const router = useRouter();
  const { topics } = useTopicsData();
  const [creating, setCreating] = useState(false);

  return (
    <Hydrate>
      <div className="space-y-5">
        <div className="flex items-center justify-end">
          <button
            onClick={() => setCreating(true)}
            className="btn-hero flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12.5px] font-semibold"
          >
            <Plus className="h-3.5 w-3.5" /> New topic
          </button>
        </div>

        {topics.length === 0 ? (
          <p className="py-12 text-center text-[13px] text-faint">No learning topics yet.</p>
        ) : (
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {topics.map((t) => {
              const progress = topicProgress(t);
              return (
                <button key={t.id} onClick={() => router.push(`/learning/default?id=${t.id}`)} className="block text-left">
                  <Card hover className="flex h-full flex-col justify-between gap-4 p-4 sm:p-5">
                    <div className="flex items-center gap-3">
                      <span
                        className="grid h-10 w-10 shrink-0 place-items-center rounded-[12px]"
                        style={{ background: `${t.color || "#37c9b7"}22` }}
                      >
                        <DynamicIcon name={t.icon} className="h-4.5 w-4.5" style={{ color: t.color || "#37c9b7" }} />
                      </span>
                      <h3 className="min-w-0 flex-1 truncate font-display text-[15.5px] font-semibold text-text">
                        {t.name}
                      </h3>
                    </div>

                    <div className="flex items-center gap-3">
                      <ProgressBar value={progress} color={t.color} />
                      <span className="tabular shrink-0 text-[12px] font-medium text-muted">{progress}%</span>
                    </div>
                  </Card>
                </button>
              );
            })}
          </div>
        )}
      </div>

      <TopicForm
        open={creating}
        onClose={() => setCreating(false)}
        onCreated={(id) => router.push(`/learning/default?id=${id}`)}
      />
    </Hydrate>
  );
}
