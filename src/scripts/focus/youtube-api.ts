// Loads the YouTube IFrame Player API, the official way to embed and control
// a YouTube player from JavaScript. Only the parts we use are typed here.

export interface YouTubePlayer {
  playVideo(): void;
  pauseVideo(): void;
  stopVideo(): void;
  loadVideoById(options: { videoId: string }): void;
  /** Volume from 0 to 100. */
  setVolume(volume: number): void;
  unMute(): void;
}

interface YouTubeNamespace {
  Player: new (
    element: HTMLElement,
    options: {
      width: number;
      height: number;
      videoId: string;
      playerVars?: Record<string, string | number>;
      events?: { onReady?: (event: { target: YouTubePlayer }) => void };
    },
  ) => YouTubePlayer;
}

declare global {
  interface Window {
    YT?: YouTubeNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let apiPromise: Promise<YouTubeNamespace> | null = null;

/**
 * Adds the API script once and resolves when it is ready. Calling it again
 * returns the same promise, so the script is never loaded twice.
 */
export function loadYouTubeApi(): Promise<YouTubeNamespace> {
  apiPromise ??= new Promise((resolve) => {
    // The API calls this global function when it has finished loading.
    window.onYouTubeIframeAPIReady = () => resolve(window.YT!);
    const script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    document.head.appendChild(script);
  });
  return apiPromise;
}
