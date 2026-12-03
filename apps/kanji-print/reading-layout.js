(function attachReadingLayout(root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.KANJI_READING_LAYOUT = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, () => {
  function normalizePositions(positions) {
    const seen = new Set();
    return (Array.isArray(positions) ? positions : [])
      .filter((position) => position && Number.isFinite(Number(position.row)) && Number.isFinite(Number(position.col)))
      .map((position, index) => ({
        ...position,
        row: Number(position.row),
        col: Number(position.col),
        sourceIndex: Number.isFinite(Number(position.sourceIndex))
          ? Number(position.sourceIndex)
          : index,
      }))
      .filter((position) => {
        const key = `${position.row}:${position.col}`;
        if (seen.has(key)) {
          return false;
        }
        seen.add(key);
        return true;
      });
  }

  function getRuns(positions, orientation) {
    const sorted = positions.slice().sort((left, right) => (
      orientation === "vertical"
        ? left.col - right.col || left.row - right.row
        : left.row - right.row || left.col - right.col
    ));
    const runs = [];
    let current = [];

    sorted.forEach((position) => {
      const previous = current[current.length - 1];
      const sameLane = previous && (orientation === "vertical"
        ? previous.col === position.col
        : previous.row === position.row);
      const adjacent = sameLane && (orientation === "vertical"
        ? position.row === previous.row + 1
        : position.col === previous.col + 1);
      if (!adjacent) {
        if (current.length) {
          runs.push(current);
        }
        current = [position];
      } else {
        current.push(position);
      }
    });
    if (current.length) {
      runs.push(current);
    }
    return runs;
  }

  function makeFragment(positions, orientation) {
    const sorted = positions.slice().sort((left, right) => (
      orientation === "vertical"
        ? left.row - right.row
        : left.col - right.col
    ));
    const first = sorted[0];
    const last = sorted[sorted.length - 1];
    return {
      positions: sorted,
      row: first.row,
      col: first.col,
      span: orientation === "vertical"
        ? last.row - first.row + 1
        : last.col - first.col + 1,
      orientation,
    };
  }

  function buildReadingFragments(positions) {
    const normalized = normalizePositions(positions);
    if (!normalized.length) {
      return [];
    }
    // The page grid alternates wide main tracks and narrow ruby tracks. Only
    // adjacent cells in one ruby column are physically mergeable.
    return getRuns(normalized, "vertical").map((run) => makeFragment(run, "vertical"));
  }

  // A grouped reading is indivisible. Only move actual consecutive characters;
  // explicit line breaks or mismatched old annotation data must remain intact.
  function planGroupedRubyRuns(characters, groups, rows) {
    const runs = new Map();
    if (!groups.length) return runs;
    const bySource = new Map(characters.map((entry, index) => [entry.sourceIndex, index]));
    for (const { sourceIndices, surface } of groups) {
      const length = sourceIndices.length;
      if (length < 2 || length > rows) continue;
      const start = bySource.get(sourceIndices[0]);
      if (start === undefined) continue;
      const letters = Array.from(surface);
      if (!sourceIndices.every((sourceIndex, offset) => {
        const entry = characters[start + offset];
        return entry?.sourceIndex === sourceIndex && entry.char === letters[offset] && entry.char !== "\\n";
      })) continue;
      runs.set(sourceIndices[0], Math.max(length, runs.get(sourceIndices[0]) || 0));
    }
    return runs;
  }

  // If a group cannot fit in one column (e.g. a manually grouped long reading),
  // render the complete reading only once, beside its longest surviving run.
  function chooseGroupedRubyAnchor(sourceIndices, packedBySource, rows) {
    let bestIndex = null;
    let bestLength = 0;
    let runIndex = null;
    let runLength = 0;
    let previous = null;
    for (const sourceIndex of sourceIndices) {
      const packed = packedBySource.get(sourceIndex);
      if (packed === undefined) {
        previous = null;
        continue;
      }
      if (previous !== null && packed === previous + 1 && packed % rows !== 0) {
        runLength += 1;
      } else {
        runIndex = sourceIndex;
        runLength = 1;
      }
      if (runLength > bestLength) {
        bestIndex = runIndex;
        bestLength = runLength;
      }
      previous = packed;
    }
    return bestIndex;
  }

  return {
    buildReadingFragments,
    planGroupedRubyRuns,
    chooseGroupedRubyAnchor,
  };
});
