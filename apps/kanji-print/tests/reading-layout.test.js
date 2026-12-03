const assert = require("node:assert/strict");
const test = require("node:test");

const layout = require("../reading-layout.js");

function position(row, col, sourceIndex) {
  return { row, col, sourceIndex };
}

function summarize(fragments) {
  return fragments.map((fragment) => ({
    row: fragment.row,
    col: fragment.col,
    span: fragment.span,
    orientation: fragment.orientation,
    sourceIndices: fragment.positions.map((entry) => entry.sourceIndex),
  }));
}

test("only contiguous cells in one ruby column become a merged fragment", () => {
  assert.deepEqual(summarize(layout.buildReadingFragments([
    position(2, 1, 10),
    position(2, 2, 11),
    position(2, 3, 12),
  ])), [
    { row: 2, col: 1, span: 1, orientation: "vertical", sourceIndices: [10] },
    { row: 2, col: 2, span: 1, orientation: "vertical", sourceIndices: [11] },
    { row: 2, col: 3, span: 1, orientation: "vertical", sourceIndices: [12] },
  ]);
  assert.deepEqual(summarize(layout.buildReadingFragments([
    position(1, 4, 20),
    position(2, 4, 21),
    position(3, 4, 22),
  ])), [
    { row: 1, col: 4, span: 3, orientation: "vertical", sourceIndices: [20, 21, 22] },
  ]);
});

test("noncontiguous positions become safe fragments instead of a first-cell fallback", () => {
  assert.deepEqual(summarize(layout.buildReadingFragments([
    position(0, 0, 30),
    position(0, 2, 32),
  ])), [
    { row: 0, col: 0, span: 1, orientation: "vertical", sourceIndices: [30] },
    { row: 0, col: 2, span: 1, orientation: "vertical", sourceIndices: [32] },
  ]);
});

test("each contiguous vertical run keeps its full span when a lane is fragmented", () => {
  assert.deepEqual(summarize(layout.buildReadingFragments([
    position(1, 4, 60),
    position(2, 4, 61),
    position(4, 4, 63),
    position(5, 4, 64),
  ])), [
    { row: 1, col: 4, span: 2, orientation: "vertical", sourceIndices: [60, 61] },
    { row: 4, col: 4, span: 2, orientation: "vertical", sourceIndices: [63, 64] },
  ]);
});

test("mixed boundary positions remain present in safe contiguous fragments", () => {
  const fragments = layout.buildReadingFragments([
    position(0, 0, 70),
    position(1, 0, 71),
    position(1, 1, 72),
    position(3, 1, 74),
  ]);
  assert.deepEqual(fragments.flatMap((fragment) => fragment.positions.map((entry) => entry.sourceIndex)), [70, 71, 72, 74]);
  assert.deepEqual(summarize(fragments), [
    { row: 0, col: 0, span: 2, orientation: "vertical", sourceIndices: [70, 71] },
    { row: 1, col: 1, span: 1, orientation: "vertical", sourceIndices: [72] },
    { row: 3, col: 1, span: 1, orientation: "vertical", sourceIndices: [74] },
  ]);
});

test("a page fragment remains renderable when only part of a word is visible", () => {
  assert.deepEqual(summarize(layout.buildReadingFragments([
    position(13, 2, 41),
  ])), [
    { row: 13, col: 2, span: 1, orientation: "vertical", sourceIndices: [41] },
  ]);
  assert.deepEqual(summarize(layout.buildReadingFragments([
    position(7, 0, 50),
    position(0, 1, 51),
  ])), [
    { row: 7, col: 0, span: 1, orientation: "vertical", sourceIndices: [50] },
    { row: 0, col: 1, span: 1, orientation: "vertical", sourceIndices: [51] },
  ]);
});

test("group reflow plan uses matching uninterrupted source characters and keeps explicit breaks", () => {
  const characters = [
    { char: "今", sourceIndex: 2 },
    { char: "日", sourceIndex: 3 },
    { char: "今", sourceIndex: 4 },
    { char: "\n", sourceIndex: 5 },
    { char: "日", sourceIndex: 6 },
    { char: "明", sourceIndex: 9 },
    { char: "日", sourceIndex: 12 },
  ];
  const groups = [
    { surface: "今日", sourceIndices: [2, 3] },
    { surface: "今日", sourceIndices: [4, 6] },
    { surface: "明日", sourceIndices: [9, 12] },
    { surface: "未知", sourceIndices: [3, 4] },
  ];
  assert.deepEqual([...layout.planGroupedRubyRuns(characters, groups, 8)], [[2, 2], [9, 2]]);
  assert.equal(layout.planGroupedRubyRuns(characters, groups, 1).size, 0);
});

test("an unreflowable group uses only the longest run, preferring the earlier one on a tie", () => {
  const packed = new Map([[4, 7], [5, 8], [6, 9], [7, 10], [8, 17], [9, 18], [10, 19]]);
  assert.equal(layout.chooseGroupedRubyAnchor([4, 5, 6, 7, 8, 9, 10], packed, 8), 5);
  assert.equal(layout.chooseGroupedRubyAnchor([4, 5], packed, 8), 4);
  assert.equal(layout.chooseGroupedRubyAnchor([4, 99, 5, 6], packed, 8), 5);
  assert.equal(layout.chooseGroupedRubyAnchor([99], packed, 8), null);
});
