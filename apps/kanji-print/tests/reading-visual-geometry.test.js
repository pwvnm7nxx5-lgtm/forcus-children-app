const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const styles = fs.readFileSync(path.join(__dirname, "..", "styles.css"), "utf8");
const app = fs.readFileSync(path.join(__dirname, "..", "app.js"), "utf8");
const index = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");

test("grouped ruby overlays replace only the ruby-cell perimeter", () => {
  const groupedBlock = styles.match(/\.grouped-ruby-cell\s*\{([\s\S]*?)\n\}/u)?.[1] || "";
  assert.match(groupedBlock, /box-sizing:\s*border-box/u);
  assert.match(groupedBlock, /border:\s*1\.2px\s+solid\s+var\(--line\)/u);
  assert.match(groupedBlock, /background:\s*#fff/u);
  assert.doesNotMatch(groupedBlock, /border:\s*0/u);
  assert.doesNotMatch(groupedBlock, /rgba\(255,\s*255,\s*255/u);
  assert.doesNotMatch(styles, /repeating-linear-gradient/u);
  assert.doesNotMatch(app, /gridColumn\s*=\s*`\$\{col \* 2 \+ 2\} \/ span/u);
});

test("all reading assets share the current cache key", () => {
  const versions = [...index.matchAll(/(?:href|src)="([^"]*)\?v=(furigana-v\d+)(?:&[^"]*)?"/gu)]
    .filter((match) => !match[1].includes("vendor/"))
    .map((match) => match[2]);
  assert.ok(versions.length > 1);
  assert.equal(new Set(versions).size, 1);
  assert.equal(versions[0], "furigana-v16");
});

test("ruby text stays in one lane and uses fitted inline sizes", () => {
  const rubyTextBlock = styles.match(/\.ruby-text\s*\{([\s\S]*?)\n\}/u)?.[1] || "";
  const groupedRubyTextBlock = styles.match(/\.grouped-ruby-cell \.ruby-text\s*\{([\s\S]*?)\n\}/u)?.[1] || "";
  const groupedVerticalBlock = styles.match(/\.grouped-ruby-cell\.grouped-ruby-vertical \.ruby-text\s*\{([\s\S]*?)\n\}/u)?.[1] || "";
  assert.match(rubyTextBlock, /white-space:\s*nowrap/u);
  assert.match(groupedVerticalBlock, /white-space:\s*nowrap/u);
  assert.doesNotMatch(groupedRubyTextBlock, /text-overflow:\s*ellipsis/u);
  assert.match(app, /fitRubyTextElements\(page\)/u);
  assert.match(app, /rubyRequestedSize/u);
});

test("new worksheets start at a decimal ruby size of 10.5 pixels", () => {
  assert.match(index, /id="rubyFontSize"[^>]*min="5"[^>]*max="14"[^>]*step="any"[^>]*value="10\.5"/u);
  assert.match(styles, /--ruby-font-size:\s*10\.5px/u);
});

test("print sheet height respects the scaled print area without hiding content", () => {
  const printStyles = styles.slice(styles.indexOf("@media print"));
  const page = printStyles.match(/\.print-page\s*\{([\s\S]*?)\n\s*\}/u)?.[1] || "";
  assert.match(page, /height:\s*min\(297mm,\s*100vh\)/u);
  assert.match(page, /break-after:\s*page/u);
  assert.doesNotMatch(page, /overflow:\s*(?:hidden|clip)/u);
  assert.match(printStyles, /\.print-page:last-child\s*\{\s*break-after:\s*auto/u);
});


test("every circled numeral uses the standard trace character renderer", () => {
  const vm = require("node:vm");
  const source = app.match(/function createTextCell\(char, guide = false, readingFocus = null\) \{[\s\S]*?\n\}\n/u)?.[0];
  assert.ok(source);
  const element = () => ({ classList: { toggle() {}, add() {} }, children: [], append(child) { this.children.push(child); } });
  const ctx = vm.createContext({ document: { createElement: element }, punctuation: new Set(), verticalLineMarks: new Set(), smallKana: new Set() });
  vm.runInContext(source, ctx);
  const glyphs = [..."⓪①②③④⑤⑥⑦⑧⑨⑩⑪⑫⑬⑭⑮⑯⑰⑱⑲⑳㉑㉒㉓㉔㉕㉖㉗㉘㉙㉚㉛㉜㉝㉞㉟㊱㊲㊳㊴㊵㊶㊷㊸㊹㊺㊻㊼㊽㊾㊿漢あ5"];
  for (const char of glyphs) for (const guide of [false, true]) {
    const cell = ctx.createTextCell(char, guide);
    assert.equal(cell.children.length, 1, char);
    assert.equal(cell.children[0].className, "trace-char", char);
    assert.equal(cell.children[0].textContent, char);
  }
  assert.doesNotMatch(styles, /question-number-badge/u);
});
