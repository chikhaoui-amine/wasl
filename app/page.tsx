"use client";

import { TodayTimeline } from "@/components/home/TodayTimeline";
import { TodayFocus } from "@/components/home/TodayFocus";
import { HabitsWidget } from "@/components/home/HabitsWidget";
import { SafeBoundary } from "@/components/ui/SafeBoundary";
import { Hydrate } from "@/lib/hydration";
import { todayISO } from "@/lib/date";

export default function HomePage() {
  const t = todayISO();

  return (
    <Hydrate>
      <div className="grid grid-cols-1 items-start gap-3.5 sm:gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="grid min-w-0 gap-3.5 sm:gap-5">
          <SafeBoundary fallbackTitle="Unable to load tasks focus.">
            <TodayFocus date={t} />
          </SafeBoundary>
          <SafeBoundary fallbackTitle="Unable to load habits widget.">
            <HabitsWidget date={t} />
          </SafeBoundary>
        </div>
        <div className="min-w-0 lg:sticky lg:top-4">
          <SafeBoundary fallbackTitle="Unable to load calendar timeline.">
            <TodayTimeline />
          </SafeBoundary>
        </div>
      </div>
    </Hydrate>
  );
}
