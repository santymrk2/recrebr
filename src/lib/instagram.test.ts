import assert from "node:assert/strict";
import { test } from "node:test";
import { cleanReelUrl } from "./instagram";

const clean = "https://www.instagram.com/reel/DgaDwwmRIT7/";

test("limpia los links como los copia Instagram", () => {
  for (const link of [
    clean,
    "instagram.com/reel/DgaDwwmRIT7",
    " https://www.instagram.com/reel/DgaDwwmRIT7/?igsh=abc== ",
    "https://www.instagram.com/reels/DgaDwwmRIT7/",
    "https://www.instagram.com/recrebr/reel/DgaDwwmRIT7/",
  ]) assert.equal(cleanReelUrl(link), clean, link);
  assert.equal(cleanReelUrl("https://www.instagram.com/p/DgaDwwmRIT7/"), "https://www.instagram.com/p/DgaDwwmRIT7/");
});

test("rechaza lo que no es un reel o una publicación", () => {
  for (const link of [
    "",
    "https://www.instagram.com/recrebr/",
    "https://www.instagram.com/share/reel/BAabc123/",
    "https://evil.com/instagram.com/reel/DgaDwwmRIT7/",
    "https://instagram.com.evil.com/reel/DgaDwwmRIT7/",
    "javascript:alert(1)//instagram.com/reel/DgaDwwmRIT7/",
  ]) assert.equal(cleanReelUrl(link), null, link);
});
