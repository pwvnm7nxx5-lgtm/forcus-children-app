const sites = Array.isArray(window.RESOURCE_LINKS) ? window.RESOURCE_LINKS : [];
const prints = Array.isArray(window.PRINT_RESOURCES) ? window.PRINT_RESOURCES : [];

const favoriteStorageKey = "special-support-resource-favorites-v2";
const bookmarkStorageKey = "special-support-resource-bookmark-folders-v1";

const elements = {
  searchInput: document.querySelector("#searchInput"),
  printMode: document.querySelector("#printMode"),
  siteMode: document.querySelector("#siteMode"),
  gradeFilter: document.querySelector("#gradeFilter"),
  subjectFilter: document.querySelector("#subjectFilter"),
  unitFilter: document.querySelector("#unitFilter"),
  favoriteOnly: document.querySelector("#favoriteOnly"),
  bookmarkPanelToggle: document.querySelector("#bookmarkPanelToggle"),
  bookmarkPanel: document.querySelector("#bookmarkPanel"),
  bookmarkFolderSelect: document.querySelector("#bookmarkFolderSelect"),
  bookmarkFolderName: document.querySelector("#bookmarkFolderName"),
  createBookmarkFolder: document.querySelector("#createBookmarkFolder"),
  deleteBookmarkFolder: document.querySelector("#deleteBookmarkFolder"),
  bookmarkChooser: document.querySelector("#bookmarkChooser"),
  bookmarkChooserItem: document.querySelector("#bookmarkChooserItem"),
  bookmarkChooserFolders: document.querySelector("#bookmarkChooserFolders"),
  bookmarkChooserName: document.querySelector("#bookmarkChooserName"),
  bookmarkChooserCreate: document.querySelector("#bookmarkChooserCreate"),
  bookmarkChooserClose: document.querySelector("#bookmarkChooserClose"),
  resultCount: document.querySelector("#resultCount"),
  siteGrid: document.querySelector("#siteGrid"),
  emptyState: document.querySelector("#emptyState"),
  modeTitle: document.querySelector("#modeTitle"),
  template: document.querySelector("#resourceTemplate"),
  supportOnly: document.querySelector("#supportOnly"),
  resetFilters: document.querySelector("#resetFilters"),
};

let mode = "prints";
let favorites = loadFavorites();
let bookmarkFolders = loadBookmarkFolders();
let selectedBookmarkFolderId = bookmarkFolders[0]?.id || "";
let showBookmarksOnly = false;
let chooserKey = "";

function normalizeText(value) {
  return String(value || "").normalize("NFKC").trim().toLowerCase();
}

function loadFavorites() {
  try {
    const saved = JSON.parse(localStorage.getItem(favoriteStorageKey) || "[]");
    return new Set(Array.isArray(saved) ? saved : []);
  } catch {
    return new Set();
  }
}

function saveFavorites() {
  try {
    localStorage.setItem(favoriteStorageKey, JSON.stringify([...favorites]));
  } catch {}
}

function normalizeBookmarkFolder(folder) {
  if (!folder || !folder.id || !folder.name) {
    return null;
  }
  return {
    id: String(folder.id),
    name: String(folder.name),
    itemKeys: Array.isArray(folder.itemKeys) ? [...new Set(folder.itemKeys.map(String))] : [],
  };
}

function loadBookmarkFolders() {
  try {
    const saved = JSON.parse(localStorage.getItem(bookmarkStorageKey) || "{}");
    return Array.isArray(saved.folders) ? saved.folders.map(normalizeBookmarkFolder).filter(Boolean) : [];
  } catch {
    return [];
  }
}

function saveBookmarkFolders() {
  try {
    localStorage.setItem(bookmarkStorageKey, JSON.stringify({ folders: bookmarkFolders }));
  } catch {}
}

function makeBookmarkFolderId() {
  return `folder-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function getSelectedBookmarkFolder() {
  return bookmarkFolders.find((folder) => folder.id === selectedBookmarkFolderId) || null;
}

function itemIsBookmarked(key) {
  const selectedFolder = getSelectedBookmarkFolder();
  if (selectedFolder) {
    return selectedFolder.itemKeys.includes(key);
  }
  return bookmarkFolders.some((folder) => folder.itemKeys.includes(key));
}

function gradeLabel(grade) {
  if (grade === "pre") return "入学前";
  return `${grade}年`;
}

function getAllSubjects() {
  return [...new Set([
    ...sites.flatMap((site) => site.subjects || []),
    ...prints.map((print) => print.subject).filter(Boolean),
  ])].sort((a, b) => a.localeCompare(b, "ja"));
}

function getAllUnits() {
  return [...new Set(prints.map((print) => print.unit).filter(Boolean))].sort((a, b) => a.localeCompare(b, "ja"));
}

function fillSubjectOptions() {
  const options = getAllSubjects().map((subject) => {
    const option = document.createElement("option");
    option.value = subject;
    option.textContent = subject;
    return option;
  });
  elements.subjectFilter.append(...options);
}

function fillUnitOptions() {
  const options = getAllUnits().map((unit) => {
    const option = document.createElement("option");
    option.value = unit;
    option.textContent = unit;
    return option;
  });
  elements.unitFilter.append(...options);
}

const illustrations = window.ResourceArt;
const formatNames = { print: "印刷", web: "ブラウザ", video: "動画" };
let format = "all";
let supportOnly = false;
const summaries = {
  "print-kids-clock-read": ["時計の読み方", "時刻を読む（補助数字あり）"],
  "print-kids-clock-draw": ["時計の針を書こう", "時刻に合わせて針を書く"],
  "chibimusu-clock-youji": ["時計の読み方", "入門から順に練習する"],
  "chibimusu-clock-time": ["時刻と時間", "何分前・何分後を考える"],
  "chibimusu-clock-poster": ["時計のポスター", "教室に貼って確かめる"],
  "sukiruma-number-count": ["いくつあるかな", "絵を数えて数字を書く"],
  "sukiruma-capacity-compare": ["かさくらべ", "水の量を比べる"],
  "chibimusu-kanji-grade1-number": ["数を表す漢字", "一・十・百などをなぞる"],
  "chibimusu-kanji-grade1-week": ["曜日の漢字", "月・火・水などを書く"],
  "chibimusu-kanji-grade1-body": ["人と体の漢字", "目・耳・口などを書く"],
  "chibimusu-kanji-grade1-action": ["動きを表す漢字", "動作を表す漢字を書く"],
  "chibimusu-kanji-grade1-state": ["様子を表す漢字", "様子を表す漢字を書く"],
  "chibimusu-kanji-grade3": ["漢字練習・テスト", "習った漢字を確かめる"],
  "surapuri-multiplication99-grade2": ["かけ算九九", "かけ算の意味から学ぶ"],
  "surapuri-division-grade3": ["わり算", "同じ数ずつ分ける"],
  "surapuri-fraction-grade3": ["はじめての分数", "等しく分けた大きさを知る"],
  "surapuri-decimal-grade4": ["小数のしくみ", "小数の位に注目する"],
  "sukiruma-weight-grade3": ["重さの単位", "グラムやキログラムを使う"],
  "sukiruma-bar-graph-grade3": ["表とぼうグラフ", "数を比べて読み取る"],
  "surapuri-shape-grade2": ["長方形と正方形", "辺や角の違いを見る"],
  "surapuri-graph-grade2": ["グラフとひょう", "表やグラフにまとめる"],
  "surapuri-length-meter-grade2": ["長いものの長さ", "メートルを使って表す"],
  "sukiruma-addition-column-grade2": ["たし算の筆算", "位をそろえて計算する"],
  "surapuri-big-number-grade3": ["大きい数のしくみ", "数のまとまりと位を学ぶ"],
  "sukiruma-shape-grade2": ["三角形と四角形", "辺や角の数を調べる"],
  "sukiruma-decimal-division-grade4": ["小数のわり算", "小数点の位置に気をつける"],
  "surapuri-average-grade5": ["平均", "同じ大きさにならす"],
  "surapuri-data-grade6": ["データの調べ方", "数の集まりを読み取る"],
  "chibimusu-geometry-grade4": ["図形・面積", "広さを数で表す"],
  surapuri: ["すらぷり", "算数を小さな段階に分けて学ぶ"],
  chibimusu: ["ちびむすドリル", "漢字や時計、白地図などを探す"],
  "print-kids": ["ぷりんときっず", "見本から基礎プリントを選ぶ"],
  sukiruma: ["すきるまドリル", "学年や単元から復習する"],
  tsukupri: ["つくプリ", "入力した文字を練習する"],
  sangan: ["算願", "計算をくり返し練習する"],
  "mugen-print": ["むげんプリント", "数を変えて何度も練習する"],
  okadori: ["おかわりドリル", "問題と答えのセットを探す"],
  "plus-print": ["ぷらすプリント", "入学準備や教科別に探す"],
};
const units = {
  "時計": "時計の読み方を練習する", "時刻と時間": "何時何分かを考える",
  "時こくと時間": "何時何分かを考える", "水のかさ": "水の量を単位で表す",
  "長さ": "ものさしと単位を使う", "かけ算九九": "かけ算の式を作る",
  "筆算": "位をそろえて計算する", "わり算の筆算": "商の立つ位を考える",
  "小数": "小数点の位置を確かめる", "小数のかけ算": "小数点の位置を確かめる",
  "分数": "分数とほかの数を比べる", "分数のかけ算": "分子と分母に注目する",
  "分数のわり算": "逆数を使って計算する",
};
function cardCopy(item) {
  const [title, purpose] = summaries[item.id] || [];
  return [
    item.shortTitle || title || item.title.replace(/^小学[1-6]年生\s*/, ""),
    item.purpose || purpose || units[item.unit] ||
      (/まとめ$/.test(item.unit) ? "単元を選んで復習する" : item.description),
  ];
}
function gradeRange(item) {
  const grades = item.grades || [];
  if (!grades.length) return "";
  if (grades.length === 1) return gradeLabel(grades[0]);
  const first = grades[0];
  if (grades.every((g, i) => (g === "pre" ? 0 : Number(g)) === (first === "pre" ? 0 : Number(first)) + i)) {
    return (first === "pre" ? "入学前" : first) + "〜" + gradeLabel(grades.at(-1));
  }
  return grades.join("・").replace("pre", "入学前") + "年";
}
function mediaFor(item) {
  return item.media || ["print"];
}
function supportFor(item) {
  return item.support || /特別支援|スモールステップ|自立活動|SST|補助数字/.test([item.subject, ...(item.tags || [])].join(" "));
}
function supportsFilters(item, query, words) {
  const types = mediaFor(item);
  if (format !== "all" && !types.includes(format)) return false;
  if (supportOnly && !supportFor(item)) return false;
  if (!query) return true;
  const fields = [words, ...cardCopy(item), ...types.map(x => formatNames[x]), ...(supportFor(item) ? ["特別支援"] : [])];
  const corpus = normalizeText(fields.join(" "));
  return query.split(/\s+/).every(q => corpus.includes(q));
}


function searchableText(site) {
  return [
    site.title,
    site.description,
    site.note,
    ...(site.subjects || []),
    ...(site.grades || []).map(gradeLabel),
    ...(site.tags || []),
  ].join(" ");
}

function searchablePrintText(print) {
  return [
    print.title,
    print.description,
    print.siteTitle,
    print.subject,
    print.unit,
    ...(print.grades || []).map(gradeLabel),
    ...(print.tags || []),
  ].join(" ");
}

function matchesSite(site) {
  const query = normalizeText(elements.searchInput.value);
  const selectedGrade = elements.gradeFilter.value;
  const selectedSubject = elements.subjectFilter.value;
  const favoriteMatches = !elements.favoriteOnly.checked || favorites.has(favoriteId("site", site.id));
  const bookmarkFolder = getSelectedBookmarkFolder();
  const bookmarkMatches = !showBookmarksOnly || (bookmarkFolder ? bookmarkFolder.itemKeys.includes(favoriteId("site", site.id)) : false);
  const gradeMatches = selectedGrade === "all" || (site.grades || []).includes(selectedGrade);
  const subjectMatches = selectedSubject === "all" || (site.subjects || []).includes(selectedSubject);
  const queryMatches = supportsFilters(site, query, searchableText(site));
  return favoriteMatches && bookmarkMatches && gradeMatches && subjectMatches && queryMatches;
}

function matchesPrint(print) {
  const query = normalizeText(elements.searchInput.value);
  const selectedGrade = elements.gradeFilter.value;
  const selectedSubject = elements.subjectFilter.value;
  const selectedUnit = elements.unitFilter.value;
  const favoriteKey = favoriteId("print", print.id);
  const favoriteMatches = !elements.favoriteOnly.checked || favorites.has(favoriteKey);
  const bookmarkFolder = getSelectedBookmarkFolder();
  const bookmarkMatches = !showBookmarksOnly || (bookmarkFolder ? bookmarkFolder.itemKeys.includes(favoriteKey) : false);
  const gradeMatches = selectedGrade === "all" || (print.grades || []).includes(selectedGrade);
  const subjectMatches = selectedSubject === "all" || print.subject === selectedSubject;
  const unitMatches = selectedUnit === "all" || print.unit === selectedUnit;
  const queryMatches = supportsFilters(print, query, searchablePrintText(print));
  return favoriteMatches && bookmarkMatches && gradeMatches && subjectMatches && unitMatches && queryMatches;
}

function favoriteId(type, id) {
  return `${type}:${id}`;
}

function toggleFavorite(key) {
  if (favorites.has(key)) {
    favorites.delete(key);
  } else {
    favorites.add(key);
  }
  saveFavorites();
  render();
}

function renderCard(item) {
  const isSite = mode === "sites";
  const key = favoriteId(isSite ? "site" : "print", item.id);
  const card = elements.template.content.firstElementChild.cloneNode(true);
  const [title, purpose] = cardCopy(item);
  const link = card.querySelector(".open-link");
  const url = new URL(item.url);
  if (!["https:", "http:"].includes(url.protocol)) throw new Error("Unsupported resource URL");
  link.href = url.href;
  link.title = [item.title, item.description, item.note].filter(Boolean).join("\n");
  link.setAttribute("aria-label", [item.title, item.siteTitle, gradeRange(item), purpose, "別タブで開く"].filter(Boolean).join("、"));
  const types = mediaFor(item);
  const formatBadge = card.querySelector(".format");
  const active = format === "all" ? types[0] : format;
  formatBadge.textContent = formatNames[active];
  const secondary = types.filter(x => x !== active);
  card.querySelector(".other-format").textContent = secondary.length ? secondary.map(x => formatNames[x]).join("・") + "も可" : "";
  card.querySelector(".target").textContent = [isSite ? "" : item.subject, gradeRange(item)].filter(Boolean).join("  ");
  card.querySelector("h3").textContent = title;
  card.querySelector(".description").textContent = purpose || "";
  card.querySelector(".source span").textContent = item.siteTitle || url.hostname.replace(/^www\./, "");
  illustrations.paint(card, item);

  const fav = card.querySelector(".favorite-button");
  const selected = favorites.has(key);
  fav.setAttribute("aria-pressed", String(selected));
  fav.title = item.title + (selected ? "をお気に入りから外す" : "をお気に入りに追加");
  fav.setAttribute("aria-label", fav.title);
  fav.addEventListener("click", () => toggleFavorite(key));
  const mark = card.querySelector(".bookmark-button");
  mark.setAttribute("aria-pressed", String(itemIsBookmarked(key)));
  mark.title = item.title + "の保存先を選ぶ";
  mark.setAttribute("aria-label", mark.title);
  mark.addEventListener("click", event => {
    event.stopPropagation();
    openBookmarkChooser(key);
  });
  return card;
}

function updateModeControls() {
  const lessons = mode === "prints";
  elements.printMode.setAttribute("aria-pressed", String(lessons));
  elements.siteMode.setAttribute("aria-pressed", String(!lessons));
  elements.unitFilter.disabled = !lessons;
  elements.modeTitle.textContent = lessons ? "教材一覧" : "サイト一覧";
  elements.siteGrid.setAttribute("aria-label", elements.modeTitle.textContent);
  elements.emptyState.textContent = lessons ? "条件に合う教材はありません。" : "条件に合うサイトはありません。";
  elements.supportOnly.setAttribute("aria-pressed", String(supportOnly));
  document.querySelectorAll("[data-media]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.media === format)));
  elements.resetFilters.hidden = !(
    format !== "all" || supportOnly || elements.favoriteOnly.checked || showBookmarksOnly ||
    elements.gradeFilter.value !== "all" || elements.subjectFilter.value !== "all" ||
    (lessons && elements.unitFilter.value !== "all") || elements.searchInput.value
  );
}


function renderBookmarkFolders() {
  if (!bookmarkFolders.some((folder) => folder.id === selectedBookmarkFolderId)) {
    selectedBookmarkFolderId = bookmarkFolders[0]?.id || "";
  }
  const options = [
    new Option("フォルダなし", ""),
    ...bookmarkFolders.map((folder) => new Option(`${folder.name} (${folder.itemKeys.length})`, folder.id)),
  ];
  elements.bookmarkFolderSelect.replaceChildren(...options);
  elements.bookmarkFolderSelect.value = selectedBookmarkFolderId;
  elements.bookmarkPanelToggle.setAttribute("aria-pressed", String(showBookmarksOnly));
  elements.deleteBookmarkFolder.disabled = !getSelectedBookmarkFolder();
}

function getItemTitle(key) {
  const [type, id] = key.split(":");
  const item = type === "site" ? sites.find((site) => site.id === id) : prints.find((print) => print.id === id);
  return item?.title || "教材";
}

function saveItemToBookmarkFolder(key, folderId) {
  const folder = bookmarkFolders.find((item) => item.id === folderId);
  if (!folder) {
    return;
  }
  if (folder.itemKeys.includes(key)) {
    folder.itemKeys = folder.itemKeys.filter((itemKey) => itemKey !== key);
  } else {
    folder.itemKeys.push(key);
  }
  selectedBookmarkFolderId = folder.id;
  saveBookmarkFolders();
  closeBookmarkChooser();
  render();
}

function makeChooserFolderButton(folder) {
  const button = document.createElement("button");
  const containsItem = folder.itemKeys.includes(chooserKey);
  button.type = "button";
  button.className = "chooser-folder-button";
  button.setAttribute("aria-pressed", String(containsItem));
  button.textContent = containsItem ? `${folder.name} から外す` : `${folder.name} に保存`;
  button.addEventListener("click", () => saveItemToBookmarkFolder(chooserKey, folder.id));
  return button;
}

function renderBookmarkChooser() {
  if (!chooserKey) {
    closeBookmarkChooser();
    return;
  }
  elements.bookmarkChooserItem.textContent = getItemTitle(chooserKey);
  if (bookmarkFolders.length) {
    elements.bookmarkChooserFolders.replaceChildren(...bookmarkFolders.map(makeChooserFolderButton));
  } else {
    const empty = document.createElement("p");
    empty.className = "chooser-empty";
    empty.textContent = "まだフォルダがありません。下で名前を付けて作成できます。";
    elements.bookmarkChooserFolders.replaceChildren(empty);
  }
}

function openBookmarkChooser(key) {
  chooserKey = key;
  renderBookmarkChooser();
  elements.bookmarkChooser.hidden = false;
  elements.bookmarkChooserName.value = "";
  elements.bookmarkChooserName.placeholder = "新しいフォルダ名";
}

function closeBookmarkChooser() {
  chooserKey = "";
  elements.bookmarkChooser.hidden = true;
}

function createBookmarkFolderFromInput() {
  const name = elements.bookmarkFolderName.value.trim();
  if (!name) {
    elements.bookmarkFolderName.focus();
    elements.bookmarkFolderName.placeholder = "フォルダ名を入力";
    return;
  }
  bookmarkFolders.push({ id: makeBookmarkFolderId(), name, itemKeys: [] });
  selectedBookmarkFolderId = bookmarkFolders[bookmarkFolders.length - 1].id;
  showBookmarksOnly = false;
  elements.bookmarkFolderName.value = "";
  saveBookmarkFolders();
  render();
}

function createFolderFromChooser() {
  const name = elements.bookmarkChooserName.value.trim();
  if (!name) {
    elements.bookmarkChooserName.focus();
    elements.bookmarkChooserName.placeholder = "フォルダ名を入力";
    return;
  }
  bookmarkFolders.push({ id: makeBookmarkFolderId(), name, itemKeys: chooserKey ? [chooserKey] : [] });
  selectedBookmarkFolderId = bookmarkFolders[bookmarkFolders.length - 1].id;
  saveBookmarkFolders();
  closeBookmarkChooser();
  render();
}

function deleteSelectedBookmarkFolder() {
  const folder = getSelectedBookmarkFolder();
  if (!folder) {
    return;
  }
  if (!window.confirm(`「${folder.name}」フォルダを削除しますか？`)) {
    return;
  }
  bookmarkFolders = bookmarkFolders.filter((item) => item.id !== folder.id);
  selectedBookmarkFolderId = bookmarkFolders[0]?.id || "";
  showBookmarksOnly = Boolean(selectedBookmarkFolderId);
  saveBookmarkFolders();
  render();
}

function toggleBookmarkPanel() {
  const shouldOpen = elements.bookmarkPanel.hidden;
  elements.bookmarkPanel.hidden = !shouldOpen;
  elements.bookmarkPanelToggle.setAttribute("aria-expanded", String(shouldOpen));
  if (shouldOpen && selectedBookmarkFolderId) {
    showBookmarksOnly = true;
    render();
  }
}

function closeFloatingPanels(event) {
  const target = event.target;
  const clickedPanel = elements.bookmarkPanel.contains(target) || elements.bookmarkPanelToggle.contains(target);
  const clickedChooser = elements.bookmarkChooser.contains(target) || target.closest?.(".bookmark-button");
  if (!clickedPanel && !elements.bookmarkPanel.hidden) {
    elements.bookmarkPanel.hidden = true;
    elements.bookmarkPanelToggle.setAttribute("aria-expanded", "false");
  }
  if (!clickedChooser && !elements.bookmarkChooser.hidden) {
    closeBookmarkChooser();
  }
}

// Put contrasting tasks first, while keeping every original entry available.
const firstItems = [
  "print-kids-clock-read", "chibimusu-kanji-grade1-week", "surapuri-multiplication99-grade2",
  "surapuri-fraction-grade3", "sukiruma-weight-grade3", "sukiruma-bar-graph-grade3",
  "surapuri-shape-grade2", "sukiruma-number-count", "sukiruma-capacity-compare",
  "sukiruma-addition-column-grade2", "chibimusu-kanji-grade3", "surapuri-length-meter-grade2"
];
function priority(item) {
  const pos = firstItems.indexOf(item.id);
  return item.order ?? (pos < 0 ? 1000 : pos * 10);
}
const lessons = [...prints].sort((a, b) => priority(a) - priority(b));
function render() {
  updateModeControls();
  renderBookmarkFolders();
  const visibleItems = mode === "prints" ? lessons.filter(matchesPrint) : sites.filter(matchesSite);
  elements.resultCount.textContent = String(visibleItems.length);
  elements.siteGrid.replaceChildren(...visibleItems.map(renderCard));
  elements.emptyState.hidden = visibleItems.length > 0;
}

function bindEvents() {
  document.querySelectorAll("[data-media]").forEach(button => {
    button.addEventListener("click", () => {
      format = button.dataset.media;
      render();
    });
  });
  elements.supportOnly.addEventListener("click", () => {
    supportOnly = !supportOnly;
    render();
  });
  elements.resetFilters.addEventListener("click", () => {
    elements.gradeFilter.value = elements.subjectFilter.value = elements.unitFilter.value = format = "all";
    supportOnly = elements.favoriteOnly.checked = showBookmarksOnly = false;
    elements.searchInput.value = "";
    render();
    elements.searchInput.focus({ preventScroll: true });
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      closeBookmarkChooser();
      elements.bookmarkPanel.hidden = true;
      elements.bookmarkPanelToggle.setAttribute("aria-expanded", "false");
    }
  });

  elements.printMode.addEventListener("click", () => {
    mode = "prints";
    render();
  });
  elements.siteMode.addEventListener("click", () => {
    mode = "sites";
    render();
  });
  [elements.searchInput, elements.gradeFilter, elements.subjectFilter, elements.unitFilter, elements.favoriteOnly].forEach((control) => {
    control.addEventListener(control === elements.searchInput ? "input" : "change", render);
  });
  elements.bookmarkPanelToggle.addEventListener("click", toggleBookmarkPanel);
  elements.bookmarkFolderSelect.addEventListener("change", () => {
    selectedBookmarkFolderId = elements.bookmarkFolderSelect.value;
    showBookmarksOnly = Boolean(selectedBookmarkFolderId);
    render();
  });
  elements.createBookmarkFolder.addEventListener("click", createBookmarkFolderFromInput);
  elements.deleteBookmarkFolder.addEventListener("click", deleteSelectedBookmarkFolder);
  elements.bookmarkFolderName.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      createBookmarkFolderFromInput();
    }
  });
  elements.bookmarkChooserClose.addEventListener("click", closeBookmarkChooser);
  elements.bookmarkChooserCreate.addEventListener("click", createFolderFromChooser);
  elements.bookmarkChooserName.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      createFolderFromChooser();
    }
  });
  document.addEventListener("click", closeFloatingPanels);
}

fillSubjectOptions();
fillUnitOptions();
bindEvents();
render();
