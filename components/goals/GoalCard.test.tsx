import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { normalizeGoal, type Goal } from "@/lib/data/domains/goals";
import { GoalCard } from "./GoalCard";

const sampleGoal: Goal = normalizeGoal({
  id: "goal-1",
  title: "Run a Half Marathon",
  type: "yearly_outcome",
  category: "health",
  targetYear: 2026,
  status: "active",
  milestones: [
    { id: "m-1", title: "5k without stopping", done: true },
    { id: "m-2", title: "10k weekly long run", done: false },
    { id: "m-3", title: "15k pace test", done: false },
  ],
});

describe("GoalCard", () => {
  it("renders title, category, next open milestone, milestone ratio, and progress", () => {
    const html = renderToStaticMarkup(
      <GoalCard
        goal={sampleGoal}
        northStarMeta={{ id: "health", title: "Health & Vitality", color: "#22c55e" }}
        onOpen={() => undefined}
        onToggleMilestone={() => undefined}
      />,
    );

    expect(html).toContain("Run a Half Marathon");
    expect(html).toContain("Health &amp; Vitality");
    expect(html).toContain("10k weekly long run");
    expect(html).not.toContain("5k without stopping");
    expect(html).toContain("1/3");
    expect(html).toContain("33%");
  });

  it("hides category label when showDirection is false", () => {
    const html = renderToStaticMarkup(
      <GoalCard
        goal={sampleGoal}
        northStarMeta={{ id: "health", title: "Health & Vitality", color: "#22c55e" }}
        showDirection={false}
        onOpen={() => undefined}
        onToggleMilestone={() => undefined}
      />,
    );

    expect(html).not.toContain("Health &amp; Vitality");
  });

  it("renders complete toggle only when onToggleDone is provided", () => {
    const without = renderToStaticMarkup(
      <GoalCard goal={sampleGoal} onOpen={() => undefined} onToggleMilestone={() => undefined} />,
    );
    expect(without).not.toContain("Mark goal complete");

    const withDone = renderToStaticMarkup(
      <GoalCard
        goal={sampleGoal}
        onOpen={() => undefined}
        onToggleMilestone={() => undefined}
        onToggleDone={() => undefined}
      />,
    );
    expect(withDone).toContain("Mark goal complete");
  });

  it("shows a completed goal at 100% and hides next milestone", () => {
    const done = normalizeGoal({ ...sampleGoal, completed: true, status: "completed" });
    const html = renderToStaticMarkup(
      <GoalCard goal={done} onOpen={() => undefined} onToggleMilestone={() => undefined} />,
    );

    expect(html).toContain("100%");
    expect(html).not.toContain("10k weekly long run");
  });
});
