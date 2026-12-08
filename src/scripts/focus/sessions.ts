// Past focus sessions, saved in the browser.
//
// The functions take a `Storage` (the interface of localStorage) as a
// parameter instead of using the global localStorage directly: the tests can
// then pass a simple in-memory fake.

export interface FocusSession {
  id: string;
  name: string;
  startedAt: number;
  endedAt: number;
  focusMs: number;
  /** How many times the page was left during focus time. */
  leaves: number;
}

/** The version in the key lets us change the format later without reading old data wrongly. */
export const SESSIONS_KEY = "focus.sessions.v1";

/**
 * Checks one saved entry and returns it as a FocusSession, or null if it is
 * invalid. Sessions saved before the leave counter existed get 0 leaves.
 */
function toSession(value: unknown): FocusSession | null {
  if (typeof value !== "object" || value === null) return null;
  const s = value as Record<string, unknown>;
  const valid =
    typeof s.id === "string" &&
    typeof s.name === "string" &&
    typeof s.startedAt === "number" &&
    typeof s.endedAt === "number" &&
    typeof s.focusMs === "number";
  if (!valid) return null;
  return {
    id: s.id as string,
    name: s.name as string,
    startedAt: s.startedAt as number,
    endedAt: s.endedAt as number,
    focusMs: s.focusMs as number,
    leaves: typeof s.leaves === "number" ? s.leaves : 0,
  };
}

/**
 * Reads the saved sessions, newest first. Data written by hand or by an older
 * version can be broken: invalid entries are skipped instead of crashing the page.
 */
export function loadSessions(storage: Storage): FocusSession[] {
  const raw = storage.getItem(SESSIONS_KEY);
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map(toSession)
      .filter((s): s is FocusSession => s !== null)
      .sort((a, b) => b.startedAt - a.startedAt);
  } catch {
    return [];
  }
}

/** Adds a session and returns the updated list, newest first. */
export function addSession(
  storage: Storage,
  session: Omit<FocusSession, "id">,
  id: string = crypto.randomUUID(),
): FocusSession[] {
  const sessions = [{ ...session, id }, ...loadSessions(storage)];
  sessions.sort((a, b) => b.startedAt - a.startedAt);
  storage.setItem(SESSIONS_KEY, JSON.stringify(sessions));
  return sessions;
}

/** Sum of the focus time of all sessions. */
export function totalFocus(sessions: FocusSession[]): number {
  return sessions.reduce((sum, s) => sum + s.focusMs, 0);
}
