import React from "react";
import { normalizeMarkdown } from "../lib/markdown";

/* Renders AI answers in a friendly way for students and staff without any
   external markdown library:
   - headings (### / ##), bullet + numbered lists, bold, inline code
   - LaTeX-lite math: \(\frac{1}{2}\) → 1/2, \times → ×, \frac{a}{b} → a/b,
     ^{2} → superscript, removes leftover \( \) \[ \] and $ delimiters
   - fenced code blocks rendered as <pre>
   Never shows raw JSON plumbing. */

function cleanupMath(input = "") {
  let s = String(input);
  // block + inline delimiters
  s = s.replace(/\\\[([\s\S]*?)\\\]/g, (_m, body) => ` ${body} `);
  s = s.replace(/\\\(([\s\S]*?)\\\)/g, (_m, body) => body);
  s = s.replace(/\$\$([\s\S]*?)\$\$/g, (_m, body) => ` ${body} `);
  s = s.replace(/\$([^$\n]+)\$/g, (_m, body) => body);
  // fractions, nested-safe up to a few levels
  for (let i = 0; i < 4; i++) {
    const next = s.replace(/\\d?frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, (_m, a, b) => {
      const cleanA = a.trim();
      const cleanB = b.trim();
      const simple = /^[\d.]+$/.test(cleanA) && /^[\d.]+$/.test(cleanB);
      return simple ? `${cleanA}/${cleanB}` : `(${cleanA})/(${cleanB})`;
    });
    if (next === s) break;
    s = next;
  }
  // mixed numbers like 2\frac{1}{2} already collapsed to 2(1/2)? handle "2 1/2" spacing
  s = s.replace(/(\d)\s*(\d+\/\d+)/g, "$1 $2");
  const symbols = {
    "\\\\times": "×",
    "\\\\cdot": "·",
    "\\\\div": "÷",
    "\\\\pm": "±",
    "\\\\leq": "≤",
    "\\\\geq": "≥",
    "\\\\le": "≤",
    "\\\\ge": "≥",
    "\\\\neq": "≠",
    "\\\\approx": "≈",
    "\\\\pi": "π",
    "\\\\degree": "°",
    "\\\\%": "%",
    "\\\\,": " ",
    "\\\\;": " ",
    "\\\\!": "",
    "\\\\left": "",
    "\\\\right": "",
    "\\\\quad": " ",
  };
  for (const [k, v] of Object.entries(symbols)) {
    s = s.replace(new RegExp(k, "g"), v);
  }
  // superscripts like ^{2} or ^2
  s = s.replace(/\^\{([^{}]+)\}/g, (_m, x) => toSuper(x));
  s = s.replace(/\^(\d)/g, (_m, x) => toSuper(x));
  s = s.replace(/_\{([^{}]+)\}/g, (_m, x) => x);
  // leftover commands like \text{...}
  s = s.replace(/\\text\s*\{([^{}]*)\}/g, "$1");
  s = s.replace(/\\[a-zA-Z]+/g, (m) => m.slice(1));
  s = s.replace(/\\([{}])/g, "$1");
  s = s.replace(/\s{2,}/g, " ").replace(/\s+([.,;:!?])/g, "$1");
  return s;
}

function toSuper(x) {
  const map = { "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹", "-": "⁻" };
  return String(x)
    .split("")
    .map((c) => map[c] || c)
    .join("");
}

function inline(text) {
  const parts = String(text).split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*\n]+\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={i} className="font-extrabold">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code key={i} className="mono t-200 px-1.5 py-0.5 rounded-md" style={{ background: "var(--surface-3)" }}>
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith("*") && part.endsWith("*") && part.length > 2) {
      return <em key={i}>{part.slice(1, -1)}</em>;
    }
    return <React.Fragment key={i}>{part}</React.Fragment>;
  });
}

export function RichText({ text = "" }) {
  const raw = String(text || "");
  if (!raw.trim()) return null;
  // split fenced code blocks out first
  const blocks = raw.split(/```([\s\S]*?)```/g);
  return (
    <>
      {blocks.map((block, bi) => {
        if (bi % 2 === 1) {
          return (
            <pre key={`c-${bi}`} className="mono t-200 my-2 p-2.5 rounded-xl overflow-x-auto scroll-thin" style={{ background: "var(--surface-3)" }}>
              {block.replace(/^[a-zA-Z0-9]+\n/, "").trim()}
            </pre>
          );
        }
        const lines = cleanupMath(normalizeMarkdown(block)).split(/\r?\n/);
        const out = [];
        let list = null;
        const flushList = () => {
          if (!list) return;
          if (list.type === "ol") out.push(<ol key={`l-${out.length}`} className="list-decimal pl-5 space-y-1 my-1.5">{list.items}</ol>);
          else out.push(<ul key={`l-${out.length}`} className="list-disc pl-5 space-y-1 my-1.5">{list.items}</ul>);
          list = null;
        };
        lines.forEach((line, li) => {
          const trimmed = line.trim();
          if (!trimmed) {
            flushList();
            return;
          }
          if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
            flushList();
            out.push(<hr key={`hr-${li}`} className="my-2 border-0 border-t border-[var(--border-soft)]" />);
            return;
          }
          const heading = trimmed.match(/^(#{1,6})\s+(.*)$/);
          if (heading) {
            flushList();
            const level = heading[1].length;
            const cls = level <= 2 ? "t-500 font-extrabold mt-2 mb-1" : "t-400 font-extrabold mt-2 mb-1";
            out.push(
              <div key={`h-${li}`} className={cls}>
                {inline(heading[2])}
              </div>
            );
            return;
          }
          const ol = trimmed.match(/^(\d+)[.)]\s+(.*)$/);
          if (ol) {
            if (!list || list.type !== "ol") {
              flushList();
              list = { type: "ol", items: [] };
            }
            list.items.push(
              <li key={`li-${li}`} className="pl-0.5">
                {inline(ol[2])}
              </li>
            );
            return;
          }
          const ul = trimmed.match(/^[-*•]\s+(.*)$/);
          if (ul) {
            if (!list || list.type !== "ul") {
              flushList();
              list = { type: "ul", items: [] };
            }
            list.items.push(
              <li key={`li-${li}`} className="pl-0.5">
                {inline(ul[1])}
              </li>
            );
            return;
          }
          flushList();
          out.push(
            <p key={`p-${li}`} className="whitespace-pre-wrap break-words">
              {inline(trimmed)}
            </p>
          );
        });
        flushList();
        return (
          <React.Fragment key={`b-${bi}`}>
            <div className="space-y-1">{out}</div>
          </React.Fragment>
        );
      })}
    </>
  );
}

export default RichText;
