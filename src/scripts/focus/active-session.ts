// Keeps the session in progress in the browser, so closing or reloading the
// tab does not lose it. On return, the session comes back paused, at the
// moment the page was last seen: time spent away is not counted as focus.

import type { GoalRef } from "../goals/goals";
import { pause, type TimerState } from "./timer";

export const ACTIVE_KEY = "focus.active.v1";

export interface ActiveSession {
  name: string;
  state: TimerState;
  /** YouTube video played during the session, if any. */
  videoId: string | null;
  /** How many times the page was left during focus time so far. */
  leaves: number;
  /** Last time the page was open and updating the timer. */
  lastSeenAt: number;
  /** Goal of the Goals page this session works on, if it was started from there. */
  goal: GoalRef | null;
}

export function saveActiveSession(storage: Storage, session: ActiveSession): void {
  storage.setItem(ACTIVE_KEY, JSON.stringify(session));
}

export function clearActiveSession(storage: Storage): void {
  storage.removeItem(ACTIVE_KEY);
}

function isActiveSession(value: unknown): value is ActiveSession {
  if (typeof value !== "object" || value === null) return false;
  const s = value as Record<string, unknown>;
  const state = s.state as Record<string, unknown> | null;
  return (
    typeof s.name === "string" &&
    typeof s.lastSeenAt === "number" &&
    typeof state === "object" &&
    state !== null &&
    (state.status === "running" || state.status === "paused") &&
    (state.phase === "focus" || state.phase === "break") &&
    typeof state.sessionStartedAt === "number" &&
    typeof state.elapsedBeforeSegment === "number" &&
    typeof state.completedFocusMs === "number"
  );
}

function toGoalRef(value: unknown): GoalRef | null {
  if (typeof value !== "object" || value === null) return null;
  const { projectId, goalId } = value as Record<string, unknown>;
  return typeof projectId === "string" && typeof goalId === "string" ? { projectId, goalId } : null;
}

/** Returns the saved session, paused at its last seen time, or null if there is none. */
export function loadActiveSession(storage: Storage): ActiveSession | null {
  try {
    const parsed: unknown = JSON.parse(storage.getItem(ACTIVE_KEY) ?? "null");
    if (!isActiveSession(parsed)) return null;
    return {
      ...parsed,
      // Older saves have no videoId: treat them as sessions without music.
      videoId: typeof parsed.videoId === "string" ? parsed.videoId : null,
      leaves: typeof parsed.leaves === "number" ? parsed.leaves : 0,
      goal: toGoalRef(parsed.goal),
      state: pause(parsed.state, parsed.lastSeenAt),
    };
  } catch {
    return null;
  }
}
