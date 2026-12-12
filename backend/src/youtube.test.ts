import assert from "node:assert/strict";
import { test } from "node:test";
import { isYoutubeHome, youtubeId } from "./youtube.js";

test("finds the video id in every YouTube link shape", () => {
  const id = "dQw4w9WgXcQ";
  for (const u of [`https://www.youtube.com/watch?v=${id}&t=10s`, `https://youtu.be/${id}?si=abc`, `https://m.youtube.com/watch?v=${id}`,
    `https://www.youtube.com/shorts/${id}`, `https://www.youtube.com/live/${id}`, `https://www.youtube.com/embed/${id}`]) {
    assert.equal(youtubeId(new URL(u)), id, u);
  }
  assert.equal(youtubeId(new URL("https://example.com/watch?v=x")), null);
});

test("spots the YouTube home page", () => {
  assert.equal(isYoutubeHome(new URL("https://www.youtube.com/")), true);
  assert.equal(isYoutubeHome(new URL("https://www.youtube.com/watch?v=dQw4w9WgXcQ")), false);
});
