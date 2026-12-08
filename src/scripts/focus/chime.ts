// A soft two-note chime, synthesized with the Web Audio API (no sound file).

let context: AudioContext | null = null;

/**
 * Browsers only allow audio after a user gesture. Call this from a click
 * handler (the Start button) so later chimes can play without a click.
 */
export function unlockAudio(): void {
  context ??= new AudioContext();
  if (context.state === "suspended") void context.resume();
}

/** Plays one gentle note: a sine wave that fades in quickly and out slowly. */
function playNote(audio: AudioContext, frequency: number, startAt: number): void {
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();

  oscillator.type = "sine";
  oscillator.frequency.value = frequency;

  gain.gain.setValueAtTime(0, startAt);
  gain.gain.linearRampToValueAtTime(0.12, startAt + 0.03);
  gain.gain.exponentialRampToValueAtTime(0.0001, startAt + 1.8);

  oscillator.connect(gain).connect(audio.destination);
  oscillator.start(startAt);
  oscillator.stop(startAt + 1.9);
}

/** Rising notes announce a break, falling notes announce focus again. */
export function playChime(nextPhase: "focus" | "break"): void {
  if (!context) return;
  const now = context.currentTime;
  const [first, second] = nextPhase === "break" ? [523.25, 783.99] : [783.99, 523.25];
  playNote(context, first, now);
  playNote(context, second, now + 0.35);
}
