import { describe, expect, it } from "vitest";
import { createMemoryStorage } from "../focus/memory-storage";
import {
  addFocusTime,
  createGoal,
  createProject,
  findGoal,
  formatGoalParam,
  formatSince,
  goalTime,
  isGoalDone,
  lastActivity,
  linkText,
  loadProjects,
  normalizeUrl,
  parseGoalParam,
  parseProjects,
  progress,
  PROJECTS_KEY,
  projectTime,
  safeHref,
  saveProjects,
  sessionName,
  setGoalDone,
  type Project,
} from "./goals";

const NOW = new Date(2026, 11, 8, 15, 0).getTime();

/** A project with one plain goal "a" and one goal "b" with sub-goals "b1" and "b2". */
function sample(): Project {
  const project = createProject("Lox", "#bae6fd", NOW, "p");
  const b = createGoal("Parser", "b");
  b.subgoals = [createGoal("Expressions", "b1"), createGoal("Statements", "b2")];
  project.goals = [createGoal("Scanner", "a"), b];
  return project;
}

describe("progress", () => {
  it("counts sub-goals when a goal has some, the goal itself otherwise", () => {
    expect(progress(sample())).toEqual({ done: 0, total: 3 });
  });

  it("follows checked goals", () => {
    let projects = setGoalDone([sample()], { projectId: "p", goalId: "a" }, true, NOW);
    projects = setGoalDone(projects, { projectId: "p", goalId: "b1" }, true, NOW);
    expect(progress(projects[0])).toEqual({ done: 2, total: 3 });
  });

  it("is 0/0 for a project without goals", () => {
    expect(progress(createProject("Empty", "#fff", NOW))).toEqual({ done: 0, total: 0 });
  });
});

describe("setGoalDone", () => {
  it("checks every sub-goal when the parent goal is checked", () => {
    const [project] = setGoalDone([sample()], { projectId: "p", goalId: "b" }, true, NOW);
    expect(isGoalDone(project.goals[1])).toBe(true);
    expect(project.goals[1].subgoals.every((s) => s.done)).toBe(true);
  });

  it("marks the goal as worked on when checked, not when unchecked", () => {
    const ref = { projectId: "p", goalId: "a" };
    let projects = setGoalDone([sample()], ref, true, NOW);
    projects = setGoalDone(projects, ref, false, NOW + 1000);
    expect(projects[0].goals[0].lastWorkedAt).toBe(NOW);
  });

  it("does not change the list it was given", () => {
    const projects = [sample()];
    setGoalDone(projects, { projectId: "p", goalId: "a" }, true, NOW);
    expect(projects[0].goals[0].done).toBe(false);
  });
});

describe("focus time", () => {
  it("adds up on a sub-goal, its parent and the project", () => {
    let projects = addFocusTime([sample()], { projectId: "p", goalId: "b1" }, 30_000, NOW);
    projects = addFocusTime(projects, { projectId: "p", goalId: "b1" }, 15_000, NOW);
    projects = addFocusTime(projects, { projectId: "p", goalId: "a" }, 5_000, NOW);
    expect(projects[0].goals[1].subgoals[0].timeMs).toBe(45_000);
    expect(goalTime(projects[0].goals[1])).toBe(45_000);
    expect(projectTime(projects[0])).toBe(50_000);
  });

  it("updates the last activity of the project", () => {
    expect(lastActivity(sample())).toBeNull();
    const projects = addFocusTime([sample()], { projectId: "p", goalId: "b2" }, 1_000, NOW);
    expect(lastActivity(projects[0])).toBe(NOW);
  });
});

describe("formatSince", () => {
  it("counts calendar days, not 24 hour blocks", () => {
    const lateYesterday = new Date(2026, 11, 7, 23, 30).getTime();
    expect(formatSince(null, NOW)).toBe("not started yet");
    expect(formatSince(new Date(2026, 11, 8, 1, 0).getTime(), NOW)).toBe("today");
    expect(formatSince(lateYesterday, NOW)).toBe("yesterday");
    expect(formatSince(new Date(2026, 11, 3, 12, 0).getTime(), NOW)).toBe("5 days ago");
  });
});

describe("findGoal and sessionName", () => {
  it("finds plain goals and sub-goals", () => {
    const found = findGoal([sample()], { projectId: "p", goalId: "b2" })!;
    expect(found.goal.title).toBe("Statements");
    expect(sessionName(found)).toBe("Lox: Parser / Statements");
    expect(sessionName(findGoal([sample()], { projectId: "p", goalId: "a" })!)).toBe("Lox: Scanner");
  });

  it("returns null for unknown ids", () => {
    expect(findGoal([sample()], { projectId: "p", goalId: "zzz" })).toBeNull();
    expect(findGoal([sample()], { projectId: "q", goalId: "a" })).toBeNull();
  });
});

describe("goal parameter", () => {
  it("round-trips through the Focus page address", () => {
    const ref = { projectId: "1b2c-3d", goalId: "4e5f-6a" };
    expect(parseGoalParam(formatGoalParam(ref))).toEqual(ref);
  });

  it("rejects broken values", () => {
    expect(parseGoalParam(null)).toBeNull();
    expect(parseGoalParam("only-one-part")).toBeNull();
    expect(parseGoalParam("a.b.c")).toBeNull();
    expect(parseGoalParam(".b")).toBeNull();
  });
});

describe("storage", () => {
  it("saves and loads projects", () => {
    const storage = createMemoryStorage();
    saveProjects(storage, [sample()]);
    expect(loadProjects(storage)).toEqual([sample()]);
  });

  it("returns an empty list when nothing is saved or the data is broken", () => {
    expect(loadProjects(createMemoryStorage())).toEqual([]);
    expect(loadProjects(createMemoryStorage({ [PROJECTS_KEY]: "{oops" }))).toEqual([]);
  });

  it("skips invalid entries and fills missing fields when importing", () => {
    const projects = parseProjects(
      JSON.stringify([
        { id: "p", name: "Ok", goals: [{ id: "g", title: "Goal", subgoals: [{ id: "s", title: "Sub", subgoals: [{ id: "x", title: "Too deep" }] }] }] },
        { name: "No id" },
        42,
      ]),
    )!;
    expect(projects).toHaveLength(1);
    expect(projects[0].links).toEqual([]);
    expect(projects[0].goals[0].timeMs).toBe(0);
    // Only one level of sub-goals is kept.
    expect(projects[0].goals[0].subgoals[0].subgoals).toEqual([]);
  });

  it("refuses an import that is not a list", () => {
    expect(parseProjects('{"id":"p"}')).toBeNull();
    expect(parseProjects("not json")).toBeNull();
  });
});

describe("links", () => {
  it("adds https to addresses typed without it", () => {
    expect(normalizeUrl(" github.com/Jozu0/Loxzu ")).toBe("https://github.com/Jozu0/Loxzu");
    expect(normalizeUrl("http://example.com")).toBe("http://example.com");
    expect(normalizeUrl("   ")).toBe("");
  });

  it("only opens http and https addresses", () => {
    expect(safeHref("https://craftinginterpreters.com/")).toBe("https://craftinginterpreters.com/");
    expect(safeHref("javascript:alert(1)")).toBeNull();
    expect(safeHref("not a url")).toBeNull();
  });

  it("shows the label, or the site name without www", () => {
    expect(linkText({ kind: "book", url: "https://www.craftinginterpreters.com/", label: "" })).toBe("craftinginterpreters.com");
    expect(linkText({ kind: "github", url: "https://github.com/Jozu0/Loxzu", label: "Repo" })).toBe("Repo");
  });
});
