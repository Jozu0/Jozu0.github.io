import { describe, expect, it } from "vitest";
import { parseYouTubeId } from "./youtube";

const ID = "jfKfPfyJRdk";

describe("parseYouTubeId", () => {
  it.each([
    `https://www.youtube.com/watch?v=${ID}`,
    `https://www.youtube.com/watch?v=${ID}&t=42s&list=PL123`,
    `https://youtu.be/${ID}`,
    `https://youtu.be/${ID}?si=abc`,
    `https://m.youtube.com/watch?v=${ID}`,
    `https://music.youtube.com/watch?v=${ID}`,
    `https://www.youtube.com/embed/${ID}`,
    `https://www.youtube.com/live/${ID}?feature=share`,
    `https://www.youtube.com/shorts/${ID}`,
    `youtube.com/watch?v=${ID}`,
    `  ${ID}  `,
  ])("finds the id in %s", (input) => {
    expect(parseYouTubeId(input)).toBe(ID);
  });

  it.each([
    "",
    "not a link",
    "https://vimeo.com/123456789",
    "https://www.youtube.com/watch?v=tooShort",
    "https://www.youtube.com/@somechannel",
    "https://example.com/watch?v=jfKfPfyJRdk",
  ])("returns null for %s", (input) => {
    expect(parseYouTubeId(input)).toBeNull();
  });
});
