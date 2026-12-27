var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// main.ts
var main_exports = {};
__export(main_exports, {
  default: () => SectionNumberingPlugin
});
module.exports = __toCommonJS(main_exports);
var import_obsidian = require("obsidian");

// editor.ts
var import_state = require("@codemirror/state");
var import_view = require("@codemirror/view");
var NUMBER_CLASS = "section-numbering-number";
var NumberWidget = class extends import_view.WidgetType {
  constructor(number) {
    super();
    this.number = number;
  }
  eq(other) {
    return other.number === this.number;
  }
  toDOM() {
    return createSpan({ cls: NUMBER_CLASS, text: this.number, attr: { "aria-hidden": "true" } });
  }
};
function shownNumbersExtension(numbersFor, version, pathOf) {
  return import_view.ViewPlugin.fromClass(
    class {
      constructor(view) {
        this.seen = version();
        this.decorations = this.build(view);
      }
      update(update) {
        if (update.docChanged || this.seen !== version()) {
          this.seen = version();
          this.decorations = this.build(update.view);
        }
      }
      build(view) {
        const builder = new import_state.RangeSetBuilder();
        const length = view.state.doc.length;
        const path = pathOf(view);
        for (const { heading, number } of numbersFor(view.state.doc.toString(), path)) {
          if (heading.from > length)
            break;
          builder.add(heading.from, heading.from, import_view.Decoration.widget({ widget: new NumberWidget(number), side: -1 }));
        }
        return builder.finish();
      }
    },
    { decorations: (plugin) => plugin.decorations }
  );
}
function embedHostsExtension(apply, version) {
  return import_view.ViewPlugin.fromClass(
    class {
      constructor(view) {
        this.view = view;
        this.timer = null;
        this.seen = version();
        this.observer = new MutationObserver(() => this.schedule());
        this.observer.observe(view.contentDOM, { childList: true, subtree: true });
        this.schedule();
      }
      update(update) {
        if (update.docChanged || update.viewportChanged || this.seen !== version()) {
          this.seen = version();
          this.schedule();
        }
      }
      schedule() {
        if (this.timer !== null)
          return;
        this.timer = window.setTimeout(() => {
          this.timer = null;
          apply(this.view);
        }, 60);
      }
      destroy() {
        this.observer.disconnect();
        if (this.timer !== null)
          window.clearTimeout(this.timer);
      }
    }
  );
}

// auto-editor.ts
var import_view2 = require("@codemirror/view");
var AUTO_USER_EVENT = "section-numbering.auto";
function autoNumberingListener(changed) {
  return import_view2.EditorView.updateListener.of((update) => {
    if (!update.docChanged)
      return;
    const edits = update.transactions.filter((tr) => tr.docChanged && !tr.isUserEvent(AUTO_USER_EVENT));
    if (edits.length === 0)
      return;
    const history = edits.some((tr) => tr.isUserEvent("undo") || tr.isUserEvent("redo"));
    changed(update.view, history ? "history" : "type");
  });
}
function isComposing(view) {
  return view.composing || view.compositionStarted;
}

// src/api.ts
var API_VERSION = 1;
var NO_OP = () => {
};
function createExtensions(log) {
  const claims = /* @__PURE__ */ new Map();
  const listeners = /* @__PURE__ */ new Map();
  const logged = /* @__PURE__ */ new Set();
  let closed = false;
  const claimNotes = (id, handler) => {
    if (typeof id !== "string" || id === "")
      throw new TypeError("section-numbering: claimNotes needs a non-empty id");
    if (typeof handler !== "function")
      throw new TypeError("section-numbering: claimNotes needs a function");
    if (closed)
      return NO_OP;
    claims.set(id, handler);
    return () => {
      if (claims.get(id) === handler)
        claims.delete(id);
    };
  };
  const on = (event, listener) => {
    if (typeof listener !== "function")
      throw new TypeError("section-numbering: on needs a function");
    if (closed)
      return NO_OP;
    let set = listeners.get(event);
    if (!set)
      listeners.set(event, set = /* @__PURE__ */ new Set());
    const entry = listener;
    set.add(entry);
    return () => {
      var _a;
      (_a = listeners.get(event)) == null ? void 0 : _a.delete(entry);
    };
  };
  const claimFor = (note) => {
    for (const [id, handler] of claims) {
      let claim;
      try {
        claim = handler(note);
      } catch (error) {
        if (!logged.has(id)) {
          logged.add(id);
          log(`section-numbering: extension "${id}" failed while claiming a note`, error);
        }
        continue;
      }
      if (claim !== null && claim !== void 0) {
        const owner = claim.owner;
        return { owner: typeof owner === "string" && owner !== "" ? owner : id };
      }
    }
    return null;
  };
  const emit = (event, payload) => {
    var _a;
    for (const listener of [...(_a = listeners.get(event)) != null ? _a : []]) {
      const failed = (error) => log(`section-numbering: a "${event}" listener failed`, error);
      try {
        const result = listener(payload);
        if (result && typeof result.then === "function")
          result.then(void 0, failed);
      } catch (error) {
        failed(error);
      }
    }
  };
  return {
    claimNotes,
    on,
    claimFor,
    emit,
    close() {
      closed = true;
      claims.clear();
      listeners.clear();
    },
    api: (redraw) => Object.freeze({ apiVersion: API_VERSION, claimNotes, on, redraw })
  };
}

// src/markdown.ts
var FENCE_OPEN = /^((?:[ \t]*>[ \t]?)*)[ \t]*(?:(?:[-*+]|\d{1,9}[.)])[ \t]+)?(`{3,}|~{3,})/;
function quoteDepth(line) {
  var _a, _b;
  return ((_b = (_a = /^(?:[ \t]*>[ \t]?)*/.exec(line)) == null ? void 0 : _a[0]) != null ? _b : "").split(">").length - 1;
}
var HTML_COMMENT_OPEN = /^ {0,3}<!--/;
function scanLines(text) {
  const lines = [];
  let fence = null;
  let inComment = false;
  let inHtmlComment = false;
  let frontmatter = false;
  let start = 0;
  let index = 0;
  while (start <= text.length) {
    const newline = text.indexOf("\n", start);
    const end = newline === -1 ? text.length : newline;
    let raw = text.slice(start, end);
    if (raw.endsWith("\r"))
      raw = raw.slice(0, -1);
    let kind;
    if (index === 0 && trimEnd(raw) === "---") {
      frontmatter = true;
      kind = "frontmatter";
    } else if (frontmatter) {
      kind = "frontmatter";
      const trimmed = trimEnd(raw);
      if (trimmed === "---" || trimmed === "...")
        frontmatter = false;
    } else if (fence && quoteDepth(raw) >= fence.depth) {
      kind = "code";
      const close = /^(?:[ \t]*>[ \t]?)*[ \t]*(`+|~+)[ \t]*$/.exec(raw);
      if (close && close[1][0] === fence.char && close[1].length >= fence.length && quoteDepth(raw) === fence.depth) {
        fence = null;
      }
    } else if (inComment) {
      kind = "comment";
      if (countOf(raw, "%%") % 2 === 1)
        inComment = false;
    } else if (inHtmlComment) {
      kind = "comment";
      if (raw.includes("-->"))
        inHtmlComment = false;
    } else {
      fence = null;
      const open = FENCE_OPEN.exec(raw);
      if (open && !(open[2][0] === "`" && raw.slice(open[0].length).includes("`"))) {
        fence = { char: open[2][0], length: open[2].length, depth: quoteDepth(raw) };
        kind = "code";
      } else if (countOf(raw, "%%") % 2 === 1) {
        inComment = true;
        kind = "comment";
      } else if (HTML_COMMENT_OPEN.test(raw) && !raw.includes("-->", raw.indexOf("<!--") + 4)) {
        inHtmlComment = true;
        kind = "comment";
      } else {
        kind = "body";
      }
    }
    lines.push({ start, text: raw, kind });
    if (newline === -1)
      break;
    start = newline + 1;
    index++;
  }
  return lines;
}
function trimEnd(s) {
  return s.replace(/\s+$/, "");
}
function countOf(haystack, needle) {
  let count = 0;
  for (let at = haystack.indexOf(needle); at !== -1; at = haystack.indexOf(needle, at + needle.length)) {
    count++;
  }
  return count;
}
function inlineCodeRanges(line) {
  const ranges = [];
  const runs = [];
  const pattern = /`+/g;
  for (let m = pattern.exec(line); m; m = pattern.exec(line)) {
    runs.push({ at: m.index, length: m[0].length });
  }
  for (let i = 0; i < runs.length; i++) {
    const opener = runs[i];
    const closer = runs.findIndex((r, j) => j > i && r.length === opener.length);
    if (closer === -1)
      continue;
    ranges.push([opener.at, runs[closer].at + runs[closer].length]);
    i = closer;
  }
  return ranges;
}
function applyEdits(text, edits) {
  const sorted2 = [...edits].sort((a, b) => a.from - b.from || a.to - b.to);
  let out = "";
  let cursor = 0;
  for (const edit of sorted2) {
    if (edit.from < cursor)
      throw new Error(`Overlapping edits at offset ${edit.from}`);
    out += text.slice(cursor, edit.from) + edit.insert;
    cursor = edit.to;
  }
  return out + text.slice(cursor);
}

// src/numbering.ts
var DEFAULT_TEMPLATE = "{n}";
var SEPARATORS = [".", ")", ":", " \u2014", " -", ""];
var DEFAULT_NUMBERING = {
  firstLevel: "auto",
  maxLevel: 6,
  topStyle: "1",
  otherStyle: "1",
  separator: ".",
  skipAnchor: "skipped",
  topTemplate: DEFAULT_TEMPLATE,
  otherTemplate: DEFAULT_TEMPLATE
};
function isSkipped(text, anchor) {
  if (!anchor)
    return false;
  return new RegExp(`(?:^|\\s)\\^${escapeRegExp(anchor)}$`).test(text.replace(/\s+$/, ""));
}
var ATX = /^( {0,3})(#{1,6})(?=[ \t]|$)[ \t]*/;
function parseHeadings(text) {
  const headings = [];
  scanLines(text).forEach((line, index) => {
    if (line.kind !== "body")
      return;
    const match = ATX.exec(line.text);
    if (!match)
      return;
    let body = line.text.slice(match[0].length);
    body = body.replace(/(^|[ \t]+)#+[ \t]*$/, "").replace(/[ \t]+$/, "");
    const from = line.start + match[0].length;
    headings.push({ line: index, level: match[2].length, from, to: from + body.length, text: body });
  });
  return headings;
}
function formatNumber(n, style) {
  if (n === 0)
    return "0";
  if (style === "a")
    return formatNumber(n, "A").toLowerCase();
  if (style === "i")
    return formatNumber(n, "I").toLowerCase();
  if (style === "\u4E00")
    return chineseNumeral(n);
  if (style === "A") {
    let out = "";
    for (let rest = n; rest > 0; rest = Math.floor((rest - 1) / 26)) {
      out = String.fromCharCode(65 + (rest - 1) % 26) + out;
    }
    return out;
  }
  if (style === "I") {
    const numerals = [
      [1e3, "M"],
      [900, "CM"],
      [500, "D"],
      [400, "CD"],
      [100, "C"],
      [90, "XC"],
      [50, "L"],
      [40, "XL"],
      [10, "X"],
      [9, "IX"],
      [5, "V"],
      [4, "IV"],
      [1, "I"]
    ];
    let out = "";
    let rest = n;
    for (const [value, numeral] of numerals) {
      while (rest >= value) {
        out += numeral;
        rest -= value;
      }
    }
    return out;
  }
  return String(n);
}
var CHINESE_DIGITS = ["\u96F6", "\u4E00", "\u4E8C", "\u4E09", "\u56DB", "\u4E94", "\u516D", "\u4E03", "\u516B", "\u4E5D"];
var CHINESE_UNITS = ["", "\u5341", "\u767E", "\u5343"];
function chineseNumeral(n) {
  if (n < 1 || n > 9999)
    return String(n);
  const digits = String(n).split("").map(Number);
  let out = "";
  let zero = false;
  digits.forEach((d, i) => {
    const place = digits.length - 1 - i;
    if (d === 0) {
      if (out !== "")
        zero = true;
      return;
    }
    if (zero)
      out += CHINESE_DIGITS[0];
    zero = false;
    out += d === 1 && place === 1 && out === "" ? CHINESE_UNITS[1] : CHINESE_DIGITS[d] + CHINESE_UNITS[place];
  });
  return out;
}
var CHINESE_TOKEN = "[\u96F6\u3007\u4E00\u4E8C\u4E09\u56DB\u4E94\u516D\u4E03\u516B\u4E5D\u5341\u767E\u5343]+";
function escapeRegExp(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function isValidTemplate(template) {
  const at = template.indexOf("{n}");
  return at >= 0 && template.indexOf("{n}", at + 3) < 0;
}
function parseTemplate(template) {
  const t2 = (template != null ? template : DEFAULT_TEMPLATE).trim();
  if (!isValidTemplate(t2))
    return { prefix: "", suffix: "" };
  const at = t2.indexOf("{n}");
  return { prefix: t2.slice(0, at), suffix: t2.slice(at + 3) };
}
function templateFor(settings, depth) {
  return parseTemplate(depth === 0 ? settings.topTemplate : settings.otherTemplate);
}
function rememberTemplates(known, ...templates) {
  const out = [...known != null ? known : []];
  for (const raw of templates) {
    if (raw === void 0)
      continue;
    const t2 = raw.trim();
    const { prefix, suffix } = parseTemplate(t2);
    if (prefix === "" && suffix === "")
      continue;
    const at = out.indexOf(t2);
    if (at >= 0)
      out.splice(at, 1);
    out.push(t2);
  }
  return out.slice(-30);
}
function dottedNumber(counters, settings) {
  return counters.map((n, i) => formatNumber(n, i === 0 ? settings.topStyle : settings.otherStyle)).join(".");
}
function literal(text) {
  return escapeRegExp(text).replace(/[ \t]+/g, "[ \\t]+");
}
function tokenPattern(styles, withChinese) {
  const kinds = ["0", "\\d+"];
  if (styles.includes("A"))
    kinds.push("[A-Z]{1,2}");
  if (styles.includes("a"))
    kinds.push("[a-z]{1,2}");
  if (styles.includes("I"))
    kinds.push("(?=[MDCLXVI])M{0,3}(?:CM|CD|D?C{0,3})(?:XC|XL|L?X{0,3})(?:IX|IV|V?I{0,3})");
  if (styles.includes("i"))
    kinds.push("(?=[mdclxvi])m{0,3}(?:cm|cd|d?c{0,3})(?:xc|xl|l?x{0,3})(?:ix|iv|v?i{0,3})");
  if (withChinese || styles.includes("\u4E00"))
    kinds.push(CHINESE_TOKEN);
  return `(?:${kinds.join("|")})`;
}
function prefixSources(settings) {
  var _a;
  const styles = [settings.topStyle, settings.otherStyle];
  const configured = tokenPattern(styles, false);
  const any = tokenPattern(styles, true);
  const marked = SEPARATORS.filter((s) => s !== "" && (settings.separator !== "" || !s.startsWith(" "))).sort((a, b) => b.length - a.length).map(escapeRegExp).join("|");
  const dotted = `${any}(?:\\.${any}){1,5}(?:${marked})?`;
  const single = settings.separator === "" ? `${configured}(?:${marked})?` : `${any}(?:${marked})`;
  const bare = `(?:${dotted}|${single})`;
  const seen = /* @__PURE__ */ new Set();
  const alternatives = [];
  for (const raw of [settings.topTemplate, settings.otherTemplate, ...(_a = settings.knownTemplates) != null ? _a : []]) {
    const { prefix, suffix } = parseTemplate(raw);
    if (prefix === "" && suffix === "")
      continue;
    const key = prefix + "\0" + suffix;
    if (seen.has(key))
      continue;
    seen.add(key);
    alternatives.push(
      suffix !== "" ? `${literal(prefix)}${any}(?:\\.${any})*${literal(suffix)}` : `${literal(prefix)}${bare}`
    );
  }
  return { bare, templated: alternatives.length ? `(?:${alternatives.join("|")})` : null };
}
var TAIL = "(?:[ \\t]+|$)";
function prefixMatcher(settings) {
  const { bare, templated } = prefixSources(settings);
  return {
    bare: new RegExp(`^${bare}${TAIL}`),
    templated: templated ? new RegExp(`^${templated}${TAIL}`) : null
  };
}
function matchPrefix(text, matcher) {
  const bare = existingPrefixLength(text, matcher.bare);
  const templated = matcher.templated ? existingPrefixLength(text, matcher.templated) : 0;
  return templated > bare ? { length: templated, bare: false } : { length: bare, bare: true };
}
function existingPrefixLength(text, pattern) {
  const match = pattern.exec(text);
  if (!match || /^(?:[ \t]|$)/.test(match[0]) || /^[.):\-— \t]/.test(match[0]))
    return 0;
  return match[0].length;
}
function firstLevelOf(headings, settings) {
  if (settings.firstLevel !== "auto")
    return settings.firstLevel;
  const levels = headings.filter((h) => h.level <= settings.maxLevel && !isSkipped(h.text, settings.skipAnchor)).map((h) => h.level);
  return levels.length ? Math.min(...levels) : 1;
}
function existingPrefixes(headings, settings, first) {
  const matcher = prefixMatcher(settings);
  const inRange = (h) => h.level >= first && h.level <= settings.maxLevel;
  const skipped = headings.map((h) => isSkipped(h.text, settings.skipAnchor));
  const matches = headings.map((h) => inRange(h) ? matchPrefix(h.text, matcher) : { length: 0, bare: true });
  const lengths = matches.map((m) => m.length);
  if (settings.separator === "")
    return lengths;
  const counted = lengths.map((length, i) => skipped[i] ? 0 : length);
  const bareCounted = counted.map((length, i) => matches[i].bare ? length : 0);
  const numberedThroughout = headings.every(
    (h, i) => !inRange(h) || skipped[i] || counted[i] > 0 || h.text.trim() === ""
  );
  const keepAll = numberedThroughout && !looksLikeVersions(headings, bareCounted, first);
  return lengths.map(
    (length, i) => keepAll && !skipped[i] || !matches[i].bare || !isUnmarked(headings[i].text.slice(0, length)) ? length : 0
  );
}
function looksLikeVersions(headings, lengths, first) {
  const unmarked = [];
  headings.forEach((h, i) => {
    const prefix = h.text.slice(0, lengths[i]).replace(/[ \t]+$/, "");
    if (lengths[i] === 0 || !isUnmarked(prefix) || !/^\d+(?:\.\d+)+$/.test(prefix))
      return;
    unmarked.push({ parts: prefix.split(".").map(Number), depth: h.level - first + 1 });
  });
  if (unmarked.length === 0)
    return false;
  if (unmarked.some((n) => n.parts.length < 3 || n.parts.length === n.depth))
    return false;
  return unmarked.some((n, i) => i > 0 && compareParts(n.parts, unmarked[i - 1].parts) <= 0);
}
function compareParts(a, b) {
  var _a, _b;
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const d = ((_a = a[i]) != null ? _a : -1) - ((_b = b[i]) != null ? _b : -1);
    if (d !== 0)
      return d;
  }
  return 0;
}
function isUnmarked(prefix) {
  return /[0-9A-Za-z零〇一二三四五六七八九十百千]$/.test(prefix.replace(/[ \t]+$/, ""));
}
function recordRename(plan, heading, next) {
  if (next === heading.text)
    return;
  plan.changed++;
  if (!plan.renames.has(heading.text))
    plan.renames.set(heading.text, next);
}
function planNumbering(text, settings) {
  const plan = { edits: [], renames: /* @__PURE__ */ new Map(), changed: 0 };
  const headings = parseHeadings(text);
  const first = firstLevelOf(headings, settings);
  const prefixes = existingPrefixes(headings, settings, first);
  const numbers = outlineNumbers(headings, settings, first, prefixes);
  headings.forEach((heading, index) => {
    const existing = prefixes[index];
    const prefix = numbers[index];
    if (prefix === void 0) {
      if (existing > 0 && isSkipped(heading.text, settings.skipAnchor) && inNumberedRange(heading, settings, first)) {
        if (heading.text.slice(existing).trim() === "")
          return;
        plan.edits.push({ from: heading.from, to: heading.from + existing, insert: "" });
        recordRename(plan, heading, heading.text.slice(existing));
      }
      return;
    }
    if (heading.text.slice(0, existing) !== prefix) {
      plan.edits.push({ from: heading.from, to: heading.from + existing, insert: prefix });
    }
    recordRename(plan, heading, prefix + heading.text.slice(existing));
  });
  return plan;
}
function inNumberedRange(heading, settings, first) {
  return heading.level >= first && heading.level <= settings.maxLevel;
}
function outlineNumbers(headings, settings, first, prefixes) {
  const out = [];
  let counters = [];
  headings.forEach((heading, index) => {
    var _a;
    out.push(void 0);
    if (heading.level < first) {
      counters = [];
      return;
    }
    if (heading.level > settings.maxLevel)
      return;
    if (heading.text.slice(prefixes[index]).trim() === "")
      return;
    if (isSkipped(heading.text, settings.skipAnchor))
      return;
    const depth = heading.level - first;
    counters = counters.slice(0, depth + 1);
    while (counters.length <= depth)
      counters.push(counters.length === 0 ? ((_a = settings.startAt) != null ? _a : 1) - 1 : 0);
    counters[depth]++;
    const { prefix, suffix } = templateFor(settings, depth);
    out[index] = prefix + dottedNumber(counters, settings) + (suffix !== "" ? suffix : settings.separator) + " ";
  });
  return out;
}
function shownNumbers(text, settings) {
  return shownNumbersFor(parseHeadings(text), settings);
}
function shownNumbersFor(headings, settings) {
  const first = firstLevelOf(headings, settings);
  const prefixes = existingPrefixes(headings, settings, first);
  const written = headings.some(
    (h, i) => prefixes[i] > 0 && inNumberedRange(h, settings, first) && !isSkipped(h.text, settings.skipAnchor)
  );
  if (written)
    return [];
  const numbers = outlineNumbers(headings, settings, first, prefixes);
  const out = [];
  headings.forEach((heading, i) => {
    const number = numbers[i];
    if (number !== void 0)
      out.push({ heading, number });
  });
  return out;
}
function planRemoval(text, settings) {
  const plan = { edits: [], renames: /* @__PURE__ */ new Map(), changed: 0 };
  const headings = parseHeadings(text);
  const first = firstLevelOf(headings, settings);
  const prefixes = existingPrefixes(headings, settings, first);
  headings.forEach((heading, index) => {
    if (heading.level < first || heading.level > settings.maxLevel)
      return;
    const existing = prefixes[index];
    if (existing === 0 || heading.text.slice(existing).trim() === "")
      return;
    plan.edits.push({ from: heading.from, to: heading.from + existing, insert: "" });
    recordRename(plan, heading, heading.text.slice(existing));
  });
  return plan;
}

// src/frontmatter.ts
var FRONT_MATTER_KEY = "number headings";
var KEY_LINE = /^number[ _-]headings[ \t]*:[ \t]*(.*)$/i;
var PROFILE_KEY_LINE = /^numbering[ _-]profile[ \t]*:[ \t]*(.*)$/i;
var STYLE = /^(_\.)?([1AIai一])((?:\.[1AIai一])*)[ \t]*(\.|\)|:|—|-)?$/;
var TEMPLATE_PART = /^template-level-(1|other)[ \t]+(.+)$/i;
var SEPARATOR = { ".": ".", ")": ")", ":": ":", "\u2014": " \u2014", "-": " -" };
var asLevel = (n) => n >= 1 && n <= 6 ? n : null;
function frontMatterEntry(text, keyLine) {
  let value = null;
  for (const line of scanLines(text)) {
    if (line.kind !== "frontmatter") {
      if (value !== null || line.text.trim() !== "")
        break;
      continue;
    }
    const match = keyLine.exec(line.text);
    if (match)
      value = match[1];
  }
  return value === null ? null : unquote(value.trim());
}
function frontMatterValue(text) {
  return frontMatterEntry(text, KEY_LINE);
}
function profileValue(text) {
  const value = frontMatterEntry(text, PROFILE_KEY_LINE);
  if (value === null || value === "")
    return null;
  return value.toLowerCase() === "off" ? "off" : value;
}
function unquote(value) {
  const double = /^"(.*)"$/.exec(value);
  if (double)
    return double[1].replace(/\\(["\\])/g, "$1");
  const single = /^'(.*)'$/.exec(value);
  return single ? single[1].replace(/''/g, "'") : value;
}
function contentsAnchor(text) {
  const value = frontMatterValue(text);
  return value === null ? null : valueContentsAnchor(value);
}
function valueContentsAnchor(value) {
  const match = /(?:^|,)\s*contents\s+\^?([\w-]+)/i.exec(value);
  return match ? match[1] : null;
}
function isFrontMatterKey(key) {
  return KEY_LINE.test(`${key}:`);
}
var STYLE_SEPARATOR = { ".": ".", ")": ")", ":": ":", " \u2014": " \u2014", " -": " -", "": "" };
function settingsToValue(settings, contents) {
  var _a;
  const parts = [
    `first-level ${settings.firstLevel}`,
    `max ${settings.maxLevel}`,
    ...contents ? [`contents ^${contents}`] : [],
    `skip ${settings.skipAnchor ? `^${settings.skipAnchor}` : "none"}`,
    `start-at ${(_a = settings.startAt) != null ? _a : 1}`,
    ...templateParts(settings),
    `${settings.topStyle}.${settings.otherStyle}${STYLE_SEPARATOR[settings.separator]}`
  ];
  return parts.join(", ");
}
function templateParts(settings) {
  var _a, _b;
  const top = (_a = settings.topTemplate) != null ? _a : DEFAULT_TEMPLATE;
  const other = (_b = settings.otherTemplate) != null ? _b : DEFAULT_TEMPLATE;
  if (top.trim() === DEFAULT_TEMPLATE && other.trim() === DEFAULT_TEMPLATE)
    return [];
  return [`template-level-1 "${top.trim()}"`, `template-level-other "${other.trim()}"`];
}
function splitParts(value) {
  const parts = [];
  let current2 = "";
  let quoted = false;
  for (const ch of value) {
    if (ch === '"')
      quoted = !quoted;
    if (ch === "," && !quoted) {
      parts.push(current2);
      current2 = "";
    } else {
      current2 += ch;
    }
  }
  parts.push(current2);
  return parts;
}
function mergeNoteSettings(base, own) {
  return {
    ...base,
    ...own,
    knownTemplates: rememberTemplates(base.knownTemplates, base.topTemplate, base.otherTemplate)
  };
}
function noteSettings(text) {
  const value = frontMatterValue(text);
  return value === null ? null : parseNumberingValue(value);
}
function parseNumberingValue(value) {
  var _a;
  const settings = { separator: "", topTemplate: DEFAULT_TEMPLATE, otherTemplate: DEFAULT_TEMPLATE };
  let skipTop = false;
  for (const raw of splitParts(value)) {
    const part = raw.trim();
    const template = TEMPLATE_PART.exec(part);
    if (template) {
      const text = template[2].trim().replace(/^"(.*)"$/, "$1").trim();
      if (isValidTemplate(text))
        settings[template[1] === "1" ? "topTemplate" : "otherTemplate"] = text;
      continue;
    }
    const [word, arg] = part.split(/\s+/, 2);
    const n = Number(arg);
    switch (word.toLowerCase()) {
      case "off":
        return { off: true };
      case "first-level": {
        const level = asLevel(n);
        if (arg === "auto")
          settings.firstLevel = "auto";
        else if (level)
          settings.firstLevel = level;
        break;
      }
      case "max": {
        const level = asLevel(n);
        if (level)
          settings.maxLevel = level;
        break;
      }
      case "start-at":
        if (Number.isInteger(n) && n >= 0)
          settings.startAt = n;
        break;
      case "skip":
        if (arg === "none")
          settings.skipAnchor = "";
        else if (arg && /^\^[\w-]+$/.test(arg))
          settings.skipAnchor = arg.slice(1);
        break;
      default: {
        const style = STYLE.exec(part);
        if (!style)
          break;
        skipTop = style[1] !== void 0;
        settings.topStyle = style[2];
        settings.otherStyle = (_a = style[3].split(".")[1]) != null ? _a : style[2];
        settings.separator = style[4] ? SEPARATOR[style[4]] : "";
      }
    }
  }
  if (skipTop && typeof settings.firstLevel === "number") {
    const level = asLevel(settings.firstLevel + 1);
    if (level)
      settings.firstLevel = level;
  } else if (skipTop) {
    settings.firstLevel = 2;
  }
  return { off: false, settings };
}

// src/auto.ts
var AUTO_DELAY = 1500;
var LINK_IDLE = 1e4;
function hasAutoPart(value) {
  if (!value)
    return false;
  return splitParts(value).some((part) => part.trim().toLowerCase() === "auto");
}
function autoSource(input) {
  var _a;
  const layer = (_a = input.noteValue) != null ? _a : input.ruleValue && input.ruleValue.trim() !== "" ? input.ruleValue : null;
  if (hasAutoPart(layer))
    return "explicit";
  return input.setting ? "global" : null;
}
function hasWrittenNumbers(text, settings) {
  return planRemoval(text, settings).changed > 0;
}
function sorted(edits) {
  return [...edits].sort((a, b) => a.from - b.from || a.to - b.to);
}
function insideEdit(pos, edits) {
  return edits.some((edit) => edit.to > edit.from && pos > edit.from && pos < edit.to);
}
function mapOffset(pos, edits) {
  let shift = 0;
  for (const edit of sorted(edits)) {
    if (edit.from === edit.to) {
      if (pos < edit.from)
        break;
      shift += edit.insert.length;
    } else {
      if (pos <= edit.from)
        break;
      shift += edit.insert.length - (edit.to - edit.from);
    }
  }
  return pos + shift;
}
function mapSelections(selections, edits) {
  if (selections.some((s) => insideEdit(s.anchor, edits) || insideEdit(s.head, edits)))
    return null;
  return selections.map((s) => ({ anchor: mapOffset(s.anchor, edits), head: mapOffset(s.head, edits) }));
}
function lineCh(text, offset) {
  const before = text.slice(0, Math.max(0, Math.min(offset, text.length)));
  const line = before.split("\n").length - 1;
  return { line, ch: before.length - (before.lastIndexOf("\n") + 1) };
}
function composeRenames(pending, next) {
  var _a;
  const out = /* @__PURE__ */ new Map();
  const current2 = new Set(pending.values());
  for (const [first, now] of pending)
    out.set(first, (_a = next.get(now)) != null ? _a : now);
  for (const [old, renamed] of next)
    if (!current2.has(old))
      out.set(old, renamed);
  for (const [first, now] of out)
    if (first === now)
      out.delete(first);
  return out;
}
function liveRenames(pending, text) {
  const headings = new Set(parseHeadings(text).map((h) => h.text));
  const out = /* @__PURE__ */ new Map();
  for (const [old, renamed] of pending)
    if (headings.has(renamed) && !headings.has(old))
      out.set(old, renamed);
  return out;
}
var AutoScheduler = class {
  constructor(timers, pass, flush, delay = AUTO_DELAY, idle = LINK_IDLE) {
    this.passes = /* @__PURE__ */ new Map();
    this.links = /* @__PURE__ */ new Map();
    this.timers = timers;
    this.pass = pass;
    this.flush = flush;
    this.delay = delay;
    this.idle = idle;
  }
  /** A change to the note in `key` that the plugin did not make. */
  edited(key, path, kind) {
    this.cancel(key);
    if (this.links.has(path))
      this.linksPending(path);
    if (kind === "type")
      this.arm(key);
  }
  /** Whether a pass is waiting for this editor. */
  scheduled(key) {
    return this.passes.has(key);
  }
  /** A pass renamed headings in `path`: links elsewhere follow on leaving it or after the idle time. */
  linksPending(path) {
    const handle = this.links.get(path);
    if (handle !== void 0)
      this.timers.clear(handle);
    this.links.set(path, this.timers.set(() => this.flushNow(path), this.idle));
  }
  /** Paths whose links are waiting. */
  pendingPaths() {
    return [...this.links.keys()];
  }
  /** The note at `path` was left: its links go out now. */
  left(path) {
    if (this.links.has(path))
      this.flushNow(path);
  }
  /** Stops the pass waiting for this editor. */
  cancel(key) {
    const handle = this.passes.get(key);
    if (handle === void 0)
      return;
    this.timers.clear(handle);
    this.passes.delete(key);
  }
  /** Sends every waiting link update and stops all timers. */
  dispose() {
    for (const handle of this.passes.values())
      this.timers.clear(handle);
    this.passes.clear();
    for (const path of [...this.links.keys()])
      this.flushNow(path);
  }
  arm(key) {
    this.passes.set(
      key,
      this.timers.set(() => {
        this.passes.delete(key);
        if (this.pass(key) === "wait")
          this.arm(key);
      }, this.delay)
    );
  }
  flushNow(path) {
    const handle = this.links.get(path);
    if (handle !== void 0)
      this.timers.clear(handle);
    this.links.delete(path);
    this.flush(path);
  }
};

// src/links.ts
var UNLINKABLE = /[#|^:%[\]\\]/g;
function linkKey(text) {
  return text.replace(UNLINKABLE, " ").replace(/\s+/g, " ").trim().toLowerCase();
}
function linkText(text) {
  return text.replace(UNLINKABLE, " ").replace(/\s+/g, " ").trim();
}
var WIKILINK = /!?\[\[([^[\]|\n]*)(\|[^\n]*?)?\]\]/g;
var MDLINK = /!?\[((?:[^\]\n\\]|\\.)*)\]\((<[^>\n]*>|[^)\s]*)((?:\s+"[^"\n]*")?\s*)\)/g;
function keyed(renames) {
  const byKey = /* @__PURE__ */ new Map();
  for (const [from, to] of renames) {
    const key = linkKey(from);
    if (key !== "" && !byKey.has(key))
      byKey.set(key, linkText(to));
  }
  return byKey;
}
function retargetSubpath(subpath, byKey) {
  let changed = false;
  const parts = subpath.split("#").map((part) => {
    if (part.startsWith("^"))
      return part;
    const next = byKey.get(linkKey(part));
    if (next === void 0 || next === part)
      return part;
    changed = true;
    return next;
  });
  return changed ? parts.join("#") : null;
}
function decode(s) {
  try {
    return decodeURIComponent(s);
  } catch (e) {
    return s;
  }
}
function encodeHeading(s) {
  return encodeURIComponent(s).replace(/\(/g, "%28").replace(/\)/g, "%29");
}
function rewriteWikilink(match, byKey, isTarget) {
  var _a;
  let target = match[1];
  const escape2 = match[2] !== void 0 && target.endsWith("\\") ? "\\" : "";
  if (escape2)
    target = target.slice(0, -1);
  const hash = target.indexOf("#");
  if (hash === -1)
    return null;
  const path = target.slice(0, hash).trim();
  if (!isTarget(path))
    return null;
  const subpath = retargetSubpath(target.slice(hash + 1), byKey);
  if (subpath === null)
    return null;
  const embed = match[0].startsWith("!") ? "!" : "";
  return `${embed}[[${target.slice(0, hash)}#${subpath}${escape2}${(_a = match[2]) != null ? _a : ""}]]`;
}
function rewriteMarkdownLink(match, byKey, isTarget) {
  let dest = match[2];
  const angled = dest.startsWith("<");
  if (angled)
    dest = dest.slice(1, -1);
  if (/^[a-z][a-z0-9+.-]*:/i.test(dest))
    return null;
  const hash = dest.indexOf("#");
  if (hash === -1)
    return null;
  const path = decode(dest.slice(0, hash));
  if (!isTarget(path))
    return null;
  const subpath = retargetSubpath(decode(dest.slice(hash + 1)), byKey);
  if (subpath === null)
    return null;
  const encoded = angled ? subpath : subpath.split("#").map(encodeHeading).join("#");
  const next = `${dest.slice(0, hash)}#${encoded}`;
  const embed = match[0].startsWith("!") ? "!" : "";
  return `${embed}[${match[1]}](${angled ? `<${next}>` : next}${match[3]})`;
}
function retargetLinks(text, renames, isTarget) {
  const byKey = keyed(renames);
  if (byKey.size === 0)
    return [];
  const edits = [];
  for (const line of scanLines(text)) {
    if (line.kind === "code")
      continue;
    const code = line.kind === "frontmatter" ? [] : inlineCodeRanges(line.text);
    const inCode = (at) => code.some(([from, to]) => at >= from && at < to);
    const patterns = [[WIKILINK, rewriteWikilink]];
    if (line.kind !== "frontmatter")
      patterns.push([MDLINK, rewriteMarkdownLink]);
    for (const [source, rewrite] of patterns) {
      const pattern = new RegExp(source.source, "g");
      for (let match = pattern.exec(line.text); match; match = pattern.exec(line.text)) {
        if (inCode(match.index))
          continue;
        const next = rewrite(match, byKey, isTarget);
        if (next === null)
          continue;
        edits.push({ from: line.start + match.index, to: line.start + match.index + match[0].length, insert: next });
      }
    }
  }
  return edits;
}

// src/contents.ts
var DEFAULT_ANCHOR = "toc";
var ENTRY = /^[ \t]*(?:[-*+]|\d+[.)])[ \t]+\[\[#/;
function findRegion(text, anchor) {
  const lines = scanLines(text);
  const tail = new RegExp(`(?:^|\\s)\\^${escape(anchor)}$`);
  const at = lines.findIndex((line) => line.kind === "body" && tail.test(line.text.trim()));
  if (at < 0)
    return null;
  let end = at;
  while (end + 1 < lines.length && lines[end + 1].kind === "body" && ENTRY.test(lines[end + 1].text))
    end++;
  return { anchor: at, list: end > at ? [at + 1, end] : null };
}
function escape(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function hasContents(text, anchor = DEFAULT_ANCHOR) {
  return findRegion(text, anchor) !== null;
}
function contentsList(headingsFrom, settings, anchor = DEFAULT_ANCHOR) {
  const headings = parseHeadings(headingsFrom);
  const first = firstLevelOf(headings, settings);
  const own = new RegExp(`\\s\\^${escape(anchor)}$`);
  return headings.filter(
    (h) => h.level >= first && h.level <= settings.maxLevel && h.text.trim() !== "" && !own.test(h.text) && !isSkipped(h.text, settings.skipAnchor)
  ).map((h) => {
    const target = linkText(h.text);
    const label = h.text.replace(/\|/g, "-").replace(/\]\]/g, "]").trim();
    return `${"	".repeat(h.level - first)}- [[#${target}|${label}]]`;
  }).join("\n");
}
function updateContents(text, headingsFrom, settings, anchor = DEFAULT_ANCHOR) {
  const region = findRegion(text, anchor);
  if (!region)
    return null;
  const lines = scanLines(text);
  const list = contentsList(headingsFrom, settings, anchor);
  if (region.list) {
    const [from, to] = region.list;
    const start = lines[from].start;
    const end2 = lines[to].start + lines[to].text.length;
    return text.slice(start, end2) === list ? null : { from: start, to: end2, insert: list };
  }
  if (list === "")
    return null;
  const anchorLine = lines[region.anchor];
  const end = anchorLine.start + anchorLine.text.length;
  return { from: end, to: end, insert: "\n" + list };
}
function newContents(text, settings, anchor = DEFAULT_ANCHOR) {
  const list = contentsList(text, settings, anchor);
  return `**Contents** ^${anchor}
${list}
`;
}

// src/embeds.ts
var EMBED = /!\[\[([^\][|#]*)((?:#[^\][|]*)?)(?:\|[^\][]*)?\]\]/g;
function findEmbeds(text) {
  const out = [];
  scanLines(text).forEach((line, index) => {
    if (line.kind !== "body" || !line.text.includes("![["))
      return;
    const code = inlineCodeRanges(line.text);
    const comment = /%%.*?%%/g;
    for (let c = comment.exec(line.text); c; c = comment.exec(line.text))
      code.push([c.index, c.index + c[0].length]);
    const embed = new RegExp(EMBED.source, "g");
    for (let m = embed.exec(line.text); m; m = embed.exec(line.text)) {
      const at = m.index;
      if (code.some(([from, to]) => at >= from && at < to))
        continue;
      const parts = m[2].split("#").filter((p) => p !== "");
      const section = parts.length ? parts[parts.length - 1].trim() : void 0;
      if (section == null ? void 0 : section.startsWith("^"))
        continue;
      out.push({ line: index, target: m[1].trim(), ...section ? { section } : {} });
    }
  });
  return out;
}
function shapeOf(text) {
  return { headings: parseHeadings(text), embeds: findEmbeds(text) };
}
function slice(shape, section) {
  if (section === void 0)
    return shape;
  const key = linkKey(section);
  const start = shape.headings.findIndex((h) => linkKey(h.text) === key);
  if (start === -1)
    return null;
  const level = shape.headings[start].level;
  let end = shape.headings.findIndex((h, i) => i > start && h.level <= level);
  if (end === -1)
    end = shape.headings.length;
  const from = shape.headings[start].line;
  const to = end < shape.headings.length ? shape.headings[end].line : Infinity;
  return {
    headings: shape.headings.slice(start, end),
    embeds: shape.embeds.filter((e) => e.line >= from && e.line < to)
  };
}
function build(path, shape, resolve, chain) {
  const items = [];
  for (const heading of shape.headings)
    items.push({ line: heading.line, heading });
  for (const ref of shape.embeds) {
    const found = resolve(ref.target, path);
    if (!found)
      continue;
    if (chain.includes(found.path)) {
      items.push({ line: ref.line, embed: "cycle" });
      continue;
    }
    const part = slice(found.shape, ref.section);
    if (!part)
      continue;
    const node = {
      key: found.path + (ref.section !== void 0 ? "#" + linkKey(ref.section) : ""),
      label: ref.target + (ref.section !== void 0 ? "#" + ref.section : ""),
      path: found.path,
      shape: part,
      items: []
    };
    node.items = build(found.path, part, resolve, [...chain, found.path]);
    items.push({ line: ref.line, embed: node });
  }
  return items.sort((a, b) => a.line - b.line);
}
function numbersThroughEmbeds(path, shape, settings, resolve) {
  var _a, _b, _c;
  const items = build(path, shape, resolve, [path]);
  const counts = /* @__PURE__ */ new Map();
  const labels = /* @__PURE__ */ new Map();
  const count = (list) => {
    var _a2;
    for (const item of list) {
      if (!("embed" in item) || typeof item.embed === "string")
        continue;
      counts.set(item.embed.key, ((_a2 = counts.get(item.embed.key)) != null ? _a2 : 0) + 1);
      labels.set(item.embed.key, item.embed.label);
      count(item.embed.items);
    }
  };
  count(items);
  const warnings = [];
  for (const [key, n] of counts)
    if (n > 1)
      warnings.push({ kind: "repeated", label: (_a = labels.get(key)) != null ? _a : key });
  const cycle = (list) => list.some((i) => "embed" in i && (i.embed === "cycle" || typeof i.embed !== "string" && cycle(i.embed.items)));
  if (cycle(items))
    warnings.push({ kind: "cycle", label: path });
  const flat = [];
  const owner = [];
  const paths = [];
  const walk = (list, top, at2) => {
    var _a2;
    for (const item of list) {
      if ("heading" in item) {
        flat.push({ ...item.heading });
        owner.push(top === null ? null : { top });
        paths.push(at2);
      } else if (typeof item.embed !== "string" && ((_a2 = counts.get(item.embed.key)) != null ? _a2 : 0) === 1) {
        walk(item.embed.items, top != null ? top : item.line, item.embed.path);
      }
    }
  };
  walk(items, null, path);
  const numbered = shownNumbersFor(flat, settings);
  const at = new Map(flat.map((h, i) => [h, i]));
  const own = [];
  const byLine = /* @__PURE__ */ new Map();
  const tops = /* @__PURE__ */ new Map();
  for (const item of items) {
    if ("embed" in item && typeof item.embed !== "string")
      tops.set(item.line, item.embed.label);
  }
  for (const n of numbered) {
    const who = owner[(_b = at.get(n.heading)) != null ? _b : 0];
    if (!who) {
      own.push(n);
      continue;
    }
    let entry = byLine.get(who.top);
    if (!entry) {
      entry = { line: who.top, label: (_c = tops.get(who.top)) != null ? _c : "", numbers: [] };
      byLine.set(who.top, entry);
    }
    entry.numbers.push(n);
  }
  const order = numbered.map((n) => {
    var _a2;
    return { ...n, path: paths[(_a2 = at.get(n.heading)) != null ? _a2 : 0] };
  });
  return { own, embeds: [...byLine.values()].sort((a, b) => a.line - b.line), order, warnings };
}
function liveEntriesThrough(through, path, settings, options) {
  const first = settings.firstLevel !== "auto" ? settings.firstLevel : through.order.reduce((m, o) => Math.min(m, o.heading.level), settings.maxLevel);
  const deepest = options.depth === null ? settings.maxLevel : Math.min(settings.maxLevel, first + options.depth - 1);
  return through.order.filter((o) => o.heading.level >= first && o.heading.level <= deepest).map((o) => ({
    depth: o.heading.level - first,
    heading: o.heading.text,
    label: ((options.numbers ? o.number : "") + o.heading.text.replace(/\s+\^[\w-]+$/, "")).trim(),
    ...o.path !== path ? { path: o.path } : {}
  }));
}

// src/rules.ts
function normalizeFolder(path) {
  return path.trim().split("/").filter((part) => part !== "").join("/");
}
function contains(folder, path) {
  return folder === "" || path.startsWith(`${folder}/`);
}
function ruleFor(path, rules) {
  let best = null;
  let bestDepth = -1;
  for (const rule of rules) {
    const folder = normalizeFolder(rule.folder);
    if (!contains(folder, path))
      continue;
    const depth = folder === "" ? 0 : folder.split("/").length;
    if (depth > bestDepth) {
      best = rule;
      bestDepth = depth;
    }
  }
  return best;
}
function resolveSettings(base, rule, note) {
  let settings = base;
  let ruleOff = false;
  const own = rule && rule.value.trim() !== "" ? parseNumberingValue(rule.value) : null;
  if (own) {
    if (own.off)
      ruleOff = true;
    else
      settings = mergeNoteSettings(settings, own.settings);
  }
  if (note) {
    if (note.off)
      return null;
    return mergeNoteSettings(settings, note.settings);
  }
  return ruleOff ? null : settings;
}
function ruleTemplates(rules, known = []) {
  let next = [...known];
  for (const rule of rules) {
    if (rule.value.trim() === "")
      continue;
    const parsed = parseNumberingValue(rule.value);
    if (!parsed.off)
      next = rememberTemplates(next, parsed.settings.topTemplate, parsed.settings.otherTemplate);
  }
  return next;
}
function renameRules(rules, oldPath, newPath) {
  const from = normalizeFolder(oldPath);
  const to = normalizeFolder(newPath);
  return rules.map((rule) => {
    const folder = normalizeFolder(rule.folder);
    if (from === "" || folder !== from && !folder.startsWith(`${from}/`))
      return rule;
    return { ...rule, folder: to + folder.slice(from.length) };
  });
}

// src/guard.ts
function decideNote(input) {
  const { path, text } = input;
  const claim = input.claim({ path, text });
  if (claim)
    return { kind: "claimed", owner: claim.owner };
  const profile = profileValue(text);
  if (profile !== null && profile !== "off")
    return { kind: "profile", profile };
  const rule = ruleFor(path, input.rules);
  const own = input.readFrontMatter ? noteSettings(text) : null;
  const settings = resolveSettings(input.base, rule, own);
  if (settings)
    return { kind: "number", settings };
  return {
    kind: "off",
    reason: rule !== null && own === null ? "folder" : "note",
    folder: rule ? normalizeFolder(rule.folder) : ""
  };
}

// src/live.ts
var LIVE_CONTENTS_LANGUAGE = "section-contents";
function parseLiveOptions(source) {
  const options = { depth: null, numbers: true };
  for (const raw of source.split("\n")) {
    const match = /^\s*([a-z-]+)\s*:\s*(.*?)\s*$/i.exec(raw);
    if (!match)
      continue;
    const name = match[1].toLowerCase();
    const value = match[2].toLowerCase();
    if (name === "depth") {
      const n = Number(value);
      if (Number.isInteger(n) && n >= 1 && n <= 6)
        options.depth = n;
    } else if (name === "numbers") {
      if (value === "off" || value === "false" || value === "no")
        options.numbers = false;
    }
  }
  return options;
}
function liveContentsEntries(text, settings, options, showNumbers) {
  const headings = parseHeadings(text);
  const first = firstLevelOf(headings, settings);
  const shown = /* @__PURE__ */ new Map();
  if (showNumbers && options.numbers) {
    for (const { heading, number } of shownNumbers(text, settings))
      shown.set(heading.line, number);
  }
  const deepest = options.depth === null ? settings.maxLevel : Math.min(settings.maxLevel, first + options.depth - 1);
  return headings.filter(
    (h) => h.level >= first && h.level <= deepest && h.text.trim() !== "" && !isSkipped(h.text, settings.skipAnchor)
  ).map((h) => {
    var _a;
    return {
      depth: h.level - first,
      heading: h.text,
      // A block id at the end of a heading is not part of how it reads.
      label: (((_a = shown.get(h.line)) != null ? _a : "") + h.text.replace(/\s+\^[\w-]+$/, "")).trim()
    };
  });
}
function headingLink(heading) {
  return "#" + linkText(heading);
}
function newLiveBlock() {
  return "```" + LIVE_CONTENTS_LANGUAGE + "\n```\n";
}

// src/locales/de.ts
var de = {
  // Commands
  "command.toggleShownNumbers": "\xDCberschriftennummern ein- oder ausblenden (ohne Notizen zu \xE4ndern)",
  "command.insertLiveContents": "Live-Inhaltsverzeichnis einf\xFCgen",
  "command.copyWithNumbers": "Diese Notiz mit \xDCberschriftennummern kopieren",
  "command.numberHeadings": "\xDCberschriften in dieser Notiz nummerieren",
  "command.removeNumbers": "\xDCberschriftennummern in dieser Notiz entfernen",
  "command.tableOfContents": "Inhaltsverzeichnis einf\xFCgen oder aktualisieren",
  "command.saveToProperties": "Nummerierungseinstellungen in den Eigenschaften dieser Notiz speichern",
  // Notices
  "notice.showingNumbers": "\xDCberschriftennummern werden angezeigt. Deine Notizen bleiben unver\xE4ndert.",
  "notice.hidingNumbers": "\xDCberschriftennummern werden nicht mehr angezeigt.",
  "notice.copied": "Die Notiz wurde mit nummerierten \xDCberschriften kopiert. Die Notiz selbst bleibt unver\xE4ndert.",
  "setting.proHints.name": "Pro-Tipps anzeigen",
  "setting.proHints.desc": "Hin und wieder eine Zeile zu Section Numbering Pro (kostenpflichtig) genau dort, wo sie hilft, h\xF6chstens einmal alle 14 Tage pro Stelle. Fester Text: kein Netzwerk, kein Tracking.",
  "proHint.export": "Soll das nach Word oder LaTeX? Section Numbering Pro exportiert nummerierte Word-, Pandoc- und LaTeX-Dateien und h\xE4lt Querverweise \xFCber mehrere Notizen hinweg richtig.",
  "proHint.more": "Mehr erfahren",
  "proHint.off": "Nicht mehr anzeigen",
  "notice.clipboardFailed": "In die Zwischenablage konnte nicht geschrieben werden.",
  "notice.contentsUpdated": "Inhaltsverzeichnis aktualisiert.",
  "notice.contentsUpToDate": "Das Inhaltsverzeichnis ist auf dem neuesten Stand.",
  "notice.contentsInserted": "Inhaltsverzeichnis eingef\xFCgt. Beim Nummerieren der \xDCberschriften bleibt es aktuell.",
  "notice.propertiesSaved": "Nummerierungseinstellungen in den Eigenschaften dieser Notiz gespeichert.",
  "notice.propertiesSavedNotFollowed": "Nummerierungseinstellungen in den Eigenschaften dieser Notiz gespeichert. Sie gelten nur, solange \u201EFollow Number Headings properties\u201C eingeschaltet ist.",
  "notice.propertiesFailed": "Die Eigenschaften dieser Notiz konnten nicht geschrieben werden. Pr\xFCfe, ob sie g\xFCltiges YAML sind.",
  "notice.noteOff": "Diese Notiz hat \u201Enumber headings: off\u201C in ihren Eigenschaften, daher wurden ihre \xDCberschriften nicht angetastet.",
  "notice.claimed": "{owner} numbers this note, so its headings were left alone.",
  "notice.embedRepeated": '"{note}" is embedded more than once in this note, so its headings are not numbered.',
  "notice.embedCycle": "An embed in this note leads back to a note already being read, so it was left out of the numbering.",
  "notice.unknownProfile": 'This note has "numbering profile: {profile}" in its properties and no active plugin handles it, so its headings were left alone.',
  "notice.nothingToChangeContentsUpdated": "Keine \xDCberschrift musste ge\xE4ndert werden. Inhaltsverzeichnis aktualisiert.",
  "notice.nothingToChange": "Keine \xDCberschrift musste ge\xE4ndert werden.",
  "notice.numbered.one": "1 \xDCberschrift nummeriert.",
  "notice.numbered.other": "{count} \xDCberschriften nummeriert.",
  "notice.removed.one": "Nummer von 1 \xDCberschrift entfernt.",
  "notice.removed.other": "Nummern von {count} \xDCberschriften entfernt.",
  "notice.linksUpdated.one": "1 Link in 1 weiteren Notiz aktualisiert.",
  "notice.linksUpdated.manyInOne": "{links} Links in 1 weiteren Notiz aktualisiert.",
  "notice.linksUpdated.manyInMany": "{links} Links in {notes} weiteren Notizen aktualisiert.",
  // The live table of contents
  "contents.empty": "Noch keine \xDCberschriften zum Auflisten.",
  // Dropdown options
  "option.automatic": "Automatisch",
  "option.level": "\xDCberschrift {level}",
  "option.chineseNumerals": "\u4E00, \u4E8C, \u4E09 (Chinesisch)",
  "option.headingExample": "\xDCberschrift",
  // Settings
  "setting.showNumbers.name": "Nummern anzeigen, ohne Notizen zu \xE4ndern",
  "setting.showNumbers.desc": "Zeichnet die Nummern vor die \xDCberschriften, im Editor und in der Leseansicht, ohne sie in die Notiz zu schreiben. Links funktionieren weiter, ohne dass etwas umgeschrieben werden muss. Eine Notiz, deren \xDCberschriften schon geschriebene Nummern haben oder deren Eigenschaften \u201Enumber headings: off\u201C sagen, bleibt unver\xE4ndert.",
  "setting.followEmbeds.name": "Durch eingebettete Notizen nummerieren",
  "setting.followEmbeds.desc": "Setzt die angezeigten Nummern durch Notizen fort, die mit ![[Notiz]] oder ![[Notiz#Abschnitt]] eingebettet sind, in der Leseansicht und im Live-Inhaltsverzeichnis. Nur Anzeige: keine Notiz wird ge\xE4ndert. Eine mehrfach eingebettete Notiz wird nicht nummeriert. Setzt voraus, dass Nummern ohne \xC4nderung der Notizen angezeigt werden.",
  "setting.showInOutline.name": "Nummern in der Gliederung anzeigen",
  "setting.showInOutline.desc": "Wenn Nummern angezeigt werden, ohne Notizen zu \xE4ndern, zeigt dies sie auch vor den \xDCberschriften in der Seitenleiste \u201EGliederung\u201C. Ohne Wirkung bei Notizen, deren Nummern im Text stehen; die zeigt die Gliederung ohnehin an.",
  "setting.autoNumber.name": "Nummern beim Schreiben aktuell halten",
  "setting.autoNumber.desc": "Wenn du beim Tippen inneh\xE4ltst, wird eine Notiz, die bereits geschriebene Nummern hat, samt Inhaltsverzeichnis neu nummeriert, in einem Schritt, den ein einziges R\xFCckg\xE4ngig zur\xFCcknimmt. Links in anderen Notizen folgen, wenn du die Notiz verl\xE4sst. Eine Notiz, deren Eigenschaft number headings auto enth\xE4lt, wird auch dann aktuell gehalten, wenn dies aus ist.",
  "setting.firstLevel.name": "Erste nummerierte Ebene",
  "setting.firstLevel.desc": "Die \xDCberschriftenebene, die eine einzelne Nummer erh\xE4lt. \u201EAutomatisch\u201C nimmt die h\xF6chste \xDCberschriftenebene jeder Notiz. H\xF6here \xDCberschriften bleiben unnummeriert und beginnen die Z\xE4hlung neu.",
  "setting.maxLevel.name": "Letzte nummerierte Ebene",
  "setting.maxLevel.desc": "Tiefere \xDCberschriften bleiben, wie sie sind.",
  "setting.topStyle.name": "Nummern der obersten Ebene",
  "setting.topStyle.desc": "Wie die erste Nummer geschrieben wird.",
  "setting.otherStyle.name": "Nummern der unteren Ebenen",
  "setting.otherStyle.desc": "Wie jede Nummer nach der ersten geschrieben wird.",
  "setting.separator.name": "Trennzeichen",
  "setting.separator.desc": "Was auf die Nummer folgt. Ohne Trennzeichen gilt eine \xDCberschrift, die schon mit einer Zahl beginnt, etwa \u201E2024 in review\u201C, als nummeriert und verliert sie.",
  "setting.skipAnchor.name": "\xDCberspringen-Anker",
  "setting.skipAnchor.desc": "Eine \xDCberschrift, deren Zeile mit dieser Block-ID endet, etwa \u201E## Preface ^skipped\u201C, wird nicht nummeriert und verbraucht keine Nummer. Sie bleibt aus dem Inhaltsverzeichnis heraus. Leer lassen, um das \xDCberspringen auszuschalten.",
  "setting.topTemplate.name": "Vorlage der obersten Ebene",
  "setting.topTemplate.desc": "Text um die Nummer der \xDCberschriften der obersten Ebene, mit {n} f\xFCr die Nummer: \u201EChapter {n}.\u201C ergibt \u201EChapter 1. Intro\u201C. Text nach {n} ersetzt das Trennzeichen; ohne ihn (\u201EChapter {n}\u201C) folgt das Trennzeichen weiterhin. Erneutes Nummerieren ersetzt Text, der von einer fr\xFCheren Vorlage geschrieben wurde.",
  "setting.otherTemplate.name": "Vorlage der unteren Ebenen",
  "setting.otherTemplate.desc": "Dasselbe f\xFCr jede \xDCberschrift unterhalb der obersten Ebene, wobei {n} die ganze Nummer ist, etwa \u201ESection {n}\u201C f\xFCr \u201ESection 1.2\u201C.",
  "setting.readFrontMatter.name": "Follow Number Headings properties",
  "setting.readFrontMatter.desc": "Eine Notiz, deren Eigenschaften einen Eintrag \u201Enumber headings\u201C haben, wie ihn die Erweiterung Number Headings schreibt, wird so nummeriert, wie dieser Eintrag sagt; \u201Enumber headings: off\u201C l\xE4sst die Notiz in Ruhe.",
  "setting.updateLinks.name": "Links in anderen Notizen aktualisieren",
  "setting.updateLinks.desc": "Wenn eine \xDCberschrift neu nummeriert wird, schreibt dies die Links darauf im Rest des Vaults um, damit sie weiter funktionieren. Links innerhalb der Notiz selbst werden immer aktualisiert.",
  "command.addFolderRule": "Nummerierungsregel f\xFCr den Ordner dieser Notiz hinzuf\xFCgen",
  "notice.folderOff": "Die Ordnerregel f\xFCr {folder} schaltet die Nummerierung aus, daher wurden die \xDCberschriften dieser Notiz nicht angetastet.",
  "setting.folderRules.name": "Ordnerregeln",
  "setting.folderRules.desc": "Gib einem Ordner eine eigene Nummerierung. Eine Regel wird wie die Eigenschaft \u201Enumber headings\u201C einer Notiz geschrieben (A.1, _.1.1, off, ...). Der tiefste Ordner gewinnt, und die Eigenschaft der Notiz schl\xE4gt jede Regel.",
  "setting.folderRules.button": "Regeln bearbeiten",
  "folderRules.title": "Ordnerregeln",
  "folderRules.empty": "Noch keine Ordnerregeln.",
  "folderRules.add": "Regel hinzuf\xFCgen",
  "folderRules.choose": "Ordner w\xE4hlen",
  "folderRules.valuePlaceholder": "Nummerierung, z. B. A.1 oder off",
  "folderRules.show.inherit": "Nummern am Bildschirm: wie eingestellt",
  "folderRules.show.on": "Nummern am Bildschirm: an",
  "folderRules.show.off": "Nummern am Bildschirm: aus",
  "folderRules.missing": "Ordner nicht gefunden",
  "folderRules.delete": "Regel l\xF6schen",
  "folderRules.up": "Nach oben",
  "folderRules.down": "Nach unten",
  "command.numberFolder": "\xDCberschriften in einem Ordner nummerieren\u2026",
  "command.removeFolder": "\xDCberschriftennummern in einem Ordner entfernen\u2026",
  "batch.titleNumber": "\xDCberschriften in {folder} nummerieren",
  "batch.titleRemove": "\xDCberschriftennummern in {folder} entfernen",
  "batch.summary": "{notes} Notizen w\xFCrden ge\xE4ndert ({headings} \xDCberschriften insgesamt).",
  "batch.none": "Keine Notiz in diesem Ordner muss ge\xE4ndert werden.",
  "batch.skipped": "{count} Notizen bleiben unber\xFChrt: Die Nummerierung ist f\xFCr sie aus, oder ein anderes Plugin nummeriert sie.",
  "batch.warning": "Das \xE4ndert die Dateien auf der Festplatte, und ein einzelnes R\xFCckg\xE4ngig macht es nicht r\xFCckg\xE4ngig. Sichere bei Zweifeln vorher.",
  "batch.apply": "Anwenden",
  "batch.cancel": "Abbrechen",
  "batch.done": "{headings} \xDCberschriften in {notes} Notizen ge\xE4ndert."
};
var de_default = de;

// src/locales/en.ts
var en = {
  // Commands
  "command.toggleShownNumbers": "Show or hide heading numbers (without changing notes)",
  "command.insertLiveContents": "Insert live table of contents",
  "command.copyWithNumbers": "Copy this note with heading numbers",
  "command.numberHeadings": "Number headings in this note",
  "command.removeNumbers": "Remove heading numbers in this note",
  "command.tableOfContents": "Insert or update table of contents",
  "command.saveToProperties": "Save numbering settings to this note's properties",
  // Notices
  "notice.showingNumbers": "Showing heading numbers. Your notes are not changed.",
  "notice.hidingNumbers": "Heading numbers are no longer shown.",
  "notice.copied": "Copied the note with its headings numbered. The note itself is unchanged.",
  "setting.proHints.name": "Show Pro tips",
  "setting.proHints.desc": "Now and then, one line about Section Numbering Pro (paid) right where it would help, at most once every 14 days per place. Fixed text: no network, no tracking.",
  "proHint.export": "Sending this to Word or LaTeX? Section Numbering Pro exports numbered Word, Pandoc and LaTeX files and keeps cross-references right across several notes.",
  "proHint.more": "Learn more",
  "proHint.off": "Don't show again",
  "notice.clipboardFailed": "Could not write to the clipboard.",
  "notice.contentsUpdated": "Updated the table of contents.",
  "notice.contentsUpToDate": "The table of contents is up to date.",
  "notice.contentsInserted": "Inserted a table of contents. Numbering the headings keeps it up to date.",
  "notice.propertiesSaved": "Saved the numbering settings to this note's properties.",
  "notice.propertiesSavedNotFollowed": `Saved the numbering settings to this note's properties. They only apply while "Follow Number Headings properties" is on.`,
  "notice.propertiesFailed": "Could not write this note's properties. Check that they are valid YAML.",
  "notice.noteOff": 'This note has "number headings: off" in its properties, so its headings were left alone.',
  "notice.claimed": "{owner} numbers this note, so its headings were left alone.",
  "notice.embedRepeated": '"{note}" is embedded more than once in this note, so its headings are not numbered.',
  "notice.embedCycle": "An embed in this note leads back to a note already being read, so it was left out of the numbering.",
  "notice.unknownProfile": 'This note has "numbering profile: {profile}" in its properties and no active plugin handles it, so its headings were left alone.',
  "notice.nothingToChangeContentsUpdated": "No heading needed changing. Updated the table of contents.",
  "notice.nothingToChange": "No heading needed changing.",
  "notice.numbered.one": "Numbered 1 heading.",
  "notice.numbered.other": "Numbered {count} headings.",
  "notice.removed.one": "Removed numbers from 1 heading.",
  "notice.removed.other": "Removed numbers from {count} headings.",
  "notice.linksUpdated.one": "Updated 1 link in 1 other note.",
  "notice.linksUpdated.manyInOne": "Updated {links} links in 1 other note.",
  "notice.linksUpdated.manyInMany": "Updated {links} links in {notes} other notes.",
  // The live table of contents
  "contents.empty": "No headings to list yet.",
  // Dropdown options
  "option.automatic": "Automatic",
  "option.level": "Heading {level}",
  "option.chineseNumerals": "\u4E00, \u4E8C, \u4E09 (Chinese)",
  "option.headingExample": "Heading",
  // Settings
  "setting.showNumbers.name": "Show numbers without changing notes",
  "setting.showNumbers.desc": 'Draw the numbers in front of headings, in the editor and in reading view, without writing them into the note. Links keep working with nothing to rewrite. A note whose headings already have written numbers, or whose properties say "number headings: off", is left as it is.',
  "setting.followEmbeds.name": "Number through embedded notes",
  "setting.followEmbeds.desc": "Carry the shown numbers through notes embedded with ![[note]] or ![[note#Section]], in reading view and in the live table of contents. Display only: no note is changed. A note embedded more than once is not numbered. Needs the numbers to be shown without changing notes.",
  "setting.showInOutline.name": "Show numbers in the Outline",
  "setting.showInOutline.desc": "When numbers are shown without changing notes, also show them in front of the headings in the Outline sidebar. Has no effect on notes whose numbers are written into the text, which the Outline already shows.",
  "setting.autoNumber.name": "Keep numbers up to date as you write",
  "setting.autoNumber.desc": "When typing pauses, a note that already has written numbers is renumbered, with its table of contents, in one step that a single undo takes back. Links in other notes follow when you leave the note. A note whose number headings property includes auto is kept up to date even when this is off.",
  "setting.firstLevel.name": "First numbered level",
  "setting.firstLevel.desc": "The heading level that gets a single number. Automatic uses the shallowest heading in each note. Shallower headings stay unnumbered and restart the count.",
  "setting.maxLevel.name": "Last numbered level",
  "setting.maxLevel.desc": "Deeper headings are left as they are.",
  "setting.topStyle.name": "Top-level numbers",
  "setting.topStyle.desc": "How the first number is written.",
  "setting.otherStyle.name": "Lower-level numbers",
  "setting.otherStyle.desc": "How every number after the first is written.",
  "setting.separator.name": "Separator",
  "setting.separator.desc": 'What follows the number. With no separator, a heading that already starts with a number, such as "2024 in review", is taken to be numbered and loses it.',
  "setting.skipAnchor.name": "Skip anchor",
  "setting.skipAnchor.desc": 'A heading whose line ends with this block id, such as "## Preface ^skipped", is not numbered and takes no number. It stays out of the table of contents. Leave empty to turn skipping off.',
  "setting.topTemplate.name": "Top-level template",
  "setting.topTemplate.desc": 'Text around the number of top-level headings, with {n} for the number: "Chapter {n}." gives "Chapter 1. Intro". Text after {n} replaces the separator; with none ("Chapter {n}") the separator still follows. Numbering again replaces text written by an earlier template.',
  "setting.otherTemplate.name": "Lower-level template",
  "setting.otherTemplate.desc": 'The same for every heading below the top level, where {n} is the whole number, as in "Section {n}" for "Section 1.2".',
  "setting.readFrontMatter.name": "Follow Number Headings properties",
  "setting.readFrontMatter.desc": 'A note whose properties have a "number headings" entry, as the Number Headings plugin writes it, is numbered the way that entry says, and "number headings: off" leaves the note alone.',
  "setting.updateLinks.name": "Update links in other notes",
  "setting.updateLinks.desc": "When a heading is renumbered, rewrite links to it in the rest of the vault so they keep working. Links within the note itself are always updated.",
  "command.addFolderRule": "Add a numbering rule for this note's folder",
  "notice.folderOff": "The folder rule for {folder} turns numbering off, so this note's headings were left alone.",
  "setting.folderRules.name": "Folder rules",
  "setting.folderRules.desc": `Give a folder its own numbering. Write a rule like a note's "number headings" property, for example A.1 or off. The deepest folder wins, and a note's own property wins over any rule.`,
  "setting.folderRules.button": "Edit rules",
  "folderRules.title": "Folder rules",
  "folderRules.empty": "No folder rules yet.",
  "folderRules.add": "Add rule",
  "folderRules.choose": "Choose folder",
  "folderRules.valuePlaceholder": "Numbering, e.g. A.1 or off",
  "folderRules.show.inherit": "Numbers on screen: as set",
  "folderRules.show.on": "Numbers on screen: on",
  "folderRules.show.off": "Numbers on screen: off",
  "folderRules.missing": "Folder not found",
  "folderRules.delete": "Delete rule",
  "folderRules.up": "Move up",
  "folderRules.down": "Move down",
  "command.numberFolder": "Number headings in a folder\u2026",
  "command.removeFolder": "Remove heading numbers in a folder\u2026",
  "batch.titleNumber": "Number headings in {folder}",
  "batch.titleRemove": "Remove heading numbers in {folder}",
  "batch.summary": "{notes} notes would change ({headings} headings in total).",
  "batch.none": "No note in this folder needs changing.",
  "batch.skipped": "{count} notes are left alone: numbering is off for them, or another plugin numbers them.",
  "batch.warning": "This changes the files on disk, and one undo cannot take it back. Back up first if unsure.",
  "batch.apply": "Apply",
  "batch.cancel": "Cancel",
  "batch.done": "Changed {headings} headings in {notes} notes."
};
var en_default = en;

// src/locales/es.ts
var es = {
  // Commands
  "command.toggleShownNumbers": "Mostrar u ocultar la numeraci\xF3n de los encabezados (sin modificar las notas)",
  "command.insertLiveContents": "Insertar tabla de contenidos en vivo",
  "command.copyWithNumbers": "Copiar esta nota con la numeraci\xF3n de los encabezados",
  "command.numberHeadings": "Numerar los encabezados de esta nota",
  "command.removeNumbers": "Quitar la numeraci\xF3n de los encabezados de esta nota",
  "command.tableOfContents": "Insertar o actualizar la tabla de contenidos",
  "command.saveToProperties": "Guardar los ajustes de numeraci\xF3n en las propiedades de esta nota",
  // Notices
  "notice.showingNumbers": "Se muestra la numeraci\xF3n de los encabezados. Tus notas no cambian.",
  "notice.hidingNumbers": "Ya no se muestra la numeraci\xF3n de los encabezados.",
  "notice.copied": "Se copi\xF3 la nota con sus encabezados numerados. La nota en s\xED no cambia.",
  "setting.proHints.name": "Mostrar consejos Pro",
  "setting.proHints.desc": "De vez en cuando, una l\xEDnea sobre Section Numbering Pro (de pago) justo donde ayudar\xEDa, como m\xE1ximo una vez cada 14 d\xEDas por lugar. Texto fijo: sin red y sin seguimiento.",
  "proHint.export": "\xBFLo vas a enviar a Word o LaTeX? Section Numbering Pro exporta archivos numerados de Word, Pandoc y LaTeX y mantiene correctas las referencias cruzadas entre varias notas.",
  "proHint.more": "M\xE1s informaci\xF3n",
  "proHint.off": "No mostrar m\xE1s",
  "notice.clipboardFailed": "No se pudo escribir en el portapapeles.",
  "notice.contentsUpdated": "Se actualiz\xF3 la tabla de contenidos.",
  "notice.contentsUpToDate": "La tabla de contenidos est\xE1 al d\xEDa.",
  "notice.contentsInserted": "Se insert\xF3 una tabla de contenidos. Al numerar los encabezados se mantiene al d\xEDa.",
  "notice.propertiesSaved": "Se guardaron los ajustes de numeraci\xF3n en las propiedades de esta nota.",
  "notice.propertiesSavedNotFollowed": 'Se guardaron los ajustes de numeraci\xF3n en las propiedades de esta nota. Solo se aplican mientras "Follow Number Headings properties" est\xE9 activado.',
  "notice.propertiesFailed": "No se pudieron escribir las propiedades de esta nota. Comprueba que sean YAML v\xE1lido.",
  "notice.noteOff": 'Esta nota tiene "number headings: off" en sus propiedades, as\xED que sus encabezados se dejaron como estaban.',
  "notice.claimed": "{owner} numbers this note, so its headings were left alone.",
  "notice.embedRepeated": '"{note}" is embedded more than once in this note, so its headings are not numbered.',
  "notice.embedCycle": "An embed in this note leads back to a note already being read, so it was left out of the numbering.",
  "notice.unknownProfile": 'This note has "numbering profile: {profile}" in its properties and no active plugin handles it, so its headings were left alone.',
  "notice.nothingToChangeContentsUpdated": "Ning\xFAn encabezado necesitaba cambios. Se actualiz\xF3 la tabla de contenidos.",
  "notice.nothingToChange": "Ning\xFAn encabezado necesitaba cambios.",
  "notice.numbered.one": "Se numer\xF3 1 encabezado.",
  "notice.numbered.other": "Se numeraron {count} encabezados.",
  "notice.removed.one": "Se quit\xF3 la numeraci\xF3n de 1 encabezado.",
  "notice.removed.other": "Se quit\xF3 la numeraci\xF3n de {count} encabezados.",
  "notice.linksUpdated.one": "Se actualiz\xF3 1 enlace en 1 nota m\xE1s.",
  "notice.linksUpdated.manyInOne": "Se actualizaron {links} enlaces en 1 nota m\xE1s.",
  "notice.linksUpdated.manyInMany": "Se actualizaron {links} enlaces en {notes} notas m\xE1s.",
  // The live table of contents
  "contents.empty": "A\xFAn no hay encabezados que listar.",
  // Dropdown options
  "option.automatic": "Autom\xE1tico",
  "option.level": "Encabezado {level}",
  "option.chineseNumerals": "\u4E00, \u4E8C, \u4E09 (chino)",
  "option.headingExample": "Encabezado",
  // Settings
  "setting.showNumbers.name": "Mostrar la numeraci\xF3n sin modificar las notas",
  "setting.showNumbers.desc": 'Dibuja los n\xFAmeros delante de los encabezados, en el editor y en la vista de lectura, sin escribirlos en la nota. Los enlaces siguen funcionando sin nada que reescribir. Una nota cuyos encabezados ya tienen n\xFAmeros escritos, o cuyas propiedades dicen "number headings: off", se deja como est\xE1.',
  "setting.followEmbeds.name": "Numerar a trav\xE9s de notas incrustadas",
  "setting.followEmbeds.desc": "Contin\xFAa los n\xFAmeros mostrados a trav\xE9s de las notas incrustadas con ![[nota]] o ![[nota#Secci\xF3n]], en la vista de lectura y en el \xEDndice en l\xEDnea. Solo se ve: no se cambia ninguna nota. Una nota incrustada m\xE1s de una vez no se numera. Requiere mostrar los n\xFAmeros sin modificar las notas.",
  "setting.showInOutline.name": "Mostrar la numeraci\xF3n en el Esquema",
  "setting.showInOutline.desc": "Cuando se muestran los n\xFAmeros sin modificar las notas, los muestra tambi\xE9n delante de los encabezados en la barra lateral del Esquema. No tiene efecto en las notas cuyos n\xFAmeros est\xE1n escritos en el texto, que el Esquema ya muestra.",
  "setting.autoNumber.name": "Mantener los n\xFAmeros al d\xEDa mientras escribes",
  "setting.autoNumber.desc": "Cuando dejas de escribir un momento, una nota que ya tiene n\xFAmeros escritos se renumera, con su \xEDndice, en un solo paso que un deshacer revierte. Los enlaces de otras notas se actualizan al salir de la nota. Una nota cuya propiedad number headings incluye auto se mantiene al d\xEDa aunque esto est\xE9 desactivado.",
  "setting.firstLevel.name": "Primer nivel numerado",
  "setting.firstLevel.desc": "El nivel de encabezado que recibe un solo n\xFAmero. Autom\xE1tico usa el encabezado de nivel m\xE1s alto de cada nota. Los encabezados de nivel superior quedan sin numerar y reinician la cuenta.",
  "setting.maxLevel.name": "\xDAltimo nivel numerado",
  "setting.maxLevel.desc": "Los encabezados m\xE1s profundos se dejan como est\xE1n.",
  "setting.topStyle.name": "N\xFAmeros del nivel superior",
  "setting.topStyle.desc": "C\xF3mo se escribe el primer n\xFAmero.",
  "setting.otherStyle.name": "N\xFAmeros de los niveles inferiores",
  "setting.otherStyle.desc": "C\xF3mo se escribe cada n\xFAmero despu\xE9s del primero.",
  "setting.separator.name": "Separador",
  "setting.separator.desc": 'Lo que sigue al n\xFAmero. Sin separador, un encabezado que ya empieza por un n\xFAmero, como "2024 in review", se toma por numerado y lo pierde.',
  "setting.skipAnchor.name": "Ancla para omitir",
  "setting.skipAnchor.desc": 'Un encabezado cuya l\xEDnea termina con este id de bloque, como "## Preface ^skipped", no se numera ni ocupa n\xFAmero. No aparece en la tabla de contenidos. D\xE9jalo vac\xEDo para desactivar la omisi\xF3n.',
  "setting.topTemplate.name": "Plantilla del nivel superior",
  "setting.topTemplate.desc": 'Texto alrededor del n\xFAmero de los encabezados de nivel superior, con {n} para el n\xFAmero: "Chapter {n}." da "Chapter 1. Intro". El texto despu\xE9s de {n} sustituye al separador; si no hay ninguno ("Chapter {n}"), el separador sigue detr\xE1s. Volver a numerar reemplaza el texto escrito por una plantilla anterior.',
  "setting.otherTemplate.name": "Plantilla de los niveles inferiores",
  "setting.otherTemplate.desc": 'Lo mismo para cada encabezado por debajo del nivel superior, donde {n} es el n\xFAmero completo, como en "Section {n}" para "Section 1.2".',
  "setting.readFrontMatter.name": "Follow Number Headings properties",
  "setting.readFrontMatter.desc": 'Una nota cuyas propiedades tienen una entrada "number headings", tal como la escribe el complemento Number Headings, se numera como dice esa entrada, y "number headings: off" deja la nota en paz.',
  "setting.updateLinks.name": "Actualizar los enlaces de otras notas",
  "setting.updateLinks.desc": "Cuando un encabezado cambia de n\xFAmero, reescribe los enlaces que apuntan a \xE9l en el resto de la b\xF3veda para que sigan funcionando. Los enlaces dentro de la propia nota siempre se actualizan.",
  "command.addFolderRule": "A\xF1adir una regla de numeraci\xF3n para la carpeta de esta nota",
  "notice.folderOff": "La regla de la carpeta {folder} desactiva la numeraci\xF3n, as\xED que los encabezados de esta nota se dejaron como estaban.",
  "setting.folderRules.name": "Reglas por carpeta",
  "setting.folderRules.desc": 'Da a una carpeta su propia numeraci\xF3n. Una regla se escribe como la propiedad "number headings" de una nota (A.1, _.1.1, off, ...). Gana la carpeta m\xE1s profunda, y la propiedad de la nota gana a cualquier regla.',
  "setting.folderRules.button": "Editar reglas",
  "folderRules.title": "Reglas por carpeta",
  "folderRules.empty": "A\xFAn no hay reglas por carpeta.",
  "folderRules.add": "A\xF1adir regla",
  "folderRules.choose": "Elegir carpeta",
  "folderRules.valuePlaceholder": "Numeraci\xF3n, p. ej. A.1 u off",
  "folderRules.show.inherit": "N\xFAmeros en pantalla: seg\xFAn el ajuste",
  "folderRules.show.on": "N\xFAmeros en pantalla: s\xED",
  "folderRules.show.off": "N\xFAmeros en pantalla: no",
  "folderRules.missing": "carpeta no encontrada",
  "folderRules.delete": "Borrar regla",
  "folderRules.up": "Subir",
  "folderRules.down": "Bajar",
  "command.numberFolder": "Numerar los encabezados de una carpeta\u2026",
  "command.removeFolder": "Quitar los n\xFAmeros de los encabezados de una carpeta\u2026",
  "batch.titleNumber": "Numerar encabezados en {folder}",
  "batch.titleRemove": "Quitar n\xFAmeros de encabezados en {folder}",
  "batch.summary": "Cambiar\xEDan {notes} notas ({headings} encabezados en total).",
  "batch.none": "Ninguna nota de esta carpeta necesita cambios.",
  "batch.skipped": "{count} notas se dejan como est\xE1n: la numeraci\xF3n est\xE1 desactivada para ellas, o las numera otro plugin.",
  "batch.warning": "Esto cambia los archivos en el disco y un solo deshacer no lo revierte. Haz una copia antes si tienes dudas.",
  "batch.apply": "Aplicar",
  "batch.cancel": "Cancelar",
  "batch.done": "Se cambiaron {headings} encabezados en {notes} notas."
};
var es_default = es;

// src/locales/fr.ts
var fr = {
  // Commands
  "command.toggleShownNumbers": "Afficher ou masquer la num\xE9rotation des titres (sans modifier les notes)",
  "command.insertLiveContents": "Ins\xE9rer une table des mati\xE8res dynamique",
  "command.copyWithNumbers": "Copier cette note avec la num\xE9rotation des titres",
  "command.numberHeadings": "Num\xE9roter les titres de cette note",
  "command.removeNumbers": "Supprimer la num\xE9rotation des titres de cette note",
  "command.tableOfContents": "Ins\xE9rer ou mettre \xE0 jour la table des mati\xE8res",
  "command.saveToProperties": "Enregistrer les r\xE9glages de num\xE9rotation dans les propri\xE9t\xE9s de cette note",
  // Notices
  "notice.showingNumbers": "Les num\xE9ros de titres sont affich\xE9s. Vos notes ne sont pas modifi\xE9es.",
  "notice.hidingNumbers": "Les num\xE9ros de titres ne sont plus affich\xE9s.",
  "notice.copied": "La note a \xE9t\xE9 copi\xE9e avec ses titres num\xE9rot\xE9s. La note elle-m\xEAme n\u2019est pas modifi\xE9e.",
  "setting.proHints.name": "Afficher les conseils Pro",
  "setting.proHints.desc": "De temps en temps, une ligne sur Section Numbering Pro (payant) l\xE0 o\xF9 elle peut aider, au plus une fois tous les 14 jours par endroit. Texte fixe : aucun r\xE9seau, aucun suivi.",
  "proHint.export": "Vous l'envoyez vers Word ou LaTeX ? Section Numbering Pro exporte des fichiers Word, Pandoc et LaTeX num\xE9rot\xE9s et garde les r\xE9f\xE9rences crois\xE9es justes entre plusieurs notes.",
  "proHint.more": "En savoir plus",
  "proHint.off": "Ne plus afficher",
  "notice.clipboardFailed": "Impossible d\u2019\xE9crire dans le presse-papiers.",
  "notice.contentsUpdated": "Table des mati\xE8res mise \xE0 jour.",
  "notice.contentsUpToDate": "La table des mati\xE8res est \xE0 jour.",
  "notice.contentsInserted": "Table des mati\xE8res ins\xE9r\xE9e. La num\xE9rotation des titres la maintient \xE0 jour.",
  "notice.propertiesSaved": "R\xE9glages de num\xE9rotation enregistr\xE9s dans les propri\xE9t\xE9s de cette note.",
  "notice.propertiesSavedNotFollowed": "R\xE9glages de num\xE9rotation enregistr\xE9s dans les propri\xE9t\xE9s de cette note. Ils ne s\u2019appliquent que lorsque \xAB Follow Number Headings properties \xBB est activ\xE9.",
  "notice.propertiesFailed": "Impossible d\u2019\xE9crire les propri\xE9t\xE9s de cette note. V\xE9rifiez qu\u2019elles sont en YAML valide.",
  "notice.noteOff": "Cette note a \xAB number headings: off \xBB dans ses propri\xE9t\xE9s ; ses titres n\u2019ont donc pas \xE9t\xE9 touch\xE9s.",
  "notice.claimed": "{owner} numbers this note, so its headings were left alone.",
  "notice.embedRepeated": '"{note}" is embedded more than once in this note, so its headings are not numbered.',
  "notice.embedCycle": "An embed in this note leads back to a note already being read, so it was left out of the numbering.",
  "notice.unknownProfile": 'This note has "numbering profile: {profile}" in its properties and no active plugin handles it, so its headings were left alone.',
  "notice.nothingToChangeContentsUpdated": "Aucun titre \xE0 modifier. Table des mati\xE8res mise \xE0 jour.",
  "notice.nothingToChange": "Aucun titre \xE0 modifier.",
  "notice.numbered.one": "1 titre num\xE9rot\xE9.",
  "notice.numbered.other": "{count} titres num\xE9rot\xE9s.",
  "notice.removed.one": "Num\xE9ro supprim\xE9 sur 1 titre.",
  "notice.removed.other": "Num\xE9ros supprim\xE9s sur {count} titres.",
  "notice.linksUpdated.one": "1 lien mis \xE0 jour dans 1 autre note.",
  "notice.linksUpdated.manyInOne": "{links} liens mis \xE0 jour dans 1 autre note.",
  "notice.linksUpdated.manyInMany": "{links} liens mis \xE0 jour dans {notes} autres notes.",
  // The live table of contents
  "contents.empty": "Aucun titre \xE0 lister pour l\u2019instant.",
  // Dropdown options
  "option.automatic": "Automatique",
  "option.level": "Titre {level}",
  "option.chineseNumerals": "\u4E00, \u4E8C, \u4E09 (chinois)",
  "option.headingExample": "Titre",
  // Settings
  "setting.showNumbers.name": "Afficher les num\xE9ros sans modifier les notes",
  "setting.showNumbers.desc": "Dessine les num\xE9ros devant les titres, dans l\u2019\xE9diteur et en mode lecture, sans les \xE9crire dans la note. Les liens continuent de fonctionner sans rien \xE0 r\xE9\xE9crire. Une note dont les titres ont d\xE9j\xE0 des num\xE9ros \xE9crits, ou dont les propri\xE9t\xE9s indiquent \xAB number headings: off \xBB, est laiss\xE9e telle quelle.",
  "setting.followEmbeds.name": "Num\xE9roter \xE0 travers les notes int\xE9gr\xE9es",
  "setting.followEmbeds.desc": "Poursuit les num\xE9ros affich\xE9s \xE0 travers les notes int\xE9gr\xE9es avec ![[note]] ou ![[note#Section]], en mode lecture et dans la table des mati\xE8res dynamique. Affichage seulement : aucune note n'est modifi\xE9e. Une note int\xE9gr\xE9e plusieurs fois n'est pas num\xE9rot\xE9e. N\xE9cessite l'affichage des num\xE9ros sans modifier les notes.",
  "setting.showInOutline.name": "Afficher les num\xE9ros dans le Plan",
  "setting.showInOutline.desc": "Lorsque les num\xE9ros sont affich\xE9s sans modifier les notes, les affiche aussi devant les titres dans la barre lat\xE9rale Plan. Sans effet sur les notes dont les num\xE9ros sont \xE9crits dans le texte, que le Plan affiche d\xE9j\xE0.",
  "setting.autoNumber.name": "Garder les num\xE9ros \xE0 jour pendant la saisie",
  "setting.autoNumber.desc": "Quand la saisie marque une pause, une note qui a d\xE9j\xE0 des num\xE9ros \xE9crits est renum\xE9rot\xE9e, avec sa table des mati\xE8res, en une seule \xE9tape qu\u2019une seule annulation d\xE9fait. Les liens des autres notes suivent quand vous quittez la note. Une note dont la propri\xE9t\xE9 number headings contient auto est tenue \xE0 jour m\xEAme si ce r\xE9glage est d\xE9sactiv\xE9.",
  "setting.firstLevel.name": "Premier niveau num\xE9rot\xE9",
  "setting.firstLevel.desc": "Le niveau de titre qui re\xE7oit un seul num\xE9ro. \xAB Automatique \xBB prend le titre de niveau le plus haut de chaque note. Les titres de niveau sup\xE9rieur restent non num\xE9rot\xE9s et relancent le d\xE9compte.",
  "setting.maxLevel.name": "Dernier niveau num\xE9rot\xE9",
  "setting.maxLevel.desc": "Les titres plus profonds sont laiss\xE9s tels quels.",
  "setting.topStyle.name": "Num\xE9ros du niveau sup\xE9rieur",
  "setting.topStyle.desc": "Comment le premier num\xE9ro est \xE9crit.",
  "setting.otherStyle.name": "Num\xE9ros des niveaux inf\xE9rieurs",
  "setting.otherStyle.desc": "Comment chaque num\xE9ro apr\xE8s le premier est \xE9crit.",
  "setting.separator.name": "S\xE9parateur",
  "setting.separator.desc": "Ce qui suit le num\xE9ro. Sans s\xE9parateur, un titre qui commence d\xE9j\xE0 par un nombre, comme \xAB 2024 in review \xBB, est consid\xE9r\xE9 comme num\xE9rot\xE9 et le perd.",
  "setting.skipAnchor.name": "Ancre d\u2019exclusion",
  "setting.skipAnchor.desc": "Un titre dont la ligne se termine par cet identifiant de bloc, comme \xAB ## Preface ^skipped \xBB, n\u2019est pas num\xE9rot\xE9 et ne prend aucun num\xE9ro. Il reste hors de la table des mati\xE8res. Laissez vide pour d\xE9sactiver l\u2019exclusion.",
  "setting.topTemplate.name": "Mod\xE8le du niveau sup\xE9rieur",
  "setting.topTemplate.desc": "Texte autour du num\xE9ro des titres de niveau sup\xE9rieur, avec {n} pour le num\xE9ro : \xAB Chapter {n}. \xBB donne \xAB Chapter 1. Intro \xBB. Le texte apr\xE8s {n} remplace le s\xE9parateur ; sans texte (\xAB Chapter {n} \xBB), le s\xE9parateur suit toujours. Num\xE9roter de nouveau remplace le texte \xE9crit par un mod\xE8le pr\xE9c\xE9dent.",
  "setting.otherTemplate.name": "Mod\xE8le des niveaux inf\xE9rieurs",
  "setting.otherTemplate.desc": "La m\xEAme chose pour chaque titre sous le niveau sup\xE9rieur, o\xF9 {n} est le num\xE9ro complet, comme \xAB Section {n} \xBB pour \xAB Section 1.2 \xBB.",
  "setting.readFrontMatter.name": "Follow Number Headings properties",
  "setting.readFrontMatter.desc": "Une note dont les propri\xE9t\xE9s ont une entr\xE9e \xAB number headings \xBB, telle que l\u2019\xE9crit le module Number Headings, est num\xE9rot\xE9e comme l\u2019indique cette entr\xE9e, et \xAB number headings: off \xBB laisse la note tranquille.",
  "setting.updateLinks.name": "Mettre \xE0 jour les liens dans les autres notes",
  "setting.updateLinks.desc": "Lorsqu\u2019un titre est renum\xE9rot\xE9, r\xE9\xE9crit les liens qui y m\xE8nent dans le reste du coffre pour qu\u2019ils continuent de fonctionner. Les liens dans la note elle-m\xEAme sont toujours mis \xE0 jour.",
  "command.addFolderRule": "Ajouter une r\xE8gle de num\xE9rotation pour le dossier de cette note",
  "notice.folderOff": "La r\xE8gle du dossier {folder} d\xE9sactive la num\xE9rotation ; les titres de cette note n\u2019ont donc pas \xE9t\xE9 touch\xE9s.",
  "setting.folderRules.name": "R\xE8gles par dossier",
  "setting.folderRules.desc": "Donnez \xE0 un dossier sa propre num\xE9rotation. Une r\xE8gle s\u2019\xE9crit comme la propri\xE9t\xE9 \xAB number headings \xBB d\u2019une note (A.1, _.1.1, off, ...). Le dossier le plus profond l\u2019emporte, et la propri\xE9t\xE9 de la note l\u2019emporte sur toute r\xE8gle.",
  "setting.folderRules.button": "Modifier les r\xE8gles",
  "folderRules.title": "R\xE8gles par dossier",
  "folderRules.empty": "Aucune r\xE8gle par dossier pour l\u2019instant.",
  "folderRules.add": "Ajouter une r\xE8gle",
  "folderRules.choose": "Choisir un dossier",
  "folderRules.valuePlaceholder": "Num\xE9rotation, p. ex. A.1 ou off",
  "folderRules.show.inherit": "Num\xE9ros \xE0 l\u2019\xE9cran : selon le r\xE9glage",
  "folderRules.show.on": "Num\xE9ros \xE0 l\u2019\xE9cran : oui",
  "folderRules.show.off": "Num\xE9ros \xE0 l\u2019\xE9cran : non",
  "folderRules.missing": "dossier introuvable",
  "folderRules.delete": "Supprimer la r\xE8gle",
  "folderRules.up": "Monter",
  "folderRules.down": "Descendre",
  "command.numberFolder": "Num\xE9roter les titres d'un dossier\u2026",
  "command.removeFolder": "Retirer les num\xE9ros des titres d'un dossier\u2026",
  "batch.titleNumber": "Num\xE9roter les titres dans {folder}",
  "batch.titleRemove": "Retirer les num\xE9ros des titres dans {folder}",
  "batch.summary": "{notes} notes seraient modifi\xE9es ({headings} titres au total).",
  "batch.none": "Aucune note de ce dossier n'a besoin de changement.",
  "batch.skipped": "{count} notes sont laiss\xE9es telles quelles : la num\xE9rotation est d\xE9sactiv\xE9e pour elles, ou un autre plugin les num\xE9rote.",
  "batch.warning": "Cela modifie les fichiers sur le disque, et un seul annuler ne le d\xE9fait pas. Faites une sauvegarde en cas de doute.",
  "batch.apply": "Appliquer",
  "batch.cancel": "Annuler",
  "batch.done": "{headings} titres modifi\xE9s dans {notes} notes."
};
var fr_default = fr;

// src/locales/ja.ts
var ja = {
  // Commands
  "command.toggleShownNumbers": "\u898B\u51FA\u3057\u756A\u53F7\u3092\u8868\u793A\uFF0F\u975E\u8868\u793A\uFF08\u30CE\u30FC\u30C8\u306F\u5909\u66F4\u3057\u306A\u3044\uFF09",
  "command.insertLiveContents": "\u30E9\u30A4\u30D6\u76EE\u6B21\u3092\u633F\u5165",
  "command.copyWithNumbers": "\u898B\u51FA\u3057\u756A\u53F7\u4ED8\u304D\u3067\u3053\u306E\u30CE\u30FC\u30C8\u3092\u30B3\u30D4\u30FC",
  "command.numberHeadings": "\u3053\u306E\u30CE\u30FC\u30C8\u306E\u898B\u51FA\u3057\u306B\u756A\u53F7\u3092\u4ED8\u3051\u308B",
  "command.removeNumbers": "\u3053\u306E\u30CE\u30FC\u30C8\u306E\u898B\u51FA\u3057\u756A\u53F7\u3092\u524A\u9664",
  "command.tableOfContents": "\u76EE\u6B21\u3092\u633F\u5165\u307E\u305F\u306F\u66F4\u65B0",
  "command.saveToProperties": "\u756A\u53F7\u4ED8\u3051\u306E\u8A2D\u5B9A\u3092\u3053\u306E\u30CE\u30FC\u30C8\u306E\u30D7\u30ED\u30D1\u30C6\u30A3\u306B\u4FDD\u5B58",
  // Notices
  "notice.showingNumbers": "\u898B\u51FA\u3057\u756A\u53F7\u3092\u8868\u793A\u3057\u3066\u3044\u307E\u3059\u3002\u30CE\u30FC\u30C8\u306F\u5909\u66F4\u3055\u308C\u307E\u305B\u3093\u3002",
  "notice.hidingNumbers": "\u898B\u51FA\u3057\u756A\u53F7\u3092\u8868\u793A\u3057\u306A\u304F\u306A\u308A\u307E\u3057\u305F\u3002",
  "notice.copied": "\u898B\u51FA\u3057\u306B\u756A\u53F7\u3092\u4ED8\u3051\u305F\u30CE\u30FC\u30C8\u3092\u30B3\u30D4\u30FC\u3057\u307E\u3057\u305F\u3002\u30CE\u30FC\u30C8\u81EA\u4F53\u306F\u5909\u66F4\u3055\u308C\u3066\u3044\u307E\u305B\u3093\u3002",
  "setting.proHints.name": "Pro \u306E\u30D2\u30F3\u30C8\u3092\u8868\u793A",
  "setting.proHints.desc": "\u5F79\u7ACB\u3064\u5834\u9762\u3067\u3001Section Numbering Pro\uFF08\u6709\u6599\uFF09\u306B\u3064\u3044\u3066\u306E\u4E00\u884C\u3092\u3001\u5834\u6240\u3054\u3068\u306B\u6700\u592714\u65E5\u306B1\u56DE\u3060\u3051\u8868\u793A\u3057\u307E\u3059\u3002\u56FA\u5B9A\u306E\u6587\u7AE0\u3067\u3001\u901A\u4FE1\u3082\u8FFD\u8DE1\u3082\u3042\u308A\u307E\u305B\u3093\u3002",
  "proHint.export": "Word \u3084 LaTeX \u306B\u6E21\u3057\u307E\u3059\u304B\uFF1FSection Numbering Pro \u306F\u756A\u53F7\u4ED8\u304D\u306E Word\u30FBPandoc\u30FBLaTeX \u30D5\u30A1\u30A4\u30EB\u3092\u66F8\u304D\u51FA\u3057\u3001\u8907\u6570\u306E\u30CE\u30FC\u30C8\u306B\u307E\u305F\u304C\u308B\u76F8\u4E92\u53C2\u7167\u3082\u6B63\u3057\u304F\u4FDD\u3061\u307E\u3059\u3002",
  "proHint.more": "\u8A73\u3057\u304F\u898B\u308B",
  "proHint.off": "\u4ECA\u5F8C\u8868\u793A\u3057\u306A\u3044",
  "notice.clipboardFailed": "\u30AF\u30EA\u30C3\u30D7\u30DC\u30FC\u30C9\u306B\u66F8\u304D\u8FBC\u3081\u307E\u305B\u3093\u3067\u3057\u305F\u3002",
  "notice.contentsUpdated": "\u76EE\u6B21\u3092\u66F4\u65B0\u3057\u307E\u3057\u305F\u3002",
  "notice.contentsUpToDate": "\u76EE\u6B21\u306F\u6700\u65B0\u3067\u3059\u3002",
  "notice.contentsInserted": "\u76EE\u6B21\u3092\u633F\u5165\u3057\u307E\u3057\u305F\u3002\u898B\u51FA\u3057\u306B\u756A\u53F7\u3092\u4ED8\u3051\u308B\u3068\u3001\u76EE\u6B21\u3082\u6700\u65B0\u306E\u72B6\u614B\u306B\u4FDD\u305F\u308C\u307E\u3059\u3002",
  "notice.propertiesSaved": "\u756A\u53F7\u4ED8\u3051\u306E\u8A2D\u5B9A\u3092\u3053\u306E\u30CE\u30FC\u30C8\u306E\u30D7\u30ED\u30D1\u30C6\u30A3\u306B\u4FDD\u5B58\u3057\u307E\u3057\u305F\u3002",
  "notice.propertiesSavedNotFollowed": "\u756A\u53F7\u4ED8\u3051\u306E\u8A2D\u5B9A\u3092\u3053\u306E\u30CE\u30FC\u30C8\u306E\u30D7\u30ED\u30D1\u30C6\u30A3\u306B\u4FDD\u5B58\u3057\u307E\u3057\u305F\u3002\u300CFollow Number Headings properties\u300D\u304C\u30AA\u30F3\u306E\u9593\u3060\u3051\u6709\u52B9\u3067\u3059\u3002",
  "notice.propertiesFailed": "\u3053\u306E\u30CE\u30FC\u30C8\u306E\u30D7\u30ED\u30D1\u30C6\u30A3\u3092\u66F8\u304D\u8FBC\u3081\u307E\u305B\u3093\u3067\u3057\u305F\u3002\u6709\u52B9\u306A YAML \u304B\u78BA\u8A8D\u3057\u3066\u304F\u3060\u3055\u3044\u3002",
  "notice.noteOff": '\u3053\u306E\u30CE\u30FC\u30C8\u306E\u30D7\u30ED\u30D1\u30C6\u30A3\u306B "number headings: off" \u304C\u3042\u308B\u305F\u3081\u3001\u898B\u51FA\u3057\u306F\u5909\u66F4\u3057\u307E\u305B\u3093\u3067\u3057\u305F\u3002',
  "notice.claimed": "{owner} numbers this note, so its headings were left alone.",
  "notice.embedRepeated": '"{note}" is embedded more than once in this note, so its headings are not numbered.',
  "notice.embedCycle": "An embed in this note leads back to a note already being read, so it was left out of the numbering.",
  "notice.unknownProfile": 'This note has "numbering profile: {profile}" in its properties and no active plugin handles it, so its headings were left alone.',
  "notice.nothingToChangeContentsUpdated": "\u5909\u66F4\u304C\u5FC5\u8981\u306A\u898B\u51FA\u3057\u306F\u3042\u308A\u307E\u305B\u3093\u3067\u3057\u305F\u3002\u76EE\u6B21\u3092\u66F4\u65B0\u3057\u307E\u3057\u305F\u3002",
  "notice.nothingToChange": "\u5909\u66F4\u304C\u5FC5\u8981\u306A\u898B\u51FA\u3057\u306F\u3042\u308A\u307E\u305B\u3093\u3067\u3057\u305F\u3002",
  "notice.numbered.one": "1 \u4EF6\u306E\u898B\u51FA\u3057\u306B\u756A\u53F7\u3092\u4ED8\u3051\u307E\u3057\u305F\u3002",
  "notice.numbered.other": "{count} \u4EF6\u306E\u898B\u51FA\u3057\u306B\u756A\u53F7\u3092\u4ED8\u3051\u307E\u3057\u305F\u3002",
  "notice.removed.one": "1 \u4EF6\u306E\u898B\u51FA\u3057\u304B\u3089\u756A\u53F7\u3092\u524A\u9664\u3057\u307E\u3057\u305F\u3002",
  "notice.removed.other": "{count} \u4EF6\u306E\u898B\u51FA\u3057\u304B\u3089\u756A\u53F7\u3092\u524A\u9664\u3057\u307E\u3057\u305F\u3002",
  "notice.linksUpdated.one": "\u4ED6\u306E 1 \u4EF6\u306E\u30CE\u30FC\u30C8\u3067 1 \u4EF6\u306E\u30EA\u30F3\u30AF\u3092\u66F4\u65B0\u3057\u307E\u3057\u305F\u3002",
  "notice.linksUpdated.manyInOne": "\u4ED6\u306E 1 \u4EF6\u306E\u30CE\u30FC\u30C8\u3067 {links} \u4EF6\u306E\u30EA\u30F3\u30AF\u3092\u66F4\u65B0\u3057\u307E\u3057\u305F\u3002",
  "notice.linksUpdated.manyInMany": "\u4ED6\u306E {notes} \u4EF6\u306E\u30CE\u30FC\u30C8\u3067 {links} \u4EF6\u306E\u30EA\u30F3\u30AF\u3092\u66F4\u65B0\u3057\u307E\u3057\u305F\u3002",
  // The live table of contents
  "contents.empty": "\u4E00\u89A7\u306B\u3059\u308B\u898B\u51FA\u3057\u306F\u307E\u3060\u3042\u308A\u307E\u305B\u3093\u3002",
  // Dropdown options
  "option.automatic": "\u81EA\u52D5",
  "option.level": "\u898B\u51FA\u3057 {level}",
  "option.chineseNumerals": "\u4E00, \u4E8C, \u4E09\uFF08\u6F22\u6570\u5B57\uFF09",
  "option.headingExample": "\u898B\u51FA\u3057",
  // Settings
  "setting.showNumbers.name": "\u30CE\u30FC\u30C8\u3092\u5909\u66F4\u305B\u305A\u306B\u756A\u53F7\u3092\u8868\u793A",
  "setting.showNumbers.desc": '\u30CE\u30FC\u30C8\u306B\u66F8\u304D\u8FBC\u307E\u305A\u306B\u3001\u30A8\u30C7\u30A3\u30BF\u3068\u30EA\u30FC\u30C7\u30A3\u30F3\u30B0\u30D3\u30E5\u30FC\u3067\u898B\u51FA\u3057\u306E\u524D\u306B\u756A\u53F7\u3092\u8868\u793A\u3057\u307E\u3059\u3002\u30EA\u30F3\u30AF\u306F\u66F8\u304D\u63DB\u3048\u306A\u3057\u3067\u305D\u306E\u307E\u307E\u6A5F\u80FD\u3057\u307E\u3059\u3002\u898B\u51FA\u3057\u306B\u3059\u3067\u306B\u756A\u53F7\u304C\u66F8\u304B\u308C\u3066\u3044\u308B\u30CE\u30FC\u30C8\u3084\u3001\u30D7\u30ED\u30D1\u30C6\u30A3\u306B "number headings: off" \u304C\u3042\u308B\u30CE\u30FC\u30C8\u306F\u3001\u305D\u306E\u307E\u307E\u306B\u3057\u307E\u3059\u3002',
  "setting.followEmbeds.name": "\u57CB\u3081\u8FBC\u307F\u30CE\u30FC\u30C8\u3092\u307E\u305F\u3044\u3067\u756A\u53F7\u3092\u4ED8\u3051\u308B",
  "setting.followEmbeds.desc": "![[\u30CE\u30FC\u30C8]] \u3084 ![[\u30CE\u30FC\u30C8#\u30BB\u30AF\u30B7\u30E7\u30F3]] \u3067\u57CB\u3081\u8FBC\u3093\u3060\u30CE\u30FC\u30C8\u3092\u307E\u305F\u3044\u3067\u3001\u8868\u793A\u4E0A\u306E\u756A\u53F7\u3092\u7D9A\u3051\u307E\u3059\u3002\u95B2\u89A7\u30D3\u30E5\u30FC\u3068\u30E9\u30A4\u30D6\u76EE\u6B21\u306B\u53CD\u6620\u3055\u308C\u307E\u3059\u3002\u8868\u793A\u306E\u307F\u3067\u3001\u30CE\u30FC\u30C8\u306F\u5909\u66F4\u3055\u308C\u307E\u305B\u3093\u3002\u8907\u6570\u56DE\u57CB\u3081\u8FBC\u307E\u308C\u305F\u30CE\u30FC\u30C8\u306B\u306F\u756A\u53F7\u3092\u4ED8\u3051\u307E\u305B\u3093\u3002\u30CE\u30FC\u30C8\u3092\u5909\u66F4\u305B\u305A\u306B\u756A\u53F7\u3092\u8868\u793A\u3059\u308B\u8A2D\u5B9A\u304C\u5FC5\u8981\u3067\u3059\u3002",
  "setting.showInOutline.name": "\u30A2\u30A6\u30C8\u30E9\u30A4\u30F3\u306B\u756A\u53F7\u3092\u8868\u793A",
  "setting.showInOutline.desc": "\u30CE\u30FC\u30C8\u3092\u5909\u66F4\u305B\u305A\u306B\u756A\u53F7\u3092\u8868\u793A\u3057\u3066\u3044\u308B\u3068\u304D\u3001\u30A2\u30A6\u30C8\u30E9\u30A4\u30F3\u306E\u30B5\u30A4\u30C9\u30D0\u30FC\u306E\u898B\u51FA\u3057\u306E\u524D\u306B\u3082\u756A\u53F7\u3092\u8868\u793A\u3057\u307E\u3059\u3002\u756A\u53F7\u304C\u672C\u6587\u306B\u66F8\u304B\u308C\u3066\u3044\u308B\u30CE\u30FC\u30C8\u3067\u306F\u3001\u30A2\u30A6\u30C8\u30E9\u30A4\u30F3\u304C\u3082\u3068\u3082\u3068\u756A\u53F7\u3092\u8868\u793A\u3059\u308B\u305F\u3081\u3001\u52B9\u679C\u306F\u3042\u308A\u307E\u305B\u3093\u3002",
  "setting.autoNumber.name": "\u5165\u529B\u4E2D\u306B\u756A\u53F7\u3092\u6700\u65B0\u306B\u4FDD\u3064",
  "setting.autoNumber.desc": "\u5165\u529B\u304C\u6B62\u307E\u308B\u3068\u3001\u3059\u3067\u306B\u756A\u53F7\u304C\u66F8\u304B\u308C\u3066\u3044\u308B\u30CE\u30FC\u30C8\u3092\u76EE\u6B21\u3054\u3068\u756A\u53F7\u4ED8\u3051\u76F4\u3057\u307E\u3059\u3002\u3053\u308C\u306F\u4E00\u5EA6\u306E\u300C\u5143\u306B\u623B\u3059\u300D\u3067\u53D6\u308A\u6D88\u305B\u308B\u4E00\u3064\u306E\u64CD\u4F5C\u3067\u3059\u3002\u307B\u304B\u306E\u30CE\u30FC\u30C8\u306E\u30EA\u30F3\u30AF\u306F\u3001\u305D\u306E\u30CE\u30FC\u30C8\u3092\u96E2\u308C\u305F\u3068\u304D\u306B\u66F4\u65B0\u3055\u308C\u307E\u3059\u3002\u30D7\u30ED\u30D1\u30C6\u30A3 number headings \u306B auto \u3092\u542B\u3080\u30CE\u30FC\u30C8\u306F\u3001\u3053\u306E\u8A2D\u5B9A\u304C\u30AA\u30D5\u3067\u3082\u6700\u65B0\u306B\u4FDD\u305F\u308C\u307E\u3059\u3002",
  "setting.firstLevel.name": "\u756A\u53F7\u3092\u4ED8\u3051\u308B\u6700\u521D\u306E\u30EC\u30D9\u30EB",
  "setting.firstLevel.desc": "\u5358\u72EC\u306E\u756A\u53F7\u3092\u4ED8\u3051\u308B\u898B\u51FA\u3057\u306E\u30EC\u30D9\u30EB\u3002\u300C\u81EA\u52D5\u300D\u3067\u306F\u3001\u5404\u30CE\u30FC\u30C8\u3067\u6700\u3082\u6D45\u3044\u898B\u51FA\u3057\u3092\u4F7F\u3044\u307E\u3059\u3002\u305D\u308C\u3088\u308A\u6D45\u3044\u898B\u51FA\u3057\u306B\u306F\u756A\u53F7\u3092\u4ED8\u3051\u305A\u3001\u30AB\u30A6\u30F3\u30C8\u3092\u3084\u308A\u76F4\u3057\u307E\u3059\u3002",
  "setting.maxLevel.name": "\u756A\u53F7\u3092\u4ED8\u3051\u308B\u6700\u5F8C\u306E\u30EC\u30D9\u30EB",
  "setting.maxLevel.desc": "\u305D\u308C\u3088\u308A\u6DF1\u3044\u898B\u51FA\u3057\u306F\u305D\u306E\u307E\u307E\u306B\u3057\u307E\u3059\u3002",
  "setting.topStyle.name": "\u6700\u4E0A\u4F4D\u30EC\u30D9\u30EB\u306E\u756A\u53F7",
  "setting.topStyle.desc": "\u6700\u521D\u306E\u756A\u53F7\u306E\u66F8\u304D\u65B9\u3002",
  "setting.otherStyle.name": "\u4E0B\u4F4D\u30EC\u30D9\u30EB\u306E\u756A\u53F7",
  "setting.otherStyle.desc": "2 \u3064\u76EE\u4EE5\u964D\u306E\u5404\u756A\u53F7\u306E\u66F8\u304D\u65B9\u3002",
  "setting.separator.name": "\u533A\u5207\u308A\u6587\u5B57",
  "setting.separator.desc": '\u756A\u53F7\u306E\u5F8C\u308D\u306B\u4ED8\u3051\u308B\u6587\u5B57\u3002\u533A\u5207\u308A\u6587\u5B57\u306A\u3057\u306E\u5834\u5408\u3001"2024 in review" \u306E\u3088\u3046\u306B\u3059\u3067\u306B\u6570\u5B57\u3067\u59CB\u307E\u308B\u898B\u51FA\u3057\u306F\u756A\u53F7\u4ED8\u304D\u6E08\u307F\u3068\u307F\u306A\u3055\u308C\u3001\u305D\u306E\u6570\u5B57\u304C\u53D6\u308A\u9664\u304B\u308C\u307E\u3059\u3002',
  "setting.skipAnchor.name": "\u30B9\u30AD\u30C3\u30D7\u7528\u30A2\u30F3\u30AB\u30FC",
  "setting.skipAnchor.desc": '\u884C\u672B\u306B\u3053\u306E\u30D6\u30ED\u30C3\u30AF ID \u304C\u4ED8\u3044\u305F\u898B\u51FA\u3057\uFF08\u4F8B: "## Preface ^skipped"\uFF09\u306B\u306F\u756A\u53F7\u3092\u4ED8\u3051\u305A\u3001\u756A\u53F7\u3082\u6D88\u8CBB\u3057\u307E\u305B\u3093\u3002\u76EE\u6B21\u306B\u3082\u542B\u307E\u308C\u307E\u305B\u3093\u3002\u7A7A\u306B\u3059\u308B\u3068\u30B9\u30AD\u30C3\u30D7\u3092\u7121\u52B9\u306B\u3057\u307E\u3059\u3002',
  "setting.topTemplate.name": "\u6700\u4E0A\u4F4D\u30EC\u30D9\u30EB\u306E\u30C6\u30F3\u30D7\u30EC\u30FC\u30C8",
  "setting.topTemplate.desc": '\u6700\u4E0A\u4F4D\u306E\u898B\u51FA\u3057\u306E\u756A\u53F7\u307E\u308F\u308A\u306E\u30C6\u30AD\u30B9\u30C8\u3002{n} \u304C\u756A\u53F7\u3092\u8868\u3057\u307E\u3059: "Chapter {n}." \u306A\u3089 "Chapter 1. Intro" \u306B\u306A\u308A\u307E\u3059\u3002{n} \u306E\u5F8C\u308D\u306E\u30C6\u30AD\u30B9\u30C8\u306F\u533A\u5207\u308A\u6587\u5B57\u306E\u4EE3\u308F\u308A\u306B\u306A\u308A\u3001\u306A\u3044\u5834\u5408\uFF08"Chapter {n}"\uFF09\u306F\u533A\u5207\u308A\u6587\u5B57\u304C\u7D9A\u304D\u307E\u3059\u3002\u518D\u5EA6\u756A\u53F7\u3092\u4ED8\u3051\u308B\u3068\u3001\u4EE5\u524D\u306E\u30C6\u30F3\u30D7\u30EC\u30FC\u30C8\u3067\u66F8\u304B\u308C\u305F\u30C6\u30AD\u30B9\u30C8\u304C\u7F6E\u304D\u63DB\u3048\u3089\u308C\u307E\u3059\u3002',
  "setting.otherTemplate.name": "\u4E0B\u4F4D\u30EC\u30D9\u30EB\u306E\u30C6\u30F3\u30D7\u30EC\u30FC\u30C8",
  "setting.otherTemplate.desc": '\u6700\u4E0A\u4F4D\u3088\u308A\u4E0B\u306E\u3059\u3079\u3066\u306E\u898B\u51FA\u3057\u306B\u540C\u69D8\u306B\u9069\u7528\u3055\u308C\u307E\u3059\u3002{n} \u306F\u756A\u53F7\u5168\u4F53\u3067\u3001"Section {n}" \u306A\u3089 "Section 1.2" \u306B\u306A\u308A\u307E\u3059\u3002',
  "setting.readFrontMatter.name": "Follow Number Headings properties",
  "setting.readFrontMatter.desc": 'Number Headings \u30D7\u30E9\u30B0\u30A4\u30F3\u304C\u66F8\u304D\u8FBC\u3080\u5F62\u5F0F\u3067\u3001\u30D7\u30ED\u30D1\u30C6\u30A3\u306B "number headings" \u306E\u9805\u76EE\u304C\u3042\u308B\u30CE\u30FC\u30C8\u306F\u3001\u305D\u306E\u5185\u5BB9\u3069\u304A\u308A\u306B\u756A\u53F7\u4ED8\u3051\u3055\u308C\u307E\u3059\u3002"number headings: off" \u306A\u3089\u305D\u306E\u30CE\u30FC\u30C8\u306F\u5909\u66F4\u3057\u307E\u305B\u3093\u3002',
  "setting.updateLinks.name": "\u4ED6\u306E\u30CE\u30FC\u30C8\u306E\u30EA\u30F3\u30AF\u3092\u66F4\u65B0",
  "setting.updateLinks.desc": "\u898B\u51FA\u3057\u306E\u756A\u53F7\u304C\u5909\u308F\u3063\u305F\u3068\u304D\u3001\u4FDD\u7BA1\u5EAB\u5185\u306E\u6B8B\u308A\u306E\u30CE\u30FC\u30C8\u306B\u3042\u308B\u305D\u306E\u30EA\u30F3\u30AF\u3092\u66F8\u304D\u63DB\u3048\u3066\u3001\u30EA\u30F3\u30AF\u304C\u6A5F\u80FD\u3057\u7D9A\u3051\u308B\u3088\u3046\u306B\u3057\u307E\u3059\u3002\u3053\u306E\u30CE\u30FC\u30C8\u5185\u306E\u30EA\u30F3\u30AF\u306F\u5E38\u306B\u66F4\u65B0\u3055\u308C\u307E\u3059\u3002",
  "command.addFolderRule": "\u3053\u306E\u30CE\u30FC\u30C8\u306E\u30D5\u30A9\u30EB\u30C0\u306B\u756A\u53F7\u4ED8\u3051\u30EB\u30FC\u30EB\u3092\u8FFD\u52A0",
  "notice.folderOff": "\u30D5\u30A9\u30EB\u30C0 {folder} \u306E\u30EB\u30FC\u30EB\u3067\u756A\u53F7\u4ED8\u3051\u304C\u30AA\u30D5\u306E\u305F\u3081\u3001\u3053\u306E\u30CE\u30FC\u30C8\u306E\u898B\u51FA\u3057\u306F\u5909\u66F4\u3057\u307E\u305B\u3093\u3067\u3057\u305F\u3002",
  "setting.folderRules.name": "\u30D5\u30A9\u30EB\u30C0\u30EB\u30FC\u30EB",
  "setting.folderRules.desc": '\u30D5\u30A9\u30EB\u30C0\u306B\u72EC\u81EA\u306E\u756A\u53F7\u4ED8\u3051\u3092\u8A2D\u5B9A\u3057\u307E\u3059\u3002\u30EB\u30FC\u30EB\u306F\u30CE\u30FC\u30C8\u306E "number headings" \u30D7\u30ED\u30D1\u30C6\u30A3\u3068\u540C\u3058\u66F8\u5F0F\u3067\u3059\uFF08A.1\u3001_.1.1\u3001off \u306A\u3069\uFF09\u3002\u6700\u3082\u6DF1\u3044\u30D5\u30A9\u30EB\u30C0\u304C\u512A\u5148\u3055\u308C\u3001\u30CE\u30FC\u30C8\u81EA\u8EAB\u306E\u30D7\u30ED\u30D1\u30C6\u30A3\u306F\u3069\u306E\u30EB\u30FC\u30EB\u3088\u308A\u3082\u512A\u5148\u3055\u308C\u307E\u3059\u3002',
  "setting.folderRules.button": "\u30EB\u30FC\u30EB\u3092\u7DE8\u96C6",
  "folderRules.title": "\u30D5\u30A9\u30EB\u30C0\u30EB\u30FC\u30EB",
  "folderRules.empty": "\u30D5\u30A9\u30EB\u30C0\u30EB\u30FC\u30EB\u306F\u307E\u3060\u3042\u308A\u307E\u305B\u3093\u3002",
  "folderRules.add": "\u30EB\u30FC\u30EB\u3092\u8FFD\u52A0",
  "folderRules.choose": "\u30D5\u30A9\u30EB\u30C0\u3092\u9078\u629E",
  "folderRules.valuePlaceholder": "\u756A\u53F7\u4ED8\u3051\uFF08\u4F8B: A.1 \u307E\u305F\u306F off\uFF09",
  "folderRules.show.inherit": "\u753B\u9762\u4E0A\u306E\u756A\u53F7: \u8A2D\u5B9A\u306B\u5F93\u3046",
  "folderRules.show.on": "\u753B\u9762\u4E0A\u306E\u756A\u53F7: \u30AA\u30F3",
  "folderRules.show.off": "\u753B\u9762\u4E0A\u306E\u756A\u53F7: \u30AA\u30D5",
  "folderRules.missing": "\u30D5\u30A9\u30EB\u30C0\u304C\u898B\u3064\u304B\u308A\u307E\u305B\u3093",
  "folderRules.delete": "\u30EB\u30FC\u30EB\u3092\u524A\u9664",
  "folderRules.up": "\u4E0A\u3078",
  "folderRules.down": "\u4E0B\u3078",
  "command.numberFolder": "\u30D5\u30A9\u30EB\u30C0\u5185\u306E\u898B\u51FA\u3057\u306B\u756A\u53F7\u3092\u4ED8\u3051\u308B\u2026",
  "command.removeFolder": "\u30D5\u30A9\u30EB\u30C0\u5185\u306E\u898B\u51FA\u3057\u756A\u53F7\u3092\u524A\u9664\u2026",
  "batch.titleNumber": "{folder} \u306E\u898B\u51FA\u3057\u306B\u756A\u53F7\u3092\u4ED8\u3051\u308B",
  "batch.titleRemove": "{folder} \u306E\u898B\u51FA\u3057\u756A\u53F7\u3092\u524A\u9664",
  "batch.summary": "{notes} \u4EF6\u306E\u30CE\u30FC\u30C8\u304C\u5909\u66F4\u3055\u308C\u307E\u3059\uFF08\u898B\u51FA\u3057\u5408\u8A08 {headings} \u4EF6\uFF09\u3002",
  "batch.none": "\u3053\u306E\u30D5\u30A9\u30EB\u30C0\u306B\u5909\u66F4\u304C\u5FC5\u8981\u306A\u30CE\u30FC\u30C8\u306F\u3042\u308A\u307E\u305B\u3093\u3002",
  "batch.skipped": "{count} \u4EF6\u306E\u30CE\u30FC\u30C8\u306F\u5BFE\u8C61\u5916\u3067\u3059\u3002\u756A\u53F7\u4ED8\u3051\u304C\u30AA\u30D5\u304B\u3001\u5225\u306E\u30D7\u30E9\u30B0\u30A4\u30F3\u304C\u756A\u53F7\u3092\u4ED8\u3051\u3066\u3044\u307E\u3059\u3002",
  "batch.warning": "\u30C7\u30A3\u30B9\u30AF\u4E0A\u306E\u30D5\u30A1\u30A4\u30EB\u3092\u5909\u66F4\u3057\u30011\u56DE\u306E\u5143\u306B\u623B\u3059\u3067\u306F\u623B\u305B\u307E\u305B\u3093\u3002\u4E0D\u5B89\u306A\u3089\u30D0\u30C3\u30AF\u30A2\u30C3\u30D7\u3092\u53D6\u3063\u3066\u304F\u3060\u3055\u3044\u3002",
  "batch.apply": "\u9069\u7528",
  "batch.cancel": "\u30AD\u30E3\u30F3\u30BB\u30EB",
  "batch.done": "{notes} \u4EF6\u306E\u30CE\u30FC\u30C8\u3067 {headings} \u4EF6\u306E\u898B\u51FA\u3057\u3092\u5909\u66F4\u3057\u307E\u3057\u305F\u3002"
};
var ja_default = ja;

// src/locales/ko.ts
var ko = {
  // Commands
  "command.toggleShownNumbers": "\uC81C\uBAA9 \uBC88\uD638 \uD45C\uC2DC \uB610\uB294 \uC228\uAE30\uAE30(\uB178\uD2B8\uB294 \uBCC0\uACBD\uD558\uC9C0 \uC54A\uC74C)",
  "command.insertLiveContents": "\uC2E4\uC2DC\uAC04 \uBAA9\uCC28 \uC0BD\uC785",
  "command.copyWithNumbers": "\uC81C\uBAA9 \uBC88\uD638\uB97C \uD3EC\uD568\uD574 \uC774 \uB178\uD2B8 \uBCF5\uC0AC",
  "command.numberHeadings": "\uC774 \uB178\uD2B8\uC758 \uC81C\uBAA9\uC5D0 \uBC88\uD638 \uB9E4\uAE30\uAE30",
  "command.removeNumbers": "\uC774 \uB178\uD2B8\uC758 \uC81C\uBAA9 \uBC88\uD638 \uC81C\uAC70",
  "command.tableOfContents": "\uBAA9\uCC28 \uC0BD\uC785 \uB610\uB294 \uC5C5\uB370\uC774\uD2B8",
  "command.saveToProperties": "\uBC88\uD638 \uB9E4\uAE30\uAE30 \uC124\uC815\uC744 \uC774 \uB178\uD2B8\uC758 \uC18D\uC131\uC5D0 \uC800\uC7A5",
  // Notices
  "notice.showingNumbers": "\uC81C\uBAA9 \uBC88\uD638\uB97C \uD45C\uC2DC\uD558\uACE0 \uC788\uC2B5\uB2C8\uB2E4. \uB178\uD2B8\uB294 \uBCC0\uACBD\uB418\uC9C0 \uC54A\uC2B5\uB2C8\uB2E4.",
  "notice.hidingNumbers": "\uC81C\uBAA9 \uBC88\uD638\uB97C \uB354 \uC774\uC0C1 \uD45C\uC2DC\uD558\uC9C0 \uC54A\uC2B5\uB2C8\uB2E4.",
  "notice.copied": "\uC81C\uBAA9\uC5D0 \uBC88\uD638\uB97C \uB9E4\uAE34 \uB178\uD2B8\uB97C \uBCF5\uC0AC\uD588\uC2B5\uB2C8\uB2E4. \uB178\uD2B8 \uC790\uCCB4\uB294 \uBCC0\uACBD\uB418\uC9C0 \uC54A\uC558\uC2B5\uB2C8\uB2E4.",
  "setting.proHints.name": "Pro \uD301 \uD45C\uC2DC",
  "setting.proHints.desc": "\uB3C4\uC6C0\uC774 \uB418\uB294 \uC790\uB9AC\uC5D0\uC11C \uAC00\uB054 Section Numbering Pro(\uC720\uB8CC)\uC5D0 \uB300\uD55C \uD55C \uC904\uC744 \uBCF4\uC5EC \uC90D\uB2C8\uB2E4. \uC790\uB9AC\uB9C8\uB2E4 14\uC77C\uC5D0 \uD55C \uBC88\uAE4C\uC9C0\uB9CC \uD45C\uC2DC\uB429\uB2C8\uB2E4. \uACE0\uC815\uB41C \uBB38\uAD6C\uC774\uBA70 \uB124\uD2B8\uC6CC\uD06C \uC0AC\uC6A9\uACFC \uCD94\uC801\uC774 \uC5C6\uC2B5\uB2C8\uB2E4.",
  "proHint.export": "Word\uB098 LaTeX\uB85C \uBCF4\uB0B4\uC2DC\uB098\uC694? Section Numbering Pro\uB294 \uBC88\uD638\uAC00 \uB9E4\uACA8\uC9C4 Word, Pandoc, LaTeX \uD30C\uC77C\uC744 \uB0B4\uBCF4\uB0B4\uACE0 \uC5EC\uB7EC \uB178\uD2B8\uC5D0 \uAC78\uCE5C \uC0C1\uD638 \uCC38\uC870\uB3C4 \uC815\uD655\uD558\uAC8C \uC720\uC9C0\uD569\uB2C8\uB2E4.",
  "proHint.more": "\uC790\uC138\uD788 \uBCF4\uAE30",
  "proHint.off": "\uB2E4\uC2DC \uD45C\uC2DC\uD558\uC9C0 \uC54A\uAE30",
  "notice.clipboardFailed": "\uD074\uB9BD\uBCF4\uB4DC\uC5D0 \uC4F8 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4.",
  "notice.contentsUpdated": "\uBAA9\uCC28\uB97C \uC5C5\uB370\uC774\uD2B8\uD588\uC2B5\uB2C8\uB2E4.",
  "notice.contentsUpToDate": "\uBAA9\uCC28\uAC00 \uCD5C\uC2E0 \uC0C1\uD0DC\uC785\uB2C8\uB2E4.",
  "notice.contentsInserted": "\uBAA9\uCC28\uB97C \uC0BD\uC785\uD588\uC2B5\uB2C8\uB2E4. \uC81C\uBAA9\uC5D0 \uBC88\uD638\uB97C \uB9E4\uAE30\uBA74 \uBAA9\uCC28\uAC00 \uCD5C\uC2E0 \uC0C1\uD0DC\uB85C \uC720\uC9C0\uB429\uB2C8\uB2E4.",
  "notice.propertiesSaved": "\uBC88\uD638 \uB9E4\uAE30\uAE30 \uC124\uC815\uC744 \uC774 \uB178\uD2B8\uC758 \uC18D\uC131\uC5D0 \uC800\uC7A5\uD588\uC2B5\uB2C8\uB2E4.",
  "notice.propertiesSavedNotFollowed": '\uBC88\uD638 \uB9E4\uAE30\uAE30 \uC124\uC815\uC744 \uC774 \uB178\uD2B8\uC758 \uC18D\uC131\uC5D0 \uC800\uC7A5\uD588\uC2B5\uB2C8\uB2E4. "Follow Number Headings properties"\uAC00 \uCF1C\uC838 \uC788\uB294 \uB3D9\uC548\uC5D0\uB9CC \uC801\uC6A9\uB429\uB2C8\uB2E4.',
  "notice.propertiesFailed": "\uC774 \uB178\uD2B8\uC758 \uC18D\uC131\uC744 \uC4F8 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4. \uC62C\uBC14\uB978 YAML\uC778\uC9C0 \uD655\uC778\uD558\uC138\uC694.",
  "notice.noteOff": '\uC774 \uB178\uD2B8\uC758 \uC18D\uC131\uC5D0 "number headings: off"\uAC00 \uC788\uC5B4 \uC81C\uBAA9\uC744 \uAC74\uB4DC\uB9AC\uC9C0 \uC54A\uC558\uC2B5\uB2C8\uB2E4.',
  "notice.claimed": "{owner} numbers this note, so its headings were left alone.",
  "notice.embedRepeated": '"{note}" is embedded more than once in this note, so its headings are not numbered.',
  "notice.embedCycle": "An embed in this note leads back to a note already being read, so it was left out of the numbering.",
  "notice.unknownProfile": 'This note has "numbering profile: {profile}" in its properties and no active plugin handles it, so its headings were left alone.',
  "notice.nothingToChangeContentsUpdated": "\uBCC0\uACBD\uD560 \uC81C\uBAA9\uC774 \uC5C6\uC2B5\uB2C8\uB2E4. \uBAA9\uCC28\uB97C \uC5C5\uB370\uC774\uD2B8\uD588\uC2B5\uB2C8\uB2E4.",
  "notice.nothingToChange": "\uBCC0\uACBD\uD560 \uC81C\uBAA9\uC774 \uC5C6\uC2B5\uB2C8\uB2E4.",
  "notice.numbered.one": "\uC81C\uBAA9 1\uAC1C\uC5D0 \uBC88\uD638\uB97C \uB9E4\uACBC\uC2B5\uB2C8\uB2E4.",
  "notice.numbered.other": "\uC81C\uBAA9 {count}\uAC1C\uC5D0 \uBC88\uD638\uB97C \uB9E4\uACBC\uC2B5\uB2C8\uB2E4.",
  "notice.removed.one": "\uC81C\uBAA9 1\uAC1C\uC758 \uBC88\uD638\uB97C \uC81C\uAC70\uD588\uC2B5\uB2C8\uB2E4.",
  "notice.removed.other": "\uC81C\uBAA9 {count}\uAC1C\uC758 \uBC88\uD638\uB97C \uC81C\uAC70\uD588\uC2B5\uB2C8\uB2E4.",
  "notice.linksUpdated.one": "\uB2E4\uB978 \uB178\uD2B8 1\uAC1C\uC5D0\uC11C \uB9C1\uD06C 1\uAC1C\uB97C \uC5C5\uB370\uC774\uD2B8\uD588\uC2B5\uB2C8\uB2E4.",
  "notice.linksUpdated.manyInOne": "\uB2E4\uB978 \uB178\uD2B8 1\uAC1C\uC5D0\uC11C \uB9C1\uD06C {links}\uAC1C\uB97C \uC5C5\uB370\uC774\uD2B8\uD588\uC2B5\uB2C8\uB2E4.",
  "notice.linksUpdated.manyInMany": "\uB2E4\uB978 \uB178\uD2B8 {notes}\uAC1C\uC5D0\uC11C \uB9C1\uD06C {links}\uAC1C\uB97C \uC5C5\uB370\uC774\uD2B8\uD588\uC2B5\uB2C8\uB2E4.",
  // The live table of contents
  "contents.empty": "\uC544\uC9C1 \uB098\uC5F4\uD560 \uC81C\uBAA9\uC774 \uC5C6\uC2B5\uB2C8\uB2E4.",
  // Dropdown options
  "option.automatic": "\uC790\uB3D9",
  "option.level": "\uC81C\uBAA9 {level}",
  "option.chineseNumerals": "\u4E00, \u4E8C, \u4E09(\uD55C\uC790 \uC22B\uC790)",
  "option.headingExample": "\uC81C\uBAA9",
  // Settings
  "setting.showNumbers.name": "\uB178\uD2B8\uB97C \uBCC0\uACBD\uD558\uC9C0 \uC54A\uACE0 \uBC88\uD638 \uD45C\uC2DC",
  "setting.showNumbers.desc": '\uB178\uD2B8\uC5D0 \uC4F0\uC9C0 \uC54A\uACE0 \uD3B8\uC9D1\uAE30\uC640 \uC77D\uAE30 \uD654\uBA74\uC5D0\uC11C \uC81C\uBAA9 \uC55E\uC5D0 \uBC88\uD638\uB97C \uADF8\uB824 \uBCF4\uC5EC \uC90D\uB2C8\uB2E4. \uB2E4\uC2DC \uC4F8 \uAC83 \uC5C6\uC774 \uB9C1\uD06C\uB294 \uADF8\uB300\uB85C \uB3D9\uC791\uD569\uB2C8\uB2E4. \uC81C\uBAA9\uC5D0 \uBC88\uD638\uAC00 \uC774\uBBF8 \uC4F0\uC5EC \uC788\uAC70\uB098 \uC18D\uC131\uC5D0 "number headings: off"\uAC00 \uC788\uB294 \uB178\uD2B8\uB294 \uADF8\uB300\uB85C \uB461\uB2C8\uB2E4.',
  "setting.followEmbeds.name": "\uD3EC\uD568\uB41C \uB178\uD2B8\uAE4C\uC9C0 \uC774\uC5B4\uC11C \uBC88\uD638 \uB9E4\uAE30\uAE30",
  "setting.followEmbeds.desc": "![[\uB178\uD2B8]] \uB610\uB294 ![[\uB178\uD2B8#\uC139\uC158]]\uC73C\uB85C \uD3EC\uD568\uB41C \uB178\uD2B8\uAE4C\uC9C0 \uD45C\uC2DC \uBC88\uD638\uB97C \uC774\uC5B4 \uAC11\uB2C8\uB2E4. \uC77D\uAE30 \uBCF4\uAE30\uC640 \uC2E4\uC2DC\uAC04 \uBAA9\uCC28\uC5D0 \uC801\uC6A9\uB429\uB2C8\uB2E4. \uD45C\uC2DC\uC6A9\uC77C \uBFD0 \uB178\uD2B8\uB294 \uBC14\uB00C\uC9C0 \uC54A\uC2B5\uB2C8\uB2E4. \uC5EC\uB7EC \uBC88 \uD3EC\uD568\uB41C \uB178\uD2B8\uB294 \uBC88\uD638\uB97C \uB9E4\uAE30\uC9C0 \uC54A\uC2B5\uB2C8\uB2E4. \uB178\uD2B8\uB97C \uBC14\uAFB8\uC9C0 \uC54A\uACE0 \uBC88\uD638\uB97C \uD45C\uC2DC\uD558\uB294 \uC124\uC815\uC774 \uD544\uC694\uD569\uB2C8\uB2E4.",
  "setting.showInOutline.name": "\uAC1C\uC694\uC5D0 \uBC88\uD638 \uD45C\uC2DC",
  "setting.showInOutline.desc": "\uB178\uD2B8\uB97C \uBCC0\uACBD\uD558\uC9C0 \uC54A\uACE0 \uBC88\uD638\uB97C \uD45C\uC2DC\uD560 \uB54C, \uAC1C\uC694 \uC0AC\uC774\uB4DC\uBC14\uC758 \uC81C\uBAA9 \uC55E\uC5D0\uB3C4 \uBC88\uD638\uB97C \uD45C\uC2DC\uD569\uB2C8\uB2E4. \uBC88\uD638\uAC00 \uBCF8\uBB38\uC5D0 \uC4F0\uC5EC \uC788\uB294 \uB178\uD2B8\uC5D0\uB294 \uC601\uD5A5\uC774 \uC5C6\uC73C\uBA70, \uAC1C\uC694\uB294 \uC774\uBBF8 \uADF8 \uBC88\uD638\uB97C \uBCF4\uC5EC \uC90D\uB2C8\uB2E4.",
  "setting.autoNumber.name": "\uC785\uB825\uD558\uB294 \uB3D9\uC548 \uBC88\uD638\uB97C \uCD5C\uC2E0\uC73C\uB85C \uC720\uC9C0",
  "setting.autoNumber.desc": "\uC785\uB825\uC744 \uC7A0\uC2DC \uBA48\uCD94\uBA74, \uC774\uBBF8 \uBC88\uD638\uAC00 \uC4F0\uC5EC \uC788\uB294 \uB178\uD2B8\uB97C \uBAA9\uCC28\uC640 \uD568\uAED8 \uB2E4\uC2DC \uBC88\uD638 \uB9E4\uAE41\uB2C8\uB2E4. \uC774\uB294 \uD55C \uBC88\uC758 \uC2E4\uD589 \uCDE8\uC18C\uB85C \uB418\uB3CC\uB9B4 \uC218 \uC788\uB294 \uD55C \uB2E8\uACC4\uC785\uB2C8\uB2E4. \uB2E4\uB978 \uB178\uD2B8\uC758 \uB9C1\uD06C\uB294 \uADF8 \uB178\uD2B8\uB97C \uB5A0\uB0A0 \uB54C \uB530\uB77C \uBC14\uB01D\uB2C8\uB2E4. number headings \uC18D\uC131\uC5D0 auto\uAC00 \uB4E4\uC5B4 \uC788\uB294 \uB178\uD2B8\uB294 \uC774 \uC124\uC815\uC774 \uAEBC\uC838 \uC788\uC5B4\uB3C4 \uCD5C\uC2E0\uC73C\uB85C \uC720\uC9C0\uB429\uB2C8\uB2E4.",
  "setting.firstLevel.name": "\uBC88\uD638\uB97C \uB9E4\uAE30\uB294 \uCCAB \uC218\uC900",
  "setting.firstLevel.desc": '\uBC88\uD638\uAC00 \uD558\uB098\uB9CC \uBD99\uB294 \uC81C\uBAA9 \uC218\uC900\uC785\uB2C8\uB2E4. "\uC790\uB3D9"\uC740 \uAC01 \uB178\uD2B8\uC5D0\uC11C \uAC00\uC7A5 \uC595\uC740 \uC81C\uBAA9\uC744 \uC0AC\uC6A9\uD569\uB2C8\uB2E4. \uADF8\uBCF4\uB2E4 \uC595\uC740 \uC81C\uBAA9\uC740 \uBC88\uD638\uB97C \uB9E4\uAE30\uC9C0 \uC54A\uC73C\uBA70 \uBC88\uD638 \uC138\uAE30\uB97C \uB2E4\uC2DC \uC2DC\uC791\uD569\uB2C8\uB2E4.',
  "setting.maxLevel.name": "\uBC88\uD638\uB97C \uB9E4\uAE30\uB294 \uB9C8\uC9C0\uB9C9 \uC218\uC900",
  "setting.maxLevel.desc": "\uADF8\uBCF4\uB2E4 \uAE4A\uC740 \uC81C\uBAA9\uC740 \uADF8\uB300\uB85C \uB461\uB2C8\uB2E4.",
  "setting.topStyle.name": "\uCD5C\uC0C1\uC704 \uC218\uC900 \uBC88\uD638",
  "setting.topStyle.desc": "\uCCAB \uBC88\uC9F8 \uBC88\uD638\uB97C \uC4F0\uB294 \uBC29\uC2DD\uC785\uB2C8\uB2E4.",
  "setting.otherStyle.name": "\uD558\uC704 \uC218\uC900 \uBC88\uD638",
  "setting.otherStyle.desc": "\uCCAB \uBC88\uC9F8 \uC774\uD6C4\uC758 \uBAA8\uB4E0 \uBC88\uD638\uB97C \uC4F0\uB294 \uBC29\uC2DD\uC785\uB2C8\uB2E4.",
  "setting.separator.name": "\uAD6C\uBD84\uC790",
  "setting.separator.desc": '\uBC88\uD638 \uB4A4\uC5D0 \uC624\uB294 \uBB38\uC790\uC785\uB2C8\uB2E4. \uAD6C\uBD84\uC790\uAC00 \uC5C6\uC73C\uBA74 "2024 in review"\uCC98\uB7FC \uC774\uBBF8 \uC22B\uC790\uB85C \uC2DC\uC791\uD558\uB294 \uC81C\uBAA9\uC740 \uBC88\uD638\uAC00 \uB9E4\uACA8\uC9C4 \uAC83\uC73C\uB85C \uAC04\uC8FC\uB418\uC5B4 \uADF8 \uC22B\uC790\uAC00 \uC0AC\uB77C\uC9D1\uB2C8\uB2E4.',
  "setting.skipAnchor.name": "\uAC74\uB108\uB6F0\uAE30 \uC575\uCEE4",
  "setting.skipAnchor.desc": '\uC904 \uB05D\uC5D0 \uC774 \uBE14\uB85D ID\uAC00 \uBD99\uC740 \uC81C\uBAA9(\uC608: "## Preface ^skipped")\uC740 \uBC88\uD638\uB97C \uB9E4\uAE30\uC9C0 \uC54A\uACE0 \uBC88\uD638\uB3C4 \uCC28\uC9C0\uD558\uC9C0 \uC54A\uC2B5\uB2C8\uB2E4. \uBAA9\uCC28\uC5D0\uC11C\uB3C4 \uC81C\uC678\uB429\uB2C8\uB2E4. \uBE44\uC6CC \uB450\uBA74 \uAC74\uB108\uB6F0\uAE30\uB97C \uB055\uB2C8\uB2E4.',
  "setting.topTemplate.name": "\uCD5C\uC0C1\uC704 \uC218\uC900 \uD15C\uD50C\uB9BF",
  "setting.topTemplate.desc": '\uCD5C\uC0C1\uC704 \uC81C\uBAA9\uC758 \uBC88\uD638 \uC8FC\uC704\uC5D0 \uBD99\uB294 \uD14D\uC2A4\uD2B8\uC774\uBA70, {n}\uC774 \uBC88\uD638\uC785\uB2C8\uB2E4. "Chapter {n}."\uC740 "Chapter 1. Intro"\uAC00 \uB429\uB2C8\uB2E4. {n} \uB4A4\uC758 \uD14D\uC2A4\uD2B8\uB294 \uAD6C\uBD84\uC790\uB97C \uB300\uC2E0\uD558\uBA70, \uC5C6\uC73C\uBA74("Chapter {n}") \uAD6C\uBD84\uC790\uAC00 \uADF8\uB300\uB85C \uB4A4\uB530\uB985\uB2C8\uB2E4. \uB2E4\uC2DC \uBC88\uD638\uB97C \uB9E4\uAE30\uBA74 \uC774\uC804 \uD15C\uD50C\uB9BF\uC774 \uC4F4 \uD14D\uC2A4\uD2B8\uB97C \uB300\uCCB4\uD569\uB2C8\uB2E4.',
  "setting.otherTemplate.name": "\uD558\uC704 \uC218\uC900 \uD15C\uD50C\uB9BF",
  "setting.otherTemplate.desc": '\uCD5C\uC0C1\uC704 \uC544\uB798\uC758 \uBAA8\uB4E0 \uC81C\uBAA9\uC5D0 \uB611\uAC19\uC774 \uC801\uC6A9\uB418\uBA70, {n}\uC740 \uC804\uCCB4 \uBC88\uD638\uC785\uB2C8\uB2E4. "Section {n}"\uC740 "Section 1.2"\uAC00 \uB429\uB2C8\uB2E4.',
  "setting.readFrontMatter.name": "Follow Number Headings properties",
  "setting.readFrontMatter.desc": 'Number Headings \uD50C\uB7EC\uADF8\uC778\uC774 \uC4F0\uB294 \uBC29\uC2DD\uC73C\uB85C \uC18D\uC131\uC5D0 "number headings" \uD56D\uBAA9\uC774 \uC788\uB294 \uB178\uD2B8\uB294 \uADF8 \uD56D\uBAA9\uC774 \uB9D0\uD558\uB294 \uB300\uB85C \uBC88\uD638\uAC00 \uB9E4\uACA8\uC9C0\uBA70, "number headings: off"\uB294 \uB178\uD2B8\uB97C \uADF8\uB300\uB85C \uB461\uB2C8\uB2E4.',
  "setting.updateLinks.name": "\uB2E4\uB978 \uB178\uD2B8\uC758 \uB9C1\uD06C \uC5C5\uB370\uC774\uD2B8",
  "setting.updateLinks.desc": "\uC81C\uBAA9 \uBC88\uD638\uAC00 \uBC14\uB00C\uBA74 \uBCF4\uAD00\uD568\uC758 \uB2E4\uB978 \uB178\uD2B8\uC5D0 \uC788\uB294 \uD574\uB2F9 \uB9C1\uD06C\uB97C \uB2E4\uC2DC \uC368\uC11C \uACC4\uC18D \uB3D9\uC791\uD558\uAC8C \uD569\uB2C8\uB2E4. \uC774 \uB178\uD2B8 \uC548\uC758 \uB9C1\uD06C\uB294 \uD56D\uC0C1 \uC5C5\uB370\uC774\uD2B8\uB429\uB2C8\uB2E4.",
  "command.addFolderRule": "\uC774 \uB178\uD2B8\uC758 \uD3F4\uB354\uC5D0 \uBC88\uD638 \uB9E4\uAE30\uAE30 \uADDC\uCE59 \uCD94\uAC00",
  "notice.folderOff": "{folder} \uD3F4\uB354 \uADDC\uCE59\uC774 \uBC88\uD638 \uB9E4\uAE30\uAE30\uB97C \uB044\uBBC0\uB85C \uC774 \uB178\uD2B8\uC758 \uC81C\uBAA9\uC740 \uAC74\uB4DC\uB9AC\uC9C0 \uC54A\uC558\uC2B5\uB2C8\uB2E4.",
  "setting.folderRules.name": "\uD3F4\uB354 \uADDC\uCE59",
  "setting.folderRules.desc": '\uD3F4\uB354\uC5D0 \uACE0\uC720\uD55C \uBC88\uD638 \uB9E4\uAE30\uAE30\uB97C \uC9C0\uC815\uD569\uB2C8\uB2E4. \uADDC\uCE59\uC740 \uB178\uD2B8\uC758 "number headings" \uC18D\uC131\uACFC \uAC19\uC740 \uD615\uC2DD\uC73C\uB85C \uC501\uB2C8\uB2E4 (A.1, _.1.1, off \uB4F1). \uAC00\uC7A5 \uAE4A\uC740 \uD3F4\uB354\uAC00 \uC6B0\uC120\uD558\uBA70, \uB178\uD2B8 \uC790\uCCB4\uC758 \uC18D\uC131\uC740 \uBAA8\uB4E0 \uADDC\uCE59\uBCF4\uB2E4 \uC6B0\uC120\uD569\uB2C8\uB2E4.',
  "setting.folderRules.button": "\uADDC\uCE59 \uD3B8\uC9D1",
  "folderRules.title": "\uD3F4\uB354 \uADDC\uCE59",
  "folderRules.empty": "\uC544\uC9C1 \uD3F4\uB354 \uADDC\uCE59\uC774 \uC5C6\uC2B5\uB2C8\uB2E4.",
  "folderRules.add": "\uADDC\uCE59 \uCD94\uAC00",
  "folderRules.choose": "\uD3F4\uB354 \uC120\uD0DD",
  "folderRules.valuePlaceholder": "\uBC88\uD638 \uB9E4\uAE30\uAE30 (\uC608: A.1 \uB610\uB294 off)",
  "folderRules.show.inherit": "\uD654\uBA74 \uBC88\uD638: \uC124\uC815\uC5D0 \uB530\uB984",
  "folderRules.show.on": "\uD654\uBA74 \uBC88\uD638: \uCF1C\uC9D0",
  "folderRules.show.off": "\uD654\uBA74 \uBC88\uD638: \uAEBC\uC9D0",
  "folderRules.missing": "\uD3F4\uB354\uB97C \uCC3E\uC744 \uC218 \uC5C6\uC74C",
  "folderRules.delete": "\uADDC\uCE59 \uC0AD\uC81C",
  "folderRules.up": "\uC704\uB85C",
  "folderRules.down": "\uC544\uB798\uB85C",
  "command.numberFolder": "\uD3F4\uB354\uC758 \uC81C\uBAA9\uC5D0 \uBC88\uD638 \uB9E4\uAE30\uAE30\u2026",
  "command.removeFolder": "\uD3F4\uB354\uC758 \uC81C\uBAA9 \uBC88\uD638 \uC81C\uAC70\u2026",
  "batch.titleNumber": "{folder}\uC758 \uC81C\uBAA9\uC5D0 \uBC88\uD638 \uB9E4\uAE30\uAE30",
  "batch.titleRemove": "{folder}\uC758 \uC81C\uBAA9 \uBC88\uD638 \uC81C\uAC70",
  "batch.summary": "{notes}\uAC1C \uB178\uD2B8\uAC00 \uBCC0\uACBD\uB429\uB2C8\uB2E4(\uC81C\uBAA9 \uCD1D {headings}\uAC1C).",
  "batch.none": "\uC774 \uD3F4\uB354\uC5D0\uB294 \uBCC0\uACBD\uD560 \uB178\uD2B8\uAC00 \uC5C6\uC2B5\uB2C8\uB2E4.",
  "batch.skipped": "{count}\uAC1C \uB178\uD2B8\uB294 \uADF8\uB300\uB85C \uB461\uB2C8\uB2E4. \uBC88\uD638 \uB9E4\uAE30\uAE30\uAC00 \uAEBC\uC838 \uC788\uAC70\uB098 \uB2E4\uB978 \uD50C\uB7EC\uADF8\uC778\uC774 \uBC88\uD638\uB97C \uB9E4\uAE41\uB2C8\uB2E4.",
  "batch.warning": "\uB514\uC2A4\uD06C\uC758 \uD30C\uC77C\uC774 \uBCC0\uACBD\uB418\uBA70 \uD55C \uBC88\uC758 \uC2E4\uD589 \uCDE8\uC18C\uB85C\uB294 \uB418\uB3CC\uB9B4 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4. \uD655\uC2E0\uC774 \uC5C6\uC73C\uBA74 \uBA3C\uC800 \uBC31\uC5C5\uD558\uC138\uC694.",
  "batch.apply": "\uC801\uC6A9",
  "batch.cancel": "\uCDE8\uC18C",
  "batch.done": "\uB178\uD2B8 {notes}\uAC1C\uC758 \uC81C\uBAA9 {headings}\uAC1C\uB97C \uBCC0\uACBD\uD588\uC2B5\uB2C8\uB2E4."
};
var ko_default = ko;

// src/locales/pt-BR.ts
var ptBR = {
  // Commands
  "command.toggleShownNumbers": "Mostrar ou ocultar a numera\xE7\xE3o dos t\xEDtulos (sem alterar as notas)",
  "command.insertLiveContents": "Inserir \xEDndice din\xE2mico",
  "command.copyWithNumbers": "Copiar esta nota com a numera\xE7\xE3o dos t\xEDtulos",
  "command.numberHeadings": "Numerar os t\xEDtulos desta nota",
  "command.removeNumbers": "Remover a numera\xE7\xE3o dos t\xEDtulos desta nota",
  "command.tableOfContents": "Inserir ou atualizar o \xEDndice",
  "command.saveToProperties": "Salvar as configura\xE7\xF5es de numera\xE7\xE3o nas propriedades desta nota",
  // Notices
  "notice.showingNumbers": "Mostrando a numera\xE7\xE3o dos t\xEDtulos. Suas notas n\xE3o foram alteradas.",
  "notice.hidingNumbers": "A numera\xE7\xE3o dos t\xEDtulos n\xE3o \xE9 mais mostrada.",
  "notice.copied": "A nota foi copiada com os t\xEDtulos numerados. A nota em si n\xE3o foi alterada.",
  "setting.proHints.name": "Mostrar dicas Pro",
  "setting.proHints.desc": "De vez em quando, uma linha sobre o Section Numbering Pro (pago) bem onde ajudaria, no m\xE1ximo uma vez a cada 14 dias por lugar. Texto fixo: sem rede e sem rastreamento.",
  "proHint.export": "Vai enviar isto para o Word ou LaTeX? O Section Numbering Pro exporta arquivos numerados do Word, Pandoc e LaTeX e mant\xE9m as refer\xEAncias cruzadas corretas entre v\xE1rias notas.",
  "proHint.more": "Saiba mais",
  "proHint.off": "N\xE3o mostrar novamente",
  "notice.clipboardFailed": "N\xE3o foi poss\xEDvel escrever na \xE1rea de transfer\xEAncia.",
  "notice.contentsUpdated": "\xCDndice atualizado.",
  "notice.contentsUpToDate": "O \xEDndice est\xE1 atualizado.",
  "notice.contentsInserted": "\xCDndice inserido. Numerar os t\xEDtulos o mant\xE9m atualizado.",
  "notice.propertiesSaved": "Configura\xE7\xF5es de numera\xE7\xE3o salvas nas propriedades desta nota.",
  "notice.propertiesSavedNotFollowed": 'Configura\xE7\xF5es de numera\xE7\xE3o salvas nas propriedades desta nota. Elas s\xF3 valem enquanto "Follow Number Headings properties" estiver ativado.',
  "notice.propertiesFailed": "N\xE3o foi poss\xEDvel escrever as propriedades desta nota. Verifique se s\xE3o YAML v\xE1lido.",
  "notice.noteOff": 'Esta nota tem "number headings: off" nas propriedades, ent\xE3o seus t\xEDtulos foram deixados como estavam.',
  "notice.claimed": "{owner} numbers this note, so its headings were left alone.",
  "notice.embedRepeated": '"{note}" is embedded more than once in this note, so its headings are not numbered.',
  "notice.embedCycle": "An embed in this note leads back to a note already being read, so it was left out of the numbering.",
  "notice.unknownProfile": 'This note has "numbering profile: {profile}" in its properties and no active plugin handles it, so its headings were left alone.',
  "notice.nothingToChangeContentsUpdated": "Nenhum t\xEDtulo precisou de altera\xE7\xE3o. \xCDndice atualizado.",
  "notice.nothingToChange": "Nenhum t\xEDtulo precisou de altera\xE7\xE3o.",
  "notice.numbered.one": "1 t\xEDtulo numerado.",
  "notice.numbered.other": "{count} t\xEDtulos numerados.",
  "notice.removed.one": "Numera\xE7\xE3o removida de 1 t\xEDtulo.",
  "notice.removed.other": "Numera\xE7\xE3o removida de {count} t\xEDtulos.",
  "notice.linksUpdated.one": "1 link atualizado em 1 outra nota.",
  "notice.linksUpdated.manyInOne": "{links} links atualizados em 1 outra nota.",
  "notice.linksUpdated.manyInMany": "{links} links atualizados em {notes} outras notas.",
  // The live table of contents
  "contents.empty": "Ainda n\xE3o h\xE1 t\xEDtulos para listar.",
  // Dropdown options
  "option.automatic": "Autom\xE1tico",
  "option.level": "T\xEDtulo {level}",
  "option.chineseNumerals": "\u4E00, \u4E8C, \u4E09 (chin\xEAs)",
  "option.headingExample": "T\xEDtulo",
  // Settings
  "setting.showNumbers.name": "Mostrar n\xFAmeros sem alterar as notas",
  "setting.showNumbers.desc": 'Desenha os n\xFAmeros na frente dos t\xEDtulos, no editor e na visualiza\xE7\xE3o de leitura, sem escrev\xEA-los na nota. Os links continuam funcionando sem nada para reescrever. Uma nota cujos t\xEDtulos j\xE1 t\xEAm n\xFAmeros escritos, ou cujas propriedades dizem "number headings: off", fica como est\xE1.',
  "setting.followEmbeds.name": "Numerar atrav\xE9s de notas incorporadas",
  "setting.followEmbeds.desc": "Continua os n\xFAmeros exibidos atrav\xE9s das notas incorporadas com ![[nota]] ou ![[nota#Se\xE7\xE3o]], na leitura e no sum\xE1rio din\xE2mico. Apenas exibi\xE7\xE3o: nenhuma nota \xE9 alterada. Uma nota incorporada mais de uma vez n\xE3o \xE9 numerada. Requer exibir os n\xFAmeros sem alterar as notas.",
  "setting.showInOutline.name": "Mostrar n\xFAmeros no Sum\xE1rio",
  "setting.showInOutline.desc": "Quando os n\xFAmeros s\xE3o mostrados sem alterar as notas, tamb\xE9m os mostra na frente dos t\xEDtulos na barra lateral do Sum\xE1rio. N\xE3o tem efeito em notas cujos n\xFAmeros est\xE3o escritos no texto, que o Sum\xE1rio j\xE1 mostra.",
  "setting.autoNumber.name": "Manter os n\xFAmeros atualizados enquanto voc\xEA escreve",
  "setting.autoNumber.desc": "Quando voc\xEA pausa a digita\xE7\xE3o, uma nota que j\xE1 tem n\xFAmeros escritos \xE9 renumerada, com o sum\xE1rio, em um \xFAnico passo que um s\xF3 desfazer reverte. Os links em outras notas acompanham quando voc\xEA sai da nota. Uma nota cuja propriedade number headings inclui auto \xE9 mantida atualizada mesmo com isto desativado.",
  "setting.firstLevel.name": "Primeiro n\xEDvel numerado",
  "setting.firstLevel.desc": "O n\xEDvel de t\xEDtulo que recebe um \xFAnico n\xFAmero. Autom\xE1tico usa o t\xEDtulo de n\xEDvel mais alto de cada nota. T\xEDtulos de n\xEDvel mais alto ficam sem n\xFAmero e reiniciam a contagem.",
  "setting.maxLevel.name": "\xDAltimo n\xEDvel numerado",
  "setting.maxLevel.desc": "T\xEDtulos mais profundos s\xE3o deixados como est\xE3o.",
  "setting.topStyle.name": "N\xFAmeros do n\xEDvel superior",
  "setting.topStyle.desc": "Como o primeiro n\xFAmero \xE9 escrito.",
  "setting.otherStyle.name": "N\xFAmeros dos n\xEDveis inferiores",
  "setting.otherStyle.desc": "Como cada n\xFAmero depois do primeiro \xE9 escrito.",
  "setting.separator.name": "Separador",
  "setting.separator.desc": 'O que vem depois do n\xFAmero. Sem separador, um t\xEDtulo que j\xE1 come\xE7a com um n\xFAmero, como "2024 in review", \xE9 tomado como numerado e o perde.',
  "setting.skipAnchor.name": "\xC2ncora para ignorar",
  "setting.skipAnchor.desc": 'Um t\xEDtulo cuja linha termina com este id de bloco, como "## Preface ^skipped", n\xE3o \xE9 numerado e n\xE3o ocupa n\xFAmero. Fica fora do \xEDndice. Deixe vazio para desativar a omiss\xE3o.',
  "setting.topTemplate.name": "Modelo do n\xEDvel superior",
  "setting.topTemplate.desc": 'Texto em volta do n\xFAmero dos t\xEDtulos de n\xEDvel superior, com {n} para o n\xFAmero: "Chapter {n}." resulta em "Chapter 1. Intro". O texto depois de {n} substitui o separador; sem ele ("Chapter {n}"), o separador continua depois. Numerar de novo substitui o texto escrito por um modelo anterior.',
  "setting.otherTemplate.name": "Modelo dos n\xEDveis inferiores",
  "setting.otherTemplate.desc": 'O mesmo para cada t\xEDtulo abaixo do n\xEDvel superior, onde {n} \xE9 o n\xFAmero inteiro, como em "Section {n}" para "Section 1.2".',
  "setting.readFrontMatter.name": "Follow Number Headings properties",
  "setting.readFrontMatter.desc": 'Uma nota cujas propriedades t\xEAm uma entrada "number headings", como o plugin Number Headings a escreve, \xE9 numerada do jeito que essa entrada diz, e "number headings: off" deixa a nota em paz.',
  "setting.updateLinks.name": "Atualizar links em outras notas",
  "setting.updateLinks.desc": "Quando um t\xEDtulo \xE9 renumerado, reescreve os links para ele no restante do cofre para que continuem funcionando. Os links dentro da pr\xF3pria nota s\xE3o sempre atualizados.",
  "command.addFolderRule": "Adicionar uma regra de numera\xE7\xE3o para a pasta desta nota",
  "notice.folderOff": "A regra da pasta {folder} desativa a numera\xE7\xE3o, ent\xE3o os t\xEDtulos desta nota foram deixados como estavam.",
  "setting.folderRules.name": "Regras por pasta",
  "setting.folderRules.desc": 'D\xEA a uma pasta a sua pr\xF3pria numera\xE7\xE3o. Uma regra \xE9 escrita como a propriedade "number headings" de uma nota (A.1, _.1.1, off, ...). Vence a pasta mais profunda, e a propriedade da nota vence qualquer regra.',
  "setting.folderRules.button": "Editar regras",
  "folderRules.title": "Regras por pasta",
  "folderRules.empty": "Ainda n\xE3o h\xE1 regras por pasta.",
  "folderRules.add": "Adicionar regra",
  "folderRules.choose": "Escolher pasta",
  "folderRules.valuePlaceholder": "Numera\xE7\xE3o, p. ex. A.1 ou off",
  "folderRules.show.inherit": "N\xFAmeros na tela: conforme o ajuste",
  "folderRules.show.on": "N\xFAmeros na tela: ligados",
  "folderRules.show.off": "N\xFAmeros na tela: desligados",
  "folderRules.missing": "pasta n\xE3o encontrada",
  "folderRules.delete": "Excluir regra",
  "folderRules.up": "Subir",
  "folderRules.down": "Descer",
  "command.numberFolder": "Numerar os t\xEDtulos de uma pasta\u2026",
  "command.removeFolder": "Remover os n\xFAmeros dos t\xEDtulos de uma pasta\u2026",
  "batch.titleNumber": "Numerar t\xEDtulos em {folder}",
  "batch.titleRemove": "Remover n\xFAmeros de t\xEDtulos em {folder}",
  "batch.summary": "{notes} notas seriam alteradas ({headings} t\xEDtulos no total).",
  "batch.none": "Nenhuma nota desta pasta precisa de altera\xE7\xE3o.",
  "batch.skipped": "{count} notas ficam como est\xE3o: a numera\xE7\xE3o est\xE1 desativada para elas, ou outro plugin as numera.",
  "batch.warning": "Isto altera os arquivos no disco, e um \xFAnico desfazer n\xE3o o reverte. Fa\xE7a um backup antes se tiver d\xFAvida.",
  "batch.apply": "Aplicar",
  "batch.cancel": "Cancelar",
  "batch.done": "{headings} t\xEDtulos alterados em {notes} notas."
};
var pt_BR_default = ptBR;

// src/locales/ru.ts
var ru = {
  // Commands
  "command.toggleShownNumbers": "\u041F\u043E\u043A\u0430\u0437\u0430\u0442\u044C \u0438\u043B\u0438 \u0441\u043A\u0440\u044B\u0442\u044C \u043D\u043E\u043C\u0435\u0440\u0430 \u0437\u0430\u0433\u043E\u043B\u043E\u0432\u043A\u043E\u0432 (\u0431\u0435\u0437 \u0438\u0437\u043C\u0435\u043D\u0435\u043D\u0438\u044F \u0437\u0430\u043C\u0435\u0442\u043E\u043A)",
  "command.insertLiveContents": "\u0412\u0441\u0442\u0430\u0432\u0438\u0442\u044C \u0434\u0438\u043D\u0430\u043C\u0438\u0447\u0435\u0441\u043A\u043E\u0435 \u043E\u0433\u043B\u0430\u0432\u043B\u0435\u043D\u0438\u0435",
  "command.copyWithNumbers": "\u0421\u043A\u043E\u043F\u0438\u0440\u043E\u0432\u0430\u0442\u044C \u044D\u0442\u0443 \u0437\u0430\u043C\u0435\u0442\u043A\u0443 \u0441 \u043D\u043E\u043C\u0435\u0440\u0430\u043C\u0438 \u0437\u0430\u0433\u043E\u043B\u043E\u0432\u043A\u043E\u0432",
  "command.numberHeadings": "\u041F\u0440\u043E\u043D\u0443\u043C\u0435\u0440\u043E\u0432\u0430\u0442\u044C \u0437\u0430\u0433\u043E\u043B\u043E\u0432\u043A\u0438 \u0432 \u044D\u0442\u043E\u0439 \u0437\u0430\u043C\u0435\u0442\u043A\u0435",
  "command.removeNumbers": "\u0423\u0434\u0430\u043B\u0438\u0442\u044C \u043D\u043E\u043C\u0435\u0440\u0430 \u0437\u0430\u0433\u043E\u043B\u043E\u0432\u043A\u043E\u0432 \u0432 \u044D\u0442\u043E\u0439 \u0437\u0430\u043C\u0435\u0442\u043A\u0435",
  "command.tableOfContents": "\u0412\u0441\u0442\u0430\u0432\u0438\u0442\u044C \u0438\u043B\u0438 \u043E\u0431\u043D\u043E\u0432\u0438\u0442\u044C \u043E\u0433\u043B\u0430\u0432\u043B\u0435\u043D\u0438\u0435",
  "command.saveToProperties": "\u0421\u043E\u0445\u0440\u0430\u043D\u0438\u0442\u044C \u043D\u0430\u0441\u0442\u0440\u043E\u0439\u043A\u0438 \u043D\u0443\u043C\u0435\u0440\u0430\u0446\u0438\u0438 \u0432 \u0441\u0432\u043E\u0439\u0441\u0442\u0432\u0430\u0445 \u044D\u0442\u043E\u0439 \u0437\u0430\u043C\u0435\u0442\u043A\u0438",
  // Notices
  "notice.showingNumbers": "\u041D\u043E\u043C\u0435\u0440\u0430 \u0437\u0430\u0433\u043E\u043B\u043E\u0432\u043A\u043E\u0432 \u043F\u043E\u043A\u0430\u0437\u0430\u043D\u044B. \u0412\u0430\u0448\u0438 \u0437\u0430\u043C\u0435\u0442\u043A\u0438 \u043D\u0435 \u0438\u0437\u043C\u0435\u043D\u0435\u043D\u044B.",
  "notice.hidingNumbers": "\u041D\u043E\u043C\u0435\u0440\u0430 \u0437\u0430\u0433\u043E\u043B\u043E\u0432\u043A\u043E\u0432 \u0431\u043E\u043B\u044C\u0448\u0435 \u043D\u0435 \u043F\u043E\u043A\u0430\u0437\u044B\u0432\u0430\u044E\u0442\u0441\u044F.",
  "notice.copied": "\u0417\u0430\u043C\u0435\u0442\u043A\u0430 \u0441\u043A\u043E\u043F\u0438\u0440\u043E\u0432\u0430\u043D\u0430 \u0441 \u043F\u0440\u043E\u043D\u0443\u043C\u0435\u0440\u043E\u0432\u0430\u043D\u043D\u044B\u043C\u0438 \u0437\u0430\u0433\u043E\u043B\u043E\u0432\u043A\u0430\u043C\u0438. \u0421\u0430\u043C\u0430 \u0437\u0430\u043C\u0435\u0442\u043A\u0430 \u043D\u0435 \u0438\u0437\u043C\u0435\u043D\u0435\u043D\u0430.",
  "setting.proHints.name": "\u041F\u043E\u043A\u0430\u0437\u044B\u0432\u0430\u0442\u044C \u043F\u043E\u0434\u0441\u043A\u0430\u0437\u043A\u0438 \u043E Pro",
  "setting.proHints.desc": "\u0412\u0440\u0435\u043C\u044F \u043E\u0442 \u0432\u0440\u0435\u043C\u0435\u043D\u0438 \u043E\u0434\u043D\u0430 \u0441\u0442\u0440\u043E\u043A\u0430 \u043E Section Numbering Pro (\u043F\u043B\u0430\u0442\u043D\u044B\u0439) \u0442\u0430\u043C, \u0433\u0434\u0435 \u043E\u043D\u0430 \u043C\u043E\u0436\u0435\u0442 \u043F\u0440\u0438\u0433\u043E\u0434\u0438\u0442\u044C\u0441\u044F, \u043D\u0435 \u0447\u0430\u0449\u0435 \u043E\u0434\u043D\u043E\u0433\u043E \u0440\u0430\u0437\u0430 \u0432 14 \u0434\u043D\u0435\u0439 \u0434\u043B\u044F \u043A\u0430\u0436\u0434\u043E\u0433\u043E \u043C\u0435\u0441\u0442\u0430. \u0424\u0438\u043A\u0441\u0438\u0440\u043E\u0432\u0430\u043D\u043D\u044B\u0439 \u0442\u0435\u043A\u0441\u0442: \u0431\u0435\u0437 \u0441\u0435\u0442\u0438 \u0438 \u0431\u0435\u0437 \u043E\u0442\u0441\u043B\u0435\u0436\u0438\u0432\u0430\u043D\u0438\u044F.",
  "proHint.export": "\u041E\u0442\u043F\u0440\u0430\u0432\u043B\u044F\u0435\u0442\u0435 \u044D\u0442\u043E \u0432 Word \u0438\u043B\u0438 LaTeX? Section Numbering Pro \u044D\u043A\u0441\u043F\u043E\u0440\u0442\u0438\u0440\u0443\u0435\u0442 \u043D\u0443\u043C\u0435\u0440\u043E\u0432\u0430\u043D\u043D\u044B\u0435 \u0444\u0430\u0439\u043B\u044B Word, Pandoc \u0438 LaTeX \u0438 \u0441\u043E\u0445\u0440\u0430\u043D\u044F\u0435\u0442 \u0432\u0435\u0440\u043D\u044B\u0435 \u043F\u0435\u0440\u0435\u043A\u0440\u0451\u0441\u0442\u043D\u044B\u0435 \u0441\u0441\u044B\u043B\u043A\u0438 \u043C\u0435\u0436\u0434\u0443 \u043D\u0435\u0441\u043A\u043E\u043B\u044C\u043A\u0438\u043C\u0438 \u0437\u0430\u043C\u0435\u0442\u043A\u0430\u043C\u0438.",
  "proHint.more": "\u041F\u043E\u0434\u0440\u043E\u0431\u043D\u0435\u0435",
  "proHint.off": "\u0411\u043E\u043B\u044C\u0448\u0435 \u043D\u0435 \u043F\u043E\u043A\u0430\u0437\u044B\u0432\u0430\u0442\u044C",
  "notice.clipboardFailed": "\u041D\u0435 \u0443\u0434\u0430\u043B\u043E\u0441\u044C \u0437\u0430\u043F\u0438\u0441\u0430\u0442\u044C \u0432 \u0431\u0443\u0444\u0435\u0440 \u043E\u0431\u043C\u0435\u043D\u0430.",
  "notice.contentsUpdated": "\u041E\u0433\u043B\u0430\u0432\u043B\u0435\u043D\u0438\u0435 \u043E\u0431\u043D\u043E\u0432\u043B\u0435\u043D\u043E.",
  "notice.contentsUpToDate": "\u041E\u0433\u043B\u0430\u0432\u043B\u0435\u043D\u0438\u0435 \u0430\u043A\u0442\u0443\u0430\u043B\u044C\u043D\u043E.",
  "notice.contentsInserted": "\u041E\u0433\u043B\u0430\u0432\u043B\u0435\u043D\u0438\u0435 \u0432\u0441\u0442\u0430\u0432\u043B\u0435\u043D\u043E. \u041D\u0443\u043C\u0435\u0440\u0430\u0446\u0438\u044F \u0437\u0430\u0433\u043E\u043B\u043E\u0432\u043A\u043E\u0432 \u043F\u043E\u0434\u0434\u0435\u0440\u0436\u0438\u0432\u0430\u0435\u0442 \u0435\u0433\u043E \u0430\u043A\u0442\u0443\u0430\u043B\u044C\u043D\u044B\u043C.",
  "notice.propertiesSaved": "\u041D\u0430\u0441\u0442\u0440\u043E\u0439\u043A\u0438 \u043D\u0443\u043C\u0435\u0440\u0430\u0446\u0438\u0438 \u0441\u043E\u0445\u0440\u0430\u043D\u0435\u043D\u044B \u0432 \u0441\u0432\u043E\u0439\u0441\u0442\u0432\u0430\u0445 \u044D\u0442\u043E\u0439 \u0437\u0430\u043C\u0435\u0442\u043A\u0438.",
  "notice.propertiesSavedNotFollowed": "\u041D\u0430\u0441\u0442\u0440\u043E\u0439\u043A\u0438 \u043D\u0443\u043C\u0435\u0440\u0430\u0446\u0438\u0438 \u0441\u043E\u0445\u0440\u0430\u043D\u0435\u043D\u044B \u0432 \u0441\u0432\u043E\u0439\u0441\u0442\u0432\u0430\u0445 \u044D\u0442\u043E\u0439 \u0437\u0430\u043C\u0435\u0442\u043A\u0438. \u041E\u043D\u0438 \u0434\u0435\u0439\u0441\u0442\u0432\u0443\u044E\u0442, \u0442\u043E\u043B\u044C\u043A\u043E \u043F\u043E\u043A\u0430 \u0432\u043A\u043B\u044E\u0447\u0435\u043D\u043E \xABFollow Number Headings properties\xBB.",
  "notice.propertiesFailed": "\u041D\u0435 \u0443\u0434\u0430\u043B\u043E\u0441\u044C \u0437\u0430\u043F\u0438\u0441\u0430\u0442\u044C \u0441\u0432\u043E\u0439\u0441\u0442\u0432\u0430 \u044D\u0442\u043E\u0439 \u0437\u0430\u043C\u0435\u0442\u043A\u0438. \u041F\u0440\u043E\u0432\u0435\u0440\u044C\u0442\u0435, \u0447\u0442\u043E \u044D\u0442\u043E \u043A\u043E\u0440\u0440\u0435\u043A\u0442\u043D\u044B\u0439 YAML.",
  "notice.noteOff": '\u0412 \u0441\u0432\u043E\u0439\u0441\u0442\u0432\u0430\u0445 \u044D\u0442\u043E\u0439 \u0437\u0430\u043C\u0435\u0442\u043A\u0438 \u0435\u0441\u0442\u044C "number headings: off", \u043F\u043E\u044D\u0442\u043E\u043C\u0443 \u0435\u0451 \u0437\u0430\u0433\u043E\u043B\u043E\u0432\u043A\u0438 \u043D\u0435 \u0442\u0440\u043E\u043D\u0443\u0442\u044B.',
  "notice.claimed": "{owner} numbers this note, so its headings were left alone.",
  "notice.embedRepeated": '"{note}" is embedded more than once in this note, so its headings are not numbered.',
  "notice.embedCycle": "An embed in this note leads back to a note already being read, so it was left out of the numbering.",
  "notice.unknownProfile": 'This note has "numbering profile: {profile}" in its properties and no active plugin handles it, so its headings were left alone.',
  "notice.nothingToChangeContentsUpdated": "\u041D\u0438 \u043E\u0434\u0438\u043D \u0437\u0430\u0433\u043E\u043B\u043E\u0432\u043E\u043A \u043C\u0435\u043D\u044F\u0442\u044C \u043D\u0435 \u043F\u043E\u0442\u0440\u0435\u0431\u043E\u0432\u0430\u043B\u043E\u0441\u044C. \u041E\u0433\u043B\u0430\u0432\u043B\u0435\u043D\u0438\u0435 \u043E\u0431\u043D\u043E\u0432\u043B\u0435\u043D\u043E.",
  "notice.nothingToChange": "\u041D\u0438 \u043E\u0434\u0438\u043D \u0437\u0430\u0433\u043E\u043B\u043E\u0432\u043E\u043A \u043C\u0435\u043D\u044F\u0442\u044C \u043D\u0435 \u043F\u043E\u0442\u0440\u0435\u0431\u043E\u0432\u0430\u043B\u043E\u0441\u044C.",
  "notice.numbered.one": "\u041F\u0440\u043E\u043D\u0443\u043C\u0435\u0440\u043E\u0432\u0430\u043D 1 \u0437\u0430\u0433\u043E\u043B\u043E\u0432\u043E\u043A.",
  "notice.numbered.other": "\u041F\u0440\u043E\u043D\u0443\u043C\u0435\u0440\u043E\u0432\u0430\u043D\u043E \u0437\u0430\u0433\u043E\u043B\u043E\u0432\u043A\u043E\u0432: {count}.",
  "notice.removed.one": "\u041D\u043E\u043C\u0435\u0440 \u0443\u0434\u0430\u043B\u0451\u043D \u0443 1 \u0437\u0430\u0433\u043E\u043B\u043E\u0432\u043A\u0430.",
  "notice.removed.other": "\u041D\u043E\u043C\u0435\u0440\u0430 \u0443\u0434\u0430\u043B\u0435\u043D\u044B \u0443 \u0437\u0430\u0433\u043E\u043B\u043E\u0432\u043A\u043E\u0432: {count}.",
  "notice.linksUpdated.one": "\u041E\u0431\u043D\u043E\u0432\u043B\u0435\u043D\u0430 1 \u0441\u0441\u044B\u043B\u043A\u0430 \u0432 1 \u0434\u0440\u0443\u0433\u043E\u0439 \u0437\u0430\u043C\u0435\u0442\u043A\u0435.",
  "notice.linksUpdated.manyInOne": "\u041E\u0431\u043D\u043E\u0432\u043B\u0435\u043D\u043E \u0441\u0441\u044B\u043B\u043E\u043A: {links}, \u0432 1 \u0434\u0440\u0443\u0433\u043E\u0439 \u0437\u0430\u043C\u0435\u0442\u043A\u0435.",
  "notice.linksUpdated.manyInMany": "\u041E\u0431\u043D\u043E\u0432\u043B\u0435\u043D\u043E \u0441\u0441\u044B\u043B\u043E\u043A: {links}, \u0432 \u0434\u0440\u0443\u0433\u0438\u0445 \u0437\u0430\u043C\u0435\u0442\u043A\u0430\u0445: {notes}.",
  // The live table of contents
  "contents.empty": "\u041F\u043E\u043A\u0430 \u043D\u0435\u0442 \u0437\u0430\u0433\u043E\u043B\u043E\u0432\u043A\u043E\u0432 \u0434\u043B\u044F \u0441\u043F\u0438\u0441\u043A\u0430.",
  // Dropdown options
  "option.automatic": "\u0410\u0432\u0442\u043E\u043C\u0430\u0442\u0438\u0447\u0435\u0441\u043A\u0438",
  "option.level": "\u0417\u0430\u0433\u043E\u043B\u043E\u0432\u043E\u043A {level}",
  "option.chineseNumerals": "\u4E00, \u4E8C, \u4E09 (\u043A\u0438\u0442\u0430\u0439\u0441\u043A\u0438\u0435)",
  "option.headingExample": "\u0417\u0430\u0433\u043E\u043B\u043E\u0432\u043E\u043A",
  // Settings
  "setting.showNumbers.name": "\u041F\u043E\u043A\u0430\u0437\u044B\u0432\u0430\u0442\u044C \u043D\u043E\u043C\u0435\u0440\u0430, \u043D\u0435 \u0438\u0437\u043C\u0435\u043D\u044F\u044F \u0437\u0430\u043C\u0435\u0442\u043A\u0438",
  "setting.showNumbers.desc": '\u0420\u0438\u0441\u0443\u0435\u0442 \u043D\u043E\u043C\u0435\u0440\u0430 \u043F\u0435\u0440\u0435\u0434 \u0437\u0430\u0433\u043E\u043B\u043E\u0432\u043A\u0430\u043C\u0438 \u0432 \u0440\u0435\u0434\u0430\u043A\u0442\u043E\u0440\u0435 \u0438 \u0432 \u0440\u0435\u0436\u0438\u043C\u0435 \u043F\u0440\u043E\u0441\u043C\u043E\u0442\u0440\u0430, \u043D\u0435 \u0437\u0430\u043F\u0438\u0441\u044B\u0432\u0430\u044F \u0438\u0445 \u0432 \u0437\u0430\u043C\u0435\u0442\u043A\u0443. \u0421\u0441\u044B\u043B\u043A\u0438 \u043F\u0440\u043E\u0434\u043E\u043B\u0436\u0430\u044E\u0442 \u0440\u0430\u0431\u043E\u0442\u0430\u0442\u044C, \u043F\u0435\u0440\u0435\u043F\u0438\u0441\u044B\u0432\u0430\u0442\u044C \u043D\u0438\u0447\u0435\u0433\u043E \u043D\u0435 \u043D\u0443\u0436\u043D\u043E. \u0417\u0430\u043C\u0435\u0442\u043A\u0430, \u0443 \u0437\u0430\u0433\u043E\u043B\u043E\u0432\u043A\u043E\u0432 \u043A\u043E\u0442\u043E\u0440\u043E\u0439 \u043D\u043E\u043C\u0435\u0440\u0430 \u0443\u0436\u0435 \u043D\u0430\u043F\u0438\u0441\u0430\u043D\u044B, \u0438\u043B\u0438 \u0432 \u0441\u0432\u043E\u0439\u0441\u0442\u0432\u0430\u0445 \u043A\u043E\u0442\u043E\u0440\u043E\u0439 \u0443\u043A\u0430\u0437\u0430\u043D\u043E "number headings: off", \u043E\u0441\u0442\u0430\u0451\u0442\u0441\u044F \u043A\u0430\u043A \u0435\u0441\u0442\u044C.',
  "setting.followEmbeds.name": "\u041D\u0443\u043C\u0435\u0440\u0430\u0446\u0438\u044F \u0447\u0435\u0440\u0435\u0437 \u0432\u0441\u0442\u0440\u043E\u0435\u043D\u043D\u044B\u0435 \u0437\u0430\u043C\u0435\u0442\u043A\u0438",
  "setting.followEmbeds.desc": "\u041F\u0440\u043E\u0434\u043E\u043B\u0436\u0430\u0435\u0442 \u043F\u043E\u043A\u0430\u0437\u044B\u0432\u0430\u0435\u043C\u044B\u0435 \u043D\u043E\u043C\u0435\u0440\u0430 \u0447\u0435\u0440\u0435\u0437 \u0437\u0430\u043C\u0435\u0442\u043A\u0438, \u0432\u0441\u0442\u0440\u043E\u0435\u043D\u043D\u044B\u0435 \u043A\u0430\u043A ![[\u0437\u0430\u043C\u0435\u0442\u043A\u0430]] \u0438\u043B\u0438 ![[\u0437\u0430\u043C\u0435\u0442\u043A\u0430#\u0420\u0430\u0437\u0434\u0435\u043B]], \u0432 \u0440\u0435\u0436\u0438\u043C\u0435 \u0447\u0442\u0435\u043D\u0438\u044F \u0438 \u0432 \u0436\u0438\u0432\u043E\u043C \u043E\u0433\u043B\u0430\u0432\u043B\u0435\u043D\u0438\u0438. \u0422\u043E\u043B\u044C\u043A\u043E \u043E\u0442\u043E\u0431\u0440\u0430\u0436\u0435\u043D\u0438\u0435: \u0437\u0430\u043C\u0435\u0442\u043A\u0438 \u043D\u0435 \u043C\u0435\u043D\u044F\u044E\u0442\u0441\u044F. \u0417\u0430\u043C\u0435\u0442\u043A\u0430, \u0432\u0441\u0442\u0440\u043E\u0435\u043D\u043D\u0430\u044F \u0431\u043E\u043B\u044C\u0448\u0435 \u043E\u0434\u043D\u043E\u0433\u043E \u0440\u0430\u0437\u0430, \u043D\u0435 \u043D\u0443\u043C\u0435\u0440\u0443\u0435\u0442\u0441\u044F. \u0422\u0440\u0435\u0431\u0443\u0435\u0442\u0441\u044F \u043F\u043E\u043A\u0430\u0437 \u043D\u043E\u043C\u0435\u0440\u043E\u0432 \u0431\u0435\u0437 \u0438\u0437\u043C\u0435\u043D\u0435\u043D\u0438\u044F \u0437\u0430\u043C\u0435\u0442\u043E\u043A.",
  "setting.showInOutline.name": "\u041F\u043E\u043A\u0430\u0437\u044B\u0432\u0430\u0442\u044C \u043D\u043E\u043C\u0435\u0440\u0430 \u0432 \u0441\u0442\u0440\u0443\u043A\u0442\u0443\u0440\u0435",
  "setting.showInOutline.desc": "\u0415\u0441\u043B\u0438 \u043D\u043E\u043C\u0435\u0440\u0430 \u043F\u043E\u043A\u0430\u0437\u044B\u0432\u0430\u044E\u0442\u0441\u044F \u0431\u0435\u0437 \u0438\u0437\u043C\u0435\u043D\u0435\u043D\u0438\u044F \u0437\u0430\u043C\u0435\u0442\u043E\u043A, \u043F\u043E\u043A\u0430\u0437\u044B\u0432\u0430\u0435\u0442 \u0438\u0445 \u0438 \u043F\u0435\u0440\u0435\u0434 \u0437\u0430\u0433\u043E\u043B\u043E\u0432\u043A\u0430\u043C\u0438 \u043D\u0430 \u0431\u043E\u043A\u043E\u0432\u043E\u0439 \u043F\u0430\u043D\u0435\u043B\u0438 \xAB\u0421\u0442\u0440\u0443\u043A\u0442\u0443\u0440\u0430\xBB. \u041D\u0435 \u0434\u0435\u0439\u0441\u0442\u0432\u0443\u0435\u0442 \u043D\u0430 \u0437\u0430\u043C\u0435\u0442\u043A\u0438, \u043D\u043E\u043C\u0435\u0440\u0430 \u043A\u043E\u0442\u043E\u0440\u044B\u0445 \u0437\u0430\u043F\u0438\u0441\u0430\u043D\u044B \u0432 \u0442\u0435\u043A\u0441\u0442\u0435: \u0438\u0445 \u0441\u0442\u0440\u0443\u043A\u0442\u0443\u0440\u0430 \u0438 \u0442\u0430\u043A \u043F\u043E\u043A\u0430\u0437\u044B\u0432\u0430\u0435\u0442.",
  "setting.autoNumber.name": "\u041E\u0431\u043D\u043E\u0432\u043B\u044F\u0442\u044C \u043D\u043E\u043C\u0435\u0440\u0430 \u0432\u043E \u0432\u0440\u0435\u043C\u044F \u043D\u0430\u0431\u043E\u0440\u0430",
  "setting.autoNumber.desc": "\u041A\u043E\u0433\u0434\u0430 \u0432\u044B \u0434\u0435\u043B\u0430\u0435\u0442\u0435 \u043F\u0430\u0443\u0437\u0443 \u0432 \u043D\u0430\u0431\u043E\u0440\u0435, \u0437\u0430\u043C\u0435\u0442\u043A\u0430, \u0432 \u043A\u043E\u0442\u043E\u0440\u043E\u0439 \u0443\u0436\u0435 \u0437\u0430\u043F\u0438\u0441\u0430\u043D\u044B \u043D\u043E\u043C\u0435\u0440\u0430, \u043F\u0435\u0440\u0435\u043D\u0443\u043C\u0435\u0440\u043E\u0432\u044B\u0432\u0430\u0435\u0442\u0441\u044F \u0432\u043C\u0435\u0441\u0442\u0435 \u0441 \u043E\u0433\u043B\u0430\u0432\u043B\u0435\u043D\u0438\u0435\u043C \u0437\u0430 \u043E\u0434\u0438\u043D \u0448\u0430\u0433, \u043A\u043E\u0442\u043E\u0440\u044B\u0439 \u043E\u0442\u043C\u0435\u043D\u044F\u0435\u0442\u0441\u044F \u043E\u0434\u043D\u0438\u043C \xAB\u041E\u0442\u043C\u0435\u043D\u0438\u0442\u044C\xBB. \u0421\u0441\u044B\u043B\u043A\u0438 \u0432 \u0434\u0440\u0443\u0433\u0438\u0445 \u0437\u0430\u043C\u0435\u0442\u043A\u0430\u0445 \u043E\u0431\u043D\u043E\u0432\u043B\u044F\u044E\u0442\u0441\u044F, \u043A\u043E\u0433\u0434\u0430 \u0432\u044B \u0443\u0445\u043E\u0434\u0438\u0442\u0435 \u0438\u0437 \u0437\u0430\u043C\u0435\u0442\u043A\u0438. \u0417\u0430\u043C\u0435\u0442\u043A\u0430, \u0443 \u043A\u043E\u0442\u043E\u0440\u043E\u0439 \u0441\u0432\u043E\u0439\u0441\u0442\u0432\u043E number headings \u0441\u043E\u0434\u0435\u0440\u0436\u0438\u0442 auto, \u043E\u0431\u043D\u043E\u0432\u043B\u044F\u0435\u0442\u0441\u044F, \u0434\u0430\u0436\u0435 \u0435\u0441\u043B\u0438 \u044D\u0442\u043E\u0442 \u043F\u0430\u0440\u0430\u043C\u0435\u0442\u0440 \u0432\u044B\u043A\u043B\u044E\u0447\u0435\u043D.",
  "setting.firstLevel.name": "\u041F\u0435\u0440\u0432\u044B\u0439 \u043D\u0443\u043C\u0435\u0440\u0443\u0435\u043C\u044B\u0439 \u0443\u0440\u043E\u0432\u0435\u043D\u044C",
  "setting.firstLevel.desc": "\u0423\u0440\u043E\u0432\u0435\u043D\u044C \u0437\u0430\u0433\u043E\u043B\u043E\u0432\u043A\u043E\u0432, \u043F\u043E\u043B\u0443\u0447\u0430\u044E\u0449\u0438\u0439 \u043E\u0434\u0438\u043D\u043E\u0447\u043D\u044B\u0439 \u043D\u043E\u043C\u0435\u0440. \xAB\u0410\u0432\u0442\u043E\u043C\u0430\u0442\u0438\u0447\u0435\u0441\u043A\u0438\xBB \u0431\u0435\u0440\u0451\u0442 \u0441\u0430\u043C\u044B\u0439 \u0432\u0435\u0440\u0445\u043D\u0438\u0439 \u0443\u0440\u043E\u0432\u0435\u043D\u044C \u0437\u0430\u0433\u043E\u043B\u043E\u0432\u043A\u043E\u0432 \u0432 \u043A\u0430\u0436\u0434\u043E\u0439 \u0437\u0430\u043C\u0435\u0442\u043A\u0435. \u0411\u043E\u043B\u0435\u0435 \u0432\u044B\u0441\u043E\u043A\u0438\u0435 \u0437\u0430\u0433\u043E\u043B\u043E\u0432\u043A\u0438 \u043E\u0441\u0442\u0430\u044E\u0442\u0441\u044F \u0431\u0435\u0437 \u043D\u043E\u043C\u0435\u0440\u043E\u0432 \u0438 \u043D\u0430\u0447\u0438\u043D\u0430\u044E\u0442 \u0441\u0447\u0451\u0442 \u0437\u0430\u043D\u043E\u0432\u043E.",
  "setting.maxLevel.name": "\u041F\u043E\u0441\u043B\u0435\u0434\u043D\u0438\u0439 \u043D\u0443\u043C\u0435\u0440\u0443\u0435\u043C\u044B\u0439 \u0443\u0440\u043E\u0432\u0435\u043D\u044C",
  "setting.maxLevel.desc": "\u0411\u043E\u043B\u0435\u0435 \u0433\u043B\u0443\u0431\u043E\u043A\u0438\u0435 \u0437\u0430\u0433\u043E\u043B\u043E\u0432\u043A\u0438 \u043E\u0441\u0442\u0430\u044E\u0442\u0441\u044F \u043A\u0430\u043A \u0435\u0441\u0442\u044C.",
  "setting.topStyle.name": "\u041D\u043E\u043C\u0435\u0440\u0430 \u0432\u0435\u0440\u0445\u043D\u0435\u0433\u043E \u0443\u0440\u043E\u0432\u043D\u044F",
  "setting.topStyle.desc": "\u041A\u0430\u043A \u0437\u0430\u043F\u0438\u0441\u044B\u0432\u0430\u0435\u0442\u0441\u044F \u043F\u0435\u0440\u0432\u044B\u0439 \u043D\u043E\u043C\u0435\u0440.",
  "setting.otherStyle.name": "\u041D\u043E\u043C\u0435\u0440\u0430 \u043D\u0438\u0436\u043D\u0438\u0445 \u0443\u0440\u043E\u0432\u043D\u0435\u0439",
  "setting.otherStyle.desc": "\u041A\u0430\u043A \u0437\u0430\u043F\u0438\u0441\u044B\u0432\u0430\u0435\u0442\u0441\u044F \u043A\u0430\u0436\u0434\u044B\u0439 \u043D\u043E\u043C\u0435\u0440 \u043F\u043E\u0441\u043B\u0435 \u043F\u0435\u0440\u0432\u043E\u0433\u043E.",
  "setting.separator.name": "\u0420\u0430\u0437\u0434\u0435\u043B\u0438\u0442\u0435\u043B\u044C",
  "setting.separator.desc": '\u0427\u0442\u043E \u0441\u0442\u043E\u0438\u0442 \u043F\u043E\u0441\u043B\u0435 \u043D\u043E\u043C\u0435\u0440\u0430. \u0411\u0435\u0437 \u0440\u0430\u0437\u0434\u0435\u043B\u0438\u0442\u0435\u043B\u044F \u0437\u0430\u0433\u043E\u043B\u043E\u0432\u043E\u043A, \u043A\u043E\u0442\u043E\u0440\u044B\u0439 \u0443\u0436\u0435 \u043D\u0430\u0447\u0438\u043D\u0430\u0435\u0442\u0441\u044F \u0441 \u0447\u0438\u0441\u043B\u0430, \u043D\u0430\u043F\u0440\u0438\u043C\u0435\u0440 "2024 in review", \u0441\u0447\u0438\u0442\u0430\u0435\u0442\u0441\u044F \u043F\u0440\u043E\u043D\u0443\u043C\u0435\u0440\u043E\u0432\u0430\u043D\u043D\u044B\u043C \u0438 \u0442\u0435\u0440\u044F\u0435\u0442 \u0435\u0433\u043E.',
  "setting.skipAnchor.name": "\u042F\u043A\u043E\u0440\u044C \u043F\u0440\u043E\u043F\u0443\u0441\u043A\u0430",
  "setting.skipAnchor.desc": '\u0417\u0430\u0433\u043E\u043B\u043E\u0432\u043E\u043A, \u0441\u0442\u0440\u043E\u043A\u0430 \u043A\u043E\u0442\u043E\u0440\u043E\u0433\u043E \u0437\u0430\u043A\u0430\u043D\u0447\u0438\u0432\u0430\u0435\u0442\u0441\u044F \u044D\u0442\u0438\u043C \u0438\u0434\u0435\u043D\u0442\u0438\u0444\u0438\u043A\u0430\u0442\u043E\u0440\u043E\u043C \u0431\u043B\u043E\u043A\u0430, \u043D\u0430\u043F\u0440\u0438\u043C\u0435\u0440 "## Preface ^skipped", \u043D\u0435 \u043D\u0443\u043C\u0435\u0440\u0443\u0435\u0442\u0441\u044F \u0438 \u043D\u0435 \u0437\u0430\u043D\u0438\u043C\u0430\u0435\u0442 \u043D\u043E\u043C\u0435\u0440. \u0412 \u043E\u0433\u043B\u0430\u0432\u043B\u0435\u043D\u0438\u0435 \u043E\u043D \u043D\u0435 \u043F\u043E\u043F\u0430\u0434\u0430\u0435\u0442. \u041E\u0441\u0442\u0430\u0432\u044C\u0442\u0435 \u043F\u0443\u0441\u0442\u044B\u043C, \u0447\u0442\u043E\u0431\u044B \u043E\u0442\u043A\u043B\u044E\u0447\u0438\u0442\u044C \u043F\u0440\u043E\u043F\u0443\u0441\u043A.',
  "setting.topTemplate.name": "\u0428\u0430\u0431\u043B\u043E\u043D \u0432\u0435\u0440\u0445\u043D\u0435\u0433\u043E \u0443\u0440\u043E\u0432\u043D\u044F",
  "setting.topTemplate.desc": '\u0422\u0435\u043A\u0441\u0442 \u0432\u043E\u043A\u0440\u0443\u0433 \u043D\u043E\u043C\u0435\u0440\u0430 \u0437\u0430\u0433\u043E\u043B\u043E\u0432\u043A\u043E\u0432 \u0432\u0435\u0440\u0445\u043D\u0435\u0433\u043E \u0443\u0440\u043E\u0432\u043D\u044F, \u0433\u0434\u0435 {n} \u2014 \u043D\u043E\u043C\u0435\u0440: "Chapter {n}." \u0434\u0430\u0451\u0442 "Chapter 1. Intro". \u0422\u0435\u043A\u0441\u0442 \u043F\u043E\u0441\u043B\u0435 {n} \u0437\u0430\u043C\u0435\u043D\u044F\u0435\u0442 \u0440\u0430\u0437\u0434\u0435\u043B\u0438\u0442\u0435\u043B\u044C; \u0435\u0441\u043B\u0438 \u0435\u0433\u043E \u043D\u0435\u0442 ("Chapter {n}"), \u0440\u0430\u0437\u0434\u0435\u043B\u0438\u0442\u0435\u043B\u044C \u0432\u0441\u0451 \u0440\u0430\u0432\u043D\u043E \u0438\u0434\u0451\u0442 \u0441\u043B\u0435\u0434\u043E\u043C. \u041F\u043E\u0432\u0442\u043E\u0440\u043D\u0430\u044F \u043D\u0443\u043C\u0435\u0440\u0430\u0446\u0438\u044F \u0437\u0430\u043C\u0435\u043D\u044F\u0435\u0442 \u0442\u0435\u043A\u0441\u0442, \u0437\u0430\u043F\u0438\u0441\u0430\u043D\u043D\u044B\u0439 \u043F\u0440\u0435\u0436\u043D\u0438\u043C \u0448\u0430\u0431\u043B\u043E\u043D\u043E\u043C.',
  "setting.otherTemplate.name": "\u0428\u0430\u0431\u043B\u043E\u043D \u043D\u0438\u0436\u043D\u0438\u0445 \u0443\u0440\u043E\u0432\u043D\u0435\u0439",
  "setting.otherTemplate.desc": '\u0422\u043E \u0436\u0435 \u0434\u043B\u044F \u043A\u0430\u0436\u0434\u043E\u0433\u043E \u0437\u0430\u0433\u043E\u043B\u043E\u0432\u043A\u0430 \u043D\u0438\u0436\u0435 \u0432\u0435\u0440\u0445\u043D\u0435\u0433\u043E \u0443\u0440\u043E\u0432\u043D\u044F, \u0433\u0434\u0435 {n} \u2014 \u043F\u043E\u043B\u043D\u044B\u0439 \u043D\u043E\u043C\u0435\u0440, \u043D\u0430\u043F\u0440\u0438\u043C\u0435\u0440 "Section {n}" \u0434\u043B\u044F "Section 1.2".',
  "setting.readFrontMatter.name": "Follow Number Headings properties",
  "setting.readFrontMatter.desc": '\u0417\u0430\u043C\u0435\u0442\u043A\u0430, \u0432 \u0441\u0432\u043E\u0439\u0441\u0442\u0432\u0430\u0445 \u043A\u043E\u0442\u043E\u0440\u043E\u0439 \u0435\u0441\u0442\u044C \u0437\u0430\u043F\u0438\u0441\u044C "number headings", \u0432 \u0442\u043E\u043C \u0432\u0438\u0434\u0435, \u043A\u0430\u043A \u0435\u0451 \u043F\u0438\u0448\u0435\u0442 \u043F\u043B\u0430\u0433\u0438\u043D Number Headings, \u043D\u0443\u043C\u0435\u0440\u0443\u0435\u0442\u0441\u044F \u0442\u0430\u043A, \u043A\u0430\u043A \u0441\u043A\u0430\u0437\u0430\u043D\u043E \u0432 \u044D\u0442\u043E\u0439 \u0437\u0430\u043F\u0438\u0441\u0438, \u0430 "number headings: off" \u043E\u0441\u0442\u0430\u0432\u043B\u044F\u0435\u0442 \u0437\u0430\u043C\u0435\u0442\u043A\u0443 \u0432 \u043F\u043E\u043A\u043E\u0435.',
  "setting.updateLinks.name": "\u041E\u0431\u043D\u043E\u0432\u043B\u044F\u0442\u044C \u0441\u0441\u044B\u043B\u043A\u0438 \u0432 \u0434\u0440\u0443\u0433\u0438\u0445 \u0437\u0430\u043C\u0435\u0442\u043A\u0430\u0445",
  "setting.updateLinks.desc": "\u041A\u043E\u0433\u0434\u0430 \u0437\u0430\u0433\u043E\u043B\u043E\u0432\u043E\u043A \u043F\u043E\u043B\u0443\u0447\u0430\u0435\u0442 \u043D\u043E\u0432\u044B\u0439 \u043D\u043E\u043C\u0435\u0440, \u043F\u0435\u0440\u0435\u043F\u0438\u0441\u044B\u0432\u0430\u0435\u0442 \u0441\u0441\u044B\u043B\u043A\u0438 \u043D\u0430 \u043D\u0435\u0433\u043E \u0432 \u043E\u0441\u0442\u0430\u043B\u044C\u043D\u043E\u043C \u0445\u0440\u0430\u043D\u0438\u043B\u0438\u0449\u0435, \u0447\u0442\u043E\u0431\u044B \u043E\u043D\u0438 \u043F\u0440\u043E\u0434\u043E\u043B\u0436\u0430\u043B\u0438 \u0440\u0430\u0431\u043E\u0442\u0430\u0442\u044C. \u0421\u0441\u044B\u043B\u043A\u0438 \u0432\u043D\u0443\u0442\u0440\u0438 \u0441\u0430\u043C\u043E\u0439 \u0437\u0430\u043C\u0435\u0442\u043A\u0438 \u043E\u0431\u043D\u043E\u0432\u043B\u044F\u044E\u0442\u0441\u044F \u0432\u0441\u0435\u0433\u0434\u0430.",
  "command.addFolderRule": "\u0414\u043E\u0431\u0430\u0432\u0438\u0442\u044C \u043F\u0440\u0430\u0432\u0438\u043B\u043E \u043D\u0443\u043C\u0435\u0440\u0430\u0446\u0438\u0438 \u0434\u043B\u044F \u043F\u0430\u043F\u043A\u0438 \u044D\u0442\u043E\u0439 \u0437\u0430\u043C\u0435\u0442\u043A\u0438",
  "notice.folderOff": "\u041F\u0440\u0430\u0432\u0438\u043B\u043E \u043F\u0430\u043F\u043A\u0438 {folder} \u043E\u0442\u043A\u043B\u044E\u0447\u0430\u0435\u0442 \u043D\u0443\u043C\u0435\u0440\u0430\u0446\u0438\u044E, \u043F\u043E\u044D\u0442\u043E\u043C\u0443 \u0437\u0430\u0433\u043E\u043B\u043E\u0432\u043A\u0438 \u044D\u0442\u043E\u0439 \u0437\u0430\u043C\u0435\u0442\u043A\u0438 \u043D\u0435 \u0442\u0440\u043E\u043D\u0443\u0442\u044B.",
  "setting.folderRules.name": "\u041F\u0440\u0430\u0432\u0438\u043B\u0430 \u0434\u043B\u044F \u043F\u0430\u043F\u043E\u043A",
  "setting.folderRules.desc": "\u0417\u0430\u0434\u0430\u0439\u0442\u0435 \u043F\u0430\u043F\u043A\u0435 \u0441\u043E\u0431\u0441\u0442\u0432\u0435\u043D\u043D\u0443\u044E \u043D\u0443\u043C\u0435\u0440\u0430\u0446\u0438\u044E. \u041F\u0440\u0430\u0432\u0438\u043B\u043E \u0437\u0430\u043F\u0438\u0441\u044B\u0432\u0430\u0435\u0442\u0441\u044F \u043A\u0430\u043A \u0441\u0432\u043E\u0439\u0441\u0442\u0432\u043E \xABnumber headings\xBB \u0437\u0430\u043C\u0435\u0442\u043A\u0438 (A.1, _.1.1, off, ...). \u041F\u043E\u0431\u0435\u0436\u0434\u0430\u0435\u0442 \u0441\u0430\u043C\u0430\u044F \u0433\u043B\u0443\u0431\u043E\u043A\u0430\u044F \u043F\u0430\u043F\u043A\u0430, \u0430 \u0441\u0432\u043E\u0439\u0441\u0442\u0432\u043E \u0437\u0430\u043C\u0435\u0442\u043A\u0438 \u0441\u0438\u043B\u044C\u043D\u0435\u0435 \u043B\u044E\u0431\u043E\u0433\u043E \u043F\u0440\u0430\u0432\u0438\u043B\u0430.",
  "setting.folderRules.button": "\u0418\u0437\u043C\u0435\u043D\u0438\u0442\u044C \u043F\u0440\u0430\u0432\u0438\u043B\u0430",
  "folderRules.title": "\u041F\u0440\u0430\u0432\u0438\u043B\u0430 \u0434\u043B\u044F \u043F\u0430\u043F\u043E\u043A",
  "folderRules.empty": "\u041F\u0440\u0430\u0432\u0438\u043B \u0434\u043B\u044F \u043F\u0430\u043F\u043E\u043A \u043F\u043E\u043A\u0430 \u043D\u0435\u0442.",
  "folderRules.add": "\u0414\u043E\u0431\u0430\u0432\u0438\u0442\u044C \u043F\u0440\u0430\u0432\u0438\u043B\u043E",
  "folderRules.choose": "\u0412\u044B\u0431\u0440\u0430\u0442\u044C \u043F\u0430\u043F\u043A\u0443",
  "folderRules.valuePlaceholder": "\u041D\u0443\u043C\u0435\u0440\u0430\u0446\u0438\u044F, \u043D\u0430\u043F\u0440\u0438\u043C\u0435\u0440 A.1 \u0438\u043B\u0438 off",
  "folderRules.show.inherit": "\u041D\u043E\u043C\u0435\u0440\u0430 \u043D\u0430 \u044D\u043A\u0440\u0430\u043D\u0435: \u043F\u043E \u043D\u0430\u0441\u0442\u0440\u043E\u0439\u043A\u0435",
  "folderRules.show.on": "\u041D\u043E\u043C\u0435\u0440\u0430 \u043D\u0430 \u044D\u043A\u0440\u0430\u043D\u0435: \u0432\u043A\u043B.",
  "folderRules.show.off": "\u041D\u043E\u043C\u0435\u0440\u0430 \u043D\u0430 \u044D\u043A\u0440\u0430\u043D\u0435: \u0432\u044B\u043A\u043B.",
  "folderRules.missing": "\u043F\u0430\u043F\u043A\u0430 \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D\u0430",
  "folderRules.delete": "\u0423\u0434\u0430\u043B\u0438\u0442\u044C \u043F\u0440\u0430\u0432\u0438\u043B\u043E",
  "folderRules.up": "\u0412\u0432\u0435\u0440\u0445",
  "folderRules.down": "\u0412\u043D\u0438\u0437",
  "command.numberFolder": "\u041F\u0440\u043E\u043D\u0443\u043C\u0435\u0440\u043E\u0432\u0430\u0442\u044C \u0437\u0430\u0433\u043E\u043B\u043E\u0432\u043A\u0438 \u0432 \u043F\u0430\u043F\u043A\u0435\u2026",
  "command.removeFolder": "\u0423\u0431\u0440\u0430\u0442\u044C \u043D\u043E\u043C\u0435\u0440\u0430 \u0437\u0430\u0433\u043E\u043B\u043E\u0432\u043A\u043E\u0432 \u0432 \u043F\u0430\u043F\u043A\u0435\u2026",
  "batch.titleNumber": "\u041D\u0443\u043C\u0435\u0440\u0430\u0446\u0438\u044F \u0437\u0430\u0433\u043E\u043B\u043E\u0432\u043A\u043E\u0432 \u0432 {folder}",
  "batch.titleRemove": "\u0423\u0434\u0430\u043B\u0435\u043D\u0438\u0435 \u043D\u043E\u043C\u0435\u0440\u043E\u0432 \u0437\u0430\u0433\u043E\u043B\u043E\u0432\u043A\u043E\u0432 \u0432 {folder}",
  "batch.summary": "\u0418\u0437\u043C\u0435\u043D\u0438\u0442\u0441\u044F \u0437\u0430\u043C\u0435\u0442\u043E\u043A: {notes} (\u0437\u0430\u0433\u043E\u043B\u043E\u0432\u043A\u043E\u0432 \u0432\u0441\u0435\u0433\u043E: {headings}).",
  "batch.none": "\u0412 \u044D\u0442\u043E\u0439 \u043F\u0430\u043F\u043A\u0435 \u043D\u0435\u0442 \u0437\u0430\u043C\u0435\u0442\u043E\u043A, \u043A\u043E\u0442\u043E\u0440\u044B\u0435 \u043D\u0443\u0436\u043D\u043E \u043C\u0435\u043D\u044F\u0442\u044C.",
  "batch.skipped": "\u041D\u0435 \u0437\u0430\u0442\u0440\u043E\u043D\u0443\u0442\u043E \u0437\u0430\u043C\u0435\u0442\u043E\u043A: {count}. \u0414\u043B\u044F \u043D\u0438\u0445 \u043D\u0443\u043C\u0435\u0440\u0430\u0446\u0438\u044F \u043E\u0442\u043A\u043B\u044E\u0447\u0435\u043D\u0430 \u0438\u043B\u0438 \u0438\u0445 \u043D\u0443\u043C\u0435\u0440\u0443\u0435\u0442 \u0434\u0440\u0443\u0433\u043E\u0439 \u043F\u043B\u0430\u0433\u0438\u043D.",
  "batch.warning": "\u0424\u0430\u0439\u043B\u044B \u043D\u0430 \u0434\u0438\u0441\u043A\u0435 \u0438\u0437\u043C\u0435\u043D\u044F\u0442\u0441\u044F, \u0438 \u043E\u0434\u043D\u043E \u043E\u0442\u043C\u0435\u043D\u0430 \u043D\u0435 \u0432\u0435\u0440\u043D\u0451\u0442 \u0438\u0445. \u0415\u0441\u043B\u0438 \u0441\u043E\u043C\u043D\u0435\u0432\u0430\u0435\u0442\u0435\u0441\u044C, \u0441\u043D\u0430\u0447\u0430\u043B\u0430 \u0441\u0434\u0435\u043B\u0430\u0439\u0442\u0435 \u043A\u043E\u043F\u0438\u044E.",
  "batch.apply": "\u041F\u0440\u0438\u043C\u0435\u043D\u0438\u0442\u044C",
  "batch.cancel": "\u041E\u0442\u043C\u0435\u043D\u0430",
  "batch.done": "\u0418\u0437\u043C\u0435\u043D\u0435\u043D\u043E \u0437\u0430\u0433\u043E\u043B\u043E\u0432\u043A\u043E\u0432: {headings}, \u0437\u0430\u043C\u0435\u0442\u043E\u043A: {notes}."
};
var ru_default = ru;

// src/locales/zh.ts
var zh = {
  // Commands
  "command.toggleShownNumbers": "\u663E\u793A\u6216\u9690\u85CF\u6807\u9898\u7F16\u53F7\uFF08\u4E0D\u4FEE\u6539\u7B14\u8BB0\uFF09",
  "command.insertLiveContents": "\u63D2\u5165\u5B9E\u65F6\u76EE\u5F55",
  "command.copyWithNumbers": "\u590D\u5236\u5E26\u6807\u9898\u7F16\u53F7\u7684\u6B64\u7B14\u8BB0",
  "command.numberHeadings": "\u4E3A\u6B64\u7B14\u8BB0\u7684\u6807\u9898\u7F16\u53F7",
  "command.removeNumbers": "\u79FB\u9664\u6B64\u7B14\u8BB0\u7684\u6807\u9898\u7F16\u53F7",
  "command.tableOfContents": "\u63D2\u5165\u6216\u66F4\u65B0\u76EE\u5F55",
  "command.saveToProperties": "\u5C06\u7F16\u53F7\u8BBE\u7F6E\u4FDD\u5B58\u5230\u6B64\u7B14\u8BB0\u7684\u5C5E\u6027",
  // Notices
  "notice.showingNumbers": "\u6B63\u5728\u663E\u793A\u6807\u9898\u7F16\u53F7\u3002\u4F60\u7684\u7B14\u8BB0\u4E0D\u4F1A\u88AB\u4FEE\u6539\u3002",
  "notice.hidingNumbers": "\u4E0D\u518D\u663E\u793A\u6807\u9898\u7F16\u53F7\u3002",
  "notice.copied": "\u5DF2\u590D\u5236\u5E26\u6807\u9898\u7F16\u53F7\u7684\u7B14\u8BB0\u3002\u7B14\u8BB0\u672C\u8EAB\u6CA1\u6709\u6539\u52A8\u3002",
  "setting.proHints.name": "\u663E\u793A Pro \u63D0\u793A",
  "setting.proHints.desc": "\u5076\u5C14\u5728\u5408\u9002\u7684\u4F4D\u7F6E\u663E\u793A\u4E00\u884C\u5173\u4E8E Section Numbering Pro\uFF08\u4ED8\u8D39\uFF09\u7684\u63D0\u793A\uFF0C\u6BCF\u4E2A\u4F4D\u7F6E\u6700\u591A\u6BCF 14 \u5929\u4E00\u6B21\u3002\u56FA\u5B9A\u6587\u5B57\uFF1A\u4E0D\u8054\u7F51\uFF0C\u4E0D\u8FFD\u8E2A\u3002",
  "proHint.export": "\u8981\u628A\u5B83\u53D1\u9001\u5230 Word \u6216 LaTeX\uFF1FSection Numbering Pro \u53EF\u5BFC\u51FA\u5E26\u7F16\u53F7\u7684 Word\u3001Pandoc \u548C LaTeX \u6587\u4EF6\uFF0C\u5E76\u5728\u591A\u7BC7\u7B14\u8BB0\u4E4B\u95F4\u4FDD\u6301\u4EA4\u53C9\u5F15\u7528\u6B63\u786E\u3002",
  "proHint.more": "\u4E86\u89E3\u66F4\u591A",
  "proHint.off": "\u4E0D\u518D\u663E\u793A",
  "notice.clipboardFailed": "\u65E0\u6CD5\u5199\u5165\u526A\u8D34\u677F\u3002",
  "notice.contentsUpdated": "\u5DF2\u66F4\u65B0\u76EE\u5F55\u3002",
  "notice.contentsUpToDate": "\u76EE\u5F55\u5DF2\u662F\u6700\u65B0\u3002",
  "notice.contentsInserted": "\u5DF2\u63D2\u5165\u76EE\u5F55\u3002\u4E3A\u6807\u9898\u7F16\u53F7\u4F1A\u8BA9\u5B83\u4FDD\u6301\u6700\u65B0\u3002",
  "notice.propertiesSaved": "\u5DF2\u5C06\u7F16\u53F7\u8BBE\u7F6E\u4FDD\u5B58\u5230\u6B64\u7B14\u8BB0\u7684\u5C5E\u6027\u3002",
  "notice.propertiesSavedNotFollowed": "\u5DF2\u5C06\u7F16\u53F7\u8BBE\u7F6E\u4FDD\u5B58\u5230\u6B64\u7B14\u8BB0\u7684\u5C5E\u6027\u3002\u4EC5\u5F53\u201CFollow Number Headings properties\u201D\u5F00\u542F\u65F6\u624D\u4F1A\u751F\u6548\u3002",
  "notice.propertiesFailed": "\u65E0\u6CD5\u5199\u5165\u6B64\u7B14\u8BB0\u7684\u5C5E\u6027\u3002\u8BF7\u68C0\u67E5\u5B83\u4EEC\u662F\u5426\u662F\u6709\u6548\u7684 YAML\u3002",
  "notice.noteOff": '\u6B64\u7B14\u8BB0\u7684\u5C5E\u6027\u4E2D\u6709 "number headings: off"\uFF0C\u56E0\u6B64\u5176\u6807\u9898\u672A\u505A\u6539\u52A8\u3002',
  "notice.claimed": "{owner} numbers this note, so its headings were left alone.",
  "notice.embedRepeated": '"{note}" is embedded more than once in this note, so its headings are not numbered.',
  "notice.embedCycle": "An embed in this note leads back to a note already being read, so it was left out of the numbering.",
  "notice.unknownProfile": 'This note has "numbering profile: {profile}" in its properties and no active plugin handles it, so its headings were left alone.',
  "notice.nothingToChangeContentsUpdated": "\u6CA1\u6709\u9700\u8981\u4FEE\u6539\u7684\u6807\u9898\u3002\u5DF2\u66F4\u65B0\u76EE\u5F55\u3002",
  "notice.nothingToChange": "\u6CA1\u6709\u9700\u8981\u4FEE\u6539\u7684\u6807\u9898\u3002",
  "notice.numbered.one": "\u5DF2\u4E3A 1 \u4E2A\u6807\u9898\u7F16\u53F7\u3002",
  "notice.numbered.other": "\u5DF2\u4E3A {count} \u4E2A\u6807\u9898\u7F16\u53F7\u3002",
  "notice.removed.one": "\u5DF2\u79FB\u9664 1 \u4E2A\u6807\u9898\u7684\u7F16\u53F7\u3002",
  "notice.removed.other": "\u5DF2\u79FB\u9664 {count} \u4E2A\u6807\u9898\u7684\u7F16\u53F7\u3002",
  "notice.linksUpdated.one": "\u5DF2\u66F4\u65B0\u53E6\u5916 1 \u7BC7\u7B14\u8BB0\u4E2D\u7684 1 \u4E2A\u94FE\u63A5\u3002",
  "notice.linksUpdated.manyInOne": "\u5DF2\u66F4\u65B0\u53E6\u5916 1 \u7BC7\u7B14\u8BB0\u4E2D\u7684 {links} \u4E2A\u94FE\u63A5\u3002",
  "notice.linksUpdated.manyInMany": "\u5DF2\u66F4\u65B0\u53E6\u5916 {notes} \u7BC7\u7B14\u8BB0\u4E2D\u7684 {links} \u4E2A\u94FE\u63A5\u3002",
  // The live table of contents
  "contents.empty": "\u8FD8\u6CA1\u6709\u53EF\u5217\u51FA\u7684\u6807\u9898\u3002",
  // Dropdown options
  "option.automatic": "\u81EA\u52A8",
  "option.level": "{level} \u7EA7\u6807\u9898",
  "option.chineseNumerals": "\u4E00, \u4E8C, \u4E09\uFF08\u4E2D\u6587\u6570\u5B57\uFF09",
  "option.headingExample": "\u6807\u9898",
  // Settings
  "setting.showNumbers.name": "\u663E\u793A\u7F16\u53F7\u4F46\u4E0D\u4FEE\u6539\u7B14\u8BB0",
  "setting.showNumbers.desc": '\u5728\u7F16\u8F91\u5668\u548C\u9605\u8BFB\u89C6\u56FE\u4E2D\uFF0C\u4E8E\u6807\u9898\u524D\u7ED8\u5236\u7F16\u53F7\uFF0C\u800C\u4E0D\u628A\u5B83\u4EEC\u5199\u5165\u7B14\u8BB0\u3002\u94FE\u63A5\u7167\u5E38\u6709\u6548\uFF0C\u65E0\u9700\u6539\u5199\u3002\u6807\u9898\u5DF2\u5199\u6709\u7F16\u53F7\u7684\u7B14\u8BB0\uFF0C\u6216\u5C5E\u6027\u4E2D\u5199\u6709 "number headings: off" \u7684\u7B14\u8BB0\uFF0C\u4FDD\u6301\u539F\u6837\u3002',
  "setting.followEmbeds.name": "\u8D2F\u7A7F\u5D4C\u5165\u7684\u7B14\u8BB0\u7F16\u53F7",
  "setting.followEmbeds.desc": "\u8BA9\u663E\u793A\u7684\u7F16\u53F7\u8D2F\u7A7F\u7528 ![[\u7B14\u8BB0]] \u6216 ![[\u7B14\u8BB0#\u7AE0\u8282]] \u5D4C\u5165\u7684\u7B14\u8BB0\uFF0C\u5728\u9605\u8BFB\u89C6\u56FE\u548C\u5B9E\u65F6\u76EE\u5F55\u4E2D\u751F\u6548\u3002\u4EC5\u4E3A\u663E\u793A\uFF0C\u4E0D\u4F1A\u4FEE\u6539\u4EFB\u4F55\u7B14\u8BB0\u3002\u88AB\u5D4C\u5165\u591A\u6B21\u7684\u7B14\u8BB0\u4E0D\u7F16\u53F7\u3002\u9700\u8981\u5148\u5F00\u542F\u201C\u663E\u793A\u7F16\u53F7\u800C\u4E0D\u4FEE\u6539\u7B14\u8BB0\u201D\u3002",
  "setting.showInOutline.name": "\u5728\u5927\u7EB2\u4E2D\u663E\u793A\u7F16\u53F7",
  "setting.showInOutline.desc": "\u5728\u4E0D\u4FEE\u6539\u7B14\u8BB0\u800C\u663E\u793A\u7F16\u53F7\u65F6\uFF0C\u540C\u65F6\u5728\u5927\u7EB2\u4FA7\u8FB9\u680F\u7684\u6807\u9898\u524D\u663E\u793A\u7F16\u53F7\u3002\u5BF9\u7F16\u53F7\u5DF2\u5199\u5165\u6B63\u6587\u7684\u7B14\u8BB0\u65E0\u5F71\u54CD\uFF0C\u5927\u7EB2\u672C\u6765\u5C31\u4F1A\u663E\u793A\u8FD9\u4E9B\u7F16\u53F7\u3002",
  "setting.autoNumber.name": "\u8F93\u5165\u65F6\u4FDD\u6301\u7F16\u53F7\u6700\u65B0",
  "setting.autoNumber.desc": "\u505C\u6B62\u8F93\u5165\u7247\u523B\u540E\uFF0C\u5DF2\u5199\u6709\u7F16\u53F7\u7684\u7B14\u8BB0\u4F1A\u8FDE\u540C\u76EE\u5F55\u4E00\u8D77\u91CD\u65B0\u7F16\u53F7\uFF0C\u8FD9\u662F\u4E00\u6B65\u64CD\u4F5C\uFF0C\u4E00\u6B21\u64A4\u9500\u5373\u53EF\u8FD8\u539F\u3002\u5176\u4ED6\u7B14\u8BB0\u4E2D\u7684\u94FE\u63A5\u4F1A\u5728\u4F60\u79BB\u5F00\u8BE5\u7B14\u8BB0\u65F6\u66F4\u65B0\u3002number headings \u5C5E\u6027\u4E2D\u542B\u6709 auto \u7684\u7B14\u8BB0\uFF0C\u5373\u4F7F\u5173\u95ED\u6B64\u9879\u4E5F\u4F1A\u4FDD\u6301\u6700\u65B0\u3002",
  "setting.firstLevel.name": "\u8D77\u59CB\u7F16\u53F7\u5C42\u7EA7",
  "setting.firstLevel.desc": "\u83B7\u5F97\u5355\u4E2A\u7F16\u53F7\u7684\u6807\u9898\u5C42\u7EA7\u3002\u201C\u81EA\u52A8\u201D\u4F7F\u7528\u6BCF\u7BC7\u7B14\u8BB0\u4E2D\u6700\u6D45\u7684\u6807\u9898\u5C42\u7EA7\u3002\u66F4\u6D45\u7684\u6807\u9898\u4E0D\u7F16\u53F7\uFF0C\u5E76\u91CD\u65B0\u5F00\u59CB\u8BA1\u6570\u3002",
  "setting.maxLevel.name": "\u6700\u672B\u7F16\u53F7\u5C42\u7EA7",
  "setting.maxLevel.desc": "\u66F4\u6DF1\u5C42\u7EA7\u7684\u6807\u9898\u4FDD\u6301\u539F\u6837\u3002",
  "setting.topStyle.name": "\u9876\u5C42\u7F16\u53F7",
  "setting.topStyle.desc": "\u7B2C\u4E00\u4E2A\u7F16\u53F7\u7684\u5199\u6CD5\u3002",
  "setting.otherStyle.name": "\u4E0B\u7EA7\u7F16\u53F7",
  "setting.otherStyle.desc": "\u7B2C\u4E00\u4E2A\u4E4B\u540E\u6BCF\u4E2A\u7F16\u53F7\u7684\u5199\u6CD5\u3002",
  "setting.separator.name": "\u5206\u9694\u7B26",
  "setting.separator.desc": '\u7F16\u53F7\u540E\u9762\u8DDF\u4EC0\u4E48\u3002\u82E5\u4E0D\u4F7F\u7528\u5206\u9694\u7B26\uFF0C\u4EE5\u6570\u5B57\u5F00\u5934\u7684\u6807\u9898\uFF08\u4F8B\u5982 "2024 in review"\uFF09\u4F1A\u88AB\u5F53\u4F5C\u5DF2\u7F16\u53F7\uFF0C\u5E76\u5931\u53BB\u8BE5\u6570\u5B57\u3002',
  "setting.skipAnchor.name": "\u8DF3\u8FC7\u951A\u70B9",
  "setting.skipAnchor.desc": '\u884C\u5C3E\u5E26\u6709\u6B64\u5757 ID \u7684\u6807\u9898\uFF08\u4F8B\u5982 "## Preface ^skipped"\uFF09\u4E0D\u4F1A\u88AB\u7F16\u53F7\uFF0C\u4E5F\u4E0D\u5360\u7528\u7F16\u53F7\uFF0C\u5E76\u4E14\u4E0D\u51FA\u73B0\u5728\u76EE\u5F55\u4E2D\u3002\u7559\u7A7A\u5219\u5173\u95ED\u8DF3\u8FC7\u529F\u80FD\u3002',
  "setting.topTemplate.name": "\u9876\u5C42\u6A21\u677F",
  "setting.topTemplate.desc": '\u9876\u5C42\u6807\u9898\u7F16\u53F7\u4E24\u4FA7\u7684\u6587\u5B57\uFF0C\u7528 {n} \u8868\u793A\u7F16\u53F7\uFF1A"Chapter {n}." \u5F97\u5230 "Chapter 1. Intro"\u3002{n} \u4E4B\u540E\u7684\u6587\u5B57\u4F1A\u53D6\u4EE3\u5206\u9694\u7B26\uFF1B\u82E5\u6CA1\u6709\uFF08"Chapter {n}"\uFF09\uFF0C\u5206\u9694\u7B26\u4ECD\u4F1A\u8DDF\u5728\u540E\u9762\u3002\u518D\u6B21\u7F16\u53F7\u4F1A\u66FF\u6362\u65E9\u5148\u6A21\u677F\u5199\u5165\u7684\u6587\u5B57\u3002',
  "setting.otherTemplate.name": "\u4E0B\u7EA7\u6A21\u677F",
  "setting.otherTemplate.desc": '\u9876\u5C42\u4EE5\u4E0B\u7684\u6BCF\u4E2A\u6807\u9898\u540C\u7406\uFF0C\u5176\u4E2D {n} \u662F\u5B8C\u6574\u7F16\u53F7\uFF0C\u4F8B\u5982\u7528 "Section {n}" \u5F97\u5230 "Section 1.2"\u3002',
  "setting.readFrontMatter.name": "Follow Number Headings properties",
  "setting.readFrontMatter.desc": '\u5C5E\u6027\u4E2D\u5E26\u6709 "number headings" \u6761\u76EE\uFF08\u5982 Number Headings \u63D2\u4EF6\u6240\u5199\uFF09\u7684\u7B14\u8BB0\uFF0C\u4F1A\u6309\u8BE5\u6761\u76EE\u6240\u8FF0\u65B9\u5F0F\u7F16\u53F7\uFF0C\u800C "number headings: off" \u4F1A\u8BA9\u7B14\u8BB0\u4FDD\u6301\u539F\u6837\u3002',
  "setting.updateLinks.name": "\u66F4\u65B0\u5176\u4ED6\u7B14\u8BB0\u4E2D\u7684\u94FE\u63A5",
  "setting.updateLinks.desc": "\u6807\u9898\u91CD\u65B0\u7F16\u53F7\u540E\uFF0C\u6539\u5199\u6574\u4E2A\u4ED3\u5E93\u4E2D\u6307\u5411\u5B83\u7684\u94FE\u63A5\uFF0C\u4F7F\u5176\u4FDD\u6301\u6709\u6548\u3002\u672C\u7B14\u8BB0\u5185\u90E8\u7684\u94FE\u63A5\u59CB\u7EC8\u4F1A\u66F4\u65B0\u3002",
  "command.addFolderRule": "\u4E3A\u6B64\u7B14\u8BB0\u6240\u5728\u6587\u4EF6\u5939\u6DFB\u52A0\u7F16\u53F7\u89C4\u5219",
  "notice.folderOff": "\u6587\u4EF6\u5939 {folder} \u7684\u89C4\u5219\u5173\u95ED\u4E86\u7F16\u53F7\uFF0C\u56E0\u6B64\u6B64\u7B14\u8BB0\u7684\u6807\u9898\u672A\u505A\u6539\u52A8\u3002",
  "setting.folderRules.name": "\u6587\u4EF6\u5939\u89C4\u5219",
  "setting.folderRules.desc": '\u4E3A\u6587\u4EF6\u5939\u8BBE\u7F6E\u4E13\u5C5E\u7F16\u53F7\u3002\u89C4\u5219\u7684\u5199\u6CD5\u4E0E\u7B14\u8BB0\u7684 "number headings" \u5C5E\u6027\u76F8\u540C\uFF08A.1\u3001_.1.1\u3001off \u7B49\uFF09\u3002\u6700\u6DF1\u5C42\u7684\u6587\u4EF6\u5939\u4F18\u5148\uFF0C\u7B14\u8BB0\u81EA\u8EAB\u7684\u5C5E\u6027\u4F18\u5148\u4E8E\u4EFB\u4F55\u89C4\u5219\u3002',
  "setting.folderRules.button": "\u7F16\u8F91\u89C4\u5219",
  "folderRules.title": "\u6587\u4EF6\u5939\u89C4\u5219",
  "folderRules.empty": "\u8FD8\u6CA1\u6709\u6587\u4EF6\u5939\u89C4\u5219\u3002",
  "folderRules.add": "\u6DFB\u52A0\u89C4\u5219",
  "folderRules.choose": "\u9009\u62E9\u6587\u4EF6\u5939",
  "folderRules.valuePlaceholder": "\u7F16\u53F7\uFF0C\u4F8B\u5982 A.1 \u6216 off",
  "folderRules.show.inherit": "\u5C4F\u5E55\u4E0A\u7684\u7F16\u53F7\uFF1A\u6309\u8BBE\u7F6E",
  "folderRules.show.on": "\u5C4F\u5E55\u4E0A\u7684\u7F16\u53F7\uFF1A\u5F00",
  "folderRules.show.off": "\u5C4F\u5E55\u4E0A\u7684\u7F16\u53F7\uFF1A\u5173",
  "folderRules.missing": "\u672A\u627E\u5230\u6587\u4EF6\u5939",
  "folderRules.delete": "\u5220\u9664\u89C4\u5219",
  "folderRules.up": "\u4E0A\u79FB",
  "folderRules.down": "\u4E0B\u79FB",
  "command.numberFolder": "\u4E3A\u6587\u4EF6\u5939\u4E2D\u7684\u6807\u9898\u7F16\u53F7\u2026",
  "command.removeFolder": "\u79FB\u9664\u6587\u4EF6\u5939\u4E2D\u7684\u6807\u9898\u7F16\u53F7\u2026",
  "batch.titleNumber": "\u4E3A {folder} \u4E2D\u7684\u6807\u9898\u7F16\u53F7",
  "batch.titleRemove": "\u79FB\u9664 {folder} \u4E2D\u7684\u6807\u9898\u7F16\u53F7",
  "batch.summary": "\u5C06\u66F4\u6539 {notes} \u7BC7\u7B14\u8BB0\uFF08\u5171 {headings} \u4E2A\u6807\u9898\uFF09\u3002",
  "batch.none": "\u6B64\u6587\u4EF6\u5939\u4E2D\u6CA1\u6709\u9700\u8981\u66F4\u6539\u7684\u7B14\u8BB0\u3002",
  "batch.skipped": "{count} \u7BC7\u7B14\u8BB0\u4FDD\u6301\u4E0D\u53D8\uFF1A\u5B83\u4EEC\u5DF2\u5173\u95ED\u7F16\u53F7\uFF0C\u6216\u7531\u5176\u4ED6\u63D2\u4EF6\u7F16\u53F7\u3002",
  "batch.warning": "\u8FD9\u4F1A\u4FEE\u6539\u78C1\u76D8\u4E0A\u7684\u6587\u4EF6\uFF0C\u4E00\u6B21\u64A4\u9500\u65E0\u6CD5\u8FD8\u539F\u3002\u5982\u6709\u7591\u95EE\u8BF7\u5148\u5907\u4EFD\u3002",
  "batch.apply": "\u5E94\u7528",
  "batch.cancel": "\u53D6\u6D88",
  "batch.done": "\u5DF2\u66F4\u6539 {notes} \u7BC7\u7B14\u8BB0\u4E2D\u7684 {headings} \u4E2A\u6807\u9898\u3002"
};
var zh_default = zh;

// src/i18n.ts
var LOCALES = ["en", "zh", "ja", "ko", "es", "de", "fr", "pt-BR", "ru"];
var CATALOGS = { en: en_default, zh: zh_default, ja: ja_default, ko: ko_default, es: es_default, de: de_default, fr: fr_default, "pt-BR": pt_BR_default, ru: ru_default };
function resolveLocale(code) {
  var _a;
  const wanted = code == null ? void 0 : code.trim().toLowerCase();
  return (_a = LOCALES.find((l) => l.toLowerCase() === wanted)) != null ? _a : null;
}
var LANGUAGE_KEY = "language";
function detectLocale(getLanguage) {
  var _a;
  try {
    const code = getLanguage ? getLanguage() : typeof window === "undefined" ? null : window.localStorage.getItem(LANGUAGE_KEY);
    return (_a = resolveLocale(code)) != null ? _a : "en";
  } catch (e) {
    return "en";
  }
}
var current = detectLocale();
function format(text, vars) {
  if (!vars)
    return text;
  return text.replace(/\{(\w+)\}/g, (whole, name) => name in vars ? String(vars[name]) : whole);
}
function t(key, ...args) {
  const vars = args[0];
  return format(CATALOGS[current][key] || en_default[key], vars);
}

// src/outline.ts
function sameText(a, b) {
  const norm = (s) => s.replace(/\s+/g, " ").trim();
  return norm(a) === norm(b);
}
function outlineLabels(headings, shown) {
  const byLine = /* @__PURE__ */ new Map();
  for (const n of shown)
    byLine.set(n.heading.line, n);
  return headings.map((h) => {
    const n = byLine.get(h.line);
    if (!n || n.heading.level !== h.level || !sameText(n.heading.text, h.text))
      return null;
    return n.number;
  });
}

// src/more-list.ts
var PICKS = [
  { id: "book-studio", name: "Book Studio", desc: "Turn notes into a print-ready PDF and EPUB." },
  { id: "list-item-callouts", name: "List Item Callouts", desc: "Colour a list item as a callout." },
  { id: "dice-rolls", name: "Dice Rolls", desc: "Inline dice rolls you click to reroll." }
];
var PRO_PAGE = "https://plugins.bolsterfy.com/plugins/section-numbering-pro?ref=more-section-numbering";

// src/more-link.ts
var ENGLISH = {
  heading: "More plugins by Siulved54",
  button: "View",
  pro: "Pro and templates",
  proDesc: "Optional paid extras, one-time payment. Everything in the free plugins stays free."
};
var TEXT = {
  en: ENGLISH,
  zh: { heading: "Siulved54 \u7684\u66F4\u591A\u63D2\u4EF6", button: "\u67E5\u770B", pro: "Pro \u4E0E\u6A21\u677F", proDesc: "\u53EF\u9009\u7684\u4ED8\u8D39\u6269\u5C55\uFF0C\u4E00\u6B21\u6027\u4ED8\u6B3E\u3002\u514D\u8D39\u63D2\u4EF6\u4E2D\u7684\u4E00\u5207\u4ECD\u7136\u514D\u8D39\u3002" },
  ja: { heading: "Siulved54 \u306E\u305D\u306E\u4ED6\u306E\u30D7\u30E9\u30B0\u30A4\u30F3", button: "\u8868\u793A", pro: "Pro \u3068\u30C6\u30F3\u30D7\u30EC\u30FC\u30C8", proDesc: "\u4EFB\u610F\u306E\u6709\u6599\u62E1\u5F35\u3001\u8CB7\u3044\u5207\u308A\u3002\u7121\u6599\u30D7\u30E9\u30B0\u30A4\u30F3\u306E\u6A5F\u80FD\u306F\u3059\u3079\u3066\u7121\u6599\u306E\u307E\u307E\u3067\u3059\u3002" },
  ko: { heading: "Siulved54\uC758 \uB2E4\uB978 \uD50C\uB7EC\uADF8\uC778", button: "\uBCF4\uAE30", pro: "Pro \uBC0F \uD15C\uD50C\uB9BF", proDesc: "\uC120\uD0DD\uD615 \uC720\uB8CC \uD655\uC7A5, \uD55C \uBC88 \uACB0\uC81C. \uBB34\uB8CC \uD50C\uB7EC\uADF8\uC778\uC758 \uAE30\uB2A5\uC740 \uBAA8\uB450 \uACC4\uC18D \uBB34\uB8CC\uC785\uB2C8\uB2E4." },
  es: { heading: "M\xE1s plugins de Siulved54", button: "Ver", pro: "Pro y plantillas", proDesc: "Extras de pago opcionales, pago \xFAnico. Todo lo de los plugins gratis sigue gratis." },
  de: { heading: "Weitere Plugins von Siulved54", button: "Ansehen", pro: "Pro und Vorlagen", proDesc: "Optionale kostenpflichtige Extras, einmalige Zahlung. Alles in den kostenlosen Plugins bleibt kostenlos." },
  fr: { heading: "Autres plugins de Siulved54", button: "Voir", pro: "Pro et mod\xE8les", proDesc: "Extras payants facultatifs, paiement unique. Tout ce qui est dans les plugins gratuits reste gratuit." },
  "pt-BR": { heading: "Mais plugins do Siulved54", button: "Ver", pro: "Pro e modelos", proDesc: "Extras pagos opcionais, pagamento \xFAnico. Tudo nos plugins gratuitos continua gratuito." },
  ru: { heading: "\u0414\u0440\u0443\u0433\u0438\u0435 \u043F\u043B\u0430\u0433\u0438\u043D\u044B Siulved54", button: "\u041E\u0442\u043A\u0440\u044B\u0442\u044C", pro: "Pro \u0438 \u0448\u0430\u0431\u043B\u043E\u043D\u044B", proDesc: "\u041D\u0435\u043E\u0431\u044F\u0437\u0430\u0442\u0435\u043B\u044C\u043D\u044B\u0435 \u043F\u043B\u0430\u0442\u043D\u044B\u0435 \u0434\u043E\u043F\u043E\u043B\u043D\u0435\u043D\u0438\u044F, \u0440\u0430\u0437\u043E\u0432\u0430\u044F \u043E\u043F\u043B\u0430\u0442\u0430. \u0412\u0441\u0451 \u0432 \u0431\u0435\u0441\u043F\u043B\u0430\u0442\u043D\u044B\u0445 \u043F\u043B\u0430\u0433\u0438\u043D\u0430\u0445 \u043E\u0441\u0442\u0430\u0451\u0442\u0441\u044F \u0431\u0435\u0441\u043F\u043B\u0430\u0442\u043D\u044B\u043C." }
};
function moreText(lang = defaultLang()) {
  var _a, _b, _c;
  return (_c = (_b = TEXT[lang]) != null ? _b : TEXT[(_a = lang.split("-")[0]) != null ? _a : ""]) != null ? _c : ENGLISH;
}
function defaultLang() {
  return typeof document !== "undefined" && document.documentElement.lang || "en";
}
function moreUrl(id) {
  return `obsidian://show-plugin?id=${encodeURIComponent(id)}`;
}
function proPage(page = PRO_PAGE) {
  return page && /^https:\/\/(perezamadorluisenrique-gif\.github\.io\/pro\/(\?ref=more-[a-z0-9-]+)?|plugins\.bolsterfy\.com\/plugins\/[a-z0-9-]+-pro\?ref=more-[a-z0-9-]+)$/.test(page) ? page : null;
}
function openPro() {
  const page = proPage();
  if (page)
    window.open(page);
}
function openMore(id) {
  if (PICKS.some((p) => p.id === id))
    window.open(moreUrl(id));
}
function renderMore(containerEl, make, lang) {
  if (!PICKS.length)
    return;
  const text = moreText(lang);
  make(containerEl).setName(text.heading).setHeading();
  for (const pick of PICKS) {
    make(containerEl).setName(pick.name).setDesc(pick.desc).addButton((b) => b.setButtonText(text.button).onClick(() => openMore(pick.id)));
  }
  if (proPage()) {
    make(containerEl).setName(text.pro).setDesc(text.proDesc).addButton((b) => b.setButtonText(text.button).onClick(() => openPro()));
  }
}
function moreDefinitions(lang) {
  if (!PICKS.length)
    return [];
  const text = moreText(lang);
  return [
    {
      type: "group",
      heading: text.heading,
      items: [
        ...PICKS.map((pick) => ({
          name: pick.name,
          desc: pick.desc,
          searchable: false,
          render: (setting) => {
            setting.addButton((b) => b.setButtonText(text.button).onClick(() => openMore(pick.id)));
          }
        })),
        ...proPage() ? [
          {
            name: text.pro,
            desc: text.proDesc,
            searchable: false,
            render: (setting) => {
              setting.addButton((b) => b.setButtonText(text.button).onClick(() => openPro()));
            }
          }
        ] : []
      ]
    }
  ];
}

// src/pro-hint.ts
var HINT_EVERY_MS = 14 * 864e5;
var PRO_PAGES = "https://plugins.bolsterfy.com/plugins/";
var HINT_DEFAULTS = Object.freeze({ proHints: true, proHintShown: Object.freeze({}) });
var SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
function cleanHintSettings(raw) {
  const shown = {};
  const saved = raw == null ? void 0 : raw.proHintShown;
  if (saved && typeof saved === "object" && !Array.isArray(saved)) {
    for (const [place, when] of Object.entries(saved)) {
      if (SLUG.test(place) && typeof when === "number" && Number.isFinite(when) && when > 0)
        shown[place] = when;
    }
  }
  return { proHints: (raw == null ? void 0 : raw.proHints) !== false, proHintShown: shown };
}
function hintDue(s, place, now = Date.now()) {
  var _a;
  if (!s.proHints || !SLUG.test(place))
    return false;
  const last = (_a = s.proHintShown[place]) != null ? _a : 0;
  return last > now || now - last >= HINT_EVERY_MS;
}
function markHintShown(s, place, now = Date.now()) {
  return { proHints: s.proHints, proHintShown: { ...s.proHintShown, [place]: now } };
}
function hintsOff(s) {
  return { proHints: false, proHintShown: { ...s.proHintShown } };
}
function hintUrl(page, place) {
  if (!SLUG.test(page) || !SLUG.test(place))
    throw new Error(`Bad Pro page or place: ${page} ${place}`);
  return `${PRO_PAGES}${page}-pro?ref=${place}`;
}
function renderHint(parent, text, url, onOff, open = (u) => window.open(u)) {
  const box = parent.createDiv({ cls: "siulved-pro-hint" });
  box.setAttr("role", "note");
  box.createSpan({ cls: "siulved-pro-hint-text", text: text.line });
  const actions = box.createDiv({ cls: "siulved-pro-hint-actions" });
  const more = actions.createEl("button", { text: text.more, cls: "siulved-pro-hint-more" });
  more.addEventListener("click", () => void open(url));
  const off = actions.createEl("button", { text: text.off, cls: "siulved-pro-hint-off" });
  off.addEventListener("click", () => {
    box.remove();
    void onOff();
  });
  return box;
}

// main.ts
var DEFAULT_SETTINGS = {
  ...DEFAULT_NUMBERING,
  topTemplate: DEFAULT_TEMPLATE,
  otherTemplate: DEFAULT_TEMPLATE,
  updateLinks: true,
  readFrontMatter: true,
  showNumbers: false,
  followEmbeds: false,
  showInOutline: true,
  folderRules: [],
  autoNumber: false,
  ...HINT_DEFAULTS,
  proHintShown: {}
};
var LEVELS = [1, 2, 3, 4, 5, 6];
var SectionNumberingPlugin = class extends import_obsidian.Plugin {
  constructor() {
    super(...arguments);
    this.settings = { ...DEFAULT_SETTINGS };
    /** Bumped whenever the settings change, so editors and live blocks draw again. */
    this.version = 0;
    this.liveBlocks = /* @__PURE__ */ new Set();
    /** The last note text whose shown numbers were worked out, for reading view. */
    this.shownCache = null;
    this.outline = new OutlineNumbers(this);
    this.extensions = createExtensions((message, error) => console.error(message, error));
    /** Renames made by automatic passes that links in other notes have not followed yet, by note path. */
    this.autoRenames = /* @__PURE__ */ new Map();
    this.auto = new AutoScheduler(
      { set: (callback, ms) => window.setTimeout(callback, ms), clear: (handle) => window.clearTimeout(handle) },
      (view) => this.autoPass(view),
      (path) => void this.flushAutoLinks(path)
    );
    /** What other plugins use: `app.plugins.getPlugin('section-numbering').api`. Null while unloaded. */
    this.api = null;
    /** Embeds already warned about, so a notice shows once and not on every keystroke. */
    this.warnedEmbeds = /* @__PURE__ */ new Set();
    /** The text of embedded notes, read ahead of time because drawing numbers cannot wait for the disk. */
    this.embedTexts = /* @__PURE__ */ new Map();
    this.embedLoading = /* @__PURE__ */ new Set();
    this.embedRedraw = null;
    /**
     * What an embed in a note points at: a Markdown note that this plugin may
     * number. Notes set to `off`, or numbered by another plugin, are skipped.
     * A note not read yet is skipped for now and drawn once its text arrives.
     */
    this.resolveEmbed = (target, from) => {
      const file = this.app.metadataCache.getFirstLinkpathDest(target, from);
      if (!file || file.extension !== "md")
        return null;
      const text = this.embedTexts.get(file.path);
      if (text === void 0) {
        this.loadEmbed(file);
        return null;
      }
      if (this.settingsFor(text, file.path, true) === null)
        return null;
      return { path: file.path, shape: shapeOf(text) };
    };
  }
  async onload() {
    this.api = this.extensions.api(() => this.redraw());
    await this.loadSettings();
    this.registerEditorExtension(
      shownNumbersExtension(
        (text, path) => this.numbersToShow(text, path),
        () => this.version,
        (view) => {
          var _a, _b, _c;
          return (_c = (_b = (_a = view.state.field(import_obsidian.editorInfoField, false)) == null ? void 0 : _a.file) == null ? void 0 : _b.path) != null ? _c : "";
        }
      )
    );
    this.registerMarkdownPostProcessor((el, ctx) => this.numberReadingView(el, ctx));
    this.registerEditorExtension(embedHostsExtension((view) => this.numberEditorEmbeds(view), () => this.version));
    this.registerEditorExtension(
      autoNumberingListener((view, kind) => {
        var _a, _b;
        const path = (_b = (_a = view.state.field(import_obsidian.editorInfoField, false)) == null ? void 0 : _a.file) == null ? void 0 : _b.path;
        if (path)
          this.auto.edited(view, path, kind);
      })
    );
    this.registerEvent(
      this.app.vault.on("modify", (file) => {
        if (this.settings.followEmbeds && file instanceof import_obsidian.TFile && this.embedTexts.has(file.path)) {
          this.loadEmbed(file);
        }
      })
    );
    this.registerEvent(this.app.workspace.on("active-leaf-change", () => this.leaveOtherNotes()));
    this.registerEvent(this.app.workspace.on("file-open", () => this.leaveOtherNotes()));
    this.register(() => this.auto.dispose());
    this.registerMarkdownCodeBlockProcessor(LIVE_CONTENTS_LANGUAGE, (source, el, ctx) => {
      ctx.addChild(new LiveContents(this, el, source, ctx.sourcePath));
    });
    this.registerEvent(
      this.app.metadataCache.on("changed", (file, data) => {
        for (const block of this.liveBlocks)
          if (block.sourcePath === file.path)
            block.draw(data);
      })
    );
    this.app.workspace.onLayoutReady(() => this.outline.sync());
    this.registerEvent(this.app.workspace.on("layout-change", () => this.outline.sync()));
    this.registerEvent(this.app.workspace.on("file-open", () => this.outline.sync()));
    this.registerEvent(this.app.metadataCache.on("changed", () => this.outline.sync()));
    this.register(() => this.outline.stop());
    this.addCommand({
      id: "toggle-shown-numbers",
      name: t("command.toggleShownNumbers"),
      icon: "hash",
      callback: async () => {
        this.settings.showNumbers = !this.settings.showNumbers;
        await this.saveSettings();
        new import_obsidian.Notice(
          this.settings.showNumbers ? t("notice.showingNumbers") : t("notice.hidingNumbers")
        );
      }
    });
    this.addCommand({
      id: "insert-live-contents",
      name: t("command.insertLiveContents"),
      icon: "list-tree",
      editorCallback: (editor) => {
        const cursor = editor.getCursor();
        const line = editor.getLine(cursor.line);
        const block = newLiveBlock();
        if (line.trim() === "") {
          editor.transaction({ changes: [{ from: { line: cursor.line, ch: 0 }, text: block }] });
        } else {
          editor.transaction({
            changes: [{ from: { line: cursor.line, ch: line.length }, text: "\n" + block.replace(/\n$/, "") }]
          });
        }
      }
    });
    this.addCommand({
      id: "copy-with-numbers",
      name: t("command.copyWithNumbers"),
      icon: "clipboard-copy",
      editorCallback: (editor, ctx) => {
        var _a, _b;
        const text = editor.getValue();
        const settings = this.settingsFor(text, (_b = (_a = ctx.file) == null ? void 0 : _a.path) != null ? _b : "");
        if (!settings)
          return;
        const numbered = applyEdits(text, planNumbering(text, settings).edits);
        navigator.clipboard.writeText(numbered).then(
          () => this.noticeCopied(),
          () => new import_obsidian.Notice(t("notice.clipboardFailed"))
        );
      }
    });
    this.addCommand({
      id: "number-headings",
      name: t("command.numberHeadings"),
      icon: "list-ordered",
      editorCallback: (editor, ctx) => {
        var _a, _b;
        const settings = this.settingsFor(editor.getValue(), (_b = (_a = ctx.file) == null ? void 0 : _a.path) != null ? _b : "");
        if (settings)
          void this.apply(editor, ctx.file, planNumbering(editor.getValue(), settings), "numbered");
      }
    });
    this.addCommand({
      id: "remove-heading-numbers",
      name: t("command.removeNumbers"),
      icon: "list-x",
      editorCallback: (editor, ctx) => {
        var _a, _b;
        const settings = this.settingsFor(editor.getValue(), (_b = (_a = ctx.file) == null ? void 0 : _a.path) != null ? _b : "");
        if (settings)
          void this.apply(editor, ctx.file, planRemoval(editor.getValue(), settings), "removed");
      }
    });
    this.addCommand({
      id: "number-folder",
      name: t("command.numberFolder"),
      icon: "folder-tree",
      callback: () => this.chooseFolderBatch("number")
    });
    this.addCommand({
      id: "remove-folder-numbers",
      name: t("command.removeFolder"),
      icon: "folder-x",
      callback: () => this.chooseFolderBatch("remove")
    });
    this.addCommand({
      id: "table-of-contents",
      name: t("command.tableOfContents"),
      icon: "list-tree",
      editorCallback: (editor, ctx) => {
        var _a, _b;
        const text = editor.getValue();
        const settings = this.settingsFor(text, (_b = (_a = ctx.file) == null ? void 0 : _a.path) != null ? _b : "");
        if (!settings)
          return;
        const anchor = this.anchorFor(text);
        if (hasContents(text, anchor)) {
          const edit = updateContents(text, text, settings, anchor);
          if (edit) {
            editor.transaction({
              changes: [{ from: editor.offsetToPos(edit.from), to: editor.offsetToPos(edit.to), text: edit.insert }]
            });
          }
          new import_obsidian.Notice(edit ? t("notice.contentsUpdated") : t("notice.contentsUpToDate"));
          return;
        }
        const cursor = editor.getCursor();
        const line = editor.getLine(cursor.line);
        const block = newContents(text, settings, anchor);
        if (line.trim() === "") {
          editor.transaction({ changes: [{ from: { line: cursor.line, ch: 0 }, text: block }] });
        } else {
          const end = { line: cursor.line, ch: line.length };
          editor.transaction({ changes: [{ from: end, text: "\n" + block.replace(/\n$/, "") }] });
        }
        new import_obsidian.Notice(t("notice.contentsInserted"));
      }
    });
    this.addCommand({
      id: "save-settings-to-properties",
      name: t("command.saveToProperties"),
      icon: "save",
      editorCheckCallback: (checking, _editor, ctx) => {
        const file = ctx.file;
        if (!file)
          return false;
        if (!checking)
          void this.saveSettingsToProperties(file);
        return true;
      }
    });
    this.addCommand({
      id: "add-folder-rule",
      name: t("command.addFolderRule"),
      icon: "folder-cog",
      editorCheckCallback: (checking, _editor, ctx) => {
        const file = ctx.file;
        if (!file)
          return false;
        if (!checking)
          void this.addFolderRule(file);
        return true;
      }
    });
    this.registerEvent(
      this.app.vault.on("rename", (file, oldPath) => {
        if (file instanceof import_obsidian.TFolder) {
          const next = renameRules(this.settings.folderRules, oldPath, file.path);
          if (next.some((rule, i) => rule !== this.settings.folderRules[i])) {
            this.settings.folderRules = next;
            void this.saveSettings();
            return;
          }
        }
        if (file instanceof import_obsidian.TFile && file.extension === "md")
          this.redraw();
      })
    );
    this.addSettingTab(new SectionNumberingSettingTab(this.app, this));
    this.app.workspace.trigger("section-numbering:api-ready", this.api);
  }
  onunload() {
    if (this.embedRedraw !== null)
      window.clearTimeout(this.embedRedraw);
    this.extensions.close();
    this.api = null;
  }
  /**
   * Writes the plugin's current settings into the note's `number headings`
   * property, in the form `settingsToValue` produces and `noteSettings`
   * reads. An existing `contents ^id` part is kept; any other part is
   * replaced, `off` included. Needs no setting to be on: it is how a note
   * is made to follow its own settings.
   */
  async saveSettingsToProperties(file) {
    const s = this.settings;
    const numbering = {
      firstLevel: s.firstLevel,
      maxLevel: s.maxLevel,
      topStyle: s.topStyle,
      otherStyle: s.otherStyle,
      separator: s.separator,
      startAt: s.startAt,
      skipAnchor: s.skipAnchor,
      topTemplate: s.topTemplate,
      otherTemplate: s.otherTemplate
    };
    try {
      await this.app.fileManager.processFrontMatter(file, (fm) => {
        var _a;
        const key = (_a = Object.keys(fm).find(isFrontMatterKey)) != null ? _a : FRONT_MATTER_KEY;
        const old = fm[key];
        const contents = typeof old === "string" ? valueContentsAnchor(old) : null;
        fm[key] = settingsToValue(numbering, contents);
      });
      new import_obsidian.Notice(
        this.settings.readFrontMatter ? t("notice.propertiesSaved") : t("notice.propertiesSavedNotFollowed")
      );
    } catch (error) {
      console.error("section-numbering: could not save the settings to the properties", error);
      new import_obsidian.Notice(t("notice.propertiesFailed"));
    }
  }
  /**
   * Gives the note's folder a rule that holds the plugin's current settings,
   * unless it has one, and opens the settings to edit it.
   */
  async addFolderRule(file) {
    var _a, _b;
    const folder = normalizeFolder((_b = (_a = file.parent) == null ? void 0 : _a.path) != null ? _b : "");
    if (!this.settings.folderRules.some((rule) => normalizeFolder(rule.folder) === folder)) {
      const s = this.settings;
      const value = settingsToValue({ ...s }, null);
      this.settings.folderRules = [...s.folderRules, { folder, value }];
      await this.saveSettings();
    }
    new FolderRulesModal(this.app, this).open();
  }
  /** The block id the table of contents follows: the note's own, or `^toc`. */
  anchorFor(text) {
    return this.settings.readFrontMatter && contentsAnchor(text) || DEFAULT_ANCHOR;
  }
  /**
   * The settings for one note: the plugin's, then its folder's rule, then the
   * note's own `number headings` property. Null, after saying why unless
   * `quiet`, when the note is left alone: it asks for that, its folder does,
   * or another plugin numbers it (see `decideNote`).
   */
  settingsFor(text, path, quiet = false) {
    const decision = decideNote({
      path,
      text,
      base: this.settings,
      rules: this.settings.folderRules,
      readFrontMatter: this.settings.readFrontMatter,
      claim: (note) => this.extensions.claimFor(note)
    });
    switch (decision.kind) {
      case "number":
        return decision.settings;
      case "claimed":
        if (!quiet)
          new import_obsidian.Notice(t("notice.claimed", { owner: decision.owner }));
        return null;
      case "profile":
        if (!quiet)
          new import_obsidian.Notice(t("notice.unknownProfile", { profile: decision.profile }));
        return null;
      case "off":
        if (!quiet) {
          new import_obsidian.Notice(
            decision.reason === "folder" ? t("notice.folderOff", { folder: decision.folder === "" ? "/" : decision.folder }) : t("notice.noteOff")
          );
        }
        return null;
    }
  }
  /** The numbers to draw for a note's text: none unless showing is on and the note allows it. */
  numbersToShow(text, path) {
    const through = this.throughEmbeds(text, path);
    if (through)
      return through.own;
    if (!this.showsNumbers(path))
      return [];
    const settings = this.settingsFor(text, path, true);
    return settings ? shownNumbers(text, settings) : [];
  }
  /**
   * The note's numbers read through the notes it embeds, or null when that
   * option is off, numbers are not shown for the note, or the note holds no
   * embed worth following (then the plain numbers apply).
   */
  throughEmbeds(text, path) {
    if (!this.settings.followEmbeds || !this.showsNumbers(path))
      return null;
    const settings = this.settingsFor(text, path, true);
    if (!settings)
      return null;
    const shape = shapeOf(text);
    if (shape.embeds.length === 0)
      return null;
    const through = numbersThroughEmbeds(path, shape, settings, this.resolveEmbed);
    for (const warning of through.warnings) {
      const key = `${path}|${warning.kind}|${warning.label}`;
      if (this.warnedEmbeds.has(key))
        continue;
      this.warnedEmbeds.add(key);
      new import_obsidian.Notice(
        warning.kind === "repeated" ? t("notice.embedRepeated", { note: warning.label }) : t("notice.embedCycle")
      );
    }
    return through;
  }
  loadEmbed(file) {
    if (this.embedLoading.has(file.path))
      return;
    this.embedLoading.add(file.path);
    void this.app.vault.cachedRead(file).then((text) => {
      this.embedTexts.set(file.path, text);
      this.scheduleEmbedRedraw();
    }).catch((error) => console.error("Section Numbering: could not read an embedded note", error)).finally(() => this.embedLoading.delete(file.path));
  }
  scheduleEmbedRedraw() {
    if (this.embedRedraw !== null)
      window.clearTimeout(this.embedRedraw);
    this.embedRedraw = window.setTimeout(() => {
      this.embedRedraw = null;
      this.redraw();
    }, 250);
  }
  /** Whether numbers are drawn for a note: its folder's rule says so, or else the plugin's setting does. */
  showsNumbers(path) {
    var _a;
    const show = (_a = ruleFor(path, this.settings.folderRules)) == null ? void 0 : _a.show;
    return show === "on" || show !== "off" && this.settings.showNumbers;
  }
  /** The live table of contents' entries for a note's text. */
  liveEntries(text, source, path) {
    var _a;
    const settings = (_a = this.settingsFor(text, path, true)) != null ? _a : this.settings;
    const through = this.throughEmbeds(text, path);
    if (through)
      return liveEntriesThrough(through, path, settings, parseLiveOptions(source));
    return liveContentsEntries(text, settings, parseLiveOptions(source), this.numbersToShow(text, path).length > 0);
  }
  addLiveBlock(block) {
    this.liveBlocks.add(block);
  }
  removeLiveBlock(block) {
    this.liveBlocks.delete(block);
  }
  /**
   * Reading view: puts the shown number in front of each rendered heading.
   * A heading's section knows its line in the note, and the note's text,
   * which is what the numbers are worked out from. Where there is no section
   * (an embed, a hover preview), nothing is drawn: the line would be a guess.
   */
  numberReadingView(el, ctx) {
    var _a;
    this.numberEmbeds(el, ctx);
    const headings = el.querySelectorAll("h1, h2, h3, h4, h5, h6");
    if (headings.length === 0)
      return;
    if (!this.showsNumbers(ctx.sourcePath))
      return;
    const info = ctx.getSectionInfo(el);
    if (!info)
      return;
    if (((_a = this.shownCache) == null ? void 0 : _a.text) !== info.text || this.shownCache.path !== ctx.sourcePath) {
      const byLine = /* @__PURE__ */ new Map();
      for (const { heading: heading2, number: number2 } of this.numbersToShow(info.text, ctx.sourcePath))
        byLine.set(heading2.line, number2);
      this.shownCache = { text: info.text, path: ctx.sourcePath, byLine };
    }
    const number = this.shownCache.byLine.get(info.lineStart);
    if (number === void 0)
      return;
    const heading = headings[0];
    if (heading.querySelector(`.${NUMBER_CLASS}`))
      return;
    heading.prepend(createSpan({ cls: NUMBER_CLASS, text: number, attr: { "aria-hidden": "true" } }));
  }
  /**
   * Reading view, with "Number through embedded notes" on: puts the numbers
   * in front of the headings an embed shows. The embed is drawn after this
   * runs, so it is watched until its headings arrive. Headings are matched
   * to numbers in reading order and by level; one that does not match is
   * left without a number rather than given a wrong one.
   */
  numberEmbeds(el, ctx) {
    if (!this.settings.followEmbeds || !this.showsNumbers(ctx.sourcePath))
      return;
    const info = ctx.getSectionInfo(el);
    if (!info)
      return;
    const hosts = Array.from(el.querySelectorAll(".internal-embed")).filter(
      (host) => {
        var _a;
        return !((_a = host.parentElement) == null ? void 0 : _a.closest(".internal-embed"));
      }
    );
    if (hosts.length === 0)
      return;
    const through = this.throughEmbeds(info.text, ctx.sourcePath);
    if (!through)
      return;
    const refs = shapeOf(info.text).embeds.filter((e) => e.line >= info.lineStart && e.line <= info.lineEnd);
    hosts.forEach((host, index) => {
      var _a, _b;
      const numbers = refs.length === hosts.length ? (_b = (_a = through.embeds.find((e) => e.line === refs[index].line)) == null ? void 0 : _a.numbers) != null ? _b : [] : [];
      const child = new import_obsidian.MarkdownRenderChild(host);
      const apply = () => this.drawEmbedNumbers(host, numbers);
      const observer = new MutationObserver(apply);
      observer.observe(host, { childList: true, subtree: true });
      child.register(() => observer.disconnect());
      ctx.addChild(child);
      apply();
    });
  }
  /**
   * Puts the numbers on the headings inside one embed. An embed draws its
   * own headings with the numbers they would have standing alone, so those
   * are corrected here, and any heading that has no matching number loses
   * the stand-alone one rather than showing a wrong one.
   */
  drawEmbedNumbers(host, numbers) {
    let next = 0;
    host.querySelectorAll("h1, h2, h3, h4, h5, h6").forEach((heading) => {
      const level = Number(heading.tagName.slice(1));
      const wanted = numbers[next];
      const span = heading.querySelector(`.${NUMBER_CLASS}`);
      if (!wanted || wanted.heading.level !== level) {
        span == null ? void 0 : span.remove();
        return;
      }
      next++;
      if (!span)
        heading.prepend(createSpan({ cls: NUMBER_CLASS, text: wanted.number, attr: { "aria-hidden": "true" } }));
      else if (span.textContent !== wanted.number)
        span.textContent = wanted.number;
    });
  }
  /** Editor (Live Preview): numbers the headings inside each embed widget, found by the line the widget stands on. */
  numberEditorEmbeds(view) {
    var _a, _b, _c, _d, _e;
    const path = (_c = (_b = (_a = view.state.field(import_obsidian.editorInfoField, false)) == null ? void 0 : _a.file) == null ? void 0 : _b.path) != null ? _c : "";
    if (!this.settings.followEmbeds || !this.showsNumbers(path))
      return;
    const hosts = Array.from(view.contentDOM.querySelectorAll(".internal-embed")).filter(
      (host) => {
        var _a2;
        return !((_a2 = host.parentElement) == null ? void 0 : _a2.closest(".internal-embed"));
      }
    );
    if (hosts.length === 0)
      return;
    const through = this.throughEmbeds(view.state.doc.toString(), path);
    for (const host of hosts) {
      const line = view.state.doc.lineAt(view.posAtDOM(host)).number - 1;
      this.drawEmbedNumbers(host, (_e = (_d = through == null ? void 0 : through.embeds.find((e) => e.line === line)) == null ? void 0 : _d.numbers) != null ? _e : []);
    }
  }
  /** Draws every open note again after the settings changed. */
  redraw() {
    this.version++;
    this.shownCache = null;
    this.app.workspace.updateOptions();
    for (const leaf of this.app.workspace.getLeavesOfType("markdown")) {
      if (leaf.view instanceof import_obsidian.MarkdownView)
        leaf.view.previewMode.rerender(true);
    }
    for (const block of this.liveBlocks)
      void block.refresh();
    this.outline.sync();
  }
  async loadSettings() {
    const stored = await this.loadData();
    this.settings = { ...DEFAULT_SETTINGS, ...stored };
    this.settings.folderRules = cleanRules(this.settings.folderRules);
    Object.assign(this.settings, cleanHintSettings(stored));
  }
  /**
   * The notice "Copy with numbers" already shows. At most once every 14 days it also carries one static Pro
   * tip (fixed text, no network); it is the only place the plugin shows one, because this command has no
   * window of its own.
   */
  noticeCopied() {
    if (!hintDue(this.settings, "sn-export")) {
      new import_obsidian.Notice(t("notice.copied"));
      return;
    }
    Object.assign(this.settings, markHintShown(this.settings, "sn-export"));
    void this.saveSettings();
    const fragment = createFragment();
    const box = fragment.createDiv();
    box.createDiv({ text: t("notice.copied") });
    const notice = new import_obsidian.Notice(fragment, 15e3);
    renderHint(
      box,
      { line: t("proHint.export"), more: t("proHint.more"), off: t("proHint.off") },
      hintUrl("section-numbering", "sn-export"),
      async () => {
        Object.assign(this.settings, hintsOff(this.settings));
        await this.saveSettings();
        notice.hide();
      }
    );
  }
  /** Stores the folder rules, and remembers the templates they write so renumbering a moved note stays clean. */
  async setFolderRules(rules) {
    var _a;
    this.settings.folderRules = rules;
    this.settings.knownTemplates = ruleTemplates(rules, (_a = this.settings.knownTemplates) != null ? _a : []);
    await this.saveSettings();
  }
  async saveSettings() {
    await this.saveData(this.settings);
    this.redraw();
    this.extensions.emit("settings-changed", void 0);
  }
  /**
   * Applies a plan to the note in the editor, then fixes the links.
   *
   * The headings and the links within the note change in one editor
   * transaction, so a single undo puts the whole note back. Links in other
   * notes are rewritten on disk afterwards; undo in this note does not
   * reach them, which the notice says.
   */
  async apply(editor, file, plan, verb) {
    var _a, _b;
    const text = editor.getValue();
    const settings = (_b = this.settingsFor(text, (_a = file == null ? void 0 : file.path) != null ? _a : "", true)) != null ? _b : this.settings;
    const contents = updateContents(text, applyEdits(text, plan.edits), settings, this.anchorFor(text));
    if (plan.changed === 0) {
      if (contents) {
        editor.transaction({
          changes: [{ from: editor.offsetToPos(contents.from), to: editor.offsetToPos(contents.to), text: contents.insert }]
        });
        new import_obsidian.Notice(t("notice.nothingToChangeContentsUpdated"));
      } else {
        new import_obsidian.Notice(t("notice.nothingToChange"));
      }
      return;
    }
    const edits = this.noteEdits(text, file, plan, contents);
    editor.transaction({
      changes: edits.map((edit) => ({
        from: editor.offsetToPos(edit.from),
        to: editor.offsetToPos(edit.to),
        text: edit.insert
      }))
    });
    let message = plan.changed === 1 ? t(`notice.${verb}.one`) : t(`notice.${verb}.other`, { count: plan.changed });
    if (file && this.settings.updateLinks) {
      const { links, notes } = await this.updateLinksElsewhere(file, plan.renames);
      if (links > 0)
        message += ` ${linksUpdated(links, notes)}`;
    }
    if (file) {
      this.extensions.emit("renumbered", {
        path: file.path,
        text: editor.getValue(),
        kind: verb,
        renames: new Map(plan.renames),
        changed: plan.changed,
        linksUpdated: this.settings.updateLinks
      });
    }
    new import_obsidian.Notice(message);
    await this.rememberTemplates(settings);
  }
  /** Asks for a folder, then shows what the batch would change before it writes anything. */
  chooseFolderBatch(mode) {
    new FolderPicker(this.app, (folder) => {
      void this.previewBatch(folder, mode).then((preview) => new BatchModal(this.app, this, folder, mode, preview).open());
    }).open();
  }
  /**
   * The edits that numbering (or removing numbers from) one note's text
   * comes to, links within the note and its table of contents included, or
   * null when the note is left alone. Worked out from `text`, so it can run
   * again on the freshest text just before writing.
   */
  batchEdits(file, text, mode) {
    const settings = this.settingsFor(text, file.path, true);
    if (!settings)
      return null;
    const plan = mode === "number" ? planNumbering(text, settings) : planRemoval(text, settings);
    const contents = updateContents(text, applyEdits(text, plan.edits), settings, this.anchorFor(text));
    if (plan.changed === 0 && !contents)
      return { edits: [], plan };
    return { edits: this.noteEdits(text, file, plan, contents), plan };
  }
  /** Which notes under a folder a batch would change, and which it leaves alone. Reads, never writes. */
  async previewBatch(folder, mode) {
    var _a;
    const root = normalizeFolder(folder.path === "/" ? "" : folder.path);
    const preview = { rows: [], skipped: 0 };
    const files = this.app.vault.getMarkdownFiles().filter((file) => contains(root, file.path));
    for (const file of files.sort((a, b) => a.path.localeCompare(b.path))) {
      const text = (_a = this.openText(file.path)) != null ? _a : await this.app.vault.cachedRead(file);
      const result = this.batchEdits(file, text, mode);
      if (!result)
        preview.skipped++;
      else if (result.edits.length > 0)
        preview.rows.push({ file, headings: result.plan.changed });
    }
    return preview;
  }
  /** Writes a batch note by note, each from its freshest text, then fixes the links in the rest of the vault. */
  async applyBatch(rows, mode) {
    let headings = 0;
    let notes = 0;
    let links = 0;
    let linkNotes = 0;
    for (const { file } of rows) {
      let done = null;
      let after = "";
      await this.app.vault.process(file, (data) => {
        var _a;
        const result = this.batchEdits(file, data, mode);
        if (!result || result.edits.length === 0)
          return data;
        after = applyEdits(data, result.edits);
        done = { plan: result.plan, settings: (_a = this.settingsFor(data, file.path, true)) != null ? _a : this.settings };
        return after;
      });
      if (!done)
        continue;
      const { plan, settings } = done;
      headings += plan.changed;
      notes++;
      if (this.settings.updateLinks && plan.renames.size > 0) {
        const moved = await this.updateLinksElsewhere(file, plan.renames);
        links += moved.links;
        linkNotes += moved.notes;
      }
      this.extensions.emit("renumbered", {
        path: file.path,
        text: after,
        kind: mode === "number" ? "numbered" : "removed",
        renames: new Map(plan.renames),
        changed: plan.changed,
        linksUpdated: this.settings.updateLinks
      });
      await this.rememberTemplates(settings);
    }
    let message = t("batch.done", { headings, notes });
    if (links > 0)
      message += ` ${linksUpdated(links, linkNotes)}`;
    new import_obsidian.Notice(message);
  }
  /** The plan's edits, the links within the note that follow them, and the table of contents, as one list. */
  noteEdits(text, file, plan, contents) {
    const own = (file && plan.renames.size > 0 ? retargetLinks(text, plan.renames, (path) => path === "" || this.resolves(path, file.path, file)) : []).filter((edit) => !contents || edit.to <= contents.from || edit.from >= contents.to);
    return [...plan.edits, ...own, ...contents ? [contents] : []];
  }
  /**
   * The settings to keep a note numbered with as you write, or null when it
   * is not: nothing asks for it (`autoSource`), the note is left alone
   * (`settingsFor`), its numbers are shown rather than written, or only the
   * global setting asks and the note has no written numbers yet.
   */
  autoSettingsFor(text, path) {
    var _a, _b;
    const source = autoSource({
      noteValue: this.settings.readFrontMatter ? frontMatterValue(text) : null,
      ruleValue: (_b = (_a = ruleFor(path, this.settings.folderRules)) == null ? void 0 : _a.value) != null ? _b : null,
      setting: this.settings.autoNumber
    });
    if (!source)
      return null;
    const settings = this.settingsFor(text, path, true);
    if (!settings || this.numbersToShow(text, path).length > 0)
      return null;
    if (source === "global" && !hasWrittenNumbers(text, settings))
      return null;
    return settings;
  }
  /**
   * One automatic pass over the note in `view`, once typing paused: the
   * headings, the links within the note and the table of contents change in
   * one transaction, which one undo takes back. Every caret and selection
   * stays on the text it was on. It waits while an input method is composing
   * or a caret is inside text it would rewrite. Links in other notes are
   * left for `flushAutoLinks`.
   */
  autoPass(view) {
    var _a, _b;
    const info = view.state.field(import_obsidian.editorInfoField, false);
    const file = info == null ? void 0 : info.file;
    const editor = info == null ? void 0 : info.editor;
    if (!file || !editor || !view.dom.isConnected)
      return "done";
    const text = editor.getValue();
    const waiting = this.autoRenames.get(file.path);
    if (waiting)
      waiting.text = text;
    const settings = this.autoSettingsFor(text, file.path);
    if (!settings)
      return "done";
    if (isComposing(view))
      return "wait";
    const plan = planNumbering(text, settings);
    const contents = updateContents(text, applyEdits(text, plan.edits), settings, this.anchorFor(text));
    if (plan.changed === 0 && !contents)
      return "done";
    const edits = this.noteEdits(text, file, plan, contents);
    const selections = mapSelections(
      editor.listSelections().map((s) => ({ anchor: editor.posToOffset(s.anchor), head: editor.posToOffset(s.head) })),
      edits
    );
    if (!selections)
      return "wait";
    const next = applyEdits(text, edits);
    editor.transaction(
      {
        changes: edits.map((edit) => ({ from: editor.offsetToPos(edit.from), to: editor.offsetToPos(edit.to), text: edit.insert })),
        selections: selections.map((s) => ({ from: lineCh(next, s.anchor), to: lineCh(next, s.head) }))
      },
      AUTO_USER_EVENT
    );
    if (plan.renames.size > 0) {
      const before = (_b = (_a = this.autoRenames.get(file.path)) == null ? void 0 : _a.renames) != null ? _b : /* @__PURE__ */ new Map();
      this.autoRenames.set(file.path, { file, renames: composeRenames(before, plan.renames), text: next });
      this.auto.linksPending(file.path);
    } else if (waiting) {
      waiting.text = next;
    }
    void this.rememberTemplates(settings);
    return "done";
  }
  /** Sends the renames of every note other than the active one to the links that point at it. */
  leaveOtherNotes() {
    var _a;
    const active = (_a = this.app.workspace.getActiveFile()) == null ? void 0 : _a.path;
    for (const path of this.auto.pendingPaths())
      if (path !== active)
        this.auto.left(path);
  }
  /**
   * Rewrites links in other notes after automatic passes, in one batch: when
   * the note is left or has been idle a while. Only renames whose new heading
   * is still there and whose old one is gone are carried (`liveRenames`).
   */
  async flushAutoLinks(path) {
    var _a;
    const pending = this.autoRenames.get(path);
    this.autoRenames.delete(path);
    if (!pending)
      return;
    const text = (_a = this.openText(pending.file.path)) != null ? _a : pending.text;
    const renames = liveRenames(pending.renames, text);
    if (renames.size === 0)
      return;
    if (this.settings.updateLinks) {
      const { links, notes } = await this.updateLinksElsewhere(pending.file, renames);
      if (links > 0)
        new import_obsidian.Notice(linksUpdated(links, notes));
    }
    this.extensions.emit("renumbered", {
      path: pending.file.path,
      text,
      kind: "numbered",
      renames: new Map(renames),
      changed: renames.size,
      linksUpdated: this.settings.updateLinks
    });
  }
  /** The text of a note open in an editor, which may be ahead of the disk. */
  openText(path) {
    var _a;
    for (const leaf of this.app.workspace.getLeavesOfType("markdown")) {
      const view = leaf.view;
      if (view instanceof import_obsidian.MarkdownView && ((_a = view.file) == null ? void 0 : _a.path) === path)
        return view.editor.getValue();
    }
    return null;
  }
  /**
   * Keeps the templates that were just written into a note, so that after
   * the template setting changes the old text is still recognised and
   * replaced rather than left in front of the new.
   */
  async rememberTemplates(applied) {
    var _a;
    const before = (_a = this.settings.knownTemplates) != null ? _a : [];
    const next = rememberTemplates(before, applied.topTemplate, applied.otherTemplate);
    if (next.join("\n") === before.join("\n"))
      return;
    this.settings.knownTemplates = next;
    await this.saveData(this.settings);
  }
  resolves(path, sourcePath, target) {
    return this.app.metadataCache.getFirstLinkpathDest(path, sourcePath) === target;
  }
  /**
   * Rewrites links into `target` from every note that links to it.
   *
   * The metadata cache says which notes link to the file at all; each of
   * them is then read afresh inside `vault.process`, and its links are
   * worked out from that text, so an edit never lands on a stale offset.
   */
  async updateLinksElsewhere(target, renames) {
    let links = 0;
    let notes = 0;
    const resolved = this.app.metadataCache.resolvedLinks;
    for (const sourcePath of Object.keys(resolved)) {
      if (sourcePath === target.path || !resolved[sourcePath][target.path])
        continue;
      const source = this.app.vault.getAbstractFileByPath(sourcePath);
      if (!(source instanceof import_obsidian.TFile) || source.extension !== "md")
        continue;
      let edits = [];
      await this.app.vault.process(source, (data) => {
        edits = retargetLinks(data, renames, (path) => path !== "" && this.resolves(path, sourcePath, target));
        return edits.length ? applyEdits(data, edits) : data;
      });
      if (edits.length) {
        links += edits.length;
        notes++;
      }
    }
    return { links, notes };
  }
};
var LiveContents = class extends import_obsidian.MarkdownRenderChild {
  constructor(plugin, containerEl, source, sourcePath) {
    super(containerEl);
    this.plugin = plugin;
    this.source = source;
    this.sourcePath = sourcePath;
  }
  onload() {
    this.plugin.addLiveBlock(this);
    this.containerEl.addClass("section-numbering-contents");
    this.registerDomEvent(this.containerEl, "click", (event) => {
      const link = event.target.closest("a.internal-link");
      if (!(link instanceof HTMLElement))
        return;
      event.preventDefault();
      event.stopPropagation();
      const href = link.dataset.href;
      if (href)
        void this.plugin.app.workspace.openLinkText(href, this.sourcePath);
    });
    void this.refresh();
  }
  onunload() {
    this.plugin.removeLiveBlock(this);
  }
  /** Draws from the note as the editor has it, or as it is on disk. */
  async refresh() {
    const view = this.plugin.app.workspace.getLeavesOfType("markdown").map((leaf) => leaf.view).find((v) => {
      var _a;
      return v instanceof import_obsidian.MarkdownView && ((_a = v.file) == null ? void 0 : _a.path) === this.sourcePath;
    });
    if (view) {
      this.draw(view.editor.getValue());
      return;
    }
    const file = this.plugin.app.vault.getAbstractFileByPath(this.sourcePath);
    if (file instanceof import_obsidian.TFile)
      this.draw(await this.plugin.app.vault.cachedRead(file));
  }
  draw(text) {
    const el = this.containerEl;
    el.empty();
    const entries = this.plugin.liveEntries(text, this.source, this.sourcePath);
    if (entries.length === 0) {
      el.createDiv({ cls: "section-numbering-contents-empty", text: t("contents.empty") });
      return;
    }
    const root = el.createEl("ul");
    const stack = [root];
    let lastItem = null;
    for (const entry of entries) {
      while (stack.length - 1 < entry.depth) {
        const parent = lastItem != null ? lastItem : stack[stack.length - 1].createEl("li");
        const list = parent.createEl("ul");
        stack.push(list);
        lastItem = null;
      }
      while (stack.length - 1 > entry.depth)
        stack.pop();
      lastItem = stack[stack.length - 1].createEl("li");
      const href = (entry.path ? entry.path.replace(/\.md$/, "") : "") + headingLink(entry.heading);
      lastItem.createEl("a", { cls: "internal-link", text: entry.label, href, attr: { "data-href": href } });
    }
  }
};
function cleanRules(stored) {
  if (!Array.isArray(stored))
    return [];
  const rules = [];
  for (const item of stored) {
    const rule = item;
    if (!rule || typeof rule.folder !== "string" || typeof rule.value !== "string")
      continue;
    const show = rule.show === "on" || rule.show === "off" ? rule.show : "inherit";
    rules.push({ folder: normalizeFolder(rule.folder), value: rule.value, show });
  }
  return rules;
}
var BatchModal = class extends import_obsidian.Modal {
  constructor(app, plugin, folder, mode, preview) {
    super(app);
    this.plugin = plugin;
    this.folder = folder;
    this.mode = mode;
    this.preview = preview;
  }
  onOpen() {
    const { contentEl, preview } = this;
    const name = this.folder.path === "/" ? "/" : this.folder.path;
    this.titleEl.setText(t(this.mode === "number" ? "batch.titleNumber" : "batch.titleRemove", { folder: name }));
    if (preview.rows.length === 0) {
      contentEl.createEl("p", { text: t("batch.none") });
    } else {
      const total = preview.rows.reduce((sum, row) => sum + row.headings, 0);
      contentEl.createEl("p", { text: t("batch.summary", { notes: preview.rows.length, headings: total }) });
      const list = contentEl.createEl("ul", { cls: "section-numbering-batch-list" });
      for (const row of preview.rows)
        list.createEl("li", { text: `${row.file.path} (${row.headings})` });
      contentEl.createEl("p", { text: t("batch.warning"), cls: "setting-item-description" });
    }
    if (preview.skipped > 0) {
      contentEl.createEl("p", { text: t("batch.skipped", { count: preview.skipped }), cls: "setting-item-description" });
    }
    const buttons = new import_obsidian.Setting(contentEl);
    if (preview.rows.length > 0) {
      buttons.addButton(
        (button) => button.setButtonText(t("batch.apply")).setCta().onClick(() => {
          button.setDisabled(true);
          this.close();
          void this.plugin.applyBatch(preview.rows, this.mode);
        })
      );
    }
    buttons.addButton((button) => button.setButtonText(t("batch.cancel")).onClick(() => this.close()));
  }
  onClose() {
    this.contentEl.empty();
  }
};
var FolderPicker = class extends import_obsidian.FuzzySuggestModal {
  constructor(app, onPick) {
    super(app);
    this.onPick = onPick;
  }
  getItems() {
    return this.app.vault.getAllLoadedFiles().filter((file) => file instanceof import_obsidian.TFolder);
  }
  getItemText(folder) {
    return folder.path === "/" ? "/" : folder.path;
  }
  onChooseItem(folder) {
    this.onPick(folder);
  }
};
var FolderRulesModal = class extends import_obsidian.Modal {
  constructor(app, plugin) {
    super(app);
    this.plugin = plugin;
    this.timer = null;
  }
  onOpen() {
    this.titleEl.setText(t("folderRules.title"));
    this.draw();
  }
  onClose() {
    if (this.timer !== null)
      window.clearTimeout(this.timer);
    this.contentEl.empty();
  }
  rules() {
    return this.plugin.settings.folderRules;
  }
  /** Saves the rules a moment after the last keystroke, so typing does not redraw every note each time. */
  later(rules) {
    this.plugin.settings.folderRules = rules;
    if (this.timer !== null)
      window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => {
      this.timer = null;
      void this.plugin.setFolderRules(this.plugin.settings.folderRules);
    }, 400);
  }
  async now(rules) {
    if (this.timer !== null)
      window.clearTimeout(this.timer);
    this.timer = null;
    await this.plugin.setFolderRules(rules);
    this.draw();
  }
  draw() {
    const { contentEl } = this;
    contentEl.empty();
    const rules = this.rules();
    if (rules.length === 0)
      contentEl.createEl("p", { text: t("folderRules.empty"), cls: "setting-item-description" });
    rules.forEach((rule, index) => {
      const row = new import_obsidian.Setting(contentEl);
      const exists = rule.folder === "" || this.app.vault.getAbstractFileByPath(rule.folder) instanceof import_obsidian.TFolder;
      row.setDesc(exists ? "" : `${rule.folder}: ${t("folderRules.missing")}`);
      row.addText(
        (text) => text.setPlaceholder("/").setValue(rule.folder).onChange((value) => {
          const next = rules.map((r, i) => i === index ? { ...r, folder: normalizeFolder(value) } : r);
          this.later(next);
        })
      );
      row.addExtraButton(
        (button) => button.setIcon("folder-search").setTooltip(t("folderRules.choose")).onClick(() => {
          new FolderPicker(this.app, (folder) => {
            const path = folder.path === "/" ? "" : folder.path;
            void this.now(rules.map((r, i) => i === index ? { ...r, folder: path } : r));
          }).open();
        })
      );
      row.addText(
        (text) => text.setPlaceholder(t("folderRules.valuePlaceholder")).setValue(rule.value).onChange((value) => this.later(rules.map((r, i) => i === index ? { ...r, value } : r)))
      );
      row.addDropdown(
        (dropdown) => {
          var _a;
          return dropdown.addOptions({
            inherit: t("folderRules.show.inherit"),
            on: t("folderRules.show.on"),
            off: t("folderRules.show.off")
          }).setValue((_a = rule.show) != null ? _a : "inherit").onChange((value) => {
            const show = value === "on" || value === "off" ? value : "inherit";
            void this.now(rules.map((r, i) => i === index ? { ...r, show } : r));
          });
        }
      );
      row.addExtraButton(
        (button) => button.setIcon("arrow-up").setTooltip(t("folderRules.up")).setDisabled(index === 0).onClick(() => {
          const next = [...rules];
          [next[index - 1], next[index]] = [next[index], next[index - 1]];
          void this.now(next);
        })
      );
      row.addExtraButton(
        (button) => button.setIcon("arrow-down").setTooltip(t("folderRules.down")).setDisabled(index === rules.length - 1).onClick(() => {
          const next = [...rules];
          [next[index + 1], next[index]] = [next[index], next[index + 1]];
          void this.now(next);
        })
      );
      row.addExtraButton(
        (button) => button.setIcon("trash").setTooltip(t("folderRules.delete")).onClick(() => void this.now(rules.filter((_, i) => i !== index)))
      );
    });
    new import_obsidian.Setting(contentEl).addButton(
      (button) => button.setButtonText(t("folderRules.add")).setCta().onClick(() => void this.now([...rules, { folder: "", value: "", show: "inherit" }]))
    );
  }
};
var OUTLINE_NUMBER_CLASS = "section-numbering-outline-number";
var OutlineNumbers = class {
  constructor(plugin) {
    this.plugin = plugin;
    this.watched = /* @__PURE__ */ new Map();
  }
  enabled() {
    const settings = this.plugin.settings;
    return settings.showInOutline && (settings.showNumbers || settings.folderRules.some((rule) => rule.show === "on"));
  }
  /** Starts or stops watching every open Outline pane, and redraws their numbers soon. */
  sync() {
    const views = this.enabled() ? this.plugin.app.workspace.getLeavesOfType("outline").map((leaf) => leaf.view) : [];
    for (const view of [...this.watched.keys()])
      if (!views.includes(view))
        this.unwatch(view);
    for (const view of views) {
      if (!this.watched.has(view))
        this.watch(view);
      this.schedule(view);
    }
  }
  /** Takes every drawn number out of the panes and stops watching them. */
  stop() {
    for (const view of [...this.watched.keys()])
      this.unwatch(view);
  }
  watch(view) {
    const root = view instanceof import_obsidian.ItemView ? view.contentEl : view.containerEl;
    const observer = new MutationObserver(() => this.schedule(view));
    observer.observe(root, { childList: true, subtree: true, characterData: true });
    this.watched.set(view, { root, observer, timer: null });
  }
  unwatch(view) {
    const watched = this.watched.get(view);
    if (!watched)
      return;
    this.watched.delete(view);
    watched.observer.disconnect();
    if (watched.timer !== null)
      watched.root.win.clearTimeout(watched.timer);
    watched.root.querySelectorAll(`.${OUTLINE_NUMBER_CLASS}`).forEach((el) => el.remove());
  }
  /** Redraws one pane's numbers once its own redraw has settled. */
  schedule(view) {
    const watched = this.watched.get(view);
    if (!watched || watched.timer !== null)
      return;
    watched.timer = watched.root.win.setTimeout(() => {
      watched.timer = null;
      this.refresh(view).catch((error) => console.error("section-numbering: could not number the Outline", error));
    }, 50);
  }
  async refresh(view) {
    const path = view.getState().file;
    if (typeof path !== "string")
      return this.draw(view, []);
    const file = this.plugin.app.vault.getAbstractFileByPath(path);
    if (!(file instanceof import_obsidian.TFile) || file.extension !== "md")
      return this.draw(view, []);
    const text = await this.plugin.app.vault.cachedRead(file);
    if (!this.watched.has(view) || view.getState().file !== path)
      return;
    const rows = outlineRows(view);
    if (!rows)
      return this.draw(view, []);
    const labels = outlineLabels(
      rows.map((row) => row.heading),
      this.plugin.numbersToShow(text, path)
    );
    this.draw(
      view,
      rows.map((row, i) => ({ el: row.innerEl, label: labels[i] }))
    );
  }
  /** Writes the labels, with the observer paused; rows not listed lose any number. */
  draw(view, rows) {
    const watched = this.watched.get(view);
    if (!watched)
      return;
    const { root, observer } = watched;
    observer.disconnect();
    try {
      const listed = new Set(rows.map((row) => row.el));
      root.querySelectorAll(`.${OUTLINE_NUMBER_CLASS}`).forEach((el) => {
        if (!el.parentElement || !listed.has(el.parentElement))
          el.remove();
      });
      for (const { el, label } of rows)
        setOutlineLabel(el, label);
    } finally {
      observer.takeRecords();
      observer.observe(root, { childList: true, subtree: true, characterData: true });
    }
  }
};
function setOutlineLabel(el, label) {
  const existing = Array.from(el.children).filter((child) => child.classList.contains(OUTLINE_NUMBER_CLASS));
  if (label !== null && existing.length === 1 && el.firstChild === existing[0] && existing[0].textContent === label)
    return;
  existing.forEach((child) => child.remove());
  if (label === null)
    return;
  const span = el.createSpan({ cls: [NUMBER_CLASS, OUTLINE_NUMBER_CLASS], text: label, attr: { "aria-hidden": "true" } });
  el.prepend(span);
}
function outlineRows(view) {
  const internals = view;
  const root = internals.tree !== void 0 ? field(internals.tree, "root") : field(field(internals.treeView, "infinityScroll"), "rootEl");
  if (root === void 0)
    return null;
  const rows = [];
  const walk = (node, depth) => {
    if (depth > 6)
      return false;
    const children = field(field(node, "vChildren"), "_children");
    if (!Array.isArray(children))
      return false;
    for (const child of children) {
      const row = outlineRow(child);
      if (!row)
        return false;
      rows.push(row);
      if (!walk(child, depth + 1))
        return false;
    }
    return true;
  };
  return walk(root, 0) ? rows : null;
}
function outlineRow(item) {
  const innerEl = field(item, "innerEl");
  const heading = field(item, "heading");
  const text = field(heading, "heading");
  const level = field(heading, "level");
  const line = field(field(field(heading, "position"), "start"), "line");
  if (!isElement(innerEl) || typeof text !== "string")
    return null;
  if (typeof level !== "number" || typeof line !== "number")
    return null;
  return { innerEl, heading: { line, level, text } };
}
function isElement(value) {
  return typeof value === "object" && value !== null && "instanceOf" in value && value.instanceOf(HTMLElement);
}
function field(value, key) {
  return typeof value === "object" && value !== null ? value[key] : void 0;
}
function linksUpdated(links, notes) {
  if (links === 1)
    return t("notice.linksUpdated.one");
  return notes === 1 ? t("notice.linksUpdated.manyInOne", { links }) : t("notice.linksUpdated.manyInMany", { links, notes });
}
var styleOptions = () => ({
  "1": "1, 2, 3",
  A: "A, B, C",
  a: "a, b, c",
  I: "I, II, III",
  i: "i, ii, iii",
  \u4E00: t("option.chineseNumerals")
});
var separatorOptions = () => {
  const heading = t("option.headingExample");
  return {
    ".": `1.2. ${heading}`,
    ")": `1.2) ${heading}`,
    ":": `1.2: ${heading}`,
    " \u2014": `1.2 \u2014 ${heading}`,
    " -": `1.2 - ${heading}`,
    "": `1.2 ${heading}`
  };
};
var levelOptions = () => {
  const options = {};
  for (const level of LEVELS)
    options[String(level)] = t("option.level", { level });
  return options;
};
function settingRows() {
  const n = { n: "{n}" };
  return [
    { key: "showNumbers", name: t("setting.showNumbers.name"), desc: t("setting.showNumbers.desc") },
    { key: "followEmbeds", name: t("setting.followEmbeds.name"), desc: t("setting.followEmbeds.desc") },
    { key: "showInOutline", name: t("setting.showInOutline.name"), desc: t("setting.showInOutline.desc") },
    { key: "autoNumber", name: t("setting.autoNumber.name"), desc: t("setting.autoNumber.desc") },
    {
      key: "firstLevel",
      name: t("setting.firstLevel.name"),
      desc: t("setting.firstLevel.desc"),
      options: { auto: t("option.automatic"), ...levelOptions() }
    },
    { key: "maxLevel", name: t("setting.maxLevel.name"), desc: t("setting.maxLevel.desc"), options: levelOptions() },
    { key: "topStyle", name: t("setting.topStyle.name"), desc: t("setting.topStyle.desc"), options: styleOptions() },
    { key: "otherStyle", name: t("setting.otherStyle.name"), desc: t("setting.otherStyle.desc"), options: styleOptions() },
    { key: "separator", name: t("setting.separator.name"), desc: t("setting.separator.desc"), options: separatorOptions() },
    {
      key: "skipAnchor",
      name: t("setting.skipAnchor.name"),
      desc: t("setting.skipAnchor.desc"),
      text: { placeholder: "^skipped", defaultValue: "^skipped" }
    },
    {
      key: "topTemplate",
      name: t("setting.topTemplate.name"),
      desc: t("setting.topTemplate.desc", n),
      text: { placeholder: DEFAULT_TEMPLATE, defaultValue: DEFAULT_TEMPLATE }
    },
    {
      key: "otherTemplate",
      name: t("setting.otherTemplate.name"),
      desc: t("setting.otherTemplate.desc", n),
      text: { placeholder: DEFAULT_TEMPLATE, defaultValue: DEFAULT_TEMPLATE }
    },
    { key: "readFrontMatter", name: t("setting.readFrontMatter.name"), desc: t("setting.readFrontMatter.desc") },
    { key: "updateLinks", name: t("setting.updateLinks.name"), desc: t("setting.updateLinks.desc") },
    { key: "proHints", name: t("setting.proHints.name"), desc: t("setting.proHints.desc") }
  ];
}
function displayValue(key, value) {
  if (key === "skipAnchor")
    return value ? `^${value}` : "";
  return typeof value === "number" ? String(value) : value;
}
function toStored(key, value) {
  if ((key === "firstLevel" || key === "maxLevel") && value !== "auto")
    return Number(value);
  return value;
}
var SectionNumberingSettingTab = class extends import_obsidian.PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }
  /**
   * The settings, described rather than drawn, so Obsidian 1.13 and later
   * renders them itself and finds them in the settings search. Older
   * versions do not know this method and call `display()` instead.
   */
  getSettingDefinitions() {
    const rows = settingRows().map((row) => ({
      name: row.name,
      desc: row.desc,
      control: row.text ? { type: "text", key: row.key, placeholder: row.text.placeholder, defaultValue: row.text.defaultValue } : row.options ? { type: "dropdown", key: row.key, options: row.options, defaultValue: String(DEFAULT_SETTINGS[row.key]) } : { type: "toggle", key: row.key, defaultValue: DEFAULT_SETTINGS[row.key] }
    }));
    rows.push({
      name: t("setting.folderRules.name"),
      desc: t("setting.folderRules.desc"),
      action: () => new FolderRulesModal(this.app, this.plugin).open()
    });
    rows.push(...moreDefinitions());
    return rows;
  }
  getControlValue(key) {
    return displayValue(key, this.plugin.settings[key]);
  }
  async setControlValue(key, value) {
    if (key === "skipAnchor") {
      const id = (typeof value === "string" ? value : "").trim().replace(/^\^/, "");
      if (id !== "" && !/^[\w-]+$/.test(id))
        return;
      value = id;
    }
    if (key === "topTemplate" || key === "otherTemplate") {
      const text = (typeof value === "string" ? value : "").trim();
      value = text === "" ? DEFAULT_TEMPLATE : text;
      if (!isValidTemplate(value))
        return;
    }
    Object.assign(this.plugin.settings, { [key]: toStored(key, value) });
    await this.plugin.saveSettings();
  }
  /** The pre-1.13 rendering; a current Obsidian never calls it. */
  display() {
    const { containerEl } = this;
    containerEl.empty();
    for (const row of settingRows()) {
      const setting = new import_obsidian.Setting(containerEl).setName(row.name).setDesc(row.desc);
      const current2 = this.getControlValue(row.key);
      if (row.options) {
        const options = row.options;
        setting.addDropdown((dropdown) => {
          dropdown.addOptions(options).setValue(String(current2)).onChange((value) => this.setControlValue(row.key, value));
        });
      } else if (row.text) {
        setting.addText((text) => {
          var _a, _b;
          text.setPlaceholder((_b = (_a = row.text) == null ? void 0 : _a.placeholder) != null ? _b : "").setValue(String(current2)).onChange((value) => this.setControlValue(row.key, value));
        });
      } else {
        setting.addToggle((toggle) => {
          toggle.setValue(current2 === true).onChange((value) => this.setControlValue(row.key, value));
        });
      }
    }
    new import_obsidian.Setting(containerEl).setName(t("setting.folderRules.name")).setDesc(t("setting.folderRules.desc")).addButton((button) => button.setButtonText(t("setting.folderRules.button")).onClick(() => new FolderRulesModal(this.app, this.plugin).open()));
    renderMore(containerEl, (el) => new import_obsidian.Setting(el));
  }
};
