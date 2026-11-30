const assert = require("node:assert/strict");
const test = require("node:test");

const codec = require("../share-codec.js");

function splitAnnotation(id, surface, reading, pieces, sourceStart) {
  let offset = sourceStart;
  const compactPieces = pieces.map(([pieceSurface, pieceReading]) => {
    const sourceEnd = offset + pieceSurface.length;
    const piece = {
      surface: pieceSurface,
      reading: pieceReading,
      sourceStart: offset,
      sourceEnd,
    };
    offset = sourceEnd;
    return piece;
  });
  return {
    id,
    surface,
    reading,
    mode: "split",
    pieces: compactPieces,
    sourceIndices: Array.from({ length: surface.length }, (_, index) => sourceStart + index),
    sourceStart,
    sourceEnd: sourceStart + surface.length,
    correctionReading: reading,
    needsReview: false,
    manual: true,
    reviewReason: "",
  };
}

function groupAnnotation(id, surface, reading, sourceStart) {
  return {
    id,
    surface,
    reading,
    mode: "group",
    pieces: [],
    sourceIndices: Array.from({ length: surface.length }, (_, index) => sourceStart + index),
    sourceStart,
    sourceEnd: sourceStart + surface.length,
    correctionReading: reading,
    needsReview: true,
    manual: true,
    reviewReason: "word-review",
  };
}

function pageText(pageNumber) {
  return [
    `①写真${pageNumber}を写す。`,
    "①",
    `②今日の天気${pageNumber}。`,
    "②",
    `③学級会${pageNumber}の進行。`,
    "③",
  ].join("\n");
}

function buildState(pageCount = 1) {
  const pageTexts = Array.from({ length: pageCount }, (_, index) => pageText(index + 1));
  const text = pageTexts.join("\n");
  const annotations = [];
  pageTexts.forEach((currentPage, pageIndex) => {
    const pageOffset = pageTexts
      .slice(0, pageIndex)
      .reduce((total, entry) => total + entry.length + 1, 0);
    const firstPhoto = currentPage.indexOf("写真");
    annotations.push(splitAnnotation(
      `photo-${pageIndex}`,
      "写真",
      "しゃしん",
      [["写", "しゃ"], ["真", "しん"]],
      pageOffset + firstPhoto,
    ));
    const today = currentPage.indexOf("今日");
    annotations.push(groupAnnotation(
      `today-${pageIndex}`,
      "今日",
      "きょう",
      pageOffset + today,
    ));
    const classMeeting = currentPage.indexOf("学級会");
    annotations.push(splitAnnotation(
      `meeting-${pageIndex}`,
      "学級会",
      "がっきゅうかい",
      [["学", "がっ"], ["級", "きゅう"], ["会", "かい"]],
      pageOffset + classMeeting,
    ));
  });
  return {
    text,
    addReadings: true,
    readingAnnotations: annotations,
    readingSourceText: text,
    name: "",
    date: "",
    cols: "6",
    rows: "16",
    sheetCount: "1",
    punchGuide: "left",
    fontSize: "58",
    smallFontSize: "30",
    punctuationScale: "58",
    fontFamily: "kyokasho",
    fontWeight: "normal",
    letterSpacing: "0",
    opacity: "24",
    rubyFontSize: "7",
    rubyOpacity: "80",
    rubySpacing: "0",
    stripSpaces: true,
    spaceAsBlank: false,
    autoKanjiBlank: false,
    blankKanji: "",
    autoNonKanjiBlank: false,
    lineBreakColumn: true,
    fillExtraKanji: false,
    extraBlankCount: "2",
    direction: "rtl",
  };
}

test("version 2 restores text, readings, line breaks, and print settings", async () => {
  const state = buildState();
  const encoded = await codec.encodeShareValue(state);
  const restored = await codec.decodeShareValue(encoded);

  assert.match(encoded, /^v2[du]\./u);
  assert.deepEqual(restored, state);
  assert.equal(restored.readingAnnotations[0].pieces[0].reading, "しゃ");
  assert.equal(restored.readingAnnotations[0].pieces[1].reading, "しん");
  assert.equal(restored.readingAnnotations[1].surface, "今日");
  assert.equal(restored.readingAnnotations[1].reading, "きょう");
  assert.equal(restored.text.split("\n").length, 6);
  assert.equal(restored.fontFamily, "kyokasho");
  assert.equal(restored.direction, "rtl");
  assert.equal(restored.cols, "6");
  assert.equal(restored.rows, "16");
  assert.equal(restored.rubyFontSize, "7");
  assert.equal(restored.readingAnnotations[0].rubyFontSize, undefined);
  assert.equal(codec.compactState(state)[1].ra[0].length, 12);
});

test("version 2 appends and restores only explicit annotation ruby size overrides", async () => {
  const state = buildState();
  state.rubyFontSize = "10.5";
  state.readingAnnotations[0].rubyFontSize = 9.25;
  state.readingAnnotations[2].rubyFontSize = 14;

  const compact = codec.compactState(state);
  assert.equal(compact[1].rf, "10.5");
  assert.equal(compact[1].ra[0].length, 13);
  assert.equal(compact[1].ra[0][12], 9.25);
  assert.equal(compact[1].ra[1].length, 12);
  assert.equal(compact[1].ra[2][12], 14);

  const restored = await codec.decodeShareValue(await codec.encodeShareValue(state));
  assert.deepEqual(restored, state);
  assert.equal(restored.readingAnnotations[0].rubyFontSize, 9.25);
  assert.equal(restored.readingAnnotations[1].rubyFontSize, undefined);
});

test("legacy data links remain readable", async () => {
  const state = buildState();
  const legacy = codec.encodeLegacyValue(state);

  assert.deepEqual(await codec.decodeShareValue(legacy), state);
});

test("uncompressed version 2 fallback remains readable", async () => {
  const state = buildState();
  const json = JSON.stringify(codec.compactState(state));
  const payload = Buffer.from(json, "utf8")
    .toString("base64url");

  assert.deepEqual(await codec.decodeShareValue(`v2u.${payload}`), state);
});

test("thirty distinct pages round trip in one shorter share value", async () => {
  const state = buildState(30);
  const legacy = codec.encodeLegacyValue(state);
  const encoded = await codec.encodeShareValue(state);
  const restored = await codec.decodeShareValue(encoded);

  assert.deepEqual(restored, state);
  assert.equal(restored.text.split("\n").length, 180);
  assert.equal(restored.readingAnnotations.length, 90);
  assert.ok(encoded.length < legacy.length * 0.35, `${encoded.length} should be less than 35% of ${legacy.length}`);
});

test("invalid values are rejected without producing an empty state", async () => {
  assert.equal(await codec.decodeShareValue("v2d.not-valid"), null);
  assert.equal(await codec.decodeShareValue(codec.encodeLegacyValue({ wrong: true })), null);
  assert.equal(codec.expandState([2, { t: "本文", ra: "wrong" }]), null);
  assert.equal(codec.expandState([2, { t: "本文", ra: ["wrong"] }]), null);
  assert.equal(await codec.decodeShareValue(""), null);
});
