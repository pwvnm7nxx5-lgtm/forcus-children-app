const assert = require("node:assert/strict");
const test = require("node:test");

const rubyFit = require("../ruby-fit.js");

test("editable ruby sizes accept decimals and stay within the published range", () => {
  assert.equal(rubyFit.resolveEditableSize("10.5"), 10.5);
  assert.equal(rubyFit.parseEditableSize("9.25"), 9.25);
  assert.equal(rubyFit.parseEditableSize("4.5"), 5);
  assert.equal(rubyFit.parseEditableSize("14.5"), 14);
  assert.equal(rubyFit.parseEditableSize(""), null);
  assert.equal(rubyFit.resolveEditableSize("invalid"), 10.5);
});

test("ruby fitting preserves a value that already fits", () => {
  assert.equal(rubyFit.calculateFittedSize({
    requestedSize: 10.5,
    availableWidth: 12,
    availableHeight: 70,
    measuredWidth: 11,
    measuredHeight: 60,
  }), 10.5);
});

test("ruby fitting shrinks for either a narrow lane or a long reading", () => {
  const widthLimited = rubyFit.calculateFittedSize({
    requestedSize: 10.5,
    availableWidth: 9,
    availableHeight: 70,
    measuredWidth: 12,
    measuredHeight: 40,
  });
  const heightLimited = rubyFit.calculateFittedSize({
    requestedSize: 10.5,
    availableWidth: 12,
    availableHeight: 50,
    measuredWidth: 11,
    measuredHeight: 100,
  });

  assert.equal(widthLimited, 7.71);
  assert.equal(heightLimited, 5.14);
  assert.ok(widthLimited < 10.5);
  assert.ok(heightLimited < 10.5);
});
