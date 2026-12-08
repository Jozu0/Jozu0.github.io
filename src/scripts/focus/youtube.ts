// Extracts the video id from what the user pastes. A YouTube video id is
// always 11 characters long, made of letters, digits, "-" and "_".

const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;

/**
 * Accepts the usual link shapes (watch, youtu.be, embed, shorts, live,
 * mobile and YouTube Music) or a bare id. Returns null when no id is found.
 */
export function parseYouTubeId(input: string): string | null {
  const text = input.trim();
  if (!text) return null;
  if (VIDEO_ID.test(text)) return text;

  let url: URL;
  try {
    // Accept links pasted without "https://".
    url = new URL(text.includes("://") ? text : `https://${text}`);
  } catch {
    return null;
  }

  const host = url.hostname.replace(/^(www\.|m\.|music\.)/, "");
  let candidate: string | null = null;

  if (host === "youtu.be") {
    candidate = url.pathname.split("/")[1] ?? null;
  } else if (host === "youtube.com" || host === "youtube-nocookie.com") {
    if (url.pathname === "/watch") {
      candidate = url.searchParams.get("v");
    } else {
      candidate = url.pathname.match(/^\/(?:embed|shorts|live|v)\/([^/?#]+)/)?.[1] ?? null;
    }
  }

  return candidate && VIDEO_ID.test(candidate) ? candidate : null;
}
