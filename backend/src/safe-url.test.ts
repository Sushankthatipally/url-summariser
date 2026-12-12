import assert from "node:assert/strict";
import { test } from "node:test";
import { assertPublicUrl } from "./safe-url.js";
import { noDashes } from "./summarise.js";

test("blocks private, local and metadata addresses", async () => {
  for (const u of ["http://127.0.0.1/", "http://localhost:4000/", "http://169.254.169.254/latest/meta-data", "http://10.0.0.5/", "http://192.168.1.1/", "http://[::1]/", "file:///etc/passwd", "ftp://example.com"]) {
    await assert.rejects(assertPublicUrl(u), u);
  }
});

test("allows a public site", async () => {
  const url = await assertPublicUrl("https://example.com/");
  assert.equal(url.hostname, "example.com");
});

test("removes em and en dashes", () => {
  assert.equal(noDashes("Fast \u2014 and cheap"), "Fast, and cheap");
  assert.equal(noDashes("pages 10\u201320"), "pages 10 to 20");
});
