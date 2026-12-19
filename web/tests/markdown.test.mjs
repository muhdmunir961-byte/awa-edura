import test from "node:test";
import assert from "node:assert/strict";
import { normalizeMarkdown } from "../src/lib/markdown.js";

test("normalizeMarkdown splits glued headings onto their own line", () => {
  const out = normalizeMarkdown("Latihan Soal: Paket Hosting ### 1. Mudah\nPaket apa? ### 2. Mudah");
  const lines = out.split("\n").filter(Boolean);
  assert.ok(lines.some((l) => l.startsWith("### 1. Mudah")));
  assert.ok(lines.some((l) => l.startsWith("### 2. Mudah")));
  assert.equal(lines.some((l) => l.includes("Hosting ### 1.")), false);
});

test("normalizeMarkdown splits glued horizontal rules", () => {
  const out = normalizeMarkdown("Selesai? --- ## Kunci Singkat 1. Hosting Web.");
  assert.ok(out.includes("\n---\n") || out.includes("\n---"));
  assert.ok(out.includes("## Kunci Singkat"));
});

test("normalizeMarkdown splits numbered list items crammed in one line", () => {
  const out = normalizeMarkdown("## Kunci Singkat 1. Hosting Web. 2. Rp29.600 per bulan. 3. Rp19.500.");
  const numbered = out.split("\n").filter((l) => /^\d+[.)]\s/.test(l.trim()));
  assert.equal(numbered.length, 3, out);
  assert.equal(out.split("\n")[0], "## Kunci Singkat");
});

test("normalizeMarkdown leaves clean markdown untouched", () => {
  const clean = "## Tajuk\n\n- satu\n- dua\n\n1. a\n2. b";
  assert.equal(normalizeMarkdown(clean), clean);
});
