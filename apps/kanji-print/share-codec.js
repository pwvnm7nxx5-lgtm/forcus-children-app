(function attachKanjiShareCodec(root, factory) {
  const api = factory(root);
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.KANJI_SHARE_CODEC = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, (root) => {
  const VERSION = 2;
  const COMPRESSED_PREFIX = "v2d.";
  const UNCOMPRESSED_PREFIX = "v2u.";
  const MAX_ENCODED_LENGTH = 2_000_000;
  const MAX_DECODED_BYTES = 5 * 1024 * 1024;
  const Encoder = root?.TextEncoder || TextEncoder;
  const Decoder = root?.TextDecoder || TextDecoder;

  const STATE_FIELDS = [
    ["t", "text"],
    ["ar", "addReadings"],
    ["ra", "readingAnnotations"],
    ["rs", "readingSourceText"],
    ["n", "name"],
    ["d", "date"],
    ["c", "cols"],
    ["r", "rows"],
    ["sc", "sheetCount"],
    ["pg", "punchGuide"],
    ["fs", "fontSize"],
    ["sf", "smallFontSize"],
    ["ps", "punctuationScale"],
    ["ff", "fontFamily"],
    ["fw", "fontWeight"],
    ["ls", "letterSpacing"],
    ["o", "opacity"],
    ["rf", "rubyFontSize"],
    ["ro", "rubyOpacity"],
    ["rp", "rubySpacing"],
    ["ss", "stripSpaces"],
    ["sb", "spaceAsBlank"],
    ["ak", "autoKanjiBlank"],
    ["bk", "blankKanji"],
    ["an", "autoNonKanjiBlank"],
    ["lb", "lineBreakColumn"],
    ["fe", "fillExtraKanji"],
    ["eb", "extraBlankCount"],
    ["dr", "direction"],
  ];

  function isObject(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  }

  function normalizeRubyFontSize(value) {
    if (value === "" || value === null || value === undefined) {
      return null;
    }
    const parsed = Number(value);
    if (!Number.isFinite(parsed)) {
      return null;
    }
    return Math.min(14, Math.max(5, parsed));
  }

  function toBase64Url(bytes) {
    let binary = "";
    for (let index = 0; index < bytes.length; index += 8192) {
      binary += String.fromCharCode(...bytes.subarray(index, index + 8192));
    }
    return root.btoa(binary)
      .replace(/\+/gu, "-")
      .replace(/\//gu, "_")
      .replace(/=+$/u, "");
  }

  function fromBase64Url(value) {
    if (typeof value !== "string" || !/^[A-Za-z0-9_-]*$/u.test(value)) {
      throw new Error("共有データの文字列が不正です");
    }
    const padded = value
      .replace(/-/gu, "+")
      .replace(/_/gu, "/")
      .padEnd(Math.ceil(value.length / 4) * 4, "=");
    const binary = root.atob(padded);
    return Uint8Array.from(binary, (char) => char.charCodeAt(0));
  }

  function compactPiece(piece) {
    return [
      String(piece?.surface || ""),
      String(piece?.reading || ""),
      Number.isFinite(Number(piece?.sourceStart)) ? Number(piece.sourceStart) : null,
      Number.isFinite(Number(piece?.sourceEnd)) ? Number(piece.sourceEnd) : null,
    ];
  }

  function compactAnnotation(annotation) {
    const reading = String(annotation?.reading || "");
    const correctionReading = String(annotation?.correctionReading || "");
    const compact = [
      String(annotation?.id || ""),
      String(annotation?.surface || ""),
      reading,
      annotation?.mode === "split" ? 1 : 0,
      Array.isArray(annotation?.pieces) ? annotation.pieces.map(compactPiece) : [],
      Array.isArray(annotation?.sourceIndices) ? annotation.sourceIndices : [],
      Number.isFinite(Number(annotation?.sourceStart)) ? Number(annotation.sourceStart) : null,
      Number.isFinite(Number(annotation?.sourceEnd)) ? Number(annotation.sourceEnd) : null,
      correctionReading === reading ? "" : correctionReading,
      annotation?.needsReview ? 1 : 0,
      annotation?.manual ? 1 : 0,
      String(annotation?.reviewReason || ""),
    ];
    const rubyFontSize = normalizeRubyFontSize(annotation?.rubyFontSize);
    if (rubyFontSize !== null || annotation?.hideBase === true) {
      compact.push(rubyFontSize);
    }
    if (annotation?.hideBase === true) compact.push(1);
    return compact;
  }

  function expandPiece(piece) {
    if (!Array.isArray(piece)) {
      return null;
    }
    const expanded = {
      surface: String(piece[0] || ""),
      reading: String(piece[1] || ""),
    };
    if (piece[2] !== null && Number.isFinite(Number(piece[2]))) expanded.sourceStart = Number(piece[2]);
    if (piece[3] !== null && Number.isFinite(Number(piece[3]))) expanded.sourceEnd = Number(piece[3]);
    return expanded;
  }

  function expandAnnotation(annotation, index) {
    if (!Array.isArray(annotation)) {
      return null;
    }
    const pieces = Array.isArray(annotation[4])
      ? annotation[4].map(expandPiece).filter(Boolean)
      : [];
    const expanded = {
      id: String(annotation[0] || `reading-${index}`),
      surface: String(annotation[1] || ""),
      reading: String(annotation[2] || ""),
      mode: annotation[3] === 1 ? "split" : "group",
      pieces,
      sourceIndices: Array.isArray(annotation[5]) ? annotation[5].map(Number) : [],
      correctionReading: String(annotation[8] || annotation[2] || ""),
      needsReview: annotation[9] === 1,
      manual: annotation[10] === 1,
      reviewReason: String(annotation[11] || ""),
    };
    if (annotation[6] !== null && Number.isFinite(Number(annotation[6]))) {
      expanded.sourceStart = Number(annotation[6]);
    }
    if (annotation[7] !== null && Number.isFinite(Number(annotation[7]))) {
      expanded.sourceEnd = Number(annotation[7]);
    }
    const rubyFontSize = normalizeRubyFontSize(annotation[12]);
    if (rubyFontSize !== null) {
      expanded.rubyFontSize = rubyFontSize;
    }
    if (annotation[13] === 1) expanded.hideBase = true;
    return expanded;
  }

  function compactState(state) {
    if (!isObject(state) || typeof state.text !== "string") {
      throw new Error("共有するプリントの状態が不正です");
    }
    const compact = {};
    STATE_FIELDS.forEach(([shortKey, stateKey]) => {
      const value = state[stateKey];
      if (value === undefined) {
        return;
      }
      if (stateKey === "readingAnnotations") {
        compact[shortKey] = Array.isArray(value) ? value.map(compactAnnotation) : [];
        return;
      }
      if (stateKey === "readingSourceText" && value === state.text) {
        return;
      }
      compact[shortKey] = value;
    });
    return [VERSION, compact];
  }

  function expandState(payload) {
    if (!Array.isArray(payload) || payload[0] !== VERSION || !isObject(payload[1])) {
      return null;
    }
    const compact = payload[1];
    if (typeof compact.t !== "string") {
      return null;
    }
    if ("ra" in compact && (
      !Array.isArray(compact.ra)
      || compact.ra.some((annotation) => !Array.isArray(annotation))
    )) {
      return null;
    }
    const state = {};
    STATE_FIELDS.forEach(([shortKey, stateKey]) => {
      if (!(shortKey in compact)) {
        return;
      }
      if (stateKey === "readingAnnotations") {
        state[stateKey] = compact[shortKey].map(expandAnnotation);
        return;
      }
      state[stateKey] = compact[shortKey];
    });
    if (!("readingSourceText" in state) && state.addReadings) {
      state.readingSourceText = state.text;
    }
    return state;
  }

  async function transformBytes(bytes, StreamClass, format) {
    const stream = new Blob([bytes]).stream().pipeThrough(new StreamClass(format));
    const result = new Uint8Array(await new Response(stream).arrayBuffer());
    if (result.byteLength > MAX_DECODED_BYTES) {
      throw new Error("共有データが大きすぎます");
    }
    return result;
  }

  async function encodeShareValue(state) {
    const json = JSON.stringify(compactState(state));
    const sourceBytes = new Encoder().encode(json);
    const plainValue = `${UNCOMPRESSED_PREFIX}${toBase64Url(sourceBytes)}`;
    if (typeof root.CompressionStream !== "function") {
      return plainValue;
    }
    try {
      const compressed = await transformBytes(sourceBytes, root.CompressionStream, "deflate");
      const compressedValue = `${COMPRESSED_PREFIX}${toBase64Url(compressed)}`;
      return compressedValue.length < plainValue.length ? compressedValue : plainValue;
    } catch {
      return plainValue;
    }
  }

  function decodeLegacyValue(value) {
    const bytes = fromBase64Url(value);
    if (bytes.byteLength > MAX_DECODED_BYTES) {
      return null;
    }
    const state = JSON.parse(new Decoder().decode(bytes));
    return isObject(state) && typeof state.text === "string" ? state : null;
  }

  async function decodeShareValue(value) {
    try {
      if (typeof value !== "string" || !value || value.length > MAX_ENCODED_LENGTH) {
        return null;
      }
      if (value.startsWith(COMPRESSED_PREFIX)) {
        if (typeof root.DecompressionStream !== "function") {
          return null;
        }
        const compressed = fromBase64Url(value.slice(COMPRESSED_PREFIX.length));
        const bytes = await transformBytes(compressed, root.DecompressionStream, "deflate");
        return expandState(JSON.parse(new Decoder().decode(bytes)));
      }
      if (value.startsWith(UNCOMPRESSED_PREFIX)) {
        const bytes = fromBase64Url(value.slice(UNCOMPRESSED_PREFIX.length));
        if (bytes.byteLength > MAX_DECODED_BYTES) {
          return null;
        }
        return expandState(JSON.parse(new Decoder().decode(bytes)));
      }
      return decodeLegacyValue(value);
    } catch {
      return null;
    }
  }

  function encodeLegacyValue(state) {
    const bytes = new Encoder().encode(JSON.stringify(state));
    return toBase64Url(bytes);
  }

  return {
    VERSION,
    compactState,
    decodeShareValue,
    encodeLegacyValue,
    encodeShareValue,
    expandState,
  };
});
