# Our Garden

A small personal website, built with [Astro](https://astro.build), [Tailwind CSS](https://tailwindcss.com) and, later, [GSAP](https://gsap.com). It is deployed to GitHub Pages at https://jozu0.github.io on every push to `main`.

The site is in English only. No translations are planned.

## Development

| Command           | Action                                       |
| :---------------- | :------------------------------------------- |
| `npm install`     | Install dependencies                         |
| `npm run dev`     | Start the local dev server at `localhost:4321` |
| `npm run build`   | Build the production site to `./dist/`       |
| `npm run preview` | Preview the production build locally         |

## Project structure

```text
src/
  components/   Reusable pieces (navigation, drawings...)
  layouts/      Shared page frame (<head>, global styles, navigation)
  pages/        One file per URL (index.astro is "/", focus.astro is "/focus")
  styles/       global.css: Tailwind import and design tokens (colors, fonts)
.github/workflows/deploy.yml   Build and deploy to GitHub Pages
```

## Roadmap

- **Now:** static site on GitHub Pages. Data that must persist is stored in the browser.
- **Next:** an external service (for example Supabase) for shared data and image uploads.
- **Later:** a custom back-end written in Rust that replaces the external service.

---

## Specification: Focus page (`/focus`)

A calm place to work: a Pomodoro timer on top of a dim, rainy night ambiance, with background music and a history of past focus sessions.

### 1. Ambiance

- Night mood: dark, dim colors, soft light and color effects (glows, gradients, blur).
- Made only with CSS (and a little JavaScript where randomness is needed). **No images.**
- **Rain:** small, simple drops falling across the screen.
- **Ripples:** at random intervals and random positions, a circle appears and grows while fading out, like a drop falling into a puddle.
- The decoration stays in the background and never hurts the readability of the controls.
- The test text currently in the middle of the page is removed.

### 2. Focus timer

- A **Start** button in the center of the screen starts a session.
- An optional **session name** field (for example "Portfolio README"). Without a name, the session is called "Untitled session".
- **Pomodoro rhythm: 50 minutes of focus, then 10 minutes of break**, repeated until the session is stopped.
- When a phase ends, the next one starts automatically and a **soft sound** plays.
- Controls during a session:
  - **Pause / Resume:** suspends the timer. Paused time does not count as focus time.
  - **Stop:** ends the session and saves it (see section 3).
- The screen shows the remaining time of the current phase and whether it is a focus or a break phase.
- The timer stays accurate even if the tab is in the background (time is computed from timestamps, not by counting ticks).

### 3. Past sessions

- A button in the **top right corner** opens the list of past sessions.
- Each entry shows:
  - the session name,
  - the date,
  - the **focus time** in hours and minutes (only focus phases count, not breaks or pauses),
  - the number of times the page was left during the session (see section 5).
- When there is no session yet, the list shows: "No past sessions yet".
- Sessions are stored **in the browser** with `localStorage`. They survive closing the tab or the browser, but they are not shared between devices or people. Shared sessions will come with the back-end.
- The session in progress is saved continuously. If the tab is closed or reloaded, the session comes back **paused**, at the moment the page was last open: time spent away does not count as focus time.

### 4. Music

- A field to paste a **YouTube link** (watch, youtu.be, shorts, live, embed and YouTube Music links are accepted). The last link is remembered for the next session.
- An invalid link blocks the start and shows an error, since the user clearly wanted music. An empty field starts a session without music.
- Music starts with the timer, pauses when the timer is paused, and stops when the session is stopped.
- Music **keeps playing during breaks**.
- The YouTube player stays **visible but discreet**: a small, dimmed player in a corner (YouTube's terms do not allow hiding the player, and it must be at least 200x200 pixels).
- The music is streamed by the YouTube player, never downloaded.

### 5. Leaving the page

- The page counts how many times the tab was hidden (switching tab, minimizing the window) during focus time. Leaving during a break or while paused is not counted.
- Nothing is punished: the count is only shown in the session history ("stayed on the page", "left once", "left 3 times").

### Out of scope for now

- A meadow scene where rabbits eat a wheat field that grows while you stay focused, and suffer when you leave the page.
- Choosing other Pomodoro rhythms.
- Shared sessions between users (needs the back-end).

### Build order

1. Ambiance: night background, rain, ripples.
2. Timer: Start, Pomodoro phases, Pause / Resume, Stop, session name.
3. Past sessions: saving to `localStorage`, history panel, empty state.
4. Music: YouTube player linked to the timer.
5. Leave counter.
