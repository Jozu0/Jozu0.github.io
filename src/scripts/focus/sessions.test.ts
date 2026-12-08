import { describe, expect, it } from "vitest";
import { createMemoryStorage } from "./memory-storage";
import { addSession, loadSessions, SESSIONS_KEY, totalFocus } from "./sessions";

const session = (name: string, startedAt: number, focusMs = 60_000) => ({
  name,
  startedAt,
  endedAt: startedAt + focusMs,
  focusMs,
});

describe("loadSessions", () => {
  it("returns an empty list when nothing is saved", () => {
    expect(loadSessions(createMemoryStorage())).toEqual([]);
  });

  it("returns an empty list when the saved data is not valid JSON", () => {
    const storage = createMemoryStorage({ [SESSIONS_KEY]: "{oops" });
    expect(loadSessions(storage)).toEqual([]);
  });

  it("skips invalid entries and keeps the valid ones", () => {
    const valid = { id: "a", ...session("Valid", 1) };
    const storage = createMemoryStorage({
      [SESSIONS_KEY]: JSON.stringify([valid, { name: "No numbers" }, 42]),
    });
    expect(loadSessions(storage)).toEqual([valid]);
  });
});

describe("addSession", () => {
  it("saves sessions and returns them newest first", () => {
    const storage = createMemoryStorage();
    addSession(storage, session("Older", 1_000), "1");
    const list = addSession(storage, session("Newer", 2_000), "2");

    expect(list.map((s) => s.name)).toEqual(["Newer", "Older"]);
    expect(loadSessions(storage).map((s) => s.id)).toEqual(["2", "1"]);
  });
});

describe("totalFocus", () => {
  it("adds up the focus time of all sessions", () => {
    const storage = createMemoryStorage();
    addSession(storage, session("A", 1, 30_000));
    const list = addSession(storage, session("B", 2, 45_000));
    expect(totalFocus(list)).toBe(75_000);
  });
});
