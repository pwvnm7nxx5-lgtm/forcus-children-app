(function attachKanjiRubyFit(root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.KANJI_RUBY_FIT = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, () => {
  const MIN_EDITABLE_SIZE = 5;
  const MAX_EDITABLE_SIZE = 14;
  const DEFAULT_SIZE = 10.5;

  function parseEditableSize(value) {
    if (value === "" || value === null || value === undefined) {
      return null;
    }
    const parsed = Number(value);
    if (!Number.isFinite(parsed)) {
      return null;
    }
    return Math.min(MAX_EDITABLE_SIZE, Math.max(MIN_EDITABLE_SIZE, parsed));
  }

  function resolveEditableSize(value, fallback = DEFAULT_SIZE) {
    return parseEditableSize(value) ?? parseEditableSize(fallback) ?? DEFAULT_SIZE;
  }

  function calculateFittedSize({
    requestedSize,
    availableWidth,
    availableHeight,
    measuredWidth,
    measuredHeight,
  }) {
    const requested = Math.max(0.1, Number(requestedSize) || DEFAULT_SIZE);
    const width = Math.max(0, Number(availableWidth) || 0);
    const height = Math.max(0, Number(availableHeight) || 0);
    const contentWidth = Math.max(0, Number(measuredWidth) || 0);
    const contentHeight = Math.max(0, Number(measuredHeight) || 0);
    if (!width || !height || !contentWidth || !contentHeight) {
      return requested;
    }

    const scale = Math.min(1, width / contentWidth, height / contentHeight);
    if (scale >= 1) {
      return requested;
    }
    return Math.max(0.1, Math.floor(requested * scale * 0.98 * 100) / 100);
  }

  return {
    DEFAULT_SIZE,
    MAX_EDITABLE_SIZE,
    MIN_EDITABLE_SIZE,
    calculateFittedSize,
    parseEditableSize,
    resolveEditableSize,
  };
});
