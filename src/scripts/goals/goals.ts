// Projects and goals of the Goals page, saved in the browser.
//
// Like the focus sessions, every function that reads or writes takes a
// `Storage` parameter, so the tests can use an in-memory fake. The update
// functions never change their input: they return a new list of projects.

export type LinkKind = "link" | "github" | "book" | "video" | "docs";
export const LINK_KINDS: readonly LinkKind[] = ["link", "github", "book", "video", "docs"];

export interface ProjectLink {
  kind: LinkKind;
  url: string;
  /** Text shown next to the icon. Empty means "show the address". */
  label: string;
}

export interface Goal {
  id: string;
  title: string;
  /** Only used when the goal has no sub-goals; otherwise the sub-goals decide. */
  done: boolean;
  /** Focus time spent on this goal itself, without its sub-goals. */
  timeMs: number;
  /** Last time this goal was worked on (focus session or checked), or null. */
  lastWorkedAt: number | null;
  /** One level only: sub-goals always have an empty list here. */
  subgoals: Goal[];
}

export interface Project {
  id: string;
  name: string;
  /** Background color of the card, a hex value from the palette. */
  color: string;
  links: ProjectLink[];
  goals: Goal[];
  createdAt: number;
}

/** Points to one goal or sub-goal, for example in the Focus page address. */
export interface GoalRef {
  projectId: string;
  goalId: string;
}

export const PROJECTS_KEY = "goals.projects.v1";

const DAY_MS = 24 * 60 * 60 * 1000;

// ---------------------------------------------------------------------------
// Creating
// ---------------------------------------------------------------------------

export function createGoal(title: string, id: string = crypto.randomUUID()): Goal {
  return { id, title, done: false, timeMs: 0, lastWorkedAt: null, subgoals: [] };
}

export function createProject(
  name: string,
  color: string,
  now: number,
  id: string = crypto.randomUUID(),
): Project {
  return { id, name, color, links: [], goals: [], createdAt: now };
}

// ---------------------------------------------------------------------------
// Reading and checking saved data
// ---------------------------------------------------------------------------

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function toLink(value: unknown): ProjectLink | null {
  if (!isRecord(value) || typeof value.url !== "string") return null;
  const kind = LINK_KINDS.includes(value.kind as LinkKind) ? (value.kind as LinkKind) : "link";
  return { kind, url: value.url, label: typeof value.label === "string" ? value.label : "" };
}

function toGoal(value: unknown, depth: number): Goal | null {
  if (!isRecord(value) || typeof value.id !== "string" || typeof value.title !== "string") {
    return null;
  }
  const subgoals =
    depth === 0 && Array.isArray(value.subgoals)
      ? value.subgoals.map((s) => toGoal(s, 1)).filter((s): s is Goal => s !== null)
      : [];
  return {
    id: value.id,
    title: value.title,
    done: value.done === true,
    timeMs: typeof value.timeMs === "number" && value.timeMs >= 0 ? value.timeMs : 0,
    lastWorkedAt: typeof value.lastWorkedAt === "number" ? value.lastWorkedAt : null,
    subgoals,
  };
}

function toProject(value: unknown): Project | null {
  if (!isRecord(value) || typeof value.id !== "string" || typeof value.name !== "string") {
    return null;
  }
  const list = (v: unknown) => (Array.isArray(v) ? v : []);
  return {
    id: value.id,
    name: value.name,
    color: typeof value.color === "string" ? value.color : "#e2e8f0",
    links: list(value.links).map(toLink).filter((l): l is ProjectLink => l !== null),
    goals: list(value.goals)
      .map((g) => toGoal(g, 0))
      .filter((g): g is Goal => g !== null),
    createdAt: typeof value.createdAt === "number" ? value.createdAt : 0,
  };
}

/**
 * Reads projects from JSON text (saved data or an imported file).
 * Returns null when the text is not a list at all; invalid entries inside a
 * list are skipped.
 */
export function parseProjects(json: string): Project[] | null {
  try {
    const parsed: unknown = JSON.parse(json);
    if (!Array.isArray(parsed)) return null;
    return parsed.map(toProject).filter((p): p is Project => p !== null);
  } catch {
    return null;
  }
}

export function loadProjects(storage: Storage): Project[] {
  return parseProjects(storage.getItem(PROJECTS_KEY) ?? "[]") ?? [];
}

export function saveProjects(storage: Storage, projects: Project[]): void {
  storage.setItem(PROJECTS_KEY, JSON.stringify(projects));
}

// ---------------------------------------------------------------------------
// Computed values shown on the cards
// ---------------------------------------------------------------------------

export function isGoalDone(goal: Goal): boolean {
  return goal.subgoals.length > 0 ? goal.subgoals.every((s) => s.done) : goal.done;
}

/** Done and total count: sub-goals when a goal has some, the goal itself otherwise. */
export function progress(project: Project): { done: number; total: number } {
  let done = 0;
  let total = 0;
  for (const goal of project.goals) {
    const items = goal.subgoals.length > 0 ? goal.subgoals : [goal];
    total += items.length;
    done += items.filter((item) => item.done).length;
  }
  return { done, total };
}

/** Time of a goal, its sub-goals included. */
export function goalTime(goal: Goal): number {
  return goal.subgoals.reduce((sum, s) => sum + s.timeMs, goal.timeMs);
}

export function projectTime(project: Project): number {
  return project.goals.reduce((sum, g) => sum + goalTime(g), 0);
}

/** Most recent work on any goal of the project, or null if never worked on. */
export function lastActivity(project: Project): number | null {
  let last: number | null = null;
  for (const goal of project.goals) {
    for (const item of [goal, ...goal.subgoals]) {
      if (item.lastWorkedAt !== null && (last === null || item.lastWorkedAt > last)) {
        last = item.lastWorkedAt;
      }
    }
  }
  return last;
}

/** "today", "yesterday", "5 days ago", counted in calendar days. */
export function formatSince(at: number | null, now: number): string {
  if (at === null) return "not started yet";
  const startOfDay = (t: number) => new Date(t).setHours(0, 0, 0, 0);
  // Math.round absorbs the one-hour shift of daylight saving days.
  const days = Math.round((startOfDay(now) - startOfDay(at)) / DAY_MS);
  if (days <= 0) return "today";
  if (days === 1) return "yesterday";
  return `${days} days ago`;
}

// ---------------------------------------------------------------------------
// Finding and updating one goal
// ---------------------------------------------------------------------------

export interface FoundGoal {
  project: Project;
  goal: Goal;
  /** The goal that contains it, when it is a sub-goal. */
  parent: Goal | null;
}

export function findGoal(projects: Project[], ref: GoalRef): FoundGoal | null {
  const project = projects.find((p) => p.id === ref.projectId);
  if (!project) return null;
  for (const goal of project.goals) {
    if (goal.id === ref.goalId) return { project, goal, parent: null };
    const sub = goal.subgoals.find((s) => s.id === ref.goalId);
    if (sub) return { project, goal: sub, parent: goal };
  }
  return null;
}

/** Name of a focus session started from a goal, like "Lox: Tree-walk interpreter". */
export function sessionName(found: FoundGoal): string {
  const path = found.parent ? `${found.parent.title} / ${found.goal.title}` : found.goal.title;
  return `${found.project.name}: ${path}`;
}

/** Returns a copy of the projects where `change` was applied to the goal `ref`. */
function updateGoal(projects: Project[], ref: GoalRef, change: (goal: Goal) => Goal): Project[] {
  return projects.map((project) => {
    if (project.id !== ref.projectId) return project;
    return {
      ...project,
      goals: project.goals.map((goal) => {
        if (goal.id === ref.goalId) return change(goal);
        if (!goal.subgoals.some((s) => s.id === ref.goalId)) return goal;
        return {
          ...goal,
          subgoals: goal.subgoals.map((s) => (s.id === ref.goalId ? change(s) : s)),
        };
      }),
    };
  });
}

/**
 * Checks or unchecks a goal. On a goal with sub-goals, all sub-goals follow.
 * Checking counts as working on it, unchecking does not.
 */
export function setGoalDone(projects: Project[], ref: GoalRef, done: boolean, now: number): Project[] {
  const touch = (goal: Goal): Goal => ({
    ...goal,
    done,
    lastWorkedAt: done ? now : goal.lastWorkedAt,
  });
  return updateGoal(projects, ref, (goal) =>
    goal.subgoals.length > 0 ? { ...touch(goal), subgoals: goal.subgoals.map(touch) } : touch(goal),
  );
}

/** Adds the focus time of a finished session to a goal. */
export function addFocusTime(projects: Project[], ref: GoalRef, ms: number, at: number): Project[] {
  return updateGoal(projects, ref, (goal) => ({
    ...goal,
    timeMs: goal.timeMs + Math.max(0, ms),
    lastWorkedAt: at,
  }));
}

// ---------------------------------------------------------------------------
// Goal reference in the Focus page address: /focus?goal=<projectId>.<goalId>
// ---------------------------------------------------------------------------

export function formatGoalParam(ref: GoalRef): string {
  return `${ref.projectId}.${ref.goalId}`;
}

export function parseGoalParam(value: string | null): GoalRef | null {
  if (!value) return null;
  const [projectId, goalId, ...rest] = value.split(".");
  if (!projectId || !goalId || rest.length > 0) return null;
  return { projectId, goalId };
}

// ---------------------------------------------------------------------------
// Links
// ---------------------------------------------------------------------------

/** Adds "https://" to an address typed without it, like "github.com/Jozu0". */
export function normalizeUrl(input: string): string {
  const url = input.trim();
  if (!url) return "";
  return /^[a-z][a-z0-9+.-]*:/i.test(url) ? url : `https://${url}`;
}

/**
 * Returns the address if it is safe to open, or null. Only http and https are
 * allowed: a "javascript:" link in an imported file would run code on click.
 */
export function safeHref(url: string): string | null {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "http:" || parsed.protocol === "https:" ? parsed.href : null;
  } catch {
    return null;
  }
}

/** Text of a link: its label, or the site name when there is no label. */
export function linkText(link: ProjectLink): string {
  if (link.label.trim()) return link.label.trim();
  try {
    return new URL(link.url).hostname.replace(/^www\./, "");
  } catch {
    return link.url;
  }
}
