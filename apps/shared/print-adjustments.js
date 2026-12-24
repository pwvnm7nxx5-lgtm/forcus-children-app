(function () {
  const storageKey = `print-adjustments:${location.pathname}`;
  const defaults = {
    scalePct: 100,
    sheetCount: 1,
    includeAnswers: true,
    autoFitEnabled: true,
    orientation: "portrait",
    punchGuide: "none",
  };
  const featureOptions = window.__printAdjustmentsOptions || {};
  const autoFitAvailable = featureOptions.autoFit !== false;
  const autoFitControlVisible = autoFitAvailable && featureOptions.showAutoFitControl !== false;
  const forceAutoFit = featureOptions.forceAutoFit === true;
  const lightweightPrint = featureOptions.lightweightPrint !== false;
  const paperAreaAutoFitRequested = featureOptions.paperAreaAutoFit === true;
  const paperAreaTransformSupported = Boolean(window.CSS?.supports?.(
    "transform",
    "scale(min(calc(100vw / 210mm), calc(100vh / 297mm)))",
  ));
  const paperAreaAutoFit = paperAreaAutoFitRequested && paperAreaTransformSupported;
  const legacyScale = { compact: 88, normal: 100, large: 118 };
  let applying = false;
  let observerFrame = 0;
  let resizeFrame = 0;
  let skipNextObserver = false;
  let lastSheetSignature = "";
  let printActive = false;

  function clampNumber(value, min, max, fallback) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? Math.min(max, Math.max(min, parsed)) : fallback;
  }

  function loadSettings() {
    let saved = {};
    try {
      saved = JSON.parse(localStorage.getItem(storageKey) || "{}");
    } catch {}
    const orientation = saved.orientation === "landscape" ? "landscape" : defaults.orientation;
    const punchGuide = ["none", "left", "top"].includes(saved.punchGuide) ? saved.punchGuide : defaults.punchGuide;
    return {
      scalePct: clampNumber(saved.scalePct ?? legacyScale[saved.scale], 70, 200, defaults.scalePct),
      sheetCount: clampNumber(saved.sheetCount, 1, 30, defaults.sheetCount),
      includeAnswers: saved.includeAnswers !== false,
      autoFitEnabled: forceAutoFit || (autoFitAvailable && saved.autoFitEnabled !== false),
      orientation,
      punchGuide,
    };
  }

  function saveSettings(settings) {
    try {
      localStorage.setItem(storageKey, JSON.stringify(settings));
    } catch {}
  }

  function injectStyles() {
    if (document.querySelector("#printAdjustmentsStyle")) return;
    const style = document.createElement("style");
    style.id = "printAdjustmentsStyle";
    const paperAreaStyles = paperAreaAutoFit ? `
      @media print {
        body.print-paper-area,
        body.print-paper-area .app-shell,
        body.print-paper-area .preview-wrap,
        body.print-paper-area .pages {
          margin: 0 !important;
          padding: 0 !important;
          overflow: visible !important;
        }
        body.print-paper-area .app-shell,
        body.print-paper-area .preview-wrap,
        body.print-paper-area .pages {
          display: block !important;
        }
        body.print-paper-area .print-page {
          width: 100vw !important;
          height: 100vh !important;
          min-height: 100vh !important;
          margin: 0 !important;
          padding: 0 !important;
          position: relative !important;
          overflow: hidden !important;
          background: transparent !important;
          box-shadow: none !important;
          /* Keep the transformed logical child from fragmenting before print. */
          contain: size !important;
          break-after: page !important;
          transform: none !important;
        }
        body.print-paper-area .print-page > .print-page-content {
          width: var(--print-logical-page-width, 210mm) !important;
          height: var(--print-logical-page-height, 297mm) !important;
          min-height: var(--print-logical-page-height, 297mm) !important;
          margin: 0 !important;
          padding: var(--page-margin-y, 14mm) var(--page-margin-x, 13mm) !important;
          position: absolute !important;
          inset: 0 auto auto 0 !important;
          overflow: hidden !important;
          transform-origin: 0 0 !important;
          transform: scale(
            min(
              calc(100vw / var(--print-logical-page-width, 210mm)),
              calc(100vh / var(--print-logical-page-height, 297mm))
            )
          ) !important;
          background:
            linear-gradient(90deg, rgb(156 207 191 / 20%) 0 1px, transparent 1px 18mm),
            linear-gradient(rgb(156 207 191 / 18%) 0 1px, transparent 1px 18mm),
            var(--page);
          color: #1f2933;
          -webkit-print-color-adjust: exact;
          print-color-adjust: exact;
        }
        body.print-lightweight .print-page > .print-page-content {
          background: #fff !important;
          box-shadow: none !important;
          -webkit-print-color-adjust: economy;
          print-color-adjust: economy;
        }
        body.print-paper-area .print-page:last-child {
          break-after: auto !important;
        }
      }
    ` : "";
    style.textContent = `
      .print-adjust-field {
        grid-column: span 2;
      }
      .print-adjust-control {
        display: grid;
        grid-template-columns: minmax(0, 1fr) 74px;
        gap: 8px;
        align-items: center;
      }
      .print-adjust-control input[type="range"] {
        width: 100%;
      }
      .print-page {
        width: var(--print-page-width, 210mm);
        height: var(--print-page-height, 297mm);
        min-height: var(--print-page-height, 297mm);
        overflow: visible;
        padding: var(--page-margin-y, 14mm) var(--page-margin-x, 13mm);
        position: relative;
      }
      .punch-guide {
        position: absolute;
        z-index: 30;
        display: grid;
        place-items: center;
        width: 8mm;
        height: 8mm;
        color: #111827;
        font-size: 13px;
        font-weight: 700;
        line-height: 1;
        pointer-events: none;
      }
      .punch-guide-left {
        left: 1mm;
        top: 50%;
        transform: translateY(-50%);
      }
      .punch-guide-top {
        left: 50%;
        top: 1mm;
        transform: translateX(-50%);
      }
      @media print {
        .print-page {
          width: var(--print-page-width, 210mm);
          height: var(--print-page-height, 297mm);
          min-height: var(--print-page-height, 297mm);
          overflow: visible;
          position: relative;
        }
      }
      .problem-card .answer-line {
        margin-top: var(--answer-gap, 0mm);
      }
      .problem-grid .blank {
        border: 0;
        border-radius: 0;
        background: transparent;
      }
      .problem-grid.problem-block-grid {
        grid-auto-rows: var(--problem-block-height);
        align-items: stretch;
      }
      .problem-grid.problem-block-grid > .problem {
        min-height: 0;
        height: 100%;
        align-self: stretch;
      }
      .problem-card {
        gap: var(--problem-card-gap, 3mm);
        padding-bottom: var(--problem-card-pad, 3mm);
      }
      .visual {
        min-height: var(--visual-min, 24mm);
      }
      .visual .clock,
      .visual svg.clock {
        width: var(--clock-width, var(--visual-width, 132px));
      }
      .visual svg {
        max-width: 100%;
      }
      .print-adjust-answer-hidden {
        display: none !important;
      }
      @media (max-width: 980px) {
        .print-page {
          margin-bottom: var(--print-preview-mobile-overlap, -112mm) !important;
        }
      }
      @media print {
        body.print-lightweight {
          background: #fff !important;
        }
        .pages {
          zoom: 1 !important;
        }
        body.print-lightweight .print-page {
          background: #fff !important;
          box-shadow: none !important;
          filter: none !important;
          -webkit-print-color-adjust: economy;
          print-color-adjust: economy;
        }
        body.print-lightweight .sheet-kind,
        body.print-lightweight .page-hint {
          background: transparent !important;
        }
        .print-page {
          width: var(--print-page-width, 210mm) !important;
          min-height: var(--print-page-height, 297mm) !important;
        }
      }
      ${paperAreaStyles}
    `;
    document.head.append(style);
  }

  function ensurePageRuleStyle() {
    let style = document.querySelector("#printPageRuleStyle");
    if (!style) {
      style = document.createElement("style");
      style.id = "printPageRuleStyle";
      document.head.append(style);
    }
    return style;
  }

  function applyPaperSize(settings) {
    const landscape = settings.orientation === "landscape";
    const width = landscape ? "297mm" : "210mm";
    const height = landscape ? "210mm" : "297mm";
    document.documentElement.style.setProperty("--print-page-width", width);
    document.documentElement.style.setProperty("--print-page-height", height);
    document.documentElement.style.setProperty("--print-logical-page-width", width);
    document.documentElement.style.setProperty("--print-logical-page-height", height);
    document.documentElement.style.setProperty("--print-preview-mobile-overlap", landscape ? "-72mm" : "-112mm");
    document.body.classList.toggle("print-landscape", landscape);
    document.body.classList.toggle("print-portrait", !landscape);
    document.body.classList.toggle("print-lightweight", lightweightPrint);
    document.body.classList.toggle("print-paper-area", paperAreaAutoFit);
    ensurePageRuleStyle().textContent = paperAreaAutoFit
      ? `@page { size: ${landscape ? "landscape" : "portrait"}; margin: 0; }`
      : `@page { size: A4 ${landscape ? "landscape" : "portrait"}; margin: 0; }`;
  }

  function applyPreviewZoom() {
    if (window.matchMedia?.("print").matches) return;
    const preview = document.querySelector(".preview-wrap");
    const pages = document.querySelector("#pages");
    const page = visiblePrintPages()[0] || document.querySelector(".print-page");
    if (!preview || !pages || !page) return;

    pages.style.zoom = "";
    const availableWidth = Math.max(320, preview.clientWidth - 32);
    const pageWidth = page.getBoundingClientRect().width;
    const zoom = pageWidth > availableWidth ? Math.max(0.5, availableWidth / pageWidth) : 1;
    pages.style.zoom = String(Number(zoom.toFixed(3)));
  }

  function schedulePreviewZoom() {
    if (resizeFrame) return;
    resizeFrame = window.requestAnimationFrame(() => {
      resizeFrame = 0;
      applyPreviewZoom();
    });
  }

  function createCheckboxControl({ id, label, checked }) {
    const row = document.createElement("label");
    const input = document.createElement("input");
    input.id = id;
    input.type = "checkbox";
    input.checked = checked;
    row.append(input, document.createTextNode(` ${label}`));
    return row;
  }

  function upsertAutoFitControl(settings) {
    let input = document.querySelector("#printAutoFit");
    if (!input) {
      const row = createCheckboxControl({
        id: "printAutoFit",
        label: "A4に収める",
        checked: settings.autoFitEnabled,
      });
      const includeAnswers = document.querySelector("#includeAnswers");
      const checkRow = includeAnswers?.closest(".check-row") || document.querySelector(".check-row");
      if (includeAnswers?.closest("label")) {
        includeAnswers.closest("label").before(row);
      } else if (checkRow) {
        checkRow.prepend(row);
      } else {
        printSettingsContainer()?.append(row);
      }
      input = document.querySelector("#printAutoFit");
    }
    if (input) input.checked = settings.autoFitEnabled;
    return input;
  }

  function createOrientationControl(settings) {
    const field = document.createElement("label");
    field.className = "field";
    const text = document.createElement("span");
    text.textContent = "用紙の向き";

    const select = document.createElement("select");
    select.id = "printOrientation";
    [
      ["portrait", "縦向き"],
      ["landscape", "横向き"],
    ].forEach(([value, label]) => {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = label;
      select.append(option);
    });
    select.value = settings.orientation;
    field.append(text, select);
    return field;
  }

  function upsertOrientationControl(settings) {
    let select = document.querySelector("#printOrientation");
    if (!select) {
      const target = fieldFor("printProblemScale") || printSettingsContainer()?.lastElementChild;
      const control = createOrientationControl(settings);
      if (target) {
        target.before(control);
      } else {
        printSettingsContainer()?.append(control);
      }
      select = document.querySelector("#printOrientation");
    }
    if (select) select.value = settings.orientation;
    return select;
  }

  function createPunchGuideControl(settings) {
    const field = document.createElement("label");
    field.className = "field";
    const text = document.createElement("span");
    text.textContent = "穴あけガイド";

    const select = document.createElement("select");
    select.id = "printPunchGuide";
    [
      ["none", "なし"],
      ["left", "左の真ん中 ◀"],
      ["top", "上の真ん中 ▲"],
    ].forEach(([value, label]) => {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = label;
      select.append(option);
    });
    select.value = settings.punchGuide;
    field.append(text, select);
    return field;
  }

  function upsertPunchGuideControl(settings) {
    let select = document.querySelector("#printPunchGuide");
    if (!select) {
      const target = fieldFor("printProblemScale") || printSettingsContainer()?.lastElementChild;
      const control = createPunchGuideControl(settings);
      if (target) {
        target.before(control);
      } else {
        printSettingsContainer()?.append(control);
      }
      select = document.querySelector("#printPunchGuide");
    }
    if (select) select.value = settings.punchGuide;
    return select;
  }

  function fieldFor(id) {
    const input = document.querySelector(`#${id}`);
    return input?.closest(".field") || input?.parentElement || null;
  }

  function printSettingsContainer() {
    return document.querySelector("#printSettingsFields") || document.querySelector(".settings-grid");
  }

  function createRangeNumberControl({ id, label, min, max, step, value, unit }) {
    const field = document.createElement("label");
    field.className = "field print-adjust-field";
    const text = document.createElement("span");
    text.textContent = label;

    const row = document.createElement("span");
    row.className = "print-adjust-control";

    const range = document.createElement("input");
    range.id = id;
    range.type = "range";
    range.min = String(min);
    range.max = String(max);
    range.step = String(step);
    range.value = String(value);
    range.dataset.unit = unit;

    const number = document.createElement("input");
    number.id = `${id}Number`;
    number.type = "number";
    number.min = String(min);
    number.max = String(max);
    number.step = String(step);
    number.value = String(value);
    number.inputMode = "decimal";
    number.ariaLabel = `${label}の数値`;

    row.append(range, number);
    field.append(text, row);
    return field;
  }

  function upsertRangeNumberControl(config) {
    const existingField = fieldFor(config.id);
    const replacement = createRangeNumberControl(config);
    if (existingField) {
      existingField.replaceWith(replacement);
    } else {
      printSettingsContainer()?.append(replacement);
    }
  }

  function createSheetCountControl(value) {
    const field = document.createElement("label");
    field.className = "field print-adjust-field";

    const text = document.createElement("span");
    text.textContent = "作成する枚数";

    const input = document.createElement("input");
    input.id = "printSheetCount";
    input.type = "number";
    input.min = "1";
    input.max = "30";
    input.step = "1";
    input.value = String(value);
    input.inputMode = "numeric";
    input.ariaLabel = "作成する枚数";

    field.append(text, input);
    return field;
  }

  function upsertSheetCountControl(settings) {
    if (typeof window.__printAdjustmentsGenerateSheets !== "function") return null;
    let input = document.querySelector("#printSheetCount");
    if (!input) {
      printSettingsContainer()?.append(createSheetCountControl(settings.sheetCount));
      input = document.querySelector("#printSheetCount");
    }
    if (input) input.value = String(settings.sheetCount);
    return input;
  }

  function ensureControls(settings) {
    injectStyles();
    upsertOrientationControl(settings);
    upsertPunchGuideControl(settings);
    upsertRangeNumberControl({
      id: "printProblemScale",
      label: "問題の大きさ上限（%）",
      min: 70,
      max: 200,
      step: 5,
      value: settings.scalePct,
      unit: "%",
    });
    upsertSheetCountControl(settings);
    if (autoFitControlVisible) {
      upsertAutoFitControl(settings);
    }
  }

  function answerPages() {
    return Array.from(document.querySelectorAll(".print-page")).filter((page) => (
      page.querySelector(".answer") || page.querySelector(".sheet-kind.answer") || page.querySelector(".print-kind.answer")
    ));
  }

  function visiblePrintPages() {
    return Array.from(document.querySelectorAll(".print-page")).filter((page) => (
      !page.hidden && !page.classList.contains("print-adjust-answer-hidden")
    ));
  }

  function sheetSignature(settings) {
    return `${settings.sheetCount}:${settings.includeAnswers ? "answers" : "questions"}`;
  }

  // Optional app pagination contract. The app may report its physical page
  // count and repaginate after paper/scale/block measurements. Apps without
  // these hooks keep the legacy logical-page behavior unchanged.
  function expectedPhysicalPageCount(settings) {
    const logicalPageCount = settings.sheetCount * (settings.includeAnswers ? 2 : 1);
    const hook = window.__printAdjustmentsExpectedPageCount;
    if (typeof hook !== "function") return logicalPageCount;
    try {
      const result = Number(hook({
        sheetCount: settings.sheetCount,
        includeAnswers: settings.includeAnswers,
        logicalPageCount,
        currentPageCount: visiblePrintPages().length,
      }));
      return Number.isFinite(result) && result >= 0 ? result : logicalPageCount;
    } catch {
      return logicalPageCount;
    }
  }

  function shouldGenerateSheets(settings) {
    if (typeof window.__printAdjustmentsGenerateSheets !== "function") return false;
    const expectedPages = expectedPhysicalPageCount(settings);
    return lastSheetSignature !== sheetSignature(settings) || visiblePrintPages().length !== expectedPages;
  }

  function syncPunchGuides(settings) {
    document.querySelectorAll(".print-page").forEach((page) => {
      let guide = page.querySelector(":scope > .punch-guide");
      if (settings.punchGuide === "none") {
        guide?.remove();
        return;
      }
      if (!guide) {
        guide = document.createElement("span");
        guide.className = "punch-guide";
        guide.setAttribute("aria-hidden", "true");
        page.append(guide);
      }
      guide.className = `punch-guide punch-guide-${settings.punchGuide}`;
      guide.textContent = settings.punchGuide === "left" ? "◀" : "▲";
    });
  }

  function syncAnswerVisibility(settings) {
    answerPages().forEach((page) => {
      const hideAnswer = !settings.includeAnswers;
      page.hidden = hideAnswer;
      page.classList.toggle("print-adjust-answer-hidden", hideAnswer);
    });
  }

  function updateVisiblePageCount() {
    const pageCount = document.querySelector("#pageCount");
    const visiblePages = visiblePrintPages().length;
    if (pageCount && visiblePages) pageCount.textContent = `${visiblePages}枚`;
  }

  function cssLengthToMm(value, fallback) {
    const parsed = Number.parseFloat(value);
    if (!Number.isFinite(parsed)) return fallback;
    if (value.endsWith("px")) return parsed * 25.4 / 96;
    if (value.endsWith("cm")) return parsed * 10;
    if (value.endsWith("in")) return parsed * 25.4;
    return parsed;
  }

  function cssLengthToPx(value, fallback) {
    const parsed = Number.parseFloat(value);
    if (!Number.isFinite(parsed)) return fallback;
    if (value.endsWith("mm")) return parsed * 96 / 25.4;
    if (value.endsWith("cm")) return parsed * 96 / 2.54;
    if (value.endsWith("in")) return parsed * 96;
    return parsed;
  }

  function cssVarValue(element, cssVar) {
    return element.style.getPropertyValue(cssVar).trim()
      || window.getComputedStyle(document.documentElement).getPropertyValue(cssVar).trim()
      || window.getComputedStyle(element).getPropertyValue(cssVar).trim();
  }

  function syncProblemBlocks() {
    const pages = document.querySelector("#pages");
    const previousZoom = pages?.style.zoom || "";
    const grids = visiblePrintPages().flatMap((page) => (
      Array.from(page.querySelectorAll(".problem-grid"), (grid) => ({
        grid,
        problems: Array.from(grid.querySelectorAll(":scope > .problem")),
      })).filter(({ problems }) => problems.length)
    ));

    try {
      if (pages) pages.style.zoom = "";
      // Reset every grid before measuring any of them. Interleaving writes
      // and reads forced a full layout for each question/answer page.
      grids.forEach(({ grid }) => {
        grid.classList.remove("problem-block-grid");
        grid.style.removeProperty("--problem-block-height");
      });

      // Keep logical dimensions, unaffected by the mobile preview transform.
      const heights = grids.map(({ problems }) => (
        Math.max(...problems.map((problem) => (
          Math.max(problem.offsetHeight, problem.scrollHeight)
        )))
      ));

      grids.forEach(({ grid }, index) => {
        const tallest = heights[index];
        if (!Number.isFinite(tallest) || tallest <= 0) return;
        grid.style.setProperty("--problem-block-height", `${Math.ceil(tallest)}px`);
        grid.classList.add("problem-block-grid");
      });
    } finally {
      if (pages) pages.style.zoom = previousZoom;
    }
  }

  function baseCssMm(element, dataKey, cssVar, fallback) {
    const attr = `printBase${dataKey}`;
    if (!element.dataset[attr]) {
      element.dataset[attr] = String(cssLengthToMm(cssVarValue(element, cssVar), fallback));
    }
    return Number(element.dataset[attr]) || fallback;
  }

  function baseCssPx(element, dataKey, cssVar, fallback) {
    const attr = `printBase${dataKey}`;
    if (!element.dataset[attr]) {
      element.dataset[attr] = String(cssLengthToPx(cssVarValue(element, cssVar), fallback));
    }
    return Number(element.dataset[attr]) || fallback;
  }

  function setProblemScale(scalePct) {
    const scale = scalePct / 100;

    document.querySelectorAll(".problem-grid").forEach((grid) => {
      const hasVisual = Boolean(grid.querySelector(".visual"));
      const baseProblemMin = baseCssMm(grid, "ProblemMin", "--problem-min", hasVisual ? 42 : 30);
      const baseRowGap = baseCssMm(grid, "RowGap", "--row-gap", 7);
      const baseProblemFont = baseCssPx(grid, "ProblemFont", "--problem-font", 18);
      const baseBlankWidth = baseCssMm(grid, "BlankWidth", "--blank-width", 28);
      const baseBlankHeight = baseCssMm(grid, "BlankHeight", "--blank-height", 8);
      const baseBlankW = baseCssMm(grid, "BlankW", "--blank-w", 12);
      const baseBlankH = baseCssMm(grid, "BlankH", "--blank-h", 9);
      const baseProblemCardGap = baseCssMm(grid, "ProblemCardGap", "--problem-card-gap", 3);
      const baseProblemCardPad = baseCssMm(grid, "ProblemCardPad", "--problem-card-pad", 3);

      grid.style.setProperty("--problem-font", `${Math.round(baseProblemFont * scale)}px`);
      grid.style.setProperty("--problem-min", `${(baseProblemMin * scale).toFixed(1)}mm`);
      grid.style.setProperty("--row-gap", `${(baseRowGap * scale).toFixed(1)}mm`);
      grid.style.setProperty("--visual-min", `${(24 * scale).toFixed(1)}mm`);
      grid.style.setProperty("--visual-width", `${Math.round(132 * scale)}px`);
      grid.style.setProperty("--clock-width", `${Math.round(132 * scale)}px`);
      grid.style.setProperty("--dot-size", `${Math.round(10 * scale)}px`);
      grid.style.setProperty("--blank-width", `${(baseBlankWidth * scale).toFixed(1)}mm`);
      grid.style.setProperty("--blank-height", `${(baseBlankHeight * scale).toFixed(1)}mm`);
      grid.style.setProperty("--blank-w", `${(baseBlankW * scale).toFixed(1)}mm`);
      grid.style.setProperty("--blank-h", `${(baseBlankH * scale).toFixed(1)}mm`);
      grid.style.setProperty("--problem-card-gap", `${(baseProblemCardGap * scale).toFixed(1)}mm`);
      grid.style.setProperty("--problem-card-pad", `${(baseProblemCardPad * scale).toFixed(1)}mm`);
    });

    document.querySelectorAll(".vertical-formula").forEach((formula) => {
      const baseDigitSize = baseCssMm(formula, "DigitSize", "--digit-size", 8);
      const baseHelperSize = baseCssMm(formula, "HelperSize", "--helper-size", 2.8);
      const baseOperatorWidth = baseCssMm(formula, "OperatorWidth", "--operator-width", 6);
      const baseFormulaGap = baseCssMm(formula, "FormulaGap", "--formula-gap", 1);
      formula.style.setProperty("--digit-size", `${(baseDigitSize * scale).toFixed(1)}mm`);
      formula.style.setProperty("--helper-size", `${(baseHelperSize * scale).toFixed(1)}mm`);
      formula.style.setProperty("--operator-width", `${(baseOperatorWidth * scale).toFixed(1)}mm`);
      formula.style.setProperty("--formula-gap", `${(baseFormulaGap * scale).toFixed(1)}mm`);
    });

    syncProblemBlocks();
  }

  function pageFits(page) {
    const content = paperAreaAutoFit ? page.querySelector(":scope > .print-page-content") : null;
    const measurement = content || page;
    const style = window.getComputedStyle(measurement);
    const tolerance = 0.5;
    if (!content) {
      const targetWidth = Number.parseFloat(style.width);
      const targetHeight = Number.parseFloat(style.minHeight) || Number.parseFloat(style.height);
      const actualWidth = Math.max(measurement.scrollWidth, measurement.getBoundingClientRect().width);
      const actualHeight = Math.max(measurement.scrollHeight, measurement.getBoundingClientRect().height);
      return (!targetWidth || actualWidth <= targetWidth + tolerance)
        && (!targetHeight || actualHeight <= targetHeight + tolerance);
    }

    // The screen preview keeps the worksheet content natural inside the
    // outer .print-page padding. Print mode moves that padding to the fixed
    // logical child instead. Measure the same canonical content rectangle in
    // either mode, rather than comparing a padded border box with an
    // unpadded target or using transformed screen pixels directly.
    const pageStyle = window.getComputedStyle(page);
    const length = (value, fallback) => cssLengthToPx(value, fallback);
    const contentPadding = {
      left: length(style.paddingLeft, 0),
      right: length(style.paddingRight, 0),
      top: length(style.paddingTop, 0),
      bottom: length(style.paddingBottom, 0),
    };
    const pagePadding = {
      left: length(pageStyle.paddingLeft, 0),
      right: length(pageStyle.paddingRight, 0),
      top: length(pageStyle.paddingTop, 0),
      bottom: length(pageStyle.paddingBottom, 0),
    };
    const padding = Object.values(contentPadding).some((value) => value > tolerance)
      ? contentPadding
      : pagePadding;
    const logicalWidth = length(
      cssVarValue(document.documentElement, "--print-logical-page-width"),
      210 * 96 / 25.4,
    );
    const logicalHeight = length(
      cssVarValue(document.documentElement, "--print-logical-page-height"),
      297 * 96 / 25.4,
    );
    const targetWidth = Math.max(0, logicalWidth - padding.left - padding.right);
    const targetHeight = Math.max(0, logicalHeight - padding.top - padding.bottom);
    const rect = content.getBoundingClientRect();
    const untransformedWidth = content.offsetWidth || content.clientWidth || rect.width;
    const untransformedHeight = content.offsetHeight || content.clientHeight || rect.height;
    const scaleX = rect.width > 0 && untransformedWidth > 0 ? rect.width / untransformedWidth : 1;
    const scaleY = rect.height > 0 && untransformedHeight > 0 ? rect.height / untransformedHeight : 1;
    const contentWidth = Math.max(
      0,
      Math.max(content.scrollWidth, content.clientWidth) - contentPadding.left - contentPadding.right,
    );
    const contentHeight = Math.max(
      0,
      Math.max(content.scrollHeight, content.clientHeight) - contentPadding.top - contentPadding.bottom,
    );
    let actualWidth = contentWidth;
    let actualHeight = contentHeight;
    const descendants = content.querySelectorAll("*");
    descendants.forEach((element) => {
      const box = element.getBoundingClientRect();
      const right = (box.right - rect.left) / scaleX - contentPadding.left;
      const bottom = (box.bottom - rect.top) / scaleY - contentPadding.top;
      actualWidth = Math.max(actualWidth, right);
      actualHeight = Math.max(actualHeight, bottom);
    });
    const fitsWidth = !targetWidth || actualWidth <= targetWidth + tolerance;
    const fitsHeight = !targetHeight || actualHeight <= targetHeight + tolerance;
    return fitsWidth && fitsHeight;
  }

  function pagesFit() {
    const pages = visiblePrintPages();
    return pages.length > 0 && pages.every(pageFits);
  }

  function setFitStatus(message) {
    const status = document.querySelector("#status");
    if (!status) return;
    if (message) {
      status.textContent = message;
      status.dataset.printFitStatus = "true";
    } else if (status.dataset.printFitStatus === "true") {
      status.textContent = "";
      delete status.dataset.printFitStatus;
    }
  }

  function minimumAutoFitScale() {
    return visiblePrintPages().some((page) => page.classList.contains("vertical-layout") || page.querySelector(".vertical-formula")) ? 70 : 25;
  }

  function applyAutoFit(settings) {
    // Measure logical pages at one zoom throughout the search, rather than
    // rescaling the whole multi-page preview twice for every trial size.
    const pages = paperAreaAutoFit ? document.querySelector("#pages") : null;
    const previousZoom = pages?.style.zoom || "";
    if (pages) pages.style.zoom = "";
    try {
      fitProblemScale(settings);
    } finally {
      if (pages) pages.style.zoom = previousZoom;
    }
  }

  function fitProblemScale(settings) {
    if (!settings.autoFitEnabled) {
      setProblemScale(settings.scalePct);
      return;
    }

    const minScale = minimumAutoFitScale();
    const maxScale = clampNumber(settings.scalePct, minScale, 200, defaults.scalePct);
    let low = minScale;
    let high = maxScale;

    setProblemScale(high);
    if (pagesFit()) {
      setProblemScale(high);
      setFitStatus("");
      return;
    }

    setProblemScale(low);
    if (!pagesFit()) {
      setFitStatus(`${minScale}%でも収まりません。列数や問題数を調整してください。`);
      return;
    }

    for (let i = 0; i < 8; i += 1) {
      const mid = (low + high) / 2;
      setProblemScale(mid);
      if (pagesFit()) {
        low = mid;
      } else {
        high = mid;
      }
    }

    setProblemScale(low);
    setFitStatus("");
  }

  function syncPrintPages(settings) {
    applyPaperSize(settings);

    if (shouldGenerateSheets(settings)) {
      const handled = window.__printAdjustmentsGenerateSheets({
        sheetCount: settings.sheetCount,
        includeAnswers: settings.includeAnswers,
      });
      if (handled) {
        lastSheetSignature = sheetSignature(settings);
        skipNextObserver = true;
      }
    }

    syncAnswerVisibility(settings);
    syncPunchGuides(settings);
    updateVisiblePageCount();
  }

  // The hook runs after paper size, block synchronization, and auto-fit. It
  // may replace only the app's page content; reapplyScale keeps shared scale
  // ownership after that replacement without causing sheet regeneration.
  function applyPostLayoutHook(settings) {
    const hook = window.__printAdjustmentsAfterLayout;
    if (typeof hook !== "function") return null;
    try {
      return hook({
        settings: { ...settings },
        reapplyScale: () => {
          setProblemScale(settings.scalePct);
          syncProblemBlocks();
        },
      }) || null;
    } catch (error) {
      console.error("print pagination hook failed", error);
      return null;
    }
  }

  function applySettings(settings, options = {}) {
    if (applying) return;
    // The screen may show an answer even when it is excluded from printing.
    // The stored settings and the separate prepareForPrint path remain unchanged.
    if (window.__worksheetViewAnswers && !window.__worksheetPrinting && !printActive && !matchMedia("print").matches && !settings.includeAnswers) {
      settings = { ...settings, includeAnswers: true };
    }
    applying = true;
    try {
      syncPrintPages(settings);
      syncProblemBlocks();
      if (options.autoFit !== false) applyAutoFit(settings);
      const paginationResult = applyPostLayoutHook(settings);
      if (paginationResult?.changed) {
        syncAnswerVisibility(settings);
        syncPunchGuides(settings);
        syncProblemBlocks();
      }
      updateVisiblePageCount();
      if (options.previewZoom !== false) applyPreviewZoom();
    } finally {
      applying = false;
    }
    if (options.notify !== false) {
      window.dispatchEvent(new CustomEvent("print-adjustments:applied"));
    }
  }

  function prepareForPrint(settings) {
    if (applying) return;
    applying = true;
    try {
      syncPrintPages(settings);
      syncProblemBlocks();
      // The target apps may rebuild their worksheet immediately before
      // window.print() (the custom builder does this to validate current
      // inputs). Re-run the opt-in paper-area fit after that rebuild so the
      // native print path uses the same logical-page scale as direct PDF
      // generation. Legacy consumers, including clock pagination hooks, keep
      // their existing beforeprint sequence.
      if (paperAreaAutoFit) applyAutoFit(settings);
      const paginationResult = applyPostLayoutHook(settings);
      if (paginationResult?.changed) {
        syncAnswerVisibility(settings);
        syncPunchGuides(settings);
        syncProblemBlocks();
      }
      updateVisiblePageCount();
    } finally {
      applying = false;
    }
  }

  function bindRangeNumber(id, key, settings) {
    const range = document.querySelector(`#${id}`);
    const number = document.querySelector(`#${id}Number`);
    if (!range || !number) return;

    const sync = (source, target) => {
      const value = clampNumber(source.value, Number(source.min), Number(source.max), defaults[key] || 0);
      source.value = String(value);
      target.value = String(value);
      settings[key] = value;
      saveSettings(settings);
      applySettings(settings);
    };

    range.addEventListener("input", () => sync(range, number));
    number.addEventListener("input", () => sync(number, range));
  }

  function setup() {
    const settings = loadSettings();
    window.__printAdjustmentsRefresh = (options = {}) => applySettings(settings, options);
    window.__printAdjustmentsGetSettings = () => ({ ...settings });
    window.__printAdjustmentsApplySettings = (next = {}) => {
      if (next && typeof next === "object") {
        settings.scalePct = clampNumber(next.scalePct, 70, 200, settings.scalePct);
        settings.sheetCount = clampNumber(next.sheetCount, 1, 30, settings.sheetCount);
        if (typeof next.includeAnswers === "boolean") settings.includeAnswers = next.includeAnswers;
        if (typeof next.autoFitEnabled === "boolean") settings.autoFitEnabled = forceAutoFit || next.autoFitEnabled;
        settings.orientation = next.orientation === "landscape" ? "landscape" : "portrait";
        settings.punchGuide = ["left", "top"].includes(next.punchGuide) ? next.punchGuide : "none";
      }

      const scale = document.querySelector("#printProblemScale");
      const scaleNumber = document.querySelector("#printProblemScaleNumber");
      const sheetCount = document.querySelector("#printSheetCount");
      const orientation = document.querySelector("#printOrientation");
      const punchGuide = document.querySelector("#printPunchGuide");
      const includeAnswers = document.querySelector("#includeAnswers");
      const autoFit = document.querySelector("#printAutoFit");
      if (scale) scale.value = String(settings.scalePct);
      if (scaleNumber) scaleNumber.value = String(settings.scalePct);
      if (sheetCount) sheetCount.value = String(settings.sheetCount);
      if (orientation) orientation.value = settings.orientation;
      if (punchGuide) punchGuide.value = settings.punchGuide;
      if (includeAnswers) includeAnswers.checked = settings.includeAnswers;
      if (autoFit) autoFit.checked = settings.autoFitEnabled;
      saveSettings(settings);
      applySettings(settings);
      return { ...settings };
    };
    ensureControls(settings);
    bindRangeNumber("printProblemScale", "scalePct", settings);

    const autoFit = document.querySelector("#printAutoFit");
    if (autoFitControlVisible && autoFit) {
      autoFit.addEventListener("change", () => {
        settings.autoFitEnabled = autoFit.checked;
        saveSettings(settings);
        applySettings(settings);
      });
    }

    const orientation = document.querySelector("#printOrientation");
    if (orientation) {
      orientation.addEventListener("change", () => {
        settings.orientation = orientation.value === "landscape" ? "landscape" : "portrait";
        saveSettings(settings);
        applySettings(settings);
      });
    }

    const punchGuide = document.querySelector("#printPunchGuide");
    if (punchGuide) {
      punchGuide.addEventListener("change", () => {
        settings.punchGuide = ["left", "top"].includes(punchGuide.value) ? punchGuide.value : "none";
        saveSettings(settings);
        applySettings(settings, { autoFit: false });
      });
    }

    const sheetCount = document.querySelector("#printSheetCount");
    if (sheetCount) {
      const updateSheetCount = () => {
        settings.sheetCount = clampNumber(sheetCount.value, 1, 30, defaults.sheetCount);
        sheetCount.value = String(settings.sheetCount);
        saveSettings(settings);
        applySettings(settings);
      };
      sheetCount.addEventListener("input", updateSheetCount);
      sheetCount.addEventListener("change", updateSheetCount);
    }

    const includeAnswers = document.querySelector("#includeAnswers");
    if (includeAnswers) {
      includeAnswers.disabled = false;
      includeAnswers.checked = settings.includeAnswers;
      includeAnswers.addEventListener("change", () => {
        settings.includeAnswers = includeAnswers.checked;
        saveSettings(settings);
        applySettings(settings);
      });
    }

    applySettings(settings);
    const pages = document.querySelector("#pages");
    if (pages) {
      skipNextObserver = false;
      new MutationObserver(() => {
        if (skipNextObserver) {
          skipNextObserver = false;
          return;
        }
        if (observerFrame) return;
        observerFrame = window.requestAnimationFrame(() => {
          observerFrame = 0;
          applySettings(settings);
        });
      }).observe(pages, { childList: true, subtree: true });
    }

    if (!window.__printAdjustmentsPatched) {
      window.__printAdjustmentsPatched = true;
      const nativePrint = window.print.bind(window);
      window.print = () => {
        if (printActive) return;
        printActive = true;
        prepareForPrint(settings);
        try {
          nativePrint();
        } finally {
          window.setTimeout(() => {
            printActive = false;
          }, 1000);
        }
      };
      window.addEventListener("beforeprint", () => prepareForPrint(settings));
      window.addEventListener("afterprint", () => {
        printActive = false;
        schedulePreviewZoom();
      });
      window.addEventListener("resize", schedulePreviewZoom);
      window.addEventListener("keydown", (event) => {
        const key = event.key?.toLowerCase();
        if ((event.ctrlKey || event.metaKey) && key === "p" && !event.altKey) {
          prepareForPrint(settings);
        }
      }, true);
    }

    const printButton = document.querySelector("#printBtn");
    if (printButton && !printButton.dataset.printAdjustManaged) {
      const managedPrintButton = printButton.cloneNode(true);
      managedPrintButton.dataset.printAdjustManaged = "true";
      printButton.replaceWith(managedPrintButton);
      managedPrintButton.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopImmediatePropagation();
        window.print();
      }, true);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", setup);
  } else {
    setup();
  }
})();
