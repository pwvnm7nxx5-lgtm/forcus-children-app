window.__printAdjustmentsOptions = {
  ...(window.__printAdjustmentsOptions || {}),
  forceAutoFit: true,
  showAutoFitControl: false,
  paperAreaAutoFit: true,
};

const els = {
  studentName: document.querySelector("#studentName"),
  worksheetDate: document.querySelector("#worksheetDate"),
  worksheetTitle: document.querySelector("#worksheetTitle"),
  grade: document.querySelector("#grade"),
  operation: document.querySelector("#operation"),
  omitMultiplierOne: document.querySelector("#omitMultiplierOne"),
  difficultyField: document.querySelector("#difficultyField"),
  difficulty: document.querySelector("#difficulty"),
  digitsField: document.querySelector("#digitsField"),
  digits: document.querySelector("#digits"),
  resultRangeField: document.querySelector("#resultRangeField"),
  resultRange: document.querySelector("#resultRange"),
  carryMode: document.querySelector("#carryMode"),
  layoutMode: document.querySelector("#layoutMode"),
  problemCount: document.querySelector("#problemCount"),
  columns: document.querySelector("#columns"),
  showCarryBoxes: document.querySelector("#showCarryBoxes"),
  showWorkspaceDecimalPoint: document.querySelector("#showWorkspaceDecimalPoint"),
  showAnswerDecimalPoint: document.querySelector("#showAnswerDecimalPoint"),
  showWorkspaceOperator: document.querySelector("#showWorkspaceOperator"),
  includeAnswers: document.querySelector("#includeAnswers"),
  printBtn: document.querySelector("#printBtn"),
  regenerateBtn: document.querySelector("#regenerateBtn"),
  copyLinkBtn: document.querySelector("#copyLinkBtn"),
  pageCount: document.querySelector("#pageCount"),
  pages: document.querySelector("#pages"),
  pageTemplate: document.querySelector("#pageTemplate"),
  status: document.querySelector("#status"),
};

const stateStorageKey = "calculation-problem-set-state-v3";
const problemCountMin = 1;
const horizontalProblemCountMax = 60;
const verticalProblemCountMax = 30;
const calculationWorkspaceRowsPerColumn = 4;
const longDivisionProblemCountMax = 9;
const multiplicationProblemCountMax = 12;
const columnsMin = 1;
const columnsMax = 6;
let statusTimer;
let problems = [];
let sheetProblemSets = [];
let sheetSetSignature = "";
let generationMessage = "";
const standardDigitsByContext = new Map();

const operationOptions = {
  1: [
    ["add", "たし算"],
    ["sub", "ひき算"],
    ["mix", "たし算・ひき算ミックス"],
  ],
  2: [
    ["add", "たし算"],
    ["sub", "ひき算"],
    ["mix", "たし算・ひき算ミックス"],
    ["multiply", "かけ算（九九）"],
  ],
  3: [
    ["add", "たし算"],
    ["sub", "ひき算"],
    ["mix", "たし算・ひき算ミックス"],
    ["multiply", "かけ算"],
    ["divide", "わり算（あまりなし）"],
    ["divideRemainder", "わり算（あまりあり）"],
    ["decimalAdd", "小数のたし算"],
    ["decimalSub", "小数のひき算"],
    ["decimalMix", "小数のたし算・ひき算ミックス"],
  ],
  4: [
    ["add", "たし算"],
    ["sub", "ひき算"],
    ["mix", "たし算・ひき算ミックス"],
    ["multiply", "かけ算"],
    ["divide", "わり算（あまりなし）"],
    ["divideRemainder", "わり算（あまりあり）"],
    ["decimalAdd", "小数のたし算"],
    ["decimalSub", "小数のひき算"],
    ["decimalAddSubMix", "小数のたし算・ひき算ミックス"],
    ["decimalMultiplyInteger", "小数 × 整数"],
    ["decimalDivideInteger", "小数 ÷ 整数"],
    ["integerDivideDecimal", "整数 ÷ 小数"],
  ],
  5: [
    ["decimalMultiply", "小数のかけ算"],
    ["decimalDivide", "小数のわり算"],
  ],
  6: [
    ["fractionMultiply", "分数のかけ算"],
    ["fractionDivide", "分数のわり算"],
    ["fractionMix", "分数計算ミックス"],
  ],
};

function clampChoice(value, allowed, fallback) {
  return allowed.includes(String(value)) ? String(value) : fallback;
}

function clampNumber(value, min, max, fallback) {
  const parsed = Number.parseInt(value, 10);
  if (Number.isNaN(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}

function getGrade() {
  return clampChoice(els.grade.value, ["1", "2", "3", "4", "5"], "2");
}

function allowedOperations(grade = getGrade()) {
  return operationOptions[grade].map(([value]) => value);
}

function getOperation() {
  const options = allowedOperations();
  return clampChoice(els.operation.value, options, options[0]);
}

function supportsTableDivisionDifficulty() {
  return ["3", "4"].includes(getGrade()) && ["divide", "divideRemainder"].includes(getOperation());
}

function getDifficulty() {
  return supportsTableDivisionDifficulty()
    ? clampChoice(els.difficulty.value, ["standard", "multiplication-table"], "standard")
    : "standard";
}

function isRemainderDivisionOperation(operation = getOperation()) {
  return operation === "divideRemainder";
}

function isRemainderDivisionProblem(problem, settings = null) {
  return problem?.op === "÷" && (problem?.divisionType === "remainder" || settings?.operation === "divideRemainder");
}

function digitOptions(grade = getGrade(), operation = getOperation()) {
  if (operation.startsWith("decimal") || operation === "integerDivideDecimal") {
    return [["decimal", grade === "3" ? "小数第1位まで" : "小数第1位・第2位まで"]];
  }
  if (grade === "6") return [["proper-fractions", "真分数どうし"]];
  if (operation === "multiply") {
    if (grade === "2") return [["one-one", "1桁 × 1桁"]];
    if (grade === "3") return [["one-one", "1桁 × 1桁"], ["two-one", "2桁 × 1桁"]];
    return [["three-two", "3桁 × 2桁"], ["four-two", "4桁 × 2桁"], ["three-three", "3桁 × 3桁"]];
  }
  if (["divide", "divideRemainder"].includes(operation)) {
    if (getDifficulty() === "multiplication-table") {
      return [["multiplication-table", "九九の範囲（1〜9 × 1〜9）"]];
    }
    if (grade === "3") return [["two-one", "2桁 ÷ 1桁"], ["three-one", "3桁 ÷ 1桁"]];
    return [["three-one", "3桁 ÷ 1桁"]];
  }
  if (grade === "1") {
    return [
      ["one-one", "1桁と1桁"],
      ["two-one", "2桁と1桁"],
    ];
  }
  if (grade === "3") {
    return [["three-two", "3桁と2桁"], ["three-three", "3桁と3桁"], ["four-three", "4桁と3桁"]];
  }
  if (grade === "4") {
    return [["four-three", "4桁と3桁"], ["four-four", "4桁と4桁"], ["five-four", "5桁と4桁"]];
  }
  return [
    ["two-one", "2桁と1桁"],
    ["two-two", "2桁と2桁"],
  ];
}

function getDigits() {
  const options = digitOptions().map(([value]) => value);
  return clampChoice(els.digits.value, options, options[0]);
}

function supportsResultRange() {
  return getGrade() === "1" && getDigits() === "one-one";
}

function getResultRange() {
  return supportsResultRange()
    ? clampChoice(els.resultRange.value, ["any", "ten"], "any")
    : "any";
}

function supportsSimpleVerticalLayout() {
  return (Number(getGrade()) <= 4 && ["add", "sub", "mix"].includes(getOperation()))
    || (["3", "4"].includes(getGrade()) && ["decimalAdd", "decimalSub", "decimalMix", "decimalAddSubMix"].includes(getOperation()));
}

function supportsMultiplicationVerticalLayout() {
  return (Number(getGrade()) >= 2 && Number(getGrade()) <= 4 && getOperation() === "multiply")
    || (getGrade() === "4" && getOperation() === "decimalMultiplyInteger")
    || (getGrade() === "5" && getOperation() === "decimalMultiply");
}

function supportsLongDivisionLayout() {
  return (Number(getGrade()) >= 3 && Number(getGrade()) <= 4 && ["divide", "divideRemainder"].includes(getOperation()))
    || (getGrade() === "4" && ["decimalDivideInteger", "integerDivideDecimal"].includes(getOperation()))
    || (getGrade() === "5" && getOperation() === "decimalDivide");
}

function supportsCalculationWorkspace() {
  return supportsSimpleVerticalLayout() || supportsMultiplicationVerticalLayout() || supportsLongDivisionLayout();
}

function getActiveLayout() {
  const supported = supportsSimpleVerticalLayout() || supportsMultiplicationVerticalLayout() || supportsLongDivisionLayout();
  const allowed = ["horizontal"];
  if (supportsCalculationWorkspace()) allowed.push("horizontal-workspace");
  if (supported) allowed.push("vertical");
  return clampChoice(els.layoutMode.value, allowed, "horizontal");
}

function isLongDivisionLayout() {
  return getActiveLayout() === "vertical" && supportsLongDivisionLayout();
}

function isMultiplicationVerticalLayout() {
  return getActiveLayout() === "vertical" && supportsMultiplicationVerticalLayout();
}

function getProblemCountMax(layout = getActiveLayout()) {
  if (layout === "horizontal-workspace") return getWorkspaceProblemCountMax();
  if (layout === "vertical" && supportsLongDivisionLayout()) return longDivisionProblemCountMax;
  if (layout === "vertical" && supportsMultiplicationVerticalLayout()) return multiplicationProblemCountMax;
  return layout === "vertical" ? verticalProblemCountMax : horizontalProblemCountMax;
}

function getWorkspaceProblemCountMax() {
  if (supportsLongDivisionLayout()) return longDivisionProblemCountMax;
  if (supportsMultiplicationVerticalLayout()) return multiplicationProblemCountMax;
  const columns = clampNumber(els.columns.value, columnsMin, 3, 3);
  return columns * calculationWorkspaceRowsPerColumn;
}

function getProblemCount() {
  const count = clampNumber(els.problemCount.value, problemCountMin, getProblemCountMax(), 30);
  els.problemCount.value = String(count);
  return count;
}

function getColumnsMax() {
  if (getActiveLayout() === "horizontal-workspace") return 3;
  if (isLongDivisionLayout()) return 3;
  if (isMultiplicationVerticalLayout()) return 3;
  return Number(getGrade()) >= 5 ? 2 : columnsMax;
}

function getColumns() {
  const columns = clampNumber(els.columns.value, columnsMin, getColumnsMax(), 3);
  els.columns.value = String(columns);
  return columns;
}

function getSettings() {
  const difficulty = getDifficulty();
  const digits = getDigits();
  const standardDigits = standardDigitsByContext.get(`${getGrade()}:${getOperation()}`);
  return {
    name: els.studentName.value,
    date: els.worksheetDate.value,
    title: els.worksheetTitle.value || "計算問題集",
    grade: getGrade(),
    operation: getOperation(),
    omitMultiplierOne: els.omitMultiplierOne.checked,
    difficulty,
    digits,
    ...(difficulty === "multiplication-table" && standardDigits ? { standardDigits } : {}),
    resultRange: getResultRange(),
    carryMode: clampChoice(els.carryMode.value, ["any", "with", "without"], "any"),
    layout: getActiveLayout(),
    count: getProblemCount(),
    columns: getColumns(),
    showCarryBoxes: els.showCarryBoxes.checked,
    showWorkspaceDecimalPoint: els.showWorkspaceDecimalPoint.checked,
    showAnswerDecimalPoint: els.showAnswerDecimalPoint.checked,
    showWorkspaceOperator: els.showWorkspaceOperator.checked,
  };
}

function replaceOptions(select, options, selectedValue) {
  select.replaceChildren(...options.map(([value, label]) => {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = label;
    return option;
  }));
  select.value = options.some(([value]) => value === selectedValue) ? selectedValue : options[0][0];
}

function syncSettingsControls() {
  const currentOperation = els.operation.value;
  replaceOptions(els.operation, operationOptions[getGrade()], currentOperation);
  document.querySelector("#omitMultiplierOneField").hidden = ![
    "multiply", "decimalMultiplyInteger", "decimalMultiply",
  ].includes(getOperation());

  const difficultySupported = supportsTableDivisionDifficulty();
  els.difficultyField.hidden = !difficultySupported;
  if (!difficultySupported) els.difficulty.value = "standard";
  const difficulty = getDifficulty();
  const currentDigits = els.digits.value;
  const digitsContext = `${getGrade()}:${getOperation()}`;
  if (difficulty !== "multiplication-table" && currentDigits && currentDigits !== "multiplication-table") {
    standardDigitsByContext.set(digitsContext, currentDigits);
  } else if (difficulty === "multiplication-table"
    && !standardDigitsByContext.has(digitsContext)
    && currentDigits
    && currentDigits !== "multiplication-table") {
    standardDigitsByContext.set(digitsContext, currentDigits);
  }
  const preferredDigits = difficulty === "multiplication-table"
    ? "multiplication-table"
    : (standardDigitsByContext.get(digitsContext) || currentDigits);
  replaceOptions(els.digits, digitOptions(), preferredDigits);
  if (difficulty !== "multiplication-table" && els.digits.value !== "multiplication-table") {
    standardDigitsByContext.set(digitsContext, els.digits.value);
  }
  els.digitsField.hidden = difficulty === "multiplication-table";

  const simpleVertical = supportsSimpleVerticalLayout();
  const multiplicationVertical = supportsMultiplicationVerticalLayout();
  const workspaceSupported = supportsCalculationWorkspace();
  const layoutSupported = simpleVertical || multiplicationVertical || supportsLongDivisionLayout() || workspaceSupported;
  const decimalOperation = getOperation().startsWith("decimal") || getOperation() === "integerDivideDecimal";
  const resultRangeAvailable = supportsResultRange();
  els.resultRangeField.hidden = !resultRangeAvailable;
  if (!resultRangeAvailable) els.resultRange.value = "any";
  const carryModeSupported = (Number(getGrade()) <= 4 && ["add", "sub", "mix", "decimalAdd", "decimalSub", "decimalMix", "decimalAddSubMix"].includes(getOperation())) && !(
    getGrade() === "1" && getDigits() === "one-one" && getOperation() !== "add"
  );
  const carryOption = els.carryMode.querySelector('option[value="with"]');
  carryOption.disabled = !carryModeSupported;
  carryOption.hidden = !carryModeSupported;
  els.carryMode.disabled = !carryModeSupported;
  if (!carryModeSupported && els.carryMode.value === "with") els.carryMode.value = "any";
  if (!carryModeSupported) els.carryMode.value = "any";

  const workspaceOption = els.layoutMode.querySelector('option[value="horizontal-workspace"]');
  workspaceOption.disabled = !workspaceSupported;
  workspaceOption.hidden = !workspaceSupported;
  els.layoutMode.disabled = !layoutSupported;
  if (!layoutSupported || (!workspaceSupported && els.layoutMode.value === "horizontal-workspace")) els.layoutMode.value = "horizontal";
  els.showCarryBoxes.disabled = !(simpleVertical || multiplicationVertical) || getActiveLayout() !== "vertical";
  const workspaceDecimalControls = decimalOperation && getActiveLayout() === "horizontal-workspace";
  const answerDecimalControls = decimalOperation && ["vertical", "horizontal-workspace"].includes(getActiveLayout());
  els.showWorkspaceDecimalPoint.closest("label").hidden = !workspaceDecimalControls;
  els.showAnswerDecimalPoint.closest("label").hidden = !answerDecimalControls;
  els.showWorkspaceOperator.closest("label").hidden = getActiveLayout() !== "horizontal-workspace";

  const max = getProblemCountMax();
  els.columns.max = String(getColumnsMax());
  getColumns();
  els.problemCount.max = String(max);
  getProblemCount();
}

function applySettings(settings) {
  if (!settings || typeof settings !== "object") return;
  els.studentName.value = settings.name || "";
  els.worksheetDate.value = settings.date || "";
  els.worksheetTitle.value = settings.title || "計算問題集";
  els.grade.value = clampChoice(settings.grade, ["1", "2", "3", "4", "5"], "2");
  syncSettingsControls();
  els.operation.value = clampChoice(settings.operation, allowedOperations(), allowedOperations()[0]);
  syncSettingsControls();
  const digitsContext = `${getGrade()}:${getOperation()}`;
  standardDigitsByContext.delete(digitsContext);
  const savedStandardDigits = settings.standardDigits
    ?? (String(settings.digits) === "multiplication-table" ? "" : settings.digits);
  if (savedStandardDigits && String(savedStandardDigits) !== "multiplication-table") {
    standardDigitsByContext.set(digitsContext, String(savedStandardDigits));
  }
  els.difficulty.value = clampChoice(settings.difficulty, ["standard", "multiplication-table"], "standard");
  syncSettingsControls();
  if (getDifficulty() === "multiplication-table") {
    els.digits.value = "multiplication-table";
  } else {
    els.digits.value = clampChoice(settings.digits, digitOptions().map(([value]) => value), digitOptions()[0][0]);
  }
  els.resultRange.value = clampChoice(settings.resultRange, ["any", "ten"], "any");
  els.carryMode.value = clampChoice(settings.carryMode, ["any", "with", "without"], "any");
  els.omitMultiplierOne.checked = settings.omitMultiplierOne === true;
  els.layoutMode.value = clampChoice(settings.layout, ["horizontal", "horizontal-workspace", "vertical"], "horizontal");
  els.problemCount.value = String(clampNumber(settings.count, problemCountMin, getProblemCountMax(), 30));
  els.columns.value = String(clampNumber(settings.columns, columnsMin, getColumnsMax(), 3));
  els.showCarryBoxes.checked = settings.showCarryBoxes === true;
  const workspaceDecimalPoint = settings.showWorkspaceDecimalPoint ?? settings.showProblemDecimalPoint;
  els.showWorkspaceDecimalPoint.checked = workspaceDecimalPoint !== false;
  els.showAnswerDecimalPoint.checked = settings.showAnswerDecimalPoint !== false;
  els.showWorkspaceOperator.checked = settings.showWorkspaceOperator !== false;
  syncSettingsControls();
}

function setStatus(message) {
  window.clearTimeout(statusTimer);
  els.status.textContent = message;
  statusTimer = window.setTimeout(() => {
    els.status.textContent = "";
  }, 2800);
}

function numberBounds(settings, position) {
  const easy = settings.difficulty === "easy";
  if (settings.grade === "1") {
    if (settings.digits === "one-one") return { min: 1, max: easy ? 5 : 9 };
    return position === "a" ? { min: 10, max: easy ? 15 : 19 } : { min: 1, max: easy ? 5 : 9 };
  }
  if (settings.grade === "2" && settings.digits === "two-one") {
    return position === "a" ? { min: 10, max: easy ? 49 : 99 } : { min: 1, max: easy ? 5 : 9 };
  }
  if (settings.grade === "2") return { min: 10, max: easy ? 49 : 99 };

  const digitWord = settings.digits.split("-")[position === "a" ? 0 : 1];
  const digitCount = { one: 1, two: 2, three: 3, four: 4, five: 5 }[digitWord] || 1;
  const min = digitCount === 1 ? 1 : 10 ** (digitCount - 1);
  const max = 10 ** digitCount - 1;
  return { min, max: easy ? Math.floor(max / 2) : max };
}

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function hasCarry(a, b) {
  while (a > 0 || b > 0) {
    if ((a % 10) + (b % 10) >= 10) return true;
    a = Math.floor(a / 10);
    b = Math.floor(b / 10);
  }
  return false;
}

function hasBorrow(a, b) {
  while (a > 0 || b > 0) {
    if (a % 10 < b % 10) return true;
    a = Math.floor(a / 10);
    b = Math.floor(b / 10);
  }
  return false;
}

function matchesCarryMode(problem, settings) {
  if (settings.carryMode === "any") return true;
  const a = problem.carryA ?? problem.a;
  const b = problem.carryB ?? problem.b;
  const carries = problem.op === "+"
    ? hasCarry(a, b)
    : hasBorrow(a, b);
  return settings.carryMode === "with" ? carries : !carries;
}

function matchesResultRange(problem, settings) {
  return settings.resultRange !== "ten" || Number(problem.answer) <= 10;
}

function buildRandomPool(settings, makeProblem) {
  const target = Math.max(240, settings.count * 8);
  const candidates = [];
  const keys = new Set();
  for (let attempt = 0; attempt < target * 80 && candidates.length < target; attempt += 1) {
    const problem = makeProblem();
    if (!problem) continue;
    const key = problemKey(problem);
    if (keys.has(key)) continue;
    keys.add(key);
    candidates.push(problem);
  }
  return candidates;
}

function makeAddCandidates(settings) {
  const aBounds = numberBounds(settings, "a");
  const bBounds = numberBounds(settings, "b");
  return buildRandomPool(settings, () => {
    const a = randomInt(aBounds.min, aBounds.max);
    const b = randomInt(bBounds.min, bBounds.max);
    const problem = { a, b, op: "+", answer: a + b };
    if (settings.grade === "1" && problem.answer > 20) return null;
    return matchesCarryMode(problem, settings) && matchesResultRange(problem, settings) ? problem : null;
  });
}

function makeSubCandidates(settings) {
  const aBounds = numberBounds(settings, "a");
  const bBounds = numberBounds(settings, "b");
  return buildRandomPool(settings, () => {
    const a = randomInt(aBounds.min, aBounds.max);
    const b = randomInt(bBounds.min, Math.min(bBounds.max, a));
    const problem = { a, b, op: "-", answer: a - b };
    return matchesCarryMode(problem, settings) && matchesResultRange(problem, settings) ? problem : null;
  });
}

function makeMultiplyCandidates(settings) {
  if (settings.digits === "one-one") {
    const max = settings.difficulty === "easy" ? 5 : 9;
    return buildRandomPool(settings, () => {
      const a = randomInt(1, max);
      const b = randomInt(settings.omitMultiplierOne ? 2 : 1, max);
      const problem = { a, b, op: "×", answer: a * b };
      return matchesResultRange(problem, settings) ? problem : null;
    });
  }
  const aBounds = numberBounds(settings, "a");
  const bBounds = numberBounds(settings, "b");
  return buildRandomPool(settings, () => {
    const a = randomInt(aBounds.min, aBounds.max);
    const b = randomInt(bBounds.min, bBounds.max);
    if (settings.omitMultiplierOne && b === 1) return null;
    const problem = { a, b, op: "×", answer: a * b };
    return matchesResultRange(problem, settings) ? problem : null;
  });
}

function makeDivideCandidates(settings) {
  const dividendBounds = numberBounds(settings, "a");
  const maxDivisor = settings.difficulty === "easy" ? 5 : 9;
  return buildRandomPool(settings, () => {
    const divisor = randomInt(2, maxDivisor);
    const maxQuotient = Math.floor(dividendBounds.max / divisor);
    if (maxQuotient < 2) return null;
    const quotient = randomInt(2, maxQuotient);
    const dividend = divisor * quotient;
    if (dividend < dividendBounds.min) return null;
    const problem = { a: dividend, b: divisor, op: "÷", answer: quotient, quotient };
    if (!matchesResultRange(problem, settings)) return null;
    if (["vertical", "horizontal-workspace"].includes(settings.layout)) {
      problem.longDivision = {
        divisor,
        dividend,
        quotient,
        divisorDigits: String(divisor).length,
        dividendDecimalAfterIndex: -1,
        quotientDecimalAfterIndex: -1,
      };
    }
    return problem;
  });
}

function makeMultiplicationTableDivideCandidates(settings) {
  const candidates = [];
  for (let divisor = 1; divisor <= 9; divisor += 1) {
    for (let quotient = 1; quotient <= 9; quotient += 1) {
      const dividend = divisor * quotient;
      const problem = {
        a: dividend,
        b: divisor,
        op: "÷",
        answer: quotient,
        quotient,
        divisionType: "exact",
      };
      if (["vertical", "horizontal-workspace"].includes(settings.layout)) {
        problem.longDivision = {
          divisor,
          dividend,
          quotient,
          divisorDigits: String(divisor).length,
          dividendDecimalAfterIndex: -1,
          quotientDecimalAfterIndex: -1,
        };
      }
      candidates.push(problem);
    }
  }
  return shuffle(candidates);
}

function makeMultiplicationTableDivideRemainderCandidates(settings) {
  const candidates = [];
  for (let divisor = 2; divisor <= 9; divisor += 1) {
    for (let quotient = 1; quotient <= 9; quotient += 1) {
      for (let remainder = 1; remainder < divisor; remainder += 1) {
        const dividend = divisor * quotient + remainder;
        const problem = {
          a: dividend,
          b: divisor,
          op: "÷",
          answer: quotient,
          quotient,
          remainder,
          divisionType: "remainder",
        };
        if (["vertical", "horizontal-workspace"].includes(settings.layout)) {
          problem.longDivision = {
            divisor,
            dividend,
            quotient,
            remainder,
            divisorDigits: String(divisor).length,
            dividendDecimalAfterIndex: -1,
            quotientDecimalAfterIndex: -1,
          };
        }
        candidates.push(problem);
      }
    }
  }
  return shuffle(candidates);
}

function makeDivideRemainderCandidates(settings) {
  const dividendBounds = numberBounds(settings, "a");
  const divisorBounds = numberBounds(settings, "b");
  const divisorMin = Math.max(2, divisorBounds.min);
  const divisorMax = divisorBounds.max;
  return buildRandomPool(settings, () => {
    if (divisorMin > divisorMax) return null;
    const divisor = randomInt(divisorMin, divisorMax);
    const dividendMin = Math.max(dividendBounds.min, divisor);
    if (dividendMin > dividendBounds.max) return null;
    const dividend = randomInt(dividendMin, dividendBounds.max);
    const quotient = Math.floor(dividend / divisor);
    const remainder = dividend % divisor;
    if (quotient < 1 || remainder <= 0 || remainder >= divisor) return null;
    const problem = {
      a: dividend,
      b: divisor,
      op: "÷",
      answer: quotient,
      quotient,
      remainder,
      divisionType: "remainder",
    };
    if (!matchesResultRange(problem, settings)) return null;
    if (["vertical", "horizontal-workspace"].includes(settings.layout)) {
      problem.longDivision = {
        divisor,
        dividend,
        quotient,
        remainder,
        divisorDigits: String(divisor).length,
        dividendDecimalAfterIndex: -1,
        quotientDecimalAfterIndex: -1,
      };
    }
    return problem;
  });
}

function formatDecimal(value, places, trim = false) {
  const text = (value / (10 ** places)).toFixed(places);
  return trim ? text.replace(/\.0+$/, "").replace(/(\.\d*?)0+$/, "$1") : text;
}

function decimalAfterIndex(value) {
  const text = String(value);
  return text.includes(".") ? text.indexOf(".") - 1 : -1;
}

function decimalRawBoundsFromIntegerBounds(bounds, places) {
  const scale = 10 ** places;
  return {
    min: bounds.min * scale + (places > 0 ? 1 : 0),
    max: bounds.max * scale + scale - 1,
  };
}

function appendDivisionTraceZeros(value, count) {
  if (count <= 0) return String(value);
  const text = String(value);
  return text.includes(".") ? `${text}${"0".repeat(count)}` : `${text}.${"0".repeat(count)}`;
}

function makeExactGradeDecimalDivisionProblem(settings, { aBounds, bBounds, aPlaces, bPlaces }) {
  const aRawBounds = decimalRawBoundsFromIntegerBounds(aBounds, aPlaces);
  const bRawBounds = decimalRawBoundsFromIntegerBounds(bBounds, bPlaces);
  const bMin = Math.max(bRawBounds.min, bPlaces === 0 ? 2 : 1);
  const bMax = bRawBounds.max;
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const divisor = randomInt(bMin, bMax);
    for (const qPlaces of shuffle([0, 1, 2, 3])) {
      const traceScale = bPlaces + qPlaces - aPlaces;
      if (traceScale < 0) continue;
      const scale = 10 ** traceScale;
      const minQ = Math.max(1, Math.ceil((aRawBounds.min * scale) / divisor));
      const maxQ = Math.min(99 * (10 ** qPlaces) + (10 ** qPlaces) - 1, Math.floor((aRawBounds.max * scale) / divisor));
      if (minQ > maxQ) continue;
      for (let pick = 0; pick < 16; pick += 1) {
        let quotientRaw = randomInt(minQ, maxQ);
        if (qPlaces > 0 && quotientRaw % 10 === 0) quotientRaw += quotientRaw < maxQ ? 1 : -1;
        if (quotientRaw < minQ || quotientRaw > maxQ || (qPlaces > 0 && quotientRaw % 10 === 0)) continue;
        const product = divisor * quotientRaw;
        if (product % scale !== 0) continue;
        const dividend = product / scale;
        if (dividend < aRawBounds.min || dividend > aRawBounds.max) continue;
        const displayDividend = formatDecimal(dividend, aPlaces);
        const displayDivisor = formatDecimal(divisor, bPlaces);
        const answer = formatDecimal(quotientRaw, qPlaces);
        const dividendRaw = String(dividend).padStart(aPlaces + 1, "0");
        const traceDividendRaw = `${dividendRaw}${"0".repeat(traceScale)}`;
        const quotientRawText = String(quotientRaw).padStart(qPlaces + 1, "0");
        const problem = { a: displayDividend, b: displayDivisor, op: "÷", answer };
        if (["vertical", "horizontal-workspace"].includes(settings.layout)) {
          problem.longDivision = {
            divisor,
            dividend: Number(traceDividendRaw),
            dividendRaw: traceDividendRaw,
            quotient: quotientRaw,
            quotientRaw: quotientRawText,
            divisorDigits: String(divisor).length,
            divisorDecimalAfterIndex: decimalAfterIndex(displayDivisor),
            displayDivisor,
            displayDividend,
            answerDisplayDividend: appendDivisionTraceZeros(displayDividend, traceScale),
            dividendDecimalAfterIndex: decimalAfterIndex(displayDividend),
            quotientDecimalAfterIndex: qPlaces > 0 ? quotientRawText.length - qPlaces - 1 : -1,
          };
        }
        return problem;
      }
    }
  }
  return null;
}

function makeDecimalCandidates(settings) {
  const easy = settings.difficulty === "easy";
  return buildRandomPool(settings, () => {
    const type = decimalOperationType(settings.operation);
    const places = settings.grade === "3" ? 1 : randomInt(1, 2);
    const max = easy ? (places === 1 ? 499 : 999) : (places === 1 ? 999 : 9999);

    if (type === "decimalAdd" || type === "decimalSub") {
      let a = randomInt(10, max);
      let b = randomInt(10, max);
      if (type === "decimalSub" && b > a) [a, b] = [b, a];
      const problem = {
        a: formatDecimal(a, 1),
        b: formatDecimal(b, 1),
        op: type === "decimalAdd" ? "+" : "-",
        answer: formatDecimal(type === "decimalAdd" ? a + b : a - b, places),
        carryA: a,
        carryB: b,
      };
      problem.a = formatDecimal(a, places);
      problem.b = formatDecimal(b, places);
      return matchesCarryMode(problem, settings) ? problem : null;
    }

    if (type === "decimalMultiplyInteger") {
      const a = randomInt(10, max);
      const b = randomInt(settings.omitMultiplierOne ? 2 : 1, easy ? 5 : 9);
      return {
        a: formatDecimal(a, places),
        b: String(b),
        op: "×",
        answer: formatDecimal(a * b, places),
      };
    }

    if (type === "decimalMultiply") {
      const a = randomInt(10, max);
      const bPlaces = settings.layout !== "horizontal" ? 1 : randomInt(1, 2);
      const bMax = bPlaces === 1 ? (easy ? 49 : 99) : (easy ? 499 : 999);
      const b = randomInt(2, bMax);
      if (settings.omitMultiplierOne && b === 10 ** bPlaces) return null;
      return {
        a: formatDecimal(a, places),
        b: formatDecimal(b, bPlaces),
        op: "×",
        answer: formatDecimal(a * b, places + bPlaces),
      };
    }

    if (type === "decimalDivideInteger") {
      return makeExactGradeDecimalDivisionProblem(settings, {
        aBounds: { min: 10, max: 99 },
        bBounds: { min: 2, max: 9 },
        aPlaces: places,
        bPlaces: 0,
      });
    }

    if (type === "integerDivideDecimal") {
      return makeExactGradeDecimalDivisionProblem(settings, {
        aBounds: { min: 10, max: 99 },
        bBounds: { min: 1, max: 9 },
        aPlaces: 0,
        bPlaces: 1,
      });
    }

    return makeExactGradeDecimalDivisionProblem(settings, {
      aBounds: { min: 1, max: 99 },
      bBounds: { min: 1, max: 9 },
      aPlaces: randomInt(1, 3),
      bPlaces: randomInt(1, 2),
    });
  });
}

function decimalOperationType(operation) {
  if (operation === "decimalMix") {
    return Math.random() < 0.5 ? "decimalAdd" : "decimalSub";
  }
  if (operation === "decimalAddSubMix") return Math.random() < 0.5 ? "decimalAdd" : "decimalSub";
  return operation;
}

function greatestCommonDivisor(a, b) {
  while (b !== 0) [a, b] = [b, a % b];
  return a;
}

function simplifyFraction(numerator, denominator) {
  const divisor = greatestCommonDivisor(Math.abs(numerator), Math.abs(denominator));
  return { numerator: numerator / divisor, denominator: denominator / divisor };
}

function fractionText({ numerator, denominator }) {
  return `${numerator}/${denominator}`;
}

function randomProperFraction(maxDenominator) {
  const denominator = randomInt(2, maxDenominator);
  return { numerator: randomInt(1, denominator - 1), denominator };
}

function makeFractionCandidates(settings) {
  const maxDenominator = settings.difficulty === "easy" ? 6 : 12;
  return buildRandomPool(settings, () => {
    const type = settings.operation === "fractionMix"
      ? (Math.random() < 0.5 ? "fractionMultiply" : "fractionDivide")
      : settings.operation;
    const a = randomProperFraction(maxDenominator);
    const b = randomProperFraction(maxDenominator);
    const result = type === "fractionMultiply"
      ? simplifyFraction(a.numerator * b.numerator, a.denominator * b.denominator)
      : simplifyFraction(a.numerator * b.denominator, a.denominator * b.numerator);
    return {
      a: fractionText(a),
      b: fractionText(b),
      op: type === "fractionMultiply" ? "×" : "÷",
      answer: fractionText(result),
    };
  });
}

function makeCandidatePool(settings) {
  if (settings.operation.startsWith("decimal") || settings.operation === "integerDivideDecimal") return makeDecimalCandidates(settings);
  if (settings.operation.startsWith("fraction")) return makeFractionCandidates(settings);
  if (settings.operation === "multiply") return makeMultiplyCandidates(settings);
  if (settings.operation === "divideRemainder") {
    return settings.difficulty === "multiplication-table"
      ? makeMultiplicationTableDivideRemainderCandidates(settings)
      : makeDivideRemainderCandidates(settings);
  }
  if (settings.operation === "divide") {
    return settings.difficulty === "multiplication-table"
      ? makeMultiplicationTableDivideCandidates(settings)
      : makeDivideCandidates(settings);
  }
  if (settings.operation === "add") return makeAddCandidates(settings);
  if (settings.operation === "sub") return makeSubCandidates(settings);
  return [...makeAddCandidates(settings), ...makeSubCandidates(settings)];
}

function shuffle(items) {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const otherIndex = Math.floor(Math.random() * (index + 1));
    [copy[index], copy[otherIndex]] = [copy[otherIndex], copy[index]];
  }
  return copy;
}

function problemKey(problem) {
  return `${problem.a}${problem.op}${problem.b}`;
}

function sheetSignature(settings) {
  return JSON.stringify({
    grade: settings.grade,
    operation: settings.operation,
    omitMultiplierOne: settings.omitMultiplierOne,
    digits: settings.digits,
    resultRange: settings.resultRange,
    carryMode: settings.carryMode,
    layout: settings.layout,
    difficulty: settings.difficulty,
    count: settings.count,
  });
}

function selectProblems(settings, usedKeys = new Set()) {
  const pool = shuffle(makeCandidatePool(settings));
  const selected = [];
  const seen = new Set();

  pool.forEach((problem) => {
    if (selected.length >= settings.count) return;
    const key = problemKey(problem);
    if (!seen.has(key) && !usedKeys.has(key)) {
      selected.push(problem);
      seen.add(key);
      usedKeys.add(key);
    }
  });
  pool.forEach((problem) => {
    if (selected.length >= settings.count) return;
    const key = problemKey(problem);
    if (!seen.has(key)) {
      selected.push(problem);
      seen.add(key);
    }
  });
  while (selected.length < settings.count && pool.length) {
    selected.push(pool[selected.length % pool.length]);
  }
  return selected;
}

function normalizeDivisionProblem(problem, settings) {
  if (!problem || typeof problem !== "object") return problem;
  if (settings?.operation !== "divideRemainder" || problem.op !== "÷") return problem;
  const normalized = { ...problem };
  const quotientValue = normalized.quotient ?? normalized.longDivision?.quotient ?? normalized.answer;
  const remainderValue = normalized.remainder ?? normalized.longDivision?.remainder;
  const answerText = typeof normalized.answer === "string" ? normalized.answer.match(/^(\d+)\s*あまり\s*(\d+)$/) : null;
  const quotient = Number(answerText?.[1] ?? quotientValue);
  const remainder = Number(answerText?.[2] ?? remainderValue);
  if (!Number.isFinite(quotient) || !Number.isFinite(remainder)) return normalized;
  normalized.answer = quotient;
  normalized.quotient = quotient;
  normalized.remainder = remainder;
  normalized.divisionType = "remainder";
  if (normalized.longDivision && typeof normalized.longDivision === "object") {
    normalized.longDivision = {
      ...normalized.longDivision,
      quotient,
      remainder,
    };
  }
  return normalized;
}

function normalizeProblems(values, settings) {
  const normalized = Array.isArray(values)
    ? values.map((problem) => normalizeDivisionProblem(problem, settings)).filter(Boolean)
    : [];
  if (settings?.omitMultiplierOne && normalized.some((problem) => problem.op === "×" && Number(problem.b) === 1)) {
    return [];
  }
  if (settings?.difficulty === "multiplication-table" && ["divide", "divideRemainder"].includes(settings.operation)) {
    const valid = normalized.every((problem) => {
      const dividend = Number(problem?.a);
      const divisor = Number(problem?.b);
      const quotient = Number(problem?.quotient ?? problem?.longDivision?.quotient ?? problem?.answer);
      if (![dividend, divisor, quotient].every(Number.isInteger)) return false;
      if (settings.operation === "divideRemainder") {
        const remainder = Number(problem?.remainder ?? problem?.longDivision?.remainder);
        return Number.isInteger(remainder)
          && divisor >= 2 && divisor <= 9
          && quotient >= 1 && quotient <= 9
          && remainder >= 1 && remainder < divisor
          && dividend === divisor * quotient + remainder;
      }
      return divisor >= 1 && divisor <= 9
        && quotient >= 1 && quotient <= 9
        && dividend === divisor * quotient;
    });
    if (!valid) return [];
  }
  return normalized;
}

function noSolutionMessage(settings) {
  if (settings.operation === "divideRemainder") {
    return "この桁数では、商1以上・余りありのわり算を作れません。桁数を組み合わせ直してください。";
  }
  if (settings.operation === "divide" && settings.difficulty === "multiplication-table") {
    return "九九の範囲で作れる問題がありません。設定を確認してください。";
  }
  return "この条件で作れる問題がありません。桁数や設定を組み合わせ直してください。";
}

function generateProblems() {
  syncSettingsControls();
  const settings = getSettings();
  generationMessage = "";
  problems = selectProblems(settings);
  if (!problems.length) generationMessage = noSolutionMessage(settings);
  sheetProblemSets = [];
  sheetSetSignature = "";
  render();
  setStatus(generationMessage || "問題を作り直しました。");
}

function formulaValueText(value, showDecimal) {
  const text = String(value);
  return showDecimal ? text : text.replace(".", "");
}

function divisionAnswerParts(problem) {
  const quotientValue = problem?.quotient ?? problem?.longDivision?.quotient ?? problem?.answer;
  const remainderValue = problem?.remainder ?? problem?.longDivision?.remainder ?? 0;
  return {
    quotient: Number(quotientValue),
    remainder: Number(remainderValue),
  };
}

function divisionAnswerText(problem) {
  const { quotient, remainder } = divisionAnswerParts(problem);
  return `${quotient} あまり ${remainder}`;
}

function divisionAnswerDigitWidth(problem, part) {
  const { quotient, remainder } = divisionAnswerParts(problem);
  return String(part === "quotient" ? quotient : remainder).length;
}

function makeHorizontalFormula(problem, showAnswer, settings = null) {
  const formula = document.createElement("span");
  formula.className = "formula";
  const expression = document.createElement("span");
  expression.className = "formula-expression";
  expression.textContent = `${formulaValueText(problem.a, true)} ${problem.op} ${formulaValueText(problem.b, true)} =`;
  const answer = document.createElement("span");
  if (isRemainderDivisionProblem(problem, settings)) {
    answer.className = "division-answer";
    ["quotient", "remainder"].forEach((part, index) => {
      if (index > 0) {
        const label = document.createElement("span");
        label.className = "division-answer-label";
        label.textContent = " あまり ";
        answer.append(label);
      }
      const value = document.createElement("span");
      value.className = showAnswer ? "answer-value division-answer-part" : "blank division-answer-part";
      value.style.setProperty("--division-answer-digits", String(divisionAnswerDigitWidth(problem, part)));
      value.textContent = showAnswer
        ? String(divisionAnswerParts(problem)[part])
        : "□";
      answer.append(value);
    });
  } else {
    answer.className = showAnswer ? "answer-value" : "blank";
    answer.textContent = showAnswer ? formulaValueText(problem.answer, true) : "□";
  }
  formula.append(expression, answer);
  return formula;
}

function workspaceDigitCount(value) {
  return String(value).replaceAll(".", "").length;
}

function integerDigitCount(value) {
  return String(value).split(".")[0].replace(/^0+(?=\d)/, "").length || 1;
}

function fractionDigitCount(value) {
  return String(value).split(".")[1]?.length || 0;
}

function isDecimalAddSub(problem) {
  return ["+", "-"].includes(problem.op) && (String(problem.a).includes(".") || String(problem.b).includes("."));
}

function getSimpleProblemLayout(problem, totalColumns) {
  if (isDecimalAddSub(problem)) {
    const integerWidth = Math.max(integerDigitCount(problem.a), integerDigitCount(problem.b));
    const fractionWidth = Math.max(fractionDigitCount(problem.a), fractionDigitCount(problem.b));
    const numericWidth = integerWidth + fractionWidth;
    const startIndex = Math.max(0, totalColumns - numericWidth);
    return {
      operatorColumn: Math.max(1, startIndex),
      first: formatAlignedDecimalData(problem.a, totalColumns, integerWidth, fractionWidth),
      second: formatAlignedDecimalData(problem.b, totalColumns, integerWidth, fractionWidth),
      answer: formatAlignedAnswerData(problem.answer, totalColumns, fractionWidth),
    };
  }
  const operandWidth = Math.max(workspaceDigitCount(problem.a), workspaceDigitCount(problem.b));
  return {
    operatorColumn: Math.max(1, totalColumns - operandWidth),
    first: formatDigitData(problem.a, totalColumns),
    second: formatDigitData(problem.b, totalColumns),
    answer: formatDigitData(problem.answer, totalColumns),
  };
}

function getSimpleBoardSize(pageProblems) {
  return pageProblems.reduce((size, problem) => {
    if (isDecimalAddSub(problem)) {
      const integerWidth = Math.max(integerDigitCount(problem.a), integerDigitCount(problem.b));
      const fractionWidth = Math.max(fractionDigitCount(problem.a), fractionDigitCount(problem.b));
      return Math.max(size, integerWidth + fractionWidth + 1);
    }
    return Math.max(size, workspaceDigitCount(problem.a) + 1, workspaceDigitCount(problem.b) + 1, workspaceDigitCount(problem.answer));
  }, 2);
}

function getCalculationWorkspaceSize(pageProblems) {
  return { columns: getSimpleBoardSize(pageProblems), rows: 3 };
}

function makeWorkspaceDigitRow(digitData, totalColumns, operator = "", showCarryBoxes = false, blank = false, resultRow = false, operatorColumn = 1, showDecimal = false) {
  const row = makeDigitRow(digitData, operator, showCarryBoxes, blank, {
    totalColumns,
    operatorColumn,
    showDecimal,
  });
  row.classList.add("workspace-digit-row");
  if (resultRow) {
    row.classList.add("workspace-result-row");
    row.style.setProperty("--workspace-result-count", String(totalColumns));
  }
  return row;
}

function makeWorkspaceSimpleFormula(problem, settings, totalColumns, showAnswer) {
  const formula = document.createElement("span");
  formula.className = "vertical-formula calculation-workspace-board";
  formula.classList.toggle("with-carry-boxes", settings.showCarryBoxes);
  const layout = getSimpleProblemLayout(problem, totalColumns);
  const showOperator = settings.showWorkspaceOperator || showAnswer;
  const showProblemDecimal = showAnswer || settings.showWorkspaceDecimalPoint;
  const showAnswerDecimal = showAnswer || settings.showAnswerDecimalPoint;
  formula.append(makeWorkspaceDigitRow(layout.first, totalColumns, "", false, !showAnswer, false, layout.operatorColumn, showProblemDecimal));
  formula.append(makeWorkspaceDigitRow(layout.second, totalColumns, showOperator ? problem.op : "", false, !showAnswer, false, layout.operatorColumn, showProblemDecimal));
  const line = document.createElement("span");
  line.className = "vertical-line";
  formula.append(line);
  formula.append(makeWorkspaceDigitRow(layout.answer, totalColumns, "", false, !showAnswer, true, layout.operatorColumn, showAnswerDecimal));
  return formula;
}

function makeCalculationWorkspace(problem, showAnswer, settings, size) {
  const workspace = document.createElement("span");
  workspace.className = "calculation-workspace";
  workspace.append(makeHorizontalFormula(problem, showAnswer, settings));

  if (supportsLongDivisionLayout()) {
    workspace.append(makeLongDivisionBoard(problem, showAnswer, size.rows, size.columns, showAnswer, settings));
    return workspace;
  }

  if (supportsMultiplicationVerticalLayout()) {
    workspace.append(makeMultiplicationVerticalFormula(problem, showAnswer, {
      ...settings,
      showCarryBoxes: false,
    }, size.columns, !showAnswer, size.columns));
    return workspace;
  }

  workspace.append(makeWorkspaceSimpleFormula(problem, settings, size.columns, showAnswer));
  return workspace;
}

function digitCount(value) {
  return String(value).replaceAll(".", "").length;
}

function formatDigitData(value, width) {
  const text = String(value);
  const decimalIndex = text.indexOf(".");
  const rawDigits = text.replaceAll(".", "");
  const padding = Math.max(0, width - rawDigits.length);
  const digits = rawDigits.padStart(width, " ").slice(-width).split("");
  return {
    digits,
    decimalAfterIndex: decimalIndex < 0 ? -1 : padding + decimalIndex - 1,
  };
}

function formatAlignedDecimalData(value, totalColumns, integerWidth, fractionWidth) {
  const [integerPart, fractionPart = ""] = String(value).split(".");
  const numeric = `${integerPart.padStart(integerWidth, " ").slice(-integerWidth)}${fractionPart.padEnd(fractionWidth, " ").slice(0, fractionWidth)}`;
  const padding = Math.max(0, totalColumns - numeric.length);
  return {
    digits: `${" ".repeat(padding)}${numeric}`.slice(-totalColumns).split(""),
    decimalAfterIndex: fractionWidth > 0 ? padding + integerWidth - 1 : -1,
  };
}

function formatAlignedAnswerData(value, totalColumns, fractionWidth) {
  const [integerPart, fractionPart = ""] = String(value).split(".");
  const numeric = `${integerPart}${fractionPart.padEnd(fractionWidth, " ").slice(0, fractionWidth)}`;
  const padding = Math.max(0, totalColumns - numeric.length);
  return {
    digits: `${" ".repeat(padding)}${numeric}`.slice(-totalColumns).split(""),
    decimalAfterIndex: fractionWidth > 0 ? totalColumns - fractionWidth - 1 : -1,
  };
}

function formatShiftedDigitData(value, width, shift) {
  const places = Math.max(0, shift);
  const availableWidth = Math.max(1, width - places);
  const digits = `${String(value).padStart(availableWidth, " ").slice(-availableWidth)}${" ".repeat(places)}`
    .slice(0, width)
    .split("");
  return { digits, decimalAfterIndex: -1 };
}

// A decimal point is printed content, not a background decoration.
// SVG ink is retained even when the browser skips background graphics.
function makeDecimalPoint(className) {
  const ns = "http://www.w3.org/2000/svg";
  const point = document.createElementNS(ns, "svg");
  point.setAttribute("class", className);
  point.setAttribute("viewBox", "0 0 10 10");
  point.setAttribute("aria-hidden", "true");
  const circle = document.createElementNS(ns, "circle");
  circle.setAttribute("cx", "5");
  circle.setAttribute("cy", "5");
  circle.setAttribute("r", "5");
  circle.setAttribute("fill", "currentColor");
  point.append(circle);
  return point;
}

function makeDigitCell(digit, showCarryBoxes, blank = false, showDecimal = false) {
  const cell = document.createElement("span");
  cell.className = "digit-cell";
  if (showCarryBoxes) {
    const helper = document.createElement("span");
    helper.className = "helper-box";
    cell.append(helper);
  }
  if (!blank && digit !== " ") {
    const value = document.createElement("span");
    value.className = "digit-value";
    value.textContent = digit;
    cell.append(value);
  }
  if (showDecimal) {
    cell.append(makeDecimalPoint("formula-decimal"));
  }
  return cell;
}

function makeDigitRow(digitData, operator = "", showCarryBoxes = true, blank = false, options = {}) {
  const { digits, decimalAfterIndex = -1 } = Array.isArray(digitData)
    ? { digits: digitData }
    : digitData;
  const totalColumns = options.totalColumns || digits.length;
  const operatorColumn = options.operatorColumn || 1;
  const showDecimal = options.showDecimal === true;
  const row = document.createElement("span");
  row.className = "digit-row";
  row.style.setProperty("--digit-count", String(totalColumns));
  const normalizedDigits = [...digits].slice(-totalColumns).map((digit) => digit || " ");
  while (normalizedDigits.length < totalColumns) normalizedDigits.unshift(" ");
  normalizedDigits.forEach((digit, index) => {
    const column = index + 1;
    if (operator && column === operatorColumn) {
      const operatorElement = document.createElement("span");
      operatorElement.className = "operator operator-cell";
      operatorElement.textContent = operator;
      row.append(operatorElement);
      return;
    }
    row.append(makeDigitCell(digit, showCarryBoxes, blank, showDecimal && decimalAfterIndex === index));
  });
  return row;
}

function makeVerticalFormula(problem, showAnswer, settings, width) {
  const formula = document.createElement("span");
  formula.className = "vertical-formula";
  formula.classList.toggle("with-carry-boxes", settings.showCarryBoxes);
  const layout = getSimpleProblemLayout(problem, width);
  formula.append(makeDigitRow(layout.first, "", settings.showCarryBoxes, false, {
    totalColumns: width,
    operatorColumn: layout.operatorColumn,
    showDecimal: true,
  }));
  formula.append(makeDigitRow(layout.second, problem.op, settings.showCarryBoxes, false, {
    totalColumns: width,
    operatorColumn: layout.operatorColumn,
    showDecimal: true,
  }));
  const line = document.createElement("span");
  line.className = "vertical-line";
  formula.append(line);
  formula.append(makeDigitRow(layout.answer, "", settings.showCarryBoxes, !showAnswer, {
    totalColumns: width,
    operatorColumn: layout.operatorColumn,
    showDecimal: showAnswer || settings.showAnswerDecimalPoint,
  }));
  return formula;
}

function multiplicationDigits(problem) {
  return String(problem.b).replaceAll(".", "").split("").reverse().map((digit) => Number.parseInt(digit, 10));
}

function multiplicationInteger(value) {
  return Number.parseInt(String(value).replaceAll(".", ""), 10);
}

function multiplicationFormulaRows(problem) {
  const steps = multiplicationDigits(problem).length;
  return steps === 1 ? 4 : steps + 5;
}

function multiplicationFormulaWidth(problem) {
  const multiplicand = multiplicationInteger(problem.a);
  const partials = multiplicationDigits(problem).map((digit) => multiplicand * digit);
  return Math.max(2, digitCount(problem.a), digitCount(problem.b), digitCount(problem.answer), ...partials.map(digitCount));
}

function makeMultiplicationVerticalFormula(problem, showAnswer, settings, width, hideGiven = false, workspaceTotalColumns = null) {
  const steps = multiplicationDigits(problem);
  const multiplicand = multiplicationInteger(problem.a);
  const formula = document.createElement("span");
  formula.className = "vertical-formula multiplication-formula";
  formula.classList.toggle("with-carry-boxes", settings.showCarryBoxes);
  const workspace = Number.isInteger(workspaceTotalColumns);
  const totalColumns = workspace ? workspaceTotalColumns : width;
  const operandWidth = Math.max(workspaceDigitCount(problem.a), workspaceDigitCount(problem.b));
  const operatorColumn = Math.max(1, totalColumns - operandWidth);
  const makeRow = (data, operator = "", blank = false, result = false, showDecimal = false) => workspace
    ? makeWorkspaceDigitRow(data, totalColumns, operator, settings.showCarryBoxes, blank, result, operatorColumn, showDecimal)
    : makeDigitRow(data, operator, settings.showCarryBoxes, blank, {
      totalColumns,
      operatorColumn,
      showDecimal,
    });
  formula.style.setProperty("--digit-count", String(totalColumns));
  const showProblemDecimal = hideGiven ? settings.showWorkspaceDecimalPoint !== false : true;
  formula.append(makeRow(formatDigitData(problem.a, totalColumns), "", hideGiven, false, showProblemDecimal));
  formula.append(makeRow(formatDigitData(problem.b, totalColumns), settings.showWorkspaceOperator || showAnswer ? "×" : "", hideGiven, false, showProblemDecimal));

  const subtotalLine = document.createElement("span");
  subtotalLine.className = "vertical-line";
  formula.append(subtotalLine);

  if (steps.length > 1) {
    steps.forEach((digit, placeIndex) => {
      const data = showAnswer
        ? formatShiftedDigitData(multiplicand * digit, totalColumns, placeIndex)
        : formatDigitData("", totalColumns);
      formula.append(makeRow(data, "", !showAnswer));
    });
    const answerLine = document.createElement("span");
    answerLine.className = "vertical-line";
    formula.append(answerLine);
  }

  formula.append(makeRow(
    formatDigitData(problem.answer, totalColumns),
    "",
    !showAnswer,
    workspace,
    showAnswer || settings.showAnswerDecimalPoint,
  ));
  return formula;
}

function buildLongDivisionTrace(details) {
  const dividendDigits = String(details.dividendRaw ?? details.dividend).split("").map(Number);
  const quotientDigits = String(details.quotientRaw ?? details.quotient).split("").map(Number);
  const quotientOffset = dividendDigits.length - quotientDigits.length;
  const rows = [];
  let remainder = 0;
  let started = false;

  dividendDigits.forEach((digit, index) => {
    const current = remainder * 10 + digit;
    const quotientDigit = Math.floor(current / details.divisor);
    if (!started && quotientDigit === 0) {
      remainder = current;
      return;
    }

    started = true;
    const product = quotientDigit * details.divisor;
    rows.push({ value: product, endIndex: index, lineAfter: true });
    remainder = current - product;
    rows.push({
      value: index < dividendDigits.length - 1 ? remainder * 10 + dividendDigits[index + 1] : remainder,
      endIndex: index < dividendDigits.length - 1 ? index + 1 : index,
    });
  });

  return { dividendDigits, quotientDigits, quotientOffset, rows };
}

function addDivisionBoardCell(board, row, column) {
  const cell = document.createElement("span");
  cell.className = "division-board-cell";
  cell.style.gridRow = String(row);
  cell.style.gridColumn = String(column);
  board.append(cell);
}

function addDivisionBoardDigit(board, value, row, column, className = "") {
  const digit = document.createElement("span");
  digit.className = `division-board-digit ${className}`.trim();
  digit.textContent = String(value);
  digit.style.gridRow = String(row);
  digit.style.gridColumn = String(column);
  board.append(digit);
}

function addDivisionBoardDecimal(board, row, column, answer = false) {
  const decimal = makeDecimalPoint(`division-board-decimal${answer ? " answer-point" : ""}`);
  decimal.style.gridRow = String(row);
  decimal.style.gridColumn = String(column);
  board.append(decimal);
}

function addDivisionBoardValue(board, value, row, startColumn, decimalAfterIndex, className) {
  const text = String(value);
  const rawValue = text.replace(".", "");
  rawValue.split("").forEach((digit, index) => {
    addDivisionBoardDigit(board, digit, row, startColumn + index, className);
  });
  if (decimalAfterIndex >= 0) addDivisionBoardDecimal(board, row, startColumn + decimalAfterIndex);
}

function divisionValueDigitLength(value) {
  return String(value).replace(".", "").length;
}

function addAlignedDivisionNumber(board, value, row, endIndex, divisorDigits, className) {
  const digits = String(value).split("");
  const startIndex = endIndex - digits.length + 1;
  digits.forEach((digit, index) => {
    addDivisionBoardDigit(board, digit, row, divisorDigits + startIndex + index + 1, className);
  });
}

function addDivisionFrame(board, divisorDigits, boardColumns) {
  const frame = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  frame.classList.add("division-frame");
  frame.setAttribute("viewBox", `0 0 ${boardColumns * 100} 100`);
  frame.setAttribute("preserveAspectRatio", "none");
  frame.setAttribute("aria-hidden", "true");
  const boundary = divisorDigits * 100;
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", `M ${boardColumns * 100} 1 H ${boundary - 24} C ${boundary - 4} 13, ${boundary - 4} 87, ${boundary - 24} 99`);
  path.setAttribute("vector-effect", "non-scaling-stroke");
  frame.append(path);
  board.append(frame);
}

function makeDivisionRemainderLabel(problem) {
  const label = document.createElement("span");
  label.className = "division-remainder-label answer-value";
  label.textContent = `あまり ${divisionAnswerParts(problem).remainder}`;
  return label;
}

function makeLongDivisionBoard(problem, showAnswer, boardRows, boardColumns, showGiven = true, settings = null) {
  const details = problem.longDivision;
  const trace = buildLongDivisionTrace(details);
  const board = document.createElement("span");
  board.className = "long-division-board";
  board.style.setProperty("--division-board-rows", String(boardRows));
  board.style.setProperty("--division-board-columns", String(boardColumns));

  for (let row = 1; row <= boardRows; row += 1) {
    for (let column = 1; column <= boardColumns; column += 1) addDivisionBoardCell(board, row, column);
  }

  addDivisionFrame(board, details.divisorDigits, boardColumns);
  const showProblemDecimal = showGiven ? true : settings?.showWorkspaceDecimalPoint !== false;
  const showAnswerDecimal = showAnswer || settings?.showAnswerDecimalPoint !== false;
  if (showGiven) {
    addDivisionBoardValue(
      board,
      details.displayDivisor ?? details.divisor,
      2,
      1,
      showProblemDecimal ? (details.divisorDecimalAfterIndex ?? -1) : -1,
      "given-digit",
    );
    addDivisionBoardValue(
      board,
      showAnswer ? (details.answerDisplayDividend ?? details.displayDividend ?? details.dividend) : (details.displayDividend ?? details.dividend),
      2,
      details.divisorDigits + 1,
      showProblemDecimal
        ? decimalAfterIndex(showAnswer ? (details.answerDisplayDividend ?? details.displayDividend ?? details.dividend) : (details.displayDividend ?? details.dividend))
        : -1,
      "given-digit",
    );
  } else if (showProblemDecimal) {
    const divisorText = details.displayDivisor ?? details.divisor;
    const dividendText = details.displayDividend ?? details.dividend;
    const divisorPoint = String(divisorText).includes(".") ? String(divisorText).indexOf(".") - 1 : details.divisorDecimalAfterIndex;
    const dividendPoint = String(dividendText).includes(".") ? String(dividendText).indexOf(".") - 1 : details.dividendDecimalAfterIndex;
    if (divisorPoint >= 0) addDivisionBoardDecimal(board, 2, 1 + divisorPoint);
    if (dividendPoint >= 0) addDivisionBoardDecimal(board, 2, details.divisorDigits + 1 + dividendPoint);
  }

  if (showAnswer) {
    trace.quotientDigits.forEach((digit, index) => {
      addDivisionBoardDigit(board, digit, 1, details.divisorDigits + trace.quotientOffset + index + 1, "answer-digit");
    });
    if (showAnswerDecimal && details.quotientDecimalAfterIndex >= 0) {
      addDivisionBoardDecimal(
        board,
        1,
        details.divisorDigits + trace.quotientOffset + details.quotientDecimalAfterIndex + 1,
        true,
      );
    }
    trace.rows.slice(0, boardRows - 2).forEach((traceRow, index) => {
      const row = index + 3;
      addAlignedDivisionNumber(board, traceRow.value, row, traceRow.endIndex, details.divisorDigits, "answer-digit");
      if (traceRow.lineAfter) {
        const line = document.createElement("span");
        line.className = "division-work-line";
        line.style.gridRow = String(row);
        line.style.gridColumn = `${details.divisorDigits + 1} / ${boardColumns + 1}`;
        board.append(line);
      }
    });
  } else if (showAnswerDecimal && details.quotientDecimalAfterIndex >= 0) {
    addDivisionBoardDecimal(
      board,
      1,
      details.divisorDigits + trace.quotientOffset + details.quotientDecimalAfterIndex + 1,
    );
  }
  if (showAnswer && isRemainderDivisionProblem(problem, settings)) {
    const wrapper = document.createElement("span");
    wrapper.className = "division-board-wrap";
    wrapper.append(board, makeDivisionRemainderLabel(problem));
    return wrapper;
  }
  return board;
}

function getLongDivisionBoardSize(pageProblems) {
  return pageProblems.reduce((size, problem) => {
    const trace = buildLongDivisionTrace(problem.longDivision);
    return {
      rows: Math.max(size.rows, trace.rows.length + 2, 6),
      columns: Math.max(
        size.columns,
        problem.longDivision.divisorDigits + Math.max(
          divisionValueDigitLength(problem.longDivision.dividendRaw ?? problem.longDivision.dividend),
          divisionValueDigitLength(problem.longDivision.displayDividend ?? problem.longDivision.dividend),
          divisionValueDigitLength(problem.longDivision.answerDisplayDividend ?? problem.longDivision.dividend),
        ),
        4,
      ),
    };
  }, { rows: 6, columns: 4 });
}

function getVerticalDigitCount(problems) {
  return getSimpleBoardSize(problems);
}

function getMultiplicationBoardSize(pageProblems) {
  return pageProblems.reduce((size, problem) => ({
    rows: Math.max(size.rows, multiplicationFormulaRows(problem)),
    columns: Math.max(size.columns, multiplicationFormulaWidth(problem)),
  }), { rows: 4, columns: 2 });
}

function getMultiplicationWorkspaceSize(pageProblems) {
  const boardSize = getMultiplicationBoardSize(pageProblems);
  const operandDigits = Math.max(1, ...pageProblems.map((problem) => Math.max(
    digitCount(problem.a),
    digitCount(problem.b),
  )));
  return {
    rows: boardSize.rows,
    columns: Math.max(operandDigits + 1, boardSize.columns),
  };
}

function makeFormula(problem, showAnswer, settings, verticalDigitCount, longDivisionBoardSize, multiplicationBoardSize, workspaceSize) {
  if (settings.layout === "horizontal-workspace") {
    return makeCalculationWorkspace(problem, showAnswer, settings, workspaceSize);
  }
  if (settings.layout === "vertical" && problem.longDivision) {
    return makeLongDivisionBoard(problem, showAnswer, longDivisionBoardSize.rows, longDivisionBoardSize.columns, true, settings);
  }
  if (settings.layout === "vertical" && problem.op === "×") {
    return makeMultiplicationVerticalFormula(problem, showAnswer, settings, multiplicationBoardSize.columns);
  }
  return settings.layout === "vertical"
    ? makeVerticalFormula(problem, showAnswer, settings, verticalDigitCount)
    : makeHorizontalFormula(problem, showAnswer, settings);
}

function setDivisionCellSizing(list, cellSize, fontSize) {
  list.style.setProperty(
    "--division-cell-font-ratio",
    String((cellSize * 96 / 25.4 / Math.max(1, fontSize)).toFixed(4)),
  );
}

function applyGridDensity(list, settings, longDivisionBoardSize = null, multiplicationBoardSize = null, workspaceSize = null, verticalDigitCount = 0) {
  const rows = Math.ceil(settings.count / settings.columns);
  const vertical = settings.layout === "vertical";
  let rowGap = vertical ? 6 : 8;
  let problemMin = vertical ? 28 : 13;
  let fontSize = vertical ? 24 : 21;
  let blankWidth = 12;
  let blankHeight = 9;
  if (workspaceSize && supportsLongDivisionLayout()) {
    rowGap = 4;
    const availableHeight = 235 - Math.max(0, rows - 1) * rowGap;
    const availableWidth = (184 - Math.max(0, settings.columns - 1) * 10) / settings.columns - 8;
    const heightCellSize = (availableHeight / rows - 2) / workspaceSize.rows;
    const widthCellSize = availableWidth / workspaceSize.columns;
    const cellSize = Math.max(5.5, Math.min(10, heightCellSize, widthCellSize));
    problemMin = cellSize * workspaceSize.rows + 2;
    fontSize = Math.max(15, Math.round(cellSize * 3));
    setDivisionCellSizing(list, cellSize, fontSize);
  } else if (workspaceSize && supportsMultiplicationVerticalLayout()) {
    rowGap = 4;
    const availableHeight = 235 - Math.max(0, rows - 1) * rowGap;
    const availableWidth = (184 - Math.max(0, settings.columns - 1) * 10) / settings.columns - 8;
    const heightCellSize = (availableHeight / rows - 2 - Math.max(0, workspaceSize.rows - 1)) / workspaceSize.rows;
    const widthCellSize = availableWidth / workspaceSize.columns;
    const cellSize = Math.max(5.5, Math.min(10, heightCellSize, widthCellSize));
    problemMin = cellSize * workspaceSize.rows + Math.max(0, workspaceSize.rows - 1) + 2;
    fontSize = Math.max(15, Math.round(cellSize * 3));
    list.style.setProperty("--multiplication-digit-size", `${cellSize.toFixed(2)}mm`);
  } else if (workspaceSize) {
    rowGap = 4;
    const availableHeight = 235 - Math.max(0, rows - 1) * rowGap;
    const availableWidth = (184 - Math.max(0, settings.columns - 1) * 10) / settings.columns - 8;
    const heightCellSize = (availableHeight / rows - 2 - 2) / workspaceSize.rows;
    const widthCellSize = availableWidth / workspaceSize.columns;
    const cellSize = Math.max(5.5, Math.min(10, heightCellSize, widthCellSize));
    problemMin = cellSize * workspaceSize.rows + 2;
    fontSize = Math.max(15, Math.round(cellSize * 3));
    list.style.setProperty("--workspace-digit-size", `${cellSize.toFixed(2)}mm`);
  } else if (longDivisionBoardSize) {
    rowGap = 4;
    const availableHeight = 235 - Math.max(0, rows - 1) * rowGap;
    const availableWidth = (184 - Math.max(0, settings.columns - 1) * 10) / settings.columns - 8;
    const heightCellSize = (availableHeight / rows - 2) / longDivisionBoardSize.rows;
    const widthCellSize = availableWidth / longDivisionBoardSize.columns;
    const cellSize = Math.max(5.5, Math.min(10, heightCellSize, widthCellSize));
    problemMin = cellSize * longDivisionBoardSize.rows + 2;
    fontSize = Math.max(15, Math.round(cellSize * 3));
    setDivisionCellSizing(list, cellSize, fontSize);
  } else if (multiplicationBoardSize) {
    rowGap = 4;
    const availableHeight = 235 - Math.max(0, rows - 1) * rowGap;
    const availableWidth = (184 - Math.max(0, settings.columns - 1) * 10) / settings.columns - 8;
    const heightCellSize = (availableHeight / rows - 2 - Math.max(0, multiplicationBoardSize.rows - 1)) / multiplicationBoardSize.rows;
    const widthCellSize = availableWidth / multiplicationBoardSize.columns;
    const cellSize = Math.max(5.5, Math.min(10, heightCellSize, widthCellSize));
    problemMin = cellSize * multiplicationBoardSize.rows + Math.max(0, multiplicationBoardSize.rows - 1) + 2;
    fontSize = Math.max(15, Math.round(cellSize * 3));
    list.style.setProperty("--multiplication-digit-size", `${cellSize.toFixed(2)}mm`);
  } else if (vertical && supportsSimpleVerticalLayout()) {
    const availableHeight = 235 - Math.max(0, rows - 1) * rowGap;
    const availableWidth = (184 - Math.max(0, settings.columns - 1) * 10) / settings.columns - 8;
    const heightCellSize = (availableHeight / rows - 2 - 2) / 3;
    const widthCellSize = availableWidth / (verticalDigitCount + 1);
    const cellSize = Math.max(5.5, Math.min(10, heightCellSize, widthCellSize));
    problemMin = cellSize * 3 + 2;
    fontSize = Math.max(15, Math.round(cellSize * 3));
    list.style.setProperty("--vertical-digit-size", `${cellSize.toFixed(2)}mm`);
  } else if (!vertical && rows > 24) {
    [rowGap, problemMin, fontSize, blankWidth, blankHeight] = [1.5, 5.8, 16, 8, 5.5];
  } else if (!vertical && rows > 18) {
    [rowGap, problemMin, fontSize, blankWidth, blankHeight] = [3, 8.2, 18, 10, 7];
  } else if (!vertical && rows > 14) {
    [rowGap, problemMin, fontSize, blankWidth, blankHeight] = [5, 10.5, 19, 11, 8];
  } else if (vertical && rows > 20) {
    [rowGap, problemMin, fontSize] = [3, 20, 19];
  } else if (vertical && rows > 14) {
    [rowGap, problemMin, fontSize] = [4, 23, 21];
  }
  list.style.setProperty("--row-gap", `${rowGap}mm`);
  list.style.setProperty("--problem-min", `${problemMin}mm`);
  list.style.setProperty("--problem-font", `${fontSize}px`);
  list.style.setProperty("--blank-w", `${blankWidth}mm`);
  list.style.setProperty("--blank-h", `${blankHeight}mm`);
}

function renderPage(kind, showAnswer, pageProblems = problems) {
  const settings = getSettings();
  const page = els.pageTemplate.content.firstElementChild.cloneNode(true);
  page.classList.toggle("vertical-layout", settings.layout === "vertical");
  page.classList.toggle("calculation-workspace-layout", settings.layout === "horizontal-workspace");
  page.classList.toggle("answer-page", showAnswer);
  page.querySelector("[data-name]").textContent = settings.name;
  page.querySelector("[data-date]").textContent = settings.date;
  page.querySelector("[data-title]").textContent = settings.title;
  const kindLabel = page.querySelector("[data-kind]");
  kindLabel.textContent = kind;
  kindLabel.classList.toggle("answer", showAnswer);
  const list = page.querySelector("[data-problems]");
  list.style.setProperty("--cols", settings.columns);
  const longDivisionBoardSize = settings.layout === "vertical" && pageProblems.some((problem) => problem.longDivision)
    ? getLongDivisionBoardSize(pageProblems)
    : null;
  const multiplicationBoardSize = settings.layout === "vertical" && pageProblems.some((problem) => problem.op === "×")
    ? getMultiplicationBoardSize(pageProblems.filter((problem) => problem.op === "×"))
    : null;
  const workspaceSize = settings.layout !== "horizontal-workspace"
    ? null
    : supportsLongDivisionLayout()
      ? getLongDivisionBoardSize(pageProblems)
      : supportsMultiplicationVerticalLayout()
        ? getMultiplicationWorkspaceSize(pageProblems)
        : getCalculationWorkspaceSize(pageProblems);
  const verticalDigitCount = settings.layout === "vertical" ? getVerticalDigitCount(pageProblems) : 0;
  applyGridDensity(list, settings, longDivisionBoardSize, multiplicationBoardSize, workspaceSize, verticalDigitCount);
  pageProblems.forEach((problem) => {
    const item = document.createElement("li");
    item.className = "problem";
    item.append(makeFormula(problem, showAnswer, settings, verticalDigitCount, longDivisionBoardSize, multiplicationBoardSize, workspaceSize));
    list.append(item);
  });
  return page;
}

function ensureSheetProblemSets(sheetCount) {
  const settings = getSettings();
  const signature = sheetSignature(settings);
  if (sheetSetSignature !== signature) {
    sheetProblemSets = [];
    sheetSetSignature = signature;
  }
  if (!sheetProblemSets.length) sheetProblemSets.push(problems.length ? problems.slice(0, settings.count) : selectProblems(settings));
  const usedKeys = new Set(sheetProblemSets.flat().map(problemKey));
  while (sheetProblemSets.length < sheetCount) sheetProblemSets.push(selectProblems(settings, usedKeys));
  sheetProblemSets = sheetProblemSets.slice(0, sheetCount);
  problems = sheetProblemSets[0] || problems;
  return sheetProblemSets;
}

function renderSheetPages(sheetCount, includeAnswers) {
  const count = clampNumber(sheetCount, 1, 30, 1);
  const sets = ensureSheetProblemSets(count);
  if (window.__calcDrawSelected?.(sets)) { saveState(); return; }
  const pages = [];
  sets.forEach((set, index) => {
    const suffix = count > 1 ? ` ${index + 1}` : "";
    pages.push(renderPage(`もんだい${suffix}`, false, set));
    if (includeAnswers) pages.push(renderPage(`こたえ${suffix}`, true, set));
  });
  els.pages.replaceChildren(...pages);
  els.pageCount.textContent = `${pages.length}枚`;
  saveState();
}

function render() {
  syncSettingsControls();
  const settings = getSettings();
  if (!problems.length && !generationMessage) problems = selectProblems(settings);
  if (problems.length < settings.count && problems.length > 0) problems = selectProblems(settings);
  if (problems.length > settings.count) problems = problems.slice(0, settings.count);
  // Re-render the selected worksheet shape on every edit; a two-page
  // question/answer fallback looks like two question pages by count alone.
  const print = window.__printAdjustmentsGetSettings?.();
  renderSheetPages(print?.sheetCount ?? 1, print?.includeAnswers ?? true);
}

function getShareState() {
  return { settings: getSettings(), problems };
}

function bytesToBase64(bytes) {
  let binary = "";
  bytes.forEach((byte) => { binary += String.fromCharCode(byte); });
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64ToBytes(value) {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(value.length / 4) * 4, "=");
  return Uint8Array.from(atob(padded), (char) => char.charCodeAt(0));
}

async function encodeState(state) {
  const bytes = new TextEncoder().encode(JSON.stringify(state));
  if (typeof CompressionStream === "function") {
    try {
      const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream("deflate"));
      const compressed = new Uint8Array(await new Response(stream).arrayBuffer());
      return "v2d." + bytesToBase64(compressed);
    } catch {
      // Fall back to the uncompressed versioned format.
    }
  }
  return "v2u." + bytesToBase64(bytes);
}

async function decodeState(value) {
  try {
    const versioned = value.startsWith("v2d.") || value.startsWith("v2u.");
    let bytes = base64ToBytes(versioned ? value.slice(4) : value);
    if (value.startsWith("v2d.")) {
      const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate"));
      bytes = new Uint8Array(await new Response(stream).arrayBuffer());
    }
    const state = JSON.parse(new TextDecoder().decode(bytes));
    return versioned && state?.version !== 2 ? null : state;
  } catch {
    return null;
  }
}

function saveState() {
  try {
    localStorage.setItem(stateStorageKey, JSON.stringify(getShareState()));
  } catch {
    // The worksheet works even when local storage is unavailable.
  }
}

function showLegacyShareNotice() {
  const notice = document.querySelector("#legacyShareNotice");
  notice.textContent = "以前の共有URLには1枚目の問題だけが保存されています。複数枚で共有していた場合、元の2枚目以降は復元できません。";
  notice.hidden = false;
}

async function loadInitialState() {
  const encoded = window.location.hash.startsWith("#data=") ? window.location.hash.slice(6) : "";
  const sharedState = encoded ? await decodeState(encoded) : null;
  if (sharedState?.settings && Array.isArray(sharedState.problems)) {
    applySettings(sharedState.settings);
    const settings = getSettings();
    problems = normalizeProblems(sharedState.problems, settings);
    if (sharedState.version === 2) {
      const sheetCount = clampNumber(sharedState.printAdjustments?.sheetCount, 1, 30, 1);
      const extras = Array.isArray(sharedState.extraProblems) ? sharedState.extraProblems : [];
      const sets = [problems, ...extras.slice(0, sheetCount - 1).map((set) => normalizeProblems(set, settings))];
      if (sets.length !== sheetCount || sets.some((set) => set.length !== settings.count)) {
        setStatus("共有URLの問題を一部読み込めませんでした。");
      }
      return {
        print: { ...sharedState.printAdjustments, sheetCount },
        first: problems,
        sets: sets[0].length === settings.count ? sets.filter((set) => set.length === settings.count) : [],
      };
    }
    showLegacyShareNotice();
    return null;
  }
  try {
    const saved = JSON.parse(localStorage.getItem(stateStorageKey) || "null");
    if (saved?.settings) applySettings(saved.settings);
    if (Array.isArray(saved?.problems)) problems = normalizeProblems(saved.problems, getSettings());
  } catch {
    // Ignore unavailable or malformed local storage.
  }
  return null;
}

async function copyShareUrl() {
  const printAdjustments = window.__printAdjustmentsGetSettings?.() || { sheetCount: 1 };
  const sets = ensureSheetProblemSets(printAdjustments.sheetCount);
  const state = {
    ...getShareState(),
    version: 2,
    extraProblems: sets.slice(1),
    printAdjustments,
  };
  const encoded = await encodeState(state);
  const base = window.location.origin + window.location.pathname;
  try {
    await navigator.clipboard.writeText(base + "#data=" + encoded);
    setStatus("共有URLをコピーしました。");
  } catch {
    window.location.hash = "data=" + encoded;
    setStatus("URL欄に共有用データを入れました。");
  }
}

function bindEvents() {
  [els.studentName, els.worksheetDate, els.worksheetTitle].forEach((control) => {
    control.addEventListener("input", () => {
      render();
    });
  });
  els.columns.addEventListener("input", () => {
    if (els.columns.value === "") return;
    if (getActiveLayout() === "horizontal-workspace") generateProblems();
    else render();
  });
  els.layoutMode.addEventListener("change", () => {
    if (isLongDivisionLayout() && Number(els.columns.value) === 2) els.columns.value = "3";
  });
  [els.grade, els.operation, els.difficulty, els.digits, els.resultRange, els.carryMode, els.layoutMode, els.omitMultiplierOne].forEach((control) => {
    control.addEventListener("change", generateProblems);
  });
  els.showCarryBoxes.addEventListener("change", render);
  els.showWorkspaceDecimalPoint.addEventListener("change", render);
  els.showAnswerDecimalPoint.addEventListener("change", render);
  els.showWorkspaceOperator.addEventListener("change", render);
  els.problemCount.addEventListener("input", () => {
    if (els.problemCount.value === "") return;
    generateProblems();
  });
  els.printBtn.addEventListener("click", () => {
    render();
    window.print();
  });
  els.regenerateBtn.addEventListener("click", generateProblems);
  els.copyLinkBtn.addEventListener("click", copyShareUrl);
}

window.__printAdjustmentsGenerateSheets = ({ sheetCount, includeAnswers }) => {
  renderSheetPages(sheetCount, includeAnswers);
  return true;
};
async function initialize() {
  const shared = await loadInitialState();
  syncSettingsControls();
  bindEvents();
  if (!shared) {
    if (!problems.length) generateProblems();
    else render();
  }
  const refreshPrint = () => {
    if (!shared) {
      window.__printAdjustmentsRefresh?.();
      return;
    }
    // Keep the restored sets separate until the shared print controls have
    // finished startup; their device defaults may request fewer sheets.
    problems = shared.first;
    sheetProblemSets = shared.sets;
    sheetSetSignature = sheetSignature(getSettings());
    renderSheetPages(shared.print.sheetCount, shared.print.includeAnswers !== false);
    window.__printAdjustmentsApplySettings?.(shared.print);
  };
  if (typeof window.__printAdjustmentsApplySettings === "function" || document.readyState !== "loading") {
    refreshPrint();
  } else {
    // The shared print script installs its hooks on document's DOMContentLoaded.
    // Listening on window runs this after it has set up its controls.
    window.addEventListener("DOMContentLoaded", refreshPrint, { once: true });
  }
}
initialize();
