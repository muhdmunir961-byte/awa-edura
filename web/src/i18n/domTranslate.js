import { EN_TEXT } from "./enText.js";

/* Runtime DOM translator for English mode.
 *
 * The app ships its default copy in Indonesian inside JSX. Rather than wrapping
 * every literal in t(), this module keeps a dictionary of the Indonesian UI
 * strings (enText.js) and translates text nodes + user-facing attributes in
 * place when the language is English. When switched back to Indonesian the
 * original strings are restored from the per-node record.
 *
 * React can re-render a node at any time; we detect that (the DOM value no
 * longer matches what we wrote) and treat the fresh text as the new source.
 */

const ATTRS = ["placeholder", "title", "aria-label", "alt"];
const SKIP_TAGS = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "TEXTAREA"]);
const SKIP_SELECTOR = "[data-no-translate]";

const textRecords = new WeakMap(); // Text node -> { orig, written }
const attrRecords = new WeakMap(); // Element -> Map(attr -> { orig, written })
let currentLang = "id";
let observer = null;
let writing = false;
let started = false;

function splitSpace(s) {
  const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(s);
  return m ? [m[1], m[2], m[3]] : ["", s, ""];
}

/** Pure helper (also unit-tested): translate one UI string to `lang`. */
export function translateText(lang, s) {
  if (lang !== "en" || typeof s !== "string" || !s) return s;
  const [lead, core, trail] = splitSpace(s);
  if (!core) return s;
  const hit = EN_TEXT[core];
  if (!hit) return s;
  return `${lead}${hit}${trail}`;
}

function skipped(el) {
  if (!el) return true;
  if (SKIP_TAGS.has(el.tagName)) return true;
  try {
    if (el.closest && el.closest(SKIP_SELECTOR)) return true;
  } catch {}
  return false;
}

function processTextNode(node) {
  if (!node || node.nodeType !== 3) return;
  const parent = node.parentElement;
  if (skipped(parent)) return;
  const cur = node.nodeValue;
  let rec = textRecords.get(node);
  if (!rec) {
    rec = { orig: cur, written: undefined };
    textRecords.set(node, rec);
  } else if (rec.written !== undefined && cur !== rec.written) {
    // React (or the app) replaced the text — this is the new source string.
    rec.orig = cur;
    rec.written = undefined;
  }
  const desired = translateText(currentLang, rec.orig);
  if (cur !== desired) {
    writing = true;
    try {
      node.nodeValue = desired;
    } finally {
      writing = false;
    }
    rec.written = desired;
  } else {
    rec.written = desired;
  }
}

function processElement(el) {
  if (!el || el.nodeType !== 1 || skipped(el)) return;
  let map = attrRecords.get(el);
  if (!map) {
    map = new Map();
    attrRecords.set(el, map);
  }
  for (const attr of ATTRS) {
    if (!el.hasAttribute(attr)) continue;
    const cur = el.getAttribute(attr);
    let rec = map.get(attr);
    if (!rec) {
      rec = { orig: cur, written: undefined };
      map.set(attr, rec);
    } else if (rec.written !== undefined && cur !== rec.written) {
      rec.orig = cur;
      rec.written = undefined;
    }
    const desired = translateText(currentLang, rec.orig);
    if (cur !== desired) {
      writing = true;
      try {
        el.setAttribute(attr, desired);
      } finally {
        writing = false;
      }
      rec.written = desired;
    } else {
      rec.written = desired;
    }
  }
}

function walk(root) {
  if (!root) return;
  if (root.nodeType === 3) {
    processTextNode(root);
    return;
  }
  if (root.nodeType !== 1 && root.nodeType !== 11) return;
  if (root.nodeType === 1) processElement(root);
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, {
    acceptNode(node) {
      if (node.nodeType === 1 && skipped(node)) return NodeFilter.FILTER_REJECT;
      return NodeFilter.FILTER_ACCEPT;
    },
  });
  let n = walker.nextNode();
  while (n) {
    if (n.nodeType === 3) processTextNode(n);
    else processElement(n);
    n = walker.nextNode();
  }
}

function onMutations(list) {
  if (writing) return;
  for (const m of list) {
    if (m.type === "characterData") {
      processTextNode(m.target);
    } else if (m.type === "attributes") {
      processElement(m.target);
    } else if (m.type === "childList") {
      for (const node of m.addedNodes) walk(node);
    }
  }
}

function ensureObserver() {
  if (started || typeof document === "undefined") return;
  started = true;
  if (typeof MutationObserver !== "undefined" && document.body) {
    observer = new MutationObserver(onMutations);
    observer.observe(document.body, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: ATTRS,
    });
  }
}

/** Applies the language to the live DOM and keeps it applied on new nodes. */
export function applyDomLanguage(lang) {
  const next = lang === "en" ? "en" : "id";
  currentLang = next;
  if (typeof document === "undefined") return;
  try {
    document.documentElement.lang = next;
  } catch {}
  ensureObserver();
  if (document.body) walk(document.body);
  if (observer && !observer.__started) {
    observer.__started = true;
  }
}

/** Starts observing the DOM (call once after mount) and applies saved language. */
export function startDomTranslator(lang = "id") {
  ensureObserver();
  applyDomLanguage(lang);
}
