/* Normalises messy inline markdown from the model before RichText renders it:
   inline "### Heading", inline "---", and numbered lists crammed into one line. */
export function normalizeMarkdown(input = "") {
  let s = String(input || "");
  // 1) headings glued mid-sentence: " ... ### 1. Mudah" → new line
  s = s.replace(/([^\n])[ \t]+(?=#{1,6}\s)/g, "$1\n");
  // 2) horizontal rules glued inline: "Selesai? --- ## Kunci"
  s = s.replace(/([^\n])[ \t]+---[ \t]+/g, "$1\n---\n");
  // rule glued at end of a sentence line after heading split: "... ---\n"
  s = s.replace(/([^\n])[ \t]+---[ \t]*$/gm, "$1\n---");
  // tidy spaces left after the split so headings start at column 0
  s = s.replace(/\n[ \t]+(?=#{1,6}\s)/g, "\n");
  // 3) numbered list items crammed after sentence endings: "... Web. 2. Rp..."
  s = s.replace(/([.:;!?])[ \t]+(?=\d{1,2}[.)]\s)/g, "$1\n");
  // 4) numbered items crammed right after a heading text: "## Kunci 1. A"
  s = s.replace(/^(#{1,6}[ \t]+[^\n]*?)[ \t]+(?=\d{1,2}[.)]\s)/gm, "$1\n");
  // collapse excessive blank lines (keep clean markdown byte-identical otherwise)
  s = s.replace(/\n{3,}/g, "\n\n");
  return s;
}
