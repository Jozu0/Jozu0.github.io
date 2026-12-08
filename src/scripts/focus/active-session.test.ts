import { describe, expect, it } from "vitest";
import {
  ACTIVE_KEY,
  clearActiveSession,
  loadActiveSession,
  saveActiveSession,
} from "./active-session";
import { createMemoryStorage } from "./memory-storage";
import { createTimer, focusTime, start } from "./timer";

const T0 = 1_000_000;

describe("active session", () => {
  it("comes back paused at the last seen time, so time away is not counted", () => {
    const storage = createMemoryStorage();
    const running = start(createTimer(), T0);
    saveActiveSession(storage, { name: "Writing", state: running, videoId: "jfKfPfyJRdk", leaves: 2, lastSeenAt: T0 + 30_000, goal: { projectId: "p", goalId: "g" } });

    const restored = loadActiveSession(storage)!;
    expect(restored.name).toBe("Writing");
    expect(restored.videoId).toBe("jfKfPfyJRdk");
    expect(restored.leaves).toBe(2);
    expect(restored.goal).toEqual({ projectId: "p", goalId: "g" });
    expect(restored.state.status).toBe("paused");
    // One hour later, still only the 30 s seen before closing the tab.
    expect(focusTime(restored.state, T0 + 3_600_000)).toBe(30_000);
  });

  it("returns null when nothing is saved or the data is broken", () => {
    expect(loadActiveSession(createMemoryStorage())).toBeNull();
    expect(loadActiveSession(createMemoryStorage({ [ACTIVE_KEY]: "{oops" }))).toBeNull();
    expect(loadActiveSession(createMemoryStorage({ [ACTIVE_KEY]: '{"name":1}' }))).toBeNull();
  });

  it("treats sessions saved before goals existed as sessions without a goal", () => {
    const running = start(createTimer(), T0);
    const old = JSON.stringify({ name: "Old", state: running, lastSeenAt: T0 });
    expect(loadActiveSession(createMemoryStorage({ [ACTIVE_KEY]: old }))!.goal).toBeNull();
  });

  it("can be cleared", () => {
    const storage = createMemoryStorage();
    saveActiveSession(storage, { name: "x", state: start(createTimer(), T0), videoId: null, leaves: 0, lastSeenAt: T0, goal: null });
    clearActiveSession(storage);
    expect(loadActiveSession(storage)).toBeNull();
  });
});
