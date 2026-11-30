// Open apps/kanji-print/ in an isolated playwright-cli session, then run:
// playwright-cli --session <name> run-code --filename scripts/verify-kanji-share.js
async (page) => {
  const appUrl = page.url().split("#")[0];

  function splitAnnotation(id, surface, reading, pieces, sourceStart) {
    let offset = sourceStart;
    const mappedPieces = pieces.map(([pieceSurface, pieceReading]) => {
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
      pieces: mappedPieces,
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

  function makePageText(pageNumber) {
    return [
      `①写真${pageNumber}を写す。`,
      "①",
      `②今日の天気${pageNumber}。`,
      "②",
      `③学級会${pageNumber}の進行。`,
      "③",
    ].join("\n");
  }

  function makeState(pageCount) {
    const pageTexts = Array.from({ length: pageCount }, (_, index) => makePageText(index + 1));
    const text = pageTexts.join("\n");
    const readingAnnotations = [];
    let pageOffset = 0;
    pageTexts.forEach((pageText, pageIndex) => {
      const photo = pageText.indexOf("写真");
      readingAnnotations.push(splitAnnotation(
        `photo-${pageIndex}`,
        "写真",
        "しゃしん",
        [["写", "しゃ"], ["真", "しん"]],
        pageOffset + photo,
      ));
      const today = pageText.indexOf("今日");
      readingAnnotations.push(groupAnnotation(
        `today-${pageIndex}`,
        "今日",
        "きょう",
        pageOffset + today,
      ));
      const meeting = pageText.indexOf("学級会");
      readingAnnotations.push(splitAnnotation(
        `meeting-${pageIndex}`,
        "学級会",
        "がっきゅうかい",
        [["学", "がっ"], ["級", "きゅう"], ["会", "かい"]],
        pageOffset + meeting,
      ));
      pageOffset += pageText.length + 1;
    });
    return {
      text,
      addReadings: true,
      readingAnnotations,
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

  async function makeShareValues(state) {
    return page.evaluate(async (inputState) => ({
      legacy: window.KANJI_SHARE_CODEC.encodeLegacyValue(inputState),
      current: await window.KANJI_SHARE_CODEC.encodeShareValue(inputState),
    }), state);
  }

  async function openShare(value, expectedText) {
    await page.goto(`${appUrl}#data=${value}`);
    await page.reload();
    await page.locator("#sourceText").waitFor();
    await page.waitForFunction((text) => (
      document.querySelector("#sourceText")?.value === text
    ), expectedText);
  }

  async function inspect(pageCount) {
    return page.evaluate((expectedPageCount) => {
      const valueFor = (label) => document.querySelector(`[aria-label="${label}"]`)?.value || "";
      const currentDirection = document.querySelector('input[name="direction"]:checked')?.value || "";
      return {
        text: document.querySelector("#sourceText")?.value || "",
        pages: document.querySelectorAll(".print-page").length,
        pageBadge: document.querySelector("#pageCount")?.textContent || "",
        firstPageNumber: document.querySelector(".print-page [data-page-number]")?.textContent || "",
        lastPageNumber: Array.from(document.querySelectorAll(".print-page [data-page-number]")).at(-1)?.textContent || "",
        photoReadings: [valueFor("写の読み"), valueFor("真の読み")],
        todayReading: valueFor("今日の読み"),
        todayGrouped: document.querySelector('[aria-label="今日の表示方法"] button[aria-pressed="true"]')?.textContent || "",
        fontFamily: document.querySelector("#fontFamily")?.value || "",
        direction: currentDirection,
        cols: document.querySelector("#cols")?.value || "",
        rows: document.querySelector("#rows")?.value || "",
        matchesExpectedPages: document.querySelectorAll(".print-page").length === expectedPageCount,
      };
    }, pageCount);
  }

  const representativeState = makeState(1);
  const representativeValues = await makeShareValues(representativeState);
  await openShare(representativeValues.legacy, representativeState.text);
  const legacyResult = await inspect(1);
  await openShare(representativeValues.current, representativeState.text);
  const currentResult = await inspect(1);
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"], {
    origin: new URL(appUrl).origin,
  });
  await page.getByRole("button", { name: "共有URLをコピー" }).click();
  const copiedUrl = await page.evaluate(() => navigator.clipboard.readText());

  const thirtyPageState = makeState(30);
  const thirtyPageValues = await makeShareValues(thirtyPageState);
  await openShare(thirtyPageValues.current, thirtyPageState.text);
  const thirtyPageResult = await inspect(30);
  const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true });
  const pdfPages = (pdf.toString("latin1").match(/\/Type\s*\/Page\b/gu) || []).length;

  await page.goto(appUrl);
  await page.locator("#sourceText").fill("この編集内容は消さない。");
  await page.locator("#sourceText").dispatchEvent("input");
  await page.goto(`${appUrl}#data=v2d.not-valid`);
  await page.reload();
  await page.locator("#sourceText").waitFor();
  const invalidPreservedText = await page.locator("#sourceText").inputValue();

  const baseLength = `${appUrl}#data=`.length;
  return {
    appUrl,
    representative: {
      legacyUrlLength: baseLength + representativeValues.legacy.length,
      currentUrlLength: baseLength + representativeValues.current.length,
      currentPrefix: representativeValues.current.slice(0, 4),
      copiedUsesVersion2: copiedUrl.includes("#data=v2"),
      legacyResult,
      currentResult,
    },
    thirtyPages: {
      legacyUrlLength: baseLength + thirtyPageValues.legacy.length,
      currentUrlLength: baseLength + thirtyPageValues.current.length,
      currentPrefix: thirtyPageValues.current.slice(0, 4),
      result: thirtyPageResult,
      pdfPages,
    },
    invalidPreservedText,
  };
}
