import { describe, expect, it } from "vitest";
import {
  createTimer,
  focusTime,
  isFocusing,
  pause,
  remaining,
  resume,
  start,
  stop,
  tick,
  type TimerConfig,
} from "./timer";

// Small durations keep the numbers readable: 50 s of focus, 10 s of break.
const config: TimerConfig = { focusMs: 50_000, breakMs: 10_000 };
const T0 = 1_000_000;

describe("start", () => {
  it("starts a focus phase with the full duration left", () => {
    const state = start(createTimer(), T0);
    expect(state.status).toBe("running");
    expect(state.phase).toBe("focus");
    expect(remaining(state, config, T0)).toBe(50_000);
  });

  it("counts down with time", () => {
    const state = start(createTimer(), T0);
    expect(remaining(state, config, T0 + 12_000)).toBe(38_000);
  });

  it("does nothing when a session is already running", () => {
    const state = start(createTimer(), T0);
    expect(start(state, T0 + 5_000)).toBe(state);
  });
});

describe("pause and resume", () => {
  it("freezes the countdown while paused", () => {
    let state = start(createTimer(), T0);
    state = pause(state, T0 + 10_000);
    expect(remaining(state, config, T0 + 10_000)).toBe(40_000);
    expect(remaining(state, config, T0 + 99_000)).toBe(40_000);
  });

  it("does not count paused time as focus time", () => {
    let state = start(createTimer(), T0);
    state = pause(state, T0 + 10_000);
    state = resume(state, T0 + 30_000); // 20 s of pause
    expect(focusTime(state, T0 + 35_000)).toBe(15_000);
  });
});

describe("tick", () => {
  it("switches from focus to break when focus is over", () => {
    const state = start(createTimer(), T0);
    const result = tick(state, config, T0 + 50_000);
    expect(result.phaseChanges).toBe(1);
    expect(result.state.phase).toBe("break");
    expect(remaining(result.state, config, T0 + 50_000)).toBe(10_000);
  });

  it("keeps the extra time in the new phase", () => {
    const state = start(createTimer(), T0);
    const result = tick(state, config, T0 + 53_000);
    expect(remaining(result.state, config, T0 + 53_000)).toBe(7_000);
  });

  it("handles several phase changes at once after a long sleep", () => {
    const state = start(createTimer(), T0);
    // 50 s focus + 10 s break + 20 s into the second focus phase.
    const result = tick(state, config, T0 + 80_000);
    expect(result.phaseChanges).toBe(2);
    expect(result.state.phase).toBe("focus");
    expect(focusTime(result.state, T0 + 80_000)).toBe(70_000);
  });

  it("does nothing while paused", () => {
    const paused = pause(start(createTimer(), T0), T0 + 5_000);
    expect(tick(paused, config, T0 + 500_000).phaseChanges).toBe(0);
  });
});

describe("isFocusing", () => {
  it("is true only while running in a focus phase", () => {
    const running = start(createTimer(), T0);
    expect(isFocusing(createTimer())).toBe(false);
    expect(isFocusing(running)).toBe(true);
    expect(isFocusing(pause(running, T0 + 1_000))).toBe(false);
    expect(isFocusing(tick(running, config, T0 + 50_000).state)).toBe(false); // break
  });
});

describe("stop", () => {
  it("returns the focus time, breaks excluded, and resets the timer", () => {
    const state = start(createTimer(), T0);
    // Full focus phase (50 s), full break (10 s), then 5 s of focus.
    const { state: after, summary } = stop(state, config, T0 + 65_000);
    expect(summary).toEqual({ startedAt: T0, endedAt: T0 + 65_000, focusMs: 55_000 });
    expect(after.status).toBe("idle");
  });

  it("returns no summary when no session is running", () => {
    expect(stop(createTimer(), config, T0).summary).toBeNull();
  });
});
