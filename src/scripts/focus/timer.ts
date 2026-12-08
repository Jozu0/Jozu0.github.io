// Pomodoro timer logic, with no DOM access so it can be unit tested.
//
// Time is never counted by ticks: the state stores timestamps, and every value
// is computed from the current time (`now`, in milliseconds). This keeps the
// timer exact even when the browser slows down timers in a background tab.
// Every function returns a new state instead of modifying the one it receives.

export type Phase = "focus" | "break";
export type Status = "idle" | "running" | "paused";

export interface TimerConfig {
  focusMs: number;
  breakMs: number;
}

export interface TimerState {
  status: Status;
  phase: Phase;
  /** When the session was started, or null before the first start. */
  sessionStartedAt: number | null;
  /** Time spent in the current phase before the current running segment. */
  elapsedBeforeSegment: number;
  /** When the current running segment started, or null when not running. */
  segmentStartedAt: number | null;
  /** Focus time of the focus phases that are already over. */
  completedFocusMs: number;
}

export const POMODORO_50_10: TimerConfig = {
  focusMs: 50 * 60 * 1000,
  breakMs: 10 * 60 * 1000,
};

export function createTimer(): TimerState {
  return {
    status: "idle",
    phase: "focus",
    sessionStartedAt: null,
    elapsedBeforeSegment: 0,
    segmentStartedAt: null,
    completedFocusMs: 0,
  };
}

export function phaseDuration(config: TimerConfig, phase: Phase): number {
  return phase === "focus" ? config.focusMs : config.breakMs;
}

/** Time spent in the current phase, paused time excluded. */
export function phaseElapsed(state: TimerState, now: number): number {
  const running = state.status === "running" && state.segmentStartedAt !== null;
  return state.elapsedBeforeSegment + (running ? now - state.segmentStartedAt! : 0);
}

/** Time left in the current phase, never negative. */
export function remaining(state: TimerState, config: TimerConfig, now: number): number {
  return Math.max(0, phaseDuration(config, state.phase) - phaseElapsed(state, now));
}

/** Total focus time of the session: finished focus phases plus the current one. */
export function focusTime(state: TimerState, now: number): number {
  const current = state.phase === "focus" ? phaseElapsed(state, now) : 0;
  return state.completedFocusMs + current;
}

/** True while focus time is actually being counted: running, in a focus phase. */
export function isFocusing(state: TimerState): boolean {
  return state.status === "running" && state.phase === "focus";
}

export function start(state: TimerState, now: number): TimerState {
  if (state.status !== "idle") return state;
  return { ...createTimer(), status: "running", sessionStartedAt: now, segmentStartedAt: now };
}

export function pause(state: TimerState, now: number): TimerState {
  if (state.status !== "running") return state;
  return {
    ...state,
    status: "paused",
    elapsedBeforeSegment: phaseElapsed(state, now),
    segmentStartedAt: null,
  };
}

export function resume(state: TimerState, now: number): TimerState {
  if (state.status !== "paused") return state;
  return { ...state, status: "running", segmentStartedAt: now };
}

export interface TickResult {
  state: TimerState;
  /** How many phases ended since the last tick (more than 1 after a long sleep). */
  phaseChanges: number;
}

/**
 * Moves to the next phase when the current one is over. Called regularly by
 * the UI. Handles several phase changes at once, for example when the computer
 * was asleep for longer than a whole phase.
 */
export function tick(state: TimerState, config: TimerConfig, now: number): TickResult {
  if (state.status !== "running") return { state, phaseChanges: 0 };

  let next = state;
  let phaseChanges = 0;
  let elapsed = phaseElapsed(next, now);

  while (elapsed >= phaseDuration(config, next.phase)) {
    const duration = phaseDuration(config, next.phase);
    const overflow = elapsed - duration;
    next = {
      ...next,
      phase: next.phase === "focus" ? "break" : "focus",
      completedFocusMs: next.completedFocusMs + (next.phase === "focus" ? duration : 0),
      // The extra time already spent belongs to the new phase.
      elapsedBeforeSegment: overflow,
      segmentStartedAt: now,
    };
    elapsed = overflow;
    phaseChanges++;
  }

  return { state: next, phaseChanges };
}

export interface SessionSummary {
  startedAt: number;
  endedAt: number;
  focusMs: number;
}

/** Ends the session. Returns the summary to save, and a fresh idle timer. */
export function stop(
  state: TimerState,
  config: TimerConfig,
  now: number,
): { state: TimerState; summary: SessionSummary | null } {
  if (state.status === "idle" || state.sessionStartedAt === null) {
    return { state, summary: null };
  }
  // Settle any phase that ended since the last tick before measuring.
  const settled = tick(state, config, now).state;
  return {
    state: createTimer(),
    summary: {
      startedAt: state.sessionStartedAt,
      endedAt: now,
      focusMs: focusTime(settled, now),
    },
  };
}
