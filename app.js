"use strict";

const DEFAULT_ALIGNMENT_SAMPLE_PATH = "./s_01_01_cluster1_1028reads.fasta.mafft";
const DEFAULT_FASTA_SAMPLE_PATH = "./clupea_pallasii.fa";

const BASE_COLORS = {
  A: "#d97706",
  C: "#0f766e",
  G: "#2563eb",
  T: "#dc2626",
  N: "#64748b",
  "-": "#475569",
};

const BASE_TEXT_COLORS = {
  A: "#fffaf2",
  C: "#f3fffd",
  G: "#f4f8ff",
  T: "#fff4f4",
  N: "#f8fafc",
  "-": "#f8fafc",
};

const MATCH_FILL_COLOR = "#b8b8b8";
const MATCH_GAP_FILL_COLOR = "#e0e0e0";
const MATCH_TEXT_COLOR = "#2f2f2f";
const SELECTION_FILL_COLOR = "rgba(155, 92, 20, 0.22)";
const SELECTION_STROKE_COLOR = "rgba(155, 92, 20, 0.88)";
const SEARCH_MATCH_FILL_COLOR = "rgba(245, 158, 11, 0.38)";
const SEARCH_MATCH_STROKE_COLOR = "rgba(146, 64, 14, 0.82)";
const SEARCH_ACTIVE_FILL_COLOR = "rgba(251, 191, 36, 0.52)";
const SEARCH_ACTIVE_STROKE_COLOR = "rgba(120, 53, 15, 0.95)";
const SEARCH_COLUMN_FILL_COLOR = "rgba(245, 158, 11, 0.14)";
const RULER_CONSENSUS_TOP = 34;

const ALIGNMENT_SCORES = {
  match: 2,
  mismatch: -1,
  ambiguous: 0,
  gap: -3,
};

const ALIGNMENT_METHOD_LABEL =
  "Browser progressive center-star alignment";
const EMBEDDED_ALIGNMENT_METHOD_LABEL = "Loaded embedded alignment";
const DEFAULT_CONSENSUS_HINT = "The top row shows the consensus.";
const bootstrapConfig = window.KYSEQSTUDIO_BOOTSTRAP || null;

const state = {
  data: null,
  cellWidth: 2,
  rowHeight: 18,
  startCol: 0,
  startRow: 0,
  minCellWidth: 0.2,
  maxCellWidth: 40,
  minRowHeight: 0.35,
  maxRowHeight: 32,
  drag: null,
  selection: null,
  selectionDrag: null,
  hover: null,
  busy: false,
  fastaDraftName: "",
  fastaDraftDirty: false,
  copyMode: false,
  search: createEmptySearchState(),
  lastCopiedText: "",
  lastCopiedLabel: "",
};

const refs = {};

init().catch((error) => {
  console.error(error);
  showNotice(error.message);
});

async function init() {
  collectRefs();
  bindEvents();
  observeLayout();
  updateCopyModeUI();
  syncActionAvailability();
  await loadInitialAlignment();
}

async function loadInitialAlignment() {
  if (bootstrapConfig?.defaultAlignmentText) {
    applyAlignmentText(
      bootstrapConfig.defaultAlignmentText,
      bootstrapConfig.defaultAlignmentName || "embedded-alignment.fasta",
      {
        methodLabel:
          bootstrapConfig.defaultMethodLabel || EMBEDDED_ALIGNMENT_METHOD_LABEL,
        panelHint: bootstrapConfig.defaultPanelHint || DEFAULT_CONSENSUS_HINT,
        buildSeconds:
          typeof bootstrapConfig.defaultBuildSeconds === "number"
            ? bootstrapConfig.defaultBuildSeconds
            : null,
      }
    );
    setStatus(
      bootstrapConfig.defaultStatus ||
        `${state.data.rows.length} reads, ${state.data.columnCount} aligned columns`
    );
    return;
  }

  await loadAlignmentSample();
}

function collectRefs() {
  refs.fileInput = document.getElementById("fileInput");
  refs.fastaInput = document.getElementById("fastaInput");
  refs.buildExampleButton = document.getElementById("buildExampleButton");
  refs.copyModeButton = document.getElementById("copyModeButton");
  refs.sequenceSearchInput = document.getElementById("sequenceSearchInput");
  refs.sequenceSearchButton = document.getElementById("sequenceSearchButton");
  refs.sequenceSearchClearButton = document.getElementById("sequenceSearchClearButton");
  refs.sequenceSearchStatus = document.getElementById("sequenceSearchStatus");
  refs.alignTextButton = document.getElementById("alignTextButton");
  refs.clearTextButton = document.getElementById("clearTextButton");
  refs.downloadButton = document.getElementById("downloadButton");
  refs.fitButton = document.getElementById("fitButton");
  refs.detailButton = document.getElementById("detailButton");
  refs.resetButton = document.getElementById("resetButton");
  refs.fastaEditor = document.getElementById("fastaEditor");
  refs.editorSource = document.getElementById("editorSource");
  refs.fileName = document.getElementById("fileName");
  refs.methodName = document.getElementById("methodName");
  refs.readCount = document.getElementById("readCount");
  refs.columnCount = document.getElementById("columnCount");
  refs.gapRate = document.getElementById("gapRate");
  refs.buildTime = document.getElementById("buildTime");
  refs.statusText = document.getElementById("statusText");
  refs.topRowTitle = document.getElementById("topRowTitle");
  refs.topRowMeta = document.getElementById("topRowMeta");
  refs.consensusPreview = document.getElementById("consensusPreview");
  refs.panelHint = document.getElementById("panelHint");
  refs.copyConsensusButton = document.getElementById("copyConsensusButton");
  refs.rulerCanvas = document.getElementById("rulerCanvas");
  refs.treeCanvas = document.getElementById("treeCanvas");
  refs.labelsCanvas = document.getElementById("labelsCanvas");
  refs.canvasWrap = document.getElementById("canvasWrap");
  refs.alignmentCanvas = document.getElementById("alignmentCanvas");
  refs.hoverText = document.getElementById("hoverText");
  refs.rangeText = document.getElementById("rangeText");
  refs.zoomText = document.getElementById("zoomText");
  refs.notice = document.getElementById("notice");
  refs.alignmentFileButton = refs.fileInput.closest(".file-button");
  refs.fastaFileButton = refs.fastaInput.closest(".file-button");
}

function bindEvents() {
  refs.fileInput.addEventListener("change", handleAlignmentFileSelect);
  refs.fastaInput.addEventListener("change", handleFastaFileSelect);
  refs.buildExampleButton.addEventListener("click", async () => {
    await loadFastaExample();
  });
  refs.copyModeButton.addEventListener("click", toggleCopyMode);
  refs.sequenceSearchButton.addEventListener("click", () => {
    runSequenceSearch({ advanceIfSame: true });
  });
  refs.sequenceSearchClearButton.addEventListener("click", () => {
    clearSequenceSearch();
  });
  refs.sequenceSearchInput.addEventListener("input", handleSequenceSearchInput);
  refs.sequenceSearchInput.addEventListener("keydown", handleSequenceSearchKeydown);
  refs.alignTextButton.addEventListener("click", async () => {
    await alignFastaEditorText();
  });
  refs.clearTextButton.addEventListener("click", clearFastaEditor);
  refs.fastaEditor.addEventListener("input", handleFastaEditorInput);
  refs.downloadButton.addEventListener("click", downloadCurrentAlignment);
  refs.copyConsensusButton.addEventListener("click", async () => {
    await copyFullConsensusSequence();
  });
  refs.fitButton.addEventListener("click", fitToScreen);
  refs.detailButton.addEventListener("click", zoomToBase);
  refs.resetButton.addEventListener("click", async () => {
    await loadAlignmentSample();
  });

  refs.alignmentCanvas.addEventListener("wheel", handleWheel, { passive: false });
  refs.alignmentCanvas.addEventListener("pointerdown", startDrag);
  refs.alignmentCanvas.addEventListener("pointermove", handlePointerMove);
  refs.alignmentCanvas.addEventListener("pointerup", stopDrag);
  refs.alignmentCanvas.addEventListener("pointercancel", stopDrag);
  refs.alignmentCanvas.addEventListener("pointerleave", handlePointerLeave);
  refs.rulerCanvas.addEventListener("pointerdown", handleRulerPointerDown);
  refs.rulerCanvas.addEventListener("pointermove", handleRulerPointerMove);
  refs.rulerCanvas.addEventListener("pointerup", stopRulerSelection);
  refs.rulerCanvas.addEventListener("pointercancel", stopRulerSelection);
  refs.labelsCanvas.addEventListener("click", handleLabelsClick);
  document.addEventListener("keydown", handleDocumentKeydown);
}

function observeLayout() {
  const observer = new ResizeObserver(() => {
    renderAll();
  });

  observer.observe(document.body);
  observer.observe(refs.canvasWrap);
}

async function loadAlignmentSample() {
  await runBusyTask(async () => {
    setStatus("Loading bundled MSA sample...");
    const response = await fetch(DEFAULT_ALIGNMENT_SAMPLE_PATH, { cache: "no-store" });
    if (!response.ok) {
      throw new Error(`Unable to load sample file: ${response.status}`);
    }

    const text = await response.text();
    applyAlignmentText(text, fileNameFromPath(DEFAULT_ALIGNMENT_SAMPLE_PATH), {
      methodLabel: "Loaded pre-aligned FASTA/MAFFT",
      panelHint:
        "Consensus is rebuilt from the aligned rows and pinned above the matrix. Rows are ordered by the UPGMA tree drawn at left.",
    });
  });
}

async function loadFastaExample() {
  await runBusyTask(async () => {
    setStatus("Loading clupea FASTA example...");
    const response = await fetch(DEFAULT_FASTA_SAMPLE_PATH, { cache: "no-store" });
    if (!response.ok) {
      throw new Error(`Unable to load FASTA example: ${response.status}`);
    }

    const text = await response.text();
    loadFastaTextIntoEditor(text, fileNameFromPath(DEFAULT_FASTA_SAMPLE_PATH));
  });
}

async function handleAlignmentFileSelect(event) {
  const [file] = event.target.files || [];
  event.target.value = "";
  if (!file) {
    return;
  }

  await runBusyTask(async () => {
    setStatus(`Opening aligned file: ${file.name}`);
    const text = await file.text();
    applyAlignmentText(text, file.name, {
      methodLabel: "Loaded user alignment",
      panelHint:
        "Consensus is rebuilt from the aligned rows and pinned above the matrix. Rows are ordered by the UPGMA tree drawn at left.",
    });
  });
}

async function handleFastaFileSelect(event) {
  const [file] = event.target.files || [];
  event.target.value = "";
  if (!file) {
    return;
  }

  await runBusyTask(async () => {
    const text = await file.text();
    loadFastaTextIntoEditor(text, file.name);
  });
}

function handleFastaEditorInput() {
  const hasText = refs.fastaEditor.value.trim().length > 0;
  state.fastaDraftDirty = hasText;
  updateFastaEditorMeta();
  syncActionAvailability();
}

function loadFastaTextIntoEditor(text, sourceName) {
  const normalizedText = text.trim();
  refs.fastaEditor.value = normalizedText ? `${normalizedText}\n` : "";
  state.fastaDraftName = sourceName || "pasted-fasta.fa";
  state.fastaDraftDirty = false;
  updateFastaEditorMeta();
  syncActionAvailability();
  refs.fastaEditor.focus();
  setStatus(
    `Loaded FASTA text from ${state.fastaDraftName}. Edit it if needed, then click Align FASTA Text.`
  );
}

function clearFastaEditor() {
  refs.fastaEditor.value = "";
  state.fastaDraftName = "";
  state.fastaDraftDirty = false;
  updateFastaEditorMeta();
  syncActionAvailability();
  setStatus("FASTA editor cleared.");
}

async function copyFullConsensusSequence() {
  if (!state.data?.consensus?.sequence) {
    return false;
  }

  return copyTextToClipboard(state.data.consensus.sequence, {
    label: `full consensus (${state.data.consensus.sequence.length} bp)`,
    status: "Copied full consensus sequence.",
  });
}

function toggleCopyMode() {
  if (!state.data) {
    return;
  }

  state.copyMode = !state.copyMode;
  if (!state.copyMode) {
    state.selectionDrag = null;
  }
  updateCopyModeUI();
  renderAll();
  setStatus(
    state.copyMode
      ? "Copy mode enabled. Drag across a row or the consensus track to copy sequence text."
      : "Copy mode disabled. Drag to pan the alignment."
  );
}

function updateCopyModeUI() {
  refs.copyModeButton.textContent = state.copyMode ? "Copy Mode On" : "Copy Mode Off";
  refs.copyModeButton.setAttribute("aria-pressed", state.copyMode ? "true" : "false");
  refs.copyModeButton.classList.toggle("is-active", state.copyMode);
  refs.alignmentCanvas.classList.toggle("copy-mode", state.copyMode);
  refs.rulerCanvas.classList.toggle("copy-mode", state.copyMode);
}

function createEmptySearchState() {
  return {
    query: "",
    normalizedQuery: "",
    matches: [],
    activeIndex: -1,
    matchedRows: new Set(),
  };
}

function createSearchState(query, normalizedQuery, matches) {
  return {
    query,
    normalizedQuery,
    matches,
    activeIndex: matches.length ? 0 : -1,
    matchedRows: new Set(
      matches
        .filter((match) => match.type === "row")
        .map((match) => match.row)
    ),
  };
}

function handleSequenceSearchInput() {
  const query = refs.sequenceSearchInput.value.trim();
  if (!query) {
    resetSequenceSearch({ preserveInput: true });
    renderAll();
    syncActionAvailability();
    return;
  }

  state.search = {
    ...createEmptySearchState(),
    query,
  };
  updateSequenceSearchUI();
  renderAll();
  syncActionAvailability();
}

function handleSequenceSearchKeydown(event) {
  if (event.key === "Enter") {
    event.preventDefault();
    runSequenceSearch({ advanceIfSame: true });
    return;
  }

  if (event.key === "Escape") {
    event.preventDefault();
    clearSequenceSearch();
  }
}

function runSequenceSearch({ advanceIfSame = false } = {}) {
  if (!state.data) {
    return;
  }

  hideNotice();
  const rawQuery = refs.sequenceSearchInput.value.trim();
  const normalizedQuery = normalizeSearchQuery(rawQuery);

  if (!normalizedQuery) {
    resetSequenceSearch({ preserveInput: true });
    renderAll();
    syncActionAvailability();
    setStatus("Enter A/C/G/T/N bases to search.");
    return;
  }

  if (
    advanceIfSame &&
    state.search.normalizedQuery === normalizedQuery &&
    state.search.matches.length
  ) {
    setActiveSearchMatch(state.search.activeIndex + 1);
    return;
  }

  const matches = findSequenceMatches(normalizedQuery);
  state.search = createSearchState(rawQuery, normalizedQuery, matches);
  updateSequenceSearchUI();
  syncActionAvailability();

  if (!matches.length) {
    renderAll();
    setStatus(`No matches found for ${normalizedQuery}.`);
    return;
  }

  setActiveSearchMatch(0);
}

function clearSequenceSearch({ silent = false } = {}) {
  resetSequenceSearch();
  renderAll();
  syncActionAvailability();
  if (!silent) {
    setStatus("Sequence search cleared.");
    refs.sequenceSearchInput.focus();
  }
}

function resetSequenceSearch({ preserveInput = false } = {}) {
  state.search = createEmptySearchState();
  if (!preserveInput) {
    refs.sequenceSearchInput.value = "";
  }
  updateSequenceSearchUI();
}

function updateSequenceSearchUI() {
  if (!refs.sequenceSearchStatus) {
    return;
  }

  const { matches, activeIndex, normalizedQuery } = state.search;
  if (matches.length && activeIndex >= 0) {
    refs.sequenceSearchStatus.textContent = `${activeIndex + 1} / ${matches.length}`;
    return;
  }

  if (normalizedQuery) {
    refs.sequenceSearchStatus.textContent = "0 matches";
    return;
  }

  refs.sequenceSearchStatus.textContent = refs.sequenceSearchInput.value.trim()
    ? "Ready"
    : "No search";
}

function findSequenceMatches(query) {
  const matches = [];

  for (const range of findMatchesInAlignedSequence(
    state.data.consensus.sequence,
    query
  )) {
    matches.push({
      type: "consensus",
      row: null,
      name: "Consensus",
      startCol: range.startCol,
      endCol: range.endCol,
    });
  }

  for (let row = 0; row < state.data.rows.length; row += 1) {
    const record = state.data.rows[row];
    for (const range of findMatchesInAlignedSequence(record.sequence, query)) {
      matches.push({
        type: "row",
        row,
        name: record.name,
        startCol: range.startCol,
        endCol: range.endCol,
      });
    }
  }

  return matches.map((match, index) => ({ ...match, index }));
}

function findMatchesInAlignedSequence(sequence, query) {
  const indexed = buildUngappedSequenceIndex(sequence);
  const ranges = [];
  let hit = indexed.sequence.indexOf(query);

  while (hit !== -1) {
    ranges.push({
      startCol: indexed.columns[hit],
      endCol: indexed.columns[hit + query.length - 1],
    });
    hit = indexed.sequence.indexOf(query, hit + 1);
  }

  return ranges;
}

function buildUngappedSequenceIndex(sequence) {
  const bases = [];
  const columns = [];

  for (let column = 0; column < sequence.length; column += 1) {
    const base = normalizeBase(sequence[column]);
    if (base === "-") {
      continue;
    }
    bases.push(base);
    columns.push(column);
  }

  return {
    sequence: bases.join(""),
    columns,
  };
}

function normalizeSearchQuery(value) {
  return String(value)
    .split(/\r?\n/)
    .filter((line) => !line.trim().startsWith(">"))
    .join("")
    .toUpperCase()
    .replace(/U/g, "T")
    .replace(/[^ACGTN]/g, "");
}

function setActiveSearchMatch(index) {
  const { matches } = state.search;
  if (!matches.length) {
    return false;
  }

  const activeIndex = ((index % matches.length) + matches.length) % matches.length;
  state.search.activeIndex = activeIndex;
  focusSearchMatch(matches[activeIndex]);
  updateSequenceSearchUI();
  setStatus(
    `Search ${state.search.normalizedQuery}: ${activeIndex + 1}/${matches.length} - ${describeSearchMatch(
      matches[activeIndex]
    )}.`
  );
  return true;
}

function focusSearchMatch(match) {
  if (!state.data || !match) {
    return;
  }

  const metrics = getViewportMetrics();
  if (metrics.visibleCols) {
    const matchWidth = match.endCol - match.startCol + 1;
    state.startCol = match.startCol - Math.max(0, metrics.visibleCols - matchWidth) / 2;
  }

  if (match.type === "row" && metrics.visibleRows) {
    state.startRow = match.row - metrics.visibleRows / 2 + 0.5;
  }

  clampViewport();
  renderAll();
}

function getActiveSearchMatch() {
  if (state.search.activeIndex < 0) {
    return null;
  }
  return state.search.matches[state.search.activeIndex] || null;
}

function describeSearchMatch(match) {
  const start = match.startCol + 1;
  const end = match.endCol + 1;
  if (match.type === "consensus") {
    return `consensus columns ${start}-${end}`;
  }
  return `${match.name} columns ${start}-${end}`;
}

function isSearchMatchedRow(rowIndex) {
  return state.search.matchedRows.has(rowIndex);
}

function isActiveSearchRow(rowIndex) {
  const activeMatch = getActiveSearchMatch();
  return Boolean(activeMatch?.type === "row" && activeMatch.row === rowIndex);
}

function updateFastaEditorMeta() {
  const hasText = refs.fastaEditor.value.trim().length > 0;
  if (!hasText) {
    refs.editorSource.textContent = "No FASTA loaded";
    return;
  }

  if (!state.fastaDraftName) {
    refs.editorSource.textContent = "Pasted FASTA";
    return;
  }

  refs.editorSource.textContent = state.fastaDraftDirty
    ? `${state.fastaDraftName} (edited)`
    : state.fastaDraftName;
}

function getEditorSourceName() {
  if (!state.fastaDraftName) {
    return "pasted-fasta.fa";
  }

  if (!state.fastaDraftDirty) {
    return state.fastaDraftName;
  }

  const match = /^(.*?)(\.[^.]+)?$/.exec(state.fastaDraftName);
  const stem = match?.[1] || state.fastaDraftName;
  const extension = match?.[2] || ".fa";
  return `${stem}.edited${extension}`;
}

async function alignFastaEditorText() {
  const text = refs.fastaEditor.value.trim();
  if (!text) {
    showNotice("Paste or open a FASTA file before building an alignment.");
    return;
  }

  await runBusyTask(async () => {
    await buildAlignmentFromFastaText(text, getEditorSourceName());
  });
}

async function runBusyTask(task) {
  hideNotice();
  setBusy(true);

  try {
    await task();
  } catch (error) {
    console.error(error);
    showNotice(error.message);
  } finally {
    setBusy(false);
  }
}

function applyAlignmentText(text, sourceName, options = {}) {
  state.data = parseAlignment(text, sourceName, options);
  afterDataLoaded();
}

async function buildAlignmentFromFastaText(text, sourceName) {
  const rawRecords = parseFastaRecords(text, { stripGaps: true });
  if (rawRecords.length < 2) {
    throw new Error("At least two FASTA sequences are required to build an alignment.");
  }

  const startedAt = performance.now();
  setStatus(`Preparing ${rawRecords.length} FASTA sequences...`);
  await yieldToBrowser();

  const alignedRows = await progressiveAlignRecords(rawRecords, {
    onProgress(progress) {
      setStatus(progress.message);
    },
  });
  const trimmedRows = trimSparseFlanks(alignedRows, 0.2);

  const elapsedSeconds = (performance.now() - startedAt) / 1000;

  state.data = createAlignmentData(sourceName, trimmedRows, {
    methodLabel: ALIGNMENT_METHOD_LABEL,
    buildSeconds: elapsedSeconds,
    panelHint: `Built from ${rawRecords.length} FASTA sequences in the browser. ${DEFAULT_CONSENSUS_HINT}`,
  });

  afterDataLoaded();
  setStatus(
    `Built alignment for ${rawRecords.length} sequences in ${formatSeconds(elapsedSeconds)}.`
  );
}

function afterDataLoaded() {
  state.startCol = 0;
  state.startRow = 0;
  state.selection = null;
  state.selectionDrag = null;
  resetSequenceSearch();
  updateSummary();
  fitToScreen();
  syncActionAvailability();
}

function parseAlignment(text, sourceName, options = {}) {
  const rawRecords = parseFastaRecords(text, { stripGaps: false });
  if (!rawRecords.length) {
    throw new Error("No sequences were found in the alignment file.");
  }

  const width = Math.max(...rawRecords.map((record) => record.sequence.length));
  const normalizedRecords = rawRecords.map((record) => ({
    name: record.name,
    sequence: normalizeSequence(record.sequence.padEnd(width, "-")),
    originalIndex: record.originalIndex,
  }));

  const consensusIndex = normalizedRecords.findIndex((record) =>
    /consensus/i.test(record.name)
  );

  const rowRecords =
    consensusIndex >= 0
      ? normalizedRecords.filter((_, index) => index !== consensusIndex)
      : normalizedRecords;

  if (!rowRecords.length) {
    throw new Error("At least one non-consensus sequence is required.");
  }

  return createAlignmentData(sourceName, rowRecords, {
    methodLabel: options.methodLabel || "Loaded alignment",
    buildSeconds:
      typeof options.buildSeconds === "number" ? options.buildSeconds : null,
    panelHint:
      options.panelHint || DEFAULT_CONSENSUS_HINT,
  });
}

function parseFastaRecords(text, { stripGaps } = { stripGaps: false }) {
  const records = [];
  const lines = text.split(/\r?\n/);
  let current = null;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      continue;
    }

    if (line.startsWith(">")) {
      if (current) {
        records.push(current);
      }

      current = {
        name: line.slice(1).trim() || `sequence_${records.length + 1}`,
        sequence: "",
        originalIndex: records.length,
      };
      continue;
    }

    if (!current) {
      throw new Error("The file does not look like FASTA text.");
    }

    current.sequence += line.replace(/\s+/g, "");
  }

  if (current) {
    records.push(current);
  }

  const normalized = records
    .map((record) => ({
      name: record.name,
      sequence: stripGaps
        ? normalizeUngappedSequence(record.sequence)
        : normalizeSequence(record.sequence),
      originalIndex: record.originalIndex,
    }))
    .filter((record) => record.sequence.length > 0);

  if (!normalized.length) {
    throw new Error("No sequences were found in the FASTA file.");
  }

  return normalized;
}

async function progressiveAlignRecords(records, { onProgress } = {}) {
  const { centerIndex, order } = chooseProgressiveOrder(records);
  const seed = records[centerIndex];
  const pairwiseAlignments = new Map();
  const maxInsertionsBefore = new Array(seed.sequence.length + 1).fill(0);

  if (onProgress) {
    onProgress({
      step: 0,
      total: Math.max(0, order.length - 1),
      message: `Selected seed "${seed.name}" and preparing center-star alignment...`,
    });
  }
  await yieldToBrowser();

  for (let step = 1; step < order.length; step += 1) {
    const record = records[order[step]];
    if (onProgress) {
      onProgress({
        step,
        total: order.length - 1,
        message: `Aligning ${step}/${order.length - 1}: ${record.name}`,
      });
    }

    const pair = semiGlobalAlign(seed.sequence, record.sequence);
    const decomposed = decomposeCenterAlignment(
      pair.alignedA,
      pair.alignedB,
      seed.sequence.length
    );
    pairwiseAlignments.set(record.originalIndex, decomposed);

    for (let index = 0; index < maxInsertionsBefore.length; index += 1) {
      maxInsertionsBefore[index] = Math.max(
        maxInsertionsBefore[index],
        decomposed.insertionsBefore[index].length
      );
    }

    if (step === order.length - 1 || step % 5 === 0) {
      await yieldToBrowser();
    }
  }

  const alignedCenterSequence = buildProjectedCenterSequence(
    seed.sequence,
    maxInsertionsBefore
  );

  return records
    .map((record) => {
      if (record.originalIndex === seed.originalIndex) {
        return {
          name: record.name,
          sequence: alignedCenterSequence,
          originalIndex: record.originalIndex,
          isCenter: true,
        };
      }

      return {
        name: record.name,
        sequence: buildProjectedSequence(
          pairwiseAlignments.get(record.originalIndex),
          maxInsertionsBefore
        ),
        originalIndex: record.originalIndex,
        isCenter: false,
      };
    })
    .sort((left, right) => left.originalIndex - right.originalIndex);
}

function chooseProgressiveOrder(records) {
  const k = records.length > 80 ? 5 : 4;
  const signatures = records.map((record) => buildKmerSet(record.sequence, k));
  const centerScores = new Array(records.length).fill(0);
  const sortedLengths = records
    .map((record) => record.sequence.length)
    .sort((left, right) => left - right);
  const medianLength = sortedLengths[Math.floor(sortedLengths.length / 2)];

  for (let left = 0; left < signatures.length; left += 1) {
    for (let right = left + 1; right < signatures.length; right += 1) {
      const shared = countSharedKmers(signatures[left], signatures[right]);
      centerScores[left] += shared;
      centerScores[right] += shared;
    }
  }

  let centerIndex = 0;
  for (let index = 1; index < records.length; index += 1) {
    const currentComposite =
      centerScores[index] - Math.abs(records[index].sequence.length - medianLength) * 2;
    const bestComposite =
      centerScores[centerIndex] -
      Math.abs(records[centerIndex].sequence.length - medianLength) * 2;
    const betterScore = currentComposite > bestComposite;
    const closerToMedian =
      currentComposite === bestComposite &&
      Math.abs(records[index].sequence.length - medianLength) <
        Math.abs(records[centerIndex].sequence.length - medianLength);
    if (betterScore || closerToMedian) {
      centerIndex = index;
    }
  }

  const order = records
    .map((record, index) => ({
      index,
      score:
        index === centerIndex
          ? Number.POSITIVE_INFINITY
          : countSharedKmers(signatures[centerIndex], signatures[index]),
      length: record.sequence.length,
      originalIndex: record.originalIndex,
    }))
    .sort((left, right) => {
      if (left.index === centerIndex) {
        return -1;
      }
      if (right.index === centerIndex) {
        return 1;
      }
      if (right.score !== left.score) {
        return right.score - left.score;
      }
      const leftDistance = Math.abs(left.length - records[centerIndex].sequence.length);
      const rightDistance = Math.abs(right.length - records[centerIndex].sequence.length);
      if (leftDistance !== rightDistance) {
        return leftDistance - rightDistance;
      }
      if (right.length !== left.length) {
        return right.length - left.length;
      }
      return left.originalIndex - right.originalIndex;
    })
    .map((entry) => entry.index);

  return { centerIndex, order };
}

function buildKmerSet(sequence, size) {
  const set = new Set();
  if (sequence.length <= size) {
    set.add(sequence);
    return set;
  }

  for (let index = 0; index <= sequence.length - size; index += 1) {
    set.add(sequence.slice(index, index + size));
  }

  return set;
}

function countSharedKmers(left, right) {
  const smaller = left.size <= right.size ? left : right;
  const larger = smaller === left ? right : left;
  let shared = 0;

  for (const kmer of smaller) {
    if (larger.has(kmer)) {
      shared += 1;
    }
  }

  return shared;
}

function semiGlobalAlign(sequenceA, sequenceB) {
  const lengthA = sequenceA.length;
  const lengthB = sequenceB.length;
  const rowWidth = lengthB + 1;
  const scoreMatrix = new Int32Array((lengthA + 1) * (lengthB + 1));
  const traceMatrix = new Uint8Array((lengthA + 1) * (lengthB + 1));

  for (let row = 1; row <= lengthA; row += 1) {
    traceMatrix[row * rowWidth] = 2;
  }

  for (let column = 1; column <= lengthB; column += 1) {
    traceMatrix[column] = 3;
  }

  for (let row = 1; row <= lengthA; row += 1) {
    for (let column = 1; column <= lengthB; column += 1) {
      const index = row * rowWidth + column;
      const diagonal =
        scoreMatrix[(row - 1) * rowWidth + (column - 1)] +
        baseMatchScore(sequenceA[row - 1], sequenceB[column - 1]);
      const up = scoreMatrix[(row - 1) * rowWidth + column] + ALIGNMENT_SCORES.gap;
      const left = scoreMatrix[row * rowWidth + (column - 1)] + ALIGNMENT_SCORES.gap;

      let best = diagonal;
      let direction = 1;

      if (up > best) {
        best = up;
        direction = 2;
      }

      if (left > best) {
        best = left;
        direction = 3;
      }

      scoreMatrix[index] = best;
      traceMatrix[index] = direction;
    }
  }

  let bestScore = Number.NEGATIVE_INFINITY;
  let endRow = lengthA;
  let endColumn = lengthB;

  for (let column = 0; column <= lengthB; column += 1) {
    const score = scoreMatrix[lengthA * rowWidth + column];
    if (score > bestScore) {
      bestScore = score;
      endRow = lengthA;
      endColumn = column;
    }
  }

  for (let row = 0; row <= lengthA; row += 1) {
    const score = scoreMatrix[row * rowWidth + lengthB];
    if (score > bestScore) {
      bestScore = score;
      endRow = row;
      endColumn = lengthB;
    }
  }

  const alignedA = [];
  const alignedB = [];

  for (let row = lengthA; row > endRow; row -= 1) {
    alignedA.push(sequenceA[row - 1]);
    alignedB.push("-");
  }

  for (let column = lengthB; column > endColumn; column -= 1) {
    alignedA.push("-");
    alignedB.push(sequenceB[column - 1]);
  }

  let row = endRow;
  let column = endColumn;

  while (row > 0 && column > 0) {
    const direction = traceMatrix[row * rowWidth + column];
    if (direction === 1) {
      alignedA.push(sequenceA[row - 1]);
      alignedB.push(sequenceB[column - 1]);
      row -= 1;
      column -= 1;
      continue;
    }

    if (direction === 2) {
      alignedA.push(sequenceA[row - 1]);
      alignedB.push("-");
      row -= 1;
      continue;
    }

    alignedA.push("-");
    alignedB.push(sequenceB[column - 1]);
    column -= 1;
  }

  while (row > 0) {
    alignedA.push(sequenceA[row - 1]);
    alignedB.push("-");
    row -= 1;
  }

  while (column > 0) {
    alignedA.push("-");
    alignedB.push(sequenceB[column - 1]);
    column -= 1;
  }

  alignedA.reverse();
  alignedB.reverse();

  return {
    alignedA: alignedA.join(""),
    alignedB: alignedB.join(""),
    score: bestScore,
  };
}

function baseMatchScore(leftBase, rightBase) {
  if (leftBase === rightBase) {
    return ALIGNMENT_SCORES.match;
  }

  if (leftBase === "N" || rightBase === "N") {
    return ALIGNMENT_SCORES.ambiguous;
  }

  return ALIGNMENT_SCORES.mismatch;
}

function decomposeCenterAlignment(alignedCenter, alignedSequence, centerLength) {
  const insertionsBefore = Array.from({ length: centerLength + 1 }, () => "");
  const alignedBases = new Array(centerLength).fill("-");
  let centerIndex = 0;

  for (let column = 0; column < alignedCenter.length; column += 1) {
    if (alignedCenter[column] === "-") {
      insertionsBefore[centerIndex] += alignedSequence[column];
      continue;
    }

    alignedBases[centerIndex] = alignedSequence[column];
    centerIndex += 1;
  }

  return { insertionsBefore, alignedBases };
}

function buildProjectedCenterSequence(centerSequence, maxInsertionsBefore) {
  let result = "";

  for (let index = 0; index <= centerSequence.length; index += 1) {
    result += "-".repeat(maxInsertionsBefore[index]);
    if (index < centerSequence.length) {
      result += centerSequence[index];
    }
  }

  return result;
}

function buildProjectedSequence(pairAlignment, maxInsertionsBefore) {
  let result = "";

  for (let index = 0; index < pairAlignment.insertionsBefore.length; index += 1) {
    const insertion = pairAlignment.insertionsBefore[index];
    result += insertion;
    result += "-".repeat(maxInsertionsBefore[index] - insertion.length);
    if (index < pairAlignment.alignedBases.length) {
      result += pairAlignment.alignedBases[index];
    }
  }

  return result;
}

function trimSparseFlanks(rows, minCoverageFraction) {
  if (!rows.length || !rows[0].sequence.length) {
    return rows;
  }

  const width = rows[0].sequence.length;
  const minCoverage = Math.max(1, Math.ceil(rows.length * minCoverageFraction));
  let left = 0;
  let right = width - 1;

  while (left < width && nonGapCountAt(rows, left) < minCoverage) {
    left += 1;
  }

  while (right >= left && nonGapCountAt(rows, right) < minCoverage) {
    right -= 1;
  }

  if (left === 0 && right === width - 1) {
    return rows;
  }

  return rows.map((row) => ({
    ...row,
    sequence: row.sequence.slice(left, right + 1),
  }));
}

function nonGapCountAt(rows, column) {
  let count = 0;
  for (const row of rows) {
    if (row.sequence[column] && row.sequence[column] !== "-") {
      count += 1;
    }
  }
  return count;
}

function createAlignmentData(sourceName, rows, options = {}) {
  const width = Math.max(...rows.map((row) => row.sequence.length));
  const normalizedRows = rows.map((row) => ({
    name: row.name,
    sequence: normalizeSequence(row.sequence.padEnd(width, "-")),
    originalIndex: row.originalIndex,
    isCenter: row.isCenter || false,
  }));
  const tree = buildUpgmaTree(normalizedRows);
  const orderedRows = tree.leafOrder.map((sequenceIndex) => normalizedRows[sequenceIndex]);
  const consensusSequence = normalizeSequence(
    buildConsensus(orderedRows.map((row) => row.sequence)).padEnd(width, "-")
  );

  let gapCount = 0;
  for (const row of orderedRows) {
    for (const base of row.sequence) {
      if (base === "-") {
        gapCount += 1;
      }
    }
  }

  return {
    sourceName,
    consensus: {
      name: "consensus",
      sequence: consensusSequence,
    },
    rows: orderedRows,
    tree,
    columnCount: width,
    gapRate: gapCount / (orderedRows.length * width),
    methodLabel: options.methodLabel || "Loaded alignment",
    buildSeconds:
      typeof options.buildSeconds === "number" ? options.buildSeconds : null,
    panelHint:
      options.panelHint ||
      "Consensus is rebuilt from the aligned rows, and rows are ordered by the UPGMA tree at left.",
  };
}

function buildUpgmaTree(rows) {
  const leaves = rows.map((row, sequenceIndex) => ({
    id: sequenceIndex,
    type: "leaf",
    sequenceIndex,
    name: row.name,
    height: 0,
    size: 1,
    minOriginalIndex: row.originalIndex ?? sequenceIndex,
  }));

  if (leaves.length === 1) {
    const root = leaves[0];
    const leafOrder = assignTreeRows(root);
    return {
      root,
      leafOrder,
      maxHeight: 0,
    };
  }

  const clusters = new Map(
    leaves.map((leaf) => [
      leaf.id,
      {
        id: leaf.id,
        node: leaf,
        size: 1,
        minOriginalIndex: leaf.minOriginalIndex,
      },
    ])
  );
  const distances = new Map();

  for (let left = 0; left < rows.length; left += 1) {
    for (let right = left + 1; right < rows.length; right += 1) {
      distances.set(
        pairKey(left, right),
        computeSequenceDistance(rows[left].sequence, rows[right].sequence)
      );
    }
  }

  let nextId = rows.length;

  while (clusters.size > 1) {
    const clusterIds = [...clusters.keys()];
    let bestLeft = null;
    let bestRight = null;
    let bestDistance = Number.POSITIVE_INFINITY;

    for (let leftIndex = 0; leftIndex < clusterIds.length; leftIndex += 1) {
      for (let rightIndex = leftIndex + 1; rightIndex < clusterIds.length; rightIndex += 1) {
        const leftId = clusterIds[leftIndex];
        const rightId = clusterIds[rightIndex];
        const distance = distances.get(pairKey(leftId, rightId));
        const leftCluster = clusters.get(leftId);
        const rightCluster = clusters.get(rightId);

        if (
          distance < bestDistance - 1e-12 ||
          (Math.abs(distance - bestDistance) <= 1e-12 &&
            compareClusterPairs(
              leftCluster,
              rightCluster,
              bestLeft ? clusters.get(bestLeft) : null,
              bestRight ? clusters.get(bestRight) : null
            ) < 0)
        ) {
          bestDistance = distance;
          bestLeft = leftId;
          bestRight = rightId;
        }
      }
    }

    const leftCluster = clusters.get(bestLeft);
    const rightCluster = clusters.get(bestRight);
    const [leftNode, rightNode] = orderChildNodes(
      leftCluster.node,
      rightCluster.node
    );
    const mergedNode = {
      id: nextId,
      type: "internal",
      left: leftNode,
      right: rightNode,
      height: bestDistance / 2,
      size: leftCluster.size + rightCluster.size,
      minOriginalIndex: Math.min(
        leftCluster.minOriginalIndex,
        rightCluster.minOriginalIndex
      ),
    };
    const mergedCluster = {
      id: nextId,
      node: mergedNode,
      size: mergedNode.size,
      minOriginalIndex: mergedNode.minOriginalIndex,
    };

    clusters.delete(bestLeft);
    clusters.delete(bestRight);

    for (const otherId of clusters.keys()) {
      const distanceToLeft = distances.get(pairKey(bestLeft, otherId));
      const distanceToRight = distances.get(pairKey(bestRight, otherId));
      const mergedDistance =
        (distanceToLeft * leftCluster.size + distanceToRight * rightCluster.size) /
        (leftCluster.size + rightCluster.size);
      distances.set(pairKey(nextId, otherId), mergedDistance);
    }

    clusters.set(nextId, mergedCluster);
    nextId += 1;
  }

  const root = [...clusters.values()][0].node;
  const leafOrder = assignTreeRows(root);
  return {
    root,
    leafOrder,
    maxHeight: root.height,
  };
}

function computeSequenceDistance(leftSequence, rightSequence) {
  let comparableColumns = 0;
  let differences = 0;

  for (let index = 0; index < leftSequence.length; index += 1) {
    const leftBase = normalizeBase(leftSequence[index]);
    const rightBase = normalizeBase(rightSequence[index]);

    if (leftBase === "-" && rightBase === "-") {
      continue;
    }

    comparableColumns += 1;

    if (leftBase === rightBase) {
      continue;
    }

    if (leftBase === "N" || rightBase === "N") {
      differences += 0.5;
      continue;
    }

    differences += 1;
  }

  return comparableColumns ? differences / comparableColumns : 0;
}

function pairKey(leftId, rightId) {
  return leftId < rightId ? `${leftId}:${rightId}` : `${rightId}:${leftId}`;
}

function compareClusterPairs(leftA, rightA, leftB, rightB) {
  if (!leftB || !rightB) {
    return -1;
  }

  const pairA = clusterPairSignature(leftA, rightA);
  const pairB = clusterPairSignature(leftB, rightB);

  if (pairA[0] !== pairB[0]) {
    return pairA[0] - pairB[0];
  }
  if (pairA[1] !== pairB[1]) {
    return pairA[1] - pairB[1];
  }
  if (pairA[2] !== pairB[2]) {
    return pairA[2] - pairB[2];
  }
  return pairA[3] - pairB[3];
}

function clusterPairSignature(leftCluster, rightCluster) {
  const ordered = [leftCluster, rightCluster].sort((left, right) =>
    compareClusterNodes(left.node, right.node)
  );
  return [
    ordered[0].minOriginalIndex,
    ordered[1].minOriginalIndex,
    ordered[0].size,
    ordered[1].size,
  ];
}

function orderChildNodes(leftNode, rightNode) {
  return compareClusterNodes(leftNode, rightNode) <= 0
    ? [leftNode, rightNode]
    : [rightNode, leftNode];
}

function compareClusterNodes(leftNode, rightNode) {
  if (leftNode.minOriginalIndex !== rightNode.minOriginalIndex) {
    return leftNode.minOriginalIndex - rightNode.minOriginalIndex;
  }
  if (leftNode.size !== rightNode.size) {
    return leftNode.size - rightNode.size;
  }
  return leftNode.id - rightNode.id;
}

function assignTreeRows(root) {
  const leafOrder = [];

  function walk(node) {
    if (node.type === "leaf") {
      node.rowIndex = leafOrder.length;
      node.minRowIndex = node.rowIndex;
      node.maxRowIndex = node.rowIndex;
      node.centerRow = node.rowIndex;
      leafOrder.push(node.sequenceIndex);
      return;
    }

    walk(node.left);
    walk(node.right);
    node.minRowIndex = node.left.minRowIndex;
    node.maxRowIndex = node.right.maxRowIndex;
    node.centerRow = (node.left.centerRow + node.right.centerRow) / 2;
  }

  walk(root);
  return leafOrder;
}

function normalizeSequence(sequence) {
  return sequence
    .replace(/\./g, "-")
    .replace(/[^A-Z-]/gi, "N")
    .replace(/U/gi, "T")
    .toUpperCase();
}

function normalizeUngappedSequence(sequence) {
  return sequence
    .replace(/[\.\-]/g, "")
    .replace(/[^A-Z]/gi, "N")
    .replace(/U/gi, "T")
    .toUpperCase();
}

function buildConsensus(sequences) {
  const width = sequences[0]?.length || 0;
  let consensus = "";

  for (let column = 0; column < width; column += 1) {
    const counts = new Map();

    for (const sequence of sequences) {
      const base = normalizeBase(sequence[column] || "-");
      counts.set(base, (counts.get(base) || 0) + 1);
    }

    if (!counts.size) {
      consensus += "-";
      continue;
    }

    const gapCount = counts.get("-") || 0;
    const bestNonGap = [...counts.entries()]
      .filter(([base]) => base !== "-")
      .sort((left, right) => {
        if (right[1] !== left[1]) {
          return right[1] - left[1];
        }
        return left[0].localeCompare(right[0]);
      })[0];

    if (!bestNonGap) {
      consensus += "-";
      continue;
    }

    if (gapCount > bestNonGap[1]) {
      consensus += "-";
      continue;
    }

    const [topBase] = bestNonGap;
    consensus += topBase;
  }

  return consensus;
}

function updateSummary() {
  if (!state.data) {
    return;
  }

  refs.fileName.textContent = state.data.sourceName;
  refs.methodName.textContent = state.data.methodLabel;
  refs.topRowTitle.textContent = "Consensus";
  refs.readCount.textContent = state.data.rows.length.toLocaleString();
  refs.columnCount.textContent = state.data.columnCount.toLocaleString();
  refs.gapRate.textContent = `${(state.data.gapRate * 100).toFixed(1)}%`;
  refs.buildTime.textContent =
    state.data.buildSeconds == null ? "-" : formatSeconds(state.data.buildSeconds);
  refs.panelHint.textContent = state.data.panelHint;

  if (!state.busy) {
    refs.statusText.textContent = `${state.data.rows.length} reads, ${state.data.columnCount} aligned columns`;
  }
}

function fitToScreen() {
  if (!state.data) {
    return;
  }

  const metrics = getViewportMetrics();
  if (!metrics.viewportWidth || !metrics.viewportHeight) {
    return;
  }

  state.cellWidth = Math.max(
    state.minCellWidth,
    metrics.viewportWidth / state.data.columnCount
  );
  state.rowHeight = Math.max(
    state.minRowHeight,
    metrics.viewportHeight / state.data.rows.length
  );
  state.startCol = 0;
  state.startRow = 0;
  renderAll();
}

function zoomToBase() {
  if (!state.data) {
    return;
  }

  const metrics = getViewportMetrics();
  const centerCol = state.startCol + metrics.visibleCols / 2;
  const centerRow = state.startRow + metrics.visibleRows / 2;

  state.cellWidth = 24;
  state.rowHeight = 24;
  state.startCol = centerCol - metrics.viewportWidth / (state.cellWidth * 2);
  state.startRow = centerRow - metrics.viewportHeight / (state.rowHeight * 2);
  clampViewport();
  renderAll();
}

function handleWheel(event) {
  if (!state.data || state.busy) {
    return;
  }

  event.preventDefault();

  const rect = refs.alignmentCanvas.getBoundingClientRect();
  const pointerX = event.clientX - rect.left;
  const pointerY = event.clientY - rect.top;
  const anchorCol = state.startCol + pointerX / state.cellWidth;
  const anchorRow = state.startRow + pointerY / state.rowHeight;
  const zoomFactor = Math.exp(-event.deltaY * 0.0015);

  state.cellWidth = clamp(
    state.cellWidth * zoomFactor,
    state.minCellWidth,
    state.maxCellWidth
  );
  state.rowHeight = clamp(
    state.rowHeight * zoomFactor,
    state.minRowHeight,
    state.maxRowHeight
  );
  state.startCol = anchorCol - pointerX / state.cellWidth;
  state.startRow = anchorRow - pointerY / state.rowHeight;
  clampViewport();
  renderAll();
}

function startDrag(event) {
  if (!state.data || state.busy || event.button !== 0) {
    return;
  }

  if (state.copyMode) {
    startAlignmentSelection(event);
    return;
  }

  refs.alignmentCanvas.setPointerCapture(event.pointerId);
  refs.alignmentCanvas.classList.add("is-dragging");
  state.drag = {
    pointerId: event.pointerId,
    clientX: event.clientX,
    clientY: event.clientY,
    startCol: state.startCol,
    startRow: state.startRow,
  };
  state.selection = null;
}

async function stopDrag(event) {
  if (
    state.selectionDrag &&
    state.selectionDrag.surface === "alignment" &&
    state.selectionDrag.pointerId === event.pointerId
  ) {
    await finalizeSelectionDrag();
    return;
  }

  if (state.drag && state.drag.pointerId === event.pointerId) {
    refs.alignmentCanvas.classList.remove("is-dragging");
    state.drag = null;
  }
}

function handlePointerMove(event) {
  if (!state.data) {
    return;
  }

  if (
    state.selectionDrag &&
    state.selectionDrag.surface === "alignment" &&
    state.selectionDrag.pointerId === event.pointerId
  ) {
    updateAlignmentSelection(event);
    renderAll();
    return;
  }

  if (state.drag && state.drag.pointerId === event.pointerId) {
    const deltaX = event.clientX - state.drag.clientX;
    const deltaY = event.clientY - state.drag.clientY;
    state.startCol = state.drag.startCol - deltaX / state.cellWidth;
    state.startRow = state.drag.startRow - deltaY / state.rowHeight;
    clampViewport();
    updateHover(event);
    renderAll();
    return;
  }

  updateHover(event);
  renderAll();
}

function handlePointerLeave() {
  if (!state.drag && !state.selectionDrag) {
    state.hover = null;
    updateStatusBar();
    renderAll();
  }
}

function handleRulerPointerDown(event) {
  if (!state.data || state.busy || !state.copyMode || event.button !== 0) {
    return;
  }

  const hit = getConsensusHit(event);
  if (!hit) {
    return;
  }

  refs.rulerCanvas.setPointerCapture(event.pointerId);
  state.selectionDrag = {
    surface: "ruler",
    pointerId: event.pointerId,
    anchorCol: hit.column,
  };
  state.selection = {
    type: "consensus",
    startCol: hit.column,
    endCol: hit.column,
  };
  renderAll();
}

function handleRulerPointerMove(event) {
  if (!state.data) {
    return;
  }

  if (
    state.selectionDrag &&
    state.selectionDrag.surface === "ruler" &&
    state.selectionDrag.pointerId === event.pointerId
  ) {
    updateConsensusSelection(event);
    renderAll();
  }
}

async function stopRulerSelection(event) {
  if (
    state.selectionDrag &&
    state.selectionDrag.surface === "ruler" &&
    state.selectionDrag.pointerId === event.pointerId
  ) {
    await finalizeSelectionDrag();
  }
}

function startAlignmentSelection(event) {
  const hit = getAlignmentHit(event);
  if (!hit) {
    return;
  }

  refs.alignmentCanvas.setPointerCapture(event.pointerId);
  state.selectionDrag = {
    surface: "alignment",
    pointerId: event.pointerId,
    row: hit.row,
    anchorCol: hit.column,
  };
  state.selection = {
    type: "row",
    row: hit.row,
    startCol: hit.column,
    endCol: hit.column,
  };
  renderAll();
}

function updateAlignmentSelection(event) {
  const hit = getAlignmentHit(event, {
    row: state.selectionDrag.row,
    clampToBounds: true,
  });
  if (!hit) {
    return;
  }

  state.selection = {
    type: "row",
    row: state.selectionDrag.row,
    startCol: state.selectionDrag.anchorCol,
    endCol: hit.column,
  };
}

function updateConsensusSelection(event) {
  const hit = getConsensusHit(event, { clampToBounds: true });
  if (!hit) {
    return;
  }

  state.selection = {
    type: "consensus",
    startCol: state.selectionDrag.anchorCol,
    endCol: hit.column,
  };
}

async function finalizeSelectionDrag() {
  state.selectionDrag = null;
  await copySelectionToClipboard();
  renderAll();
}

function updateHover(event) {
  if (!state.data || !event) {
    state.hover = null;
    updateStatusBar();
    return;
  }

  const rect = refs.alignmentCanvas.getBoundingClientRect();
  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;

  if (x < 0 || y < 0 || x > rect.width || y > rect.height) {
    state.hover = null;
    updateStatusBar();
    return;
  }

  const column = Math.floor(state.startCol + x / state.cellWidth);
  const row = Math.floor(state.startRow + y / state.rowHeight);

  if (
    column < 0 ||
    row < 0 ||
    column >= state.data.columnCount ||
    row >= state.data.rows.length
  ) {
    state.hover = null;
    updateStatusBar();
    return;
  }

  const record = state.data.rows[row];
  const base = record.sequence[column];
  state.hover = {
    column,
    row,
    record,
    base,
    consensus: state.data.consensus.sequence[column],
  };
  updateStatusBar();
}

async function handleLabelsClick(event) {
  if (!state.data || state.busy) {
    return;
  }

  const row = getLabelRow(event);
  if (row == null) {
    return;
  }

  const record = state.data.rows[row];
  await copyTextToClipboard(record.name, {
    label: `name ${record.name}`,
    status: `Copied sequence name: ${record.name}`,
  });
}

function handleDocumentKeydown(event) {
  if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== "c") {
    return;
  }

  const activeElement = document.activeElement;
  if (
    activeElement &&
    (activeElement.tagName === "TEXTAREA" ||
      activeElement.tagName === "INPUT" ||
      activeElement.isContentEditable)
  ) {
    return;
  }

  if (!state.selection) {
    return;
  }

  event.preventDefault();
  void copySelectionToClipboard();
}

function getAlignmentHit(event, options = {}) {
  if (!state.data) {
    return null;
  }

  const rect = refs.alignmentCanvas.getBoundingClientRect();
  if (!rect.width || !rect.height) {
    return null;
  }

  const x = clamp(event.clientX - rect.left, 0, rect.width - 1);
  const y = clamp(event.clientY - rect.top, 0, rect.height - 1);
  const rawColumn = Math.floor(state.startCol + x / state.cellWidth);
  const rawRow =
    typeof options.row === "number"
      ? options.row
      : Math.floor(state.startRow + y / state.rowHeight);

  if (
    !options.clampToBounds &&
    (rawColumn < 0 ||
      rawColumn >= state.data.columnCount ||
      rawRow < 0 ||
      rawRow >= state.data.rows.length)
  ) {
    return null;
  }

  const column = clamp(rawColumn, 0, state.data.columnCount - 1);
  const row = clamp(rawRow, 0, state.data.rows.length - 1);

  return { row, column };
}

function getConsensusHit(event, options = {}) {
  if (!state.data) {
    return null;
  }

  const rect = refs.rulerCanvas.getBoundingClientRect();
  if (!rect.width || !rect.height) {
    return null;
  }

  const x = clamp(event.clientX - rect.left, 0, rect.width - 1);
  const y = event.clientY - rect.top;
  if (y < RULER_CONSENSUS_TOP || y > rect.height) {
    return null;
  }

  const rawColumn = Math.floor(state.startCol + x / state.cellWidth);
  if (!options.clampToBounds && (rawColumn < 0 || rawColumn >= state.data.columnCount)) {
    return null;
  }

  const column = clamp(rawColumn, 0, state.data.columnCount - 1);
  return { column };
}

function getLabelRow(event) {
  if (!state.data) {
    return null;
  }

  const rect = refs.labelsCanvas.getBoundingClientRect();
  if (!rect.width || !rect.height) {
    return null;
  }

  const y = event.clientY - rect.top;
  if (y < 0 || y > rect.height) {
    return null;
  }

  const row = Math.floor(state.startRow + y / state.rowHeight);
  if (row < 0 || row >= state.data.rows.length) {
    return null;
  }

  return row;
}

function clampViewport() {
  if (!state.data) {
    return;
  }

  const metrics = getViewportMetrics();
  const maxCol = Math.max(0, state.data.columnCount - metrics.visibleCols);
  const maxRow = Math.max(0, state.data.rows.length - metrics.visibleRows);
  state.startCol = clamp(state.startCol, 0, maxCol);
  state.startRow = clamp(state.startRow, 0, maxRow);
}

function renderAll() {
  if (!state.data) {
    return;
  }

  clampViewport();
  updateConsensusHeader();
  drawRuler();
  drawTree();
  drawLabels();
  drawAlignment();
  updateStatusBar();
}

function getNormalizedSelection() {
  if (!state.selection) {
    return null;
  }

  return {
    ...state.selection,
    startCol: Math.min(state.selection.startCol, state.selection.endCol),
    endCol: Math.max(state.selection.startCol, state.selection.endCol),
  };
}

function isSelectedRow(rowIndex) {
  const selection = getNormalizedSelection();
  return Boolean(selection && selection.type === "row" && selection.row === rowIndex);
}

function drawRuler() {
  const ctx = setupCanvas(refs.rulerCanvas);
  const width = refs.rulerCanvas.clientWidth;
  const height = refs.rulerCanvas.clientHeight;
  ctx.clearRect(0, 0, width, height);

  if (!width || !height) {
    return;
  }

  ctx.fillStyle = "#fffdfa";
  ctx.fillRect(0, 0, width, height);

  const start = Math.max(0, Math.floor(state.startCol));
  const end = Math.min(
    state.data.columnCount,
    Math.ceil(state.startCol + width / state.cellWidth)
  );
  const consensusTop = RULER_CONSENSUS_TOP;
  const consensusHeight = height - consensusTop;

  for (let column = start; column < end; column += 1) {
    const x = (column - state.startCol) * state.cellWidth;
    const base = normalizeBase(state.data.consensus.sequence[column]);
    ctx.fillStyle = baseColor(base);
    ctx.globalAlpha = 0.9;
    ctx.fillRect(x, consensusTop, state.cellWidth + 0.6, consensusHeight);
  }

  drawConsensusSearchHighlights(ctx, start, end, consensusTop, consensusHeight);

  ctx.globalAlpha = 1;
  const tickStep = chooseTickStep(state.cellWidth);
  ctx.strokeStyle = "rgba(29, 39, 51, 0.16)";
  ctx.fillStyle = "#5f6874";
  ctx.lineWidth = 1;
  ctx.font = '12px "Cascadia Mono", Consolas, monospace';
  ctx.textBaseline = "middle";

  for (let column = 0; column <= state.data.columnCount; column += tickStep) {
    if (column < start || column > end) {
      continue;
    }

    const x = (column - state.startCol) * state.cellWidth;
    ctx.beginPath();
    ctx.moveTo(x + 0.5, 8);
    ctx.lineTo(x + 0.5, 28);
    ctx.stroke();
    ctx.fillText(String(column + 1), x + 4, 16);
  }

  if (state.cellWidth >= 14) {
    ctx.font = `600 ${Math.min(14, state.rowHeight * 0.58)}px "Cascadia Mono", Consolas, monospace`;
    ctx.textAlign = "center";
    for (let column = start; column < end; column += 1) {
      const x = (column - state.startCol) * state.cellWidth;
      const base = normalizeBase(state.data.consensus.sequence[column]);
      ctx.fillStyle = baseTextColor(base);
      ctx.fillText(base, x + state.cellWidth / 2, consensusTop + consensusHeight / 2 + 1);
    }
    ctx.textAlign = "start";
  }

  if (state.hover) {
    const x = (state.hover.column - state.startCol) * state.cellWidth;
    ctx.fillStyle = "rgba(29, 39, 51, 0.08)";
    ctx.fillRect(x, 0, state.cellWidth, height);
    ctx.strokeStyle = "rgba(29, 39, 51, 0.55)";
    ctx.strokeRect(
      x + 0.5,
      consensusTop + 0.5,
      Math.max(1, state.cellWidth - 1),
      Math.max(1, consensusHeight - 1)
    );
  }

  const selection = getNormalizedSelection();
  if (selection) {
    const left = (selection.startCol - state.startCol) * state.cellWidth;
    const selectionWidth = (selection.endCol - selection.startCol + 1) * state.cellWidth;
    ctx.fillStyle = SELECTION_FILL_COLOR;
    ctx.fillRect(left, consensusTop, selectionWidth, consensusHeight);
    ctx.strokeStyle = SELECTION_STROKE_COLOR;
    ctx.lineWidth = 1.2;
    ctx.strokeRect(
      left + 0.5,
      consensusTop + 0.5,
      Math.max(1, selectionWidth - 1),
      Math.max(1, consensusHeight - 1)
    );
  }
}

function drawConsensusSearchHighlights(ctx, visibleStart, visibleEnd, top, height) {
  const activeMatch = getActiveSearchMatch();

  for (const match of state.search.matches) {
    if (match.type !== "consensus" || !rangesOverlap(match, visibleStart, visibleEnd - 1)) {
      continue;
    }

    const leftCol = Math.max(match.startCol, visibleStart);
    const rightCol = Math.min(match.endCol, visibleEnd - 1);
    const x = (leftCol - state.startCol) * state.cellWidth;
    const width = (rightCol - leftCol + 1) * state.cellWidth;
    const isActive = activeMatch?.index === match.index;

    ctx.fillStyle = isActive ? SEARCH_ACTIVE_FILL_COLOR : SEARCH_MATCH_FILL_COLOR;
    ctx.fillRect(x, top, width, height);
    ctx.strokeStyle = isActive ? SEARCH_ACTIVE_STROKE_COLOR : SEARCH_MATCH_STROKE_COLOR;
    ctx.lineWidth = isActive ? 1.5 : 1;
    ctx.strokeRect(
      x + 0.5,
      top + 0.5,
      Math.max(1, width - 1),
      Math.max(1, height - 1)
    );
  }
}

function drawTree() {
  const ctx = setupCanvas(refs.treeCanvas);
  const width = refs.treeCanvas.clientWidth;
  const height = refs.treeCanvas.clientHeight;
  ctx.clearRect(0, 0, width, height);

  if (!width || !height || !state.data?.tree?.root) {
    return;
  }

  ctx.fillStyle = "#fffdfa";
  ctx.fillRect(0, 0, width, height);

  const visibleStart = Math.max(0, Math.floor(state.startRow));
  const visibleEnd = Math.min(
    state.data.rows.length,
    Math.ceil(state.startRow + height / state.rowHeight)
  );

  for (let rowIndex = visibleStart; rowIndex < visibleEnd; rowIndex += 1) {
    const y = (rowIndex - state.startRow) * state.rowHeight;
    if (rowIndex % 2 === 0) {
      ctx.fillStyle = "rgba(29, 39, 51, 0.03)";
      ctx.fillRect(0, y, width, state.rowHeight);
    }

    if (state.hover && state.hover.row === rowIndex) {
      ctx.fillStyle = "rgba(29, 39, 51, 0.08)";
      ctx.fillRect(0, y, width, state.rowHeight);
    }
  }

  const paddingLeft = 14;
  const paddingRight = 12;
  const innerWidth = Math.max(16, width - paddingLeft - paddingRight);
  const maxHeight = Math.max(state.data.tree.maxHeight, 0.001);

  ctx.strokeStyle = "#7f8b96";
  ctx.lineWidth = Math.max(1, Math.min(2, state.rowHeight * 0.16));
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  function nodeX(node) {
    if (node.type === "leaf") {
      return width - paddingRight;
    }
    return paddingLeft + innerWidth * (1 - node.height / maxHeight);
  }

  function nodeY(node) {
    return (node.centerRow - state.startRow + 0.5) * state.rowHeight;
  }

  function drawNode(node) {
    if (node.maxRowIndex < visibleStart - 1 || node.minRowIndex > visibleEnd) {
      return;
    }

    if (node.type === "leaf") {
      return;
    }

    drawNode(node.left);
    drawNode(node.right);

    const parentX = nodeX(node);
    const leftX = nodeX(node.left);
    const rightX = nodeX(node.right);
    const leftY = nodeY(node.left);
    const rightY = nodeY(node.right);

    ctx.beginPath();
    ctx.moveTo(parentX, leftY);
    ctx.lineTo(parentX, rightY);
    ctx.moveTo(parentX, leftY);
    ctx.lineTo(leftX, leftY);
    ctx.moveTo(parentX, rightY);
    ctx.lineTo(rightX, rightY);
    ctx.stroke();
  }

  drawNode(state.data.tree.root);
}

function drawLabels() {
  const ctx = setupCanvas(refs.labelsCanvas);
  const width = refs.labelsCanvas.clientWidth;
  const height = refs.labelsCanvas.clientHeight;
  ctx.clearRect(0, 0, width, height);

  if (!width || !height) {
    return;
  }

  ctx.fillStyle = "#fffdfa";
  ctx.fillRect(0, 0, width, height);
  ctx.font = '12px "Cascadia Mono", Consolas, monospace';
  ctx.textBaseline = "middle";

  const start = Math.max(0, Math.floor(state.startRow));
  const end = Math.min(
    state.data.rows.length,
    Math.ceil(state.startRow + height / state.rowHeight)
  );

  for (let rowIndex = start; rowIndex < end; rowIndex += 1) {
    const y = (rowIndex - state.startRow) * state.rowHeight;
    if (rowIndex % 2 === 0) {
      ctx.fillStyle = "rgba(29, 39, 51, 0.03)";
      ctx.fillRect(0, y, width, state.rowHeight);
    }

    if (state.hover && state.hover.row === rowIndex) {
      ctx.fillStyle = "rgba(29, 39, 51, 0.08)";
      ctx.fillRect(0, y, width, state.rowHeight);
    }

    if (isSearchMatchedRow(rowIndex)) {
      ctx.fillStyle = isActiveSearchRow(rowIndex)
        ? "rgba(245, 158, 11, 0.22)"
        : "rgba(245, 158, 11, 0.11)";
      ctx.fillRect(0, y, width, state.rowHeight);
    }

    if (isSelectedRow(rowIndex)) {
      ctx.fillStyle = "rgba(155, 92, 20, 0.12)";
      ctx.fillRect(0, y, width, state.rowHeight);
    }

    if (state.rowHeight >= 8) {
      ctx.fillStyle = "#20303a";
      const label = ellipsizeText(ctx, state.data.rows[rowIndex].name, width - 16);
      ctx.fillText(label, 10, y + state.rowHeight / 2);
    }
  }
}

function drawAlignment() {
  const ctx = setupCanvas(refs.alignmentCanvas);
  const width = refs.alignmentCanvas.clientWidth;
  const height = refs.alignmentCanvas.clientHeight;
  ctx.clearRect(0, 0, width, height);

  if (!width || !height) {
    return;
  }

  ctx.fillStyle = "#f8f5ef";
  ctx.fillRect(0, 0, width, height);

  const selection = getNormalizedSelection();

  const firstRow = Math.max(0, Math.floor(state.startRow));
  const lastRow = Math.min(
    state.data.rows.length,
    Math.ceil(state.startRow + height / state.rowHeight)
  );
  const firstColumn = Math.max(0, Math.floor(state.startCol));
  const lastColumn = Math.min(
    state.data.columnCount,
    Math.ceil(state.startCol + width / state.cellWidth)
  );

  for (let rowIndex = firstRow; rowIndex < lastRow; rowIndex += 1) {
    const y = (rowIndex - state.startRow) * state.rowHeight;
    if (rowIndex % 2 === 0) {
      ctx.fillStyle = "rgba(29, 39, 51, 0.018)";
      ctx.fillRect(0, y, width, state.rowHeight);
    }

    const sequence = state.data.rows[rowIndex].sequence;

    for (let columnIndex = firstColumn; columnIndex < lastColumn; columnIndex += 1) {
      const x = (columnIndex - state.startCol) * state.cellWidth;
      const base = normalizeBase(sequence[columnIndex]);
      const consensusBase = state.data.consensus.sequence[columnIndex];
      ctx.fillStyle = cellFillColor(base, consensusBase);
      ctx.globalAlpha = 1;
      ctx.fillRect(x, y, state.cellWidth + 0.5, state.rowHeight + 0.5);
    }
  }

  ctx.globalAlpha = 1;

  drawAlignmentSearchHighlights(
    ctx,
    width,
    height,
    firstRow,
    lastRow,
    firstColumn,
    lastColumn
  );

  if (selection) {
    const left = (selection.startCol - state.startCol) * state.cellWidth;
    const selectionWidth = (selection.endCol - selection.startCol + 1) * state.cellWidth;
    ctx.fillStyle = SELECTION_FILL_COLOR;
    if (selection.type === "row") {
      const top = (selection.row - state.startRow) * state.rowHeight;
      ctx.fillRect(left, top, selectionWidth, state.rowHeight);
      ctx.strokeStyle = SELECTION_STROKE_COLOR;
      ctx.lineWidth = 1.2;
      ctx.strokeRect(
        left + 0.5,
        top + 0.5,
        Math.max(1, selectionWidth - 1),
        Math.max(1, state.rowHeight - 1)
      );
    } else {
      ctx.fillRect(left, 0, selectionWidth, height);
      ctx.strokeStyle = SELECTION_STROKE_COLOR;
      ctx.lineWidth = 1.2;
      ctx.strokeRect(left + 0.5, 0.5, Math.max(1, selectionWidth - 1), Math.max(1, height - 1));
    }
  }

  if (state.cellWidth >= 12 && state.rowHeight >= 14) {
    ctx.font = `600 ${Math.min(14, state.rowHeight * 0.6)}px "Cascadia Mono", Consolas, monospace`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    for (let rowIndex = firstRow; rowIndex < lastRow; rowIndex += 1) {
      const sequence = state.data.rows[rowIndex].sequence;
      const y = (rowIndex - state.startRow) * state.rowHeight;

      for (let columnIndex = firstColumn; columnIndex < lastColumn; columnIndex += 1) {
        const x = (columnIndex - state.startCol) * state.cellWidth;
        const base = normalizeBase(sequence[columnIndex]);
        const consensusBase = state.data.consensus.sequence[columnIndex];
        ctx.fillStyle = cellTextColor(base, consensusBase);
        ctx.fillText(base, x + state.cellWidth / 2, y + state.rowHeight / 2 + 1);
      }
    }

    ctx.textAlign = "start";
  }

  if (state.cellWidth >= 7 && state.rowHeight >= 8) {
    ctx.strokeStyle = "rgba(255, 255, 255, 0.22)";
    ctx.lineWidth = 1;

    for (let columnIndex = firstColumn; columnIndex < lastColumn; columnIndex += 1) {
      const x = (columnIndex - state.startCol) * state.cellWidth;
      ctx.beginPath();
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, height);
      ctx.stroke();
    }

    for (let rowIndex = firstRow; rowIndex < lastRow; rowIndex += 1) {
      const y = (rowIndex - state.startRow) * state.rowHeight;
      ctx.beginPath();
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(width, y + 0.5);
      ctx.stroke();
    }
  }

  if (state.hover) {
    const x = (state.hover.column - state.startCol) * state.cellWidth;
    const y = (state.hover.row - state.startRow) * state.rowHeight;

    ctx.fillStyle = "rgba(29, 39, 51, 0.05)";
    ctx.fillRect(x, 0, state.cellWidth, height);
    ctx.fillRect(0, y, width, state.rowHeight);

    ctx.strokeStyle = "rgba(29, 39, 51, 0.76)";
    ctx.lineWidth = 1.2;
    ctx.strokeRect(
      x + 0.5,
      y + 0.5,
      Math.max(1, state.cellWidth - 1),
      Math.max(1, state.rowHeight - 1)
    );
  }
}

function drawAlignmentSearchHighlights(
  ctx,
  width,
  height,
  firstRow,
  lastRow,
  firstColumn,
  lastColumn
) {
  if (!state.search.matches.length) {
    return;
  }

  const activeMatch = getActiveSearchMatch();

  for (const match of state.search.matches) {
    if (!rangesOverlap(match, firstColumn, lastColumn - 1)) {
      continue;
    }

    if (match.type === "row" && (match.row < firstRow || match.row >= lastRow)) {
      continue;
    }

    const leftCol = Math.max(match.startCol, firstColumn);
    const rightCol = Math.min(match.endCol, lastColumn - 1);
    const x = (leftCol - state.startCol) * state.cellWidth;
    const matchWidth = (rightCol - leftCol + 1) * state.cellWidth;
    const isActive = activeMatch?.index === match.index;

    if (match.type === "consensus") {
      ctx.fillStyle = isActive ? SEARCH_MATCH_FILL_COLOR : SEARCH_COLUMN_FILL_COLOR;
      ctx.fillRect(x, 0, matchWidth, height);
      if (isActive) {
        ctx.strokeStyle = SEARCH_ACTIVE_STROKE_COLOR;
        ctx.lineWidth = 1.3;
        ctx.strokeRect(x + 0.5, 0.5, Math.max(1, matchWidth - 1), Math.max(1, height - 1));
      }
      continue;
    }

    const y = (match.row - state.startRow) * state.rowHeight;
    ctx.fillStyle = isActive ? SEARCH_ACTIVE_FILL_COLOR : SEARCH_MATCH_FILL_COLOR;
    ctx.fillRect(x, y, matchWidth, state.rowHeight);
    ctx.strokeStyle = isActive ? SEARCH_ACTIVE_STROKE_COLOR : SEARCH_MATCH_STROKE_COLOR;
    ctx.lineWidth = isActive ? 1.4 : 1;
    ctx.strokeRect(
      x + 0.5,
      y + 0.5,
      Math.max(1, matchWidth - 1),
      Math.max(1, state.rowHeight - 1)
    );
  }
}

function updateStatusBar() {
  if (!state.data) {
    return;
  }

  const metrics = getViewportMetrics();
  const columnStart = Math.floor(state.startCol) + 1;
  const columnEnd = Math.min(
    state.data.columnCount,
    Math.ceil(state.startCol + metrics.visibleCols)
  );
  const rowStart = Math.floor(state.startRow) + 1;
  const rowEnd = Math.min(
    state.data.rows.length,
    Math.ceil(state.startRow + metrics.visibleRows)
  );

  refs.rangeText.textContent = `Columns ${columnStart}-${columnEnd} | Rows ${rowStart}-${rowEnd}`;
  refs.zoomText.textContent = `Zoom ${state.cellWidth.toFixed(2)} px/base`;

  if (state.busy) {
    refs.hoverText.textContent = "Alignment build in progress...";
    return;
  }

  const selection = getNormalizedSelection();
  if (selection) {
    refs.hoverText.textContent = `Selected ${describeSelection(selection)}`;
    return;
  }

  if (!state.hover) {
    if (state.search.matches.length) {
      const activeMatch = getActiveSearchMatch();
      refs.hoverText.textContent = activeMatch
        ? `Search ${state.search.normalizedQuery}: ${state.search.activeIndex + 1}/${state.search.matches.length} | ${describeSearchMatch(activeMatch)}`
        : `Search ${state.search.normalizedQuery}: ${state.search.matches.length} matches.`;
      return;
    }

    if (state.search.normalizedQuery) {
      refs.hoverText.textContent = `Search ${state.search.normalizedQuery}: no matches.`;
      return;
    }

    refs.hoverText.textContent = state.copyMode
      ? "Copy mode: click a name to copy it, or drag across sequence cells to copy bases."
      : "Hover a cell to inspect a base.";
    return;
  }

  const mismatch = isConsensusMatch(state.hover.base, state.hover.consensus)
    ? "match"
    : "mismatch";
  refs.hoverText.textContent = `${state.hover.record.name} | column ${state.hover.column + 1} | base ${state.hover.base} | consensus ${state.hover.consensus} | ${mismatch}`;
}

function getViewportMetrics() {
  const viewportWidth = refs.canvasWrap.clientWidth;
  const viewportHeight = refs.canvasWrap.clientHeight;

  return {
    viewportWidth,
    viewportHeight,
    visibleCols: viewportWidth / state.cellWidth,
    visibleRows: viewportHeight / state.rowHeight,
  };
}

function setupCanvas(canvas) {
  const width = Math.max(1, Math.floor(canvas.clientWidth));
  const height = Math.max(1, Math.floor(canvas.clientHeight));
  const ratio = window.devicePixelRatio || 1;
  const scaledWidth = Math.round(width * ratio);
  const scaledHeight = Math.round(height * ratio);

  if (canvas.width !== scaledWidth || canvas.height !== scaledHeight) {
    canvas.width = scaledWidth;
    canvas.height = scaledHeight;
  }

  const ctx = canvas.getContext("2d");
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.imageSmoothingEnabled = false;
  return ctx;
}

async function copySelectionToClipboard() {
  const selection = getNormalizedSelection();
  if (!selection || !state.data) {
    return false;
  }

  const text = getSelectionText(selection);
  if (!text) {
    return false;
  }

  const label = describeSelection(selection);
  return copyTextToClipboard(text, {
    label,
    status: `Copied ${label}.`,
  });
}

function getSelectionText(selection) {
  if (selection.type === "consensus") {
    return state.data.consensus.sequence.slice(selection.startCol, selection.endCol + 1);
  }

  return state.data.rows[selection.row].sequence.slice(selection.startCol, selection.endCol + 1);
}

function describeSelection(selection) {
  const start = selection.startCol + 1;
  const end = selection.endCol + 1;
  const length = selection.endCol - selection.startCol + 1;

  if (selection.type === "consensus") {
    return `consensus columns ${start}-${end} (${length} bp)`;
  }

  const record = state.data.rows[selection.row];
  return `${record.name} columns ${start}-${end} (${length} bp)`;
}

async function copyTextToClipboard(text, details = {}) {
  if (!text) {
    return false;
  }

  let copied = false;

  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      copied = true;
    }
  } catch (error) {
    console.warn("Clipboard API copy failed, falling back.", error);
  }

  if (!copied) {
    copied = fallbackCopyText(text);
  }

  if (!copied) {
    showNotice("Copy failed. Your browser blocked clipboard access.");
    return false;
  }

  state.lastCopiedText = text;
  state.lastCopiedLabel = details.label || "";
  if (details.status) {
    setStatus(details.status);
  }
  updateStatusBar();
  return true;
}

function fallbackCopyText(text) {
  const helper = document.createElement("textarea");
  helper.value = text;
  helper.setAttribute("readonly", "true");
  helper.style.position = "fixed";
  helper.style.left = "-9999px";
  helper.style.top = "0";
  document.body.appendChild(helper);
  helper.select();

  let copied = false;
  try {
    copied = document.execCommand("copy");
  } finally {
    helper.remove();
  }

  return copied;
}

function baseColor(base) {
  return BASE_COLORS[normalizeBase(base)] || BASE_COLORS.N;
}

function baseTextColor(base) {
  return BASE_TEXT_COLORS[normalizeBase(base)] || BASE_TEXT_COLORS.N;
}

function cellFillColor(base, consensusBase) {
  if (isConsensusMatch(base, consensusBase)) {
    return normalizeBase(base) === "-" ? MATCH_GAP_FILL_COLOR : MATCH_FILL_COLOR;
  }

  return baseColor(base);
}

function cellTextColor(base, consensusBase) {
  if (isConsensusMatch(base, consensusBase)) {
    return MATCH_TEXT_COLOR;
  }

  return baseTextColor(base);
}

function isConsensusMatch(base, consensusBase) {
  return normalizeBase(base) === normalizeBase(consensusBase);
}

function normalizeBase(base) {
  if (!base) {
    return "-";
  }

  const normalized = String(base).toUpperCase();
  return BASE_COLORS[normalized] ? normalized : "N";
}

function chooseTickStep(cellWidth) {
  const steps = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000];
  return steps.find((step) => step * cellWidth >= 72) || 1000;
}

function ellipsizeText(ctx, text, maxWidth) {
  if (ctx.measureText(text).width <= maxWidth) {
    return text;
  }

  let end = text.length;
  while (end > 1 && ctx.measureText(`${text.slice(0, end)}...`).width > maxWidth) {
    end -= 1;
  }
  return `${text.slice(0, end)}...`;
}

function rangesOverlap(range, visibleStart, visibleEnd) {
  return range.endCol >= visibleStart && range.startCol <= visibleEnd;
}

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function setBusy(isBusy) {
  state.busy = isBusy;
  syncActionAvailability();
  updateStatusBar();
}

function syncActionAvailability() {
  const hasData = Boolean(state.data);
  const hasEditorText = refs.fastaEditor.value.trim().length > 0;
  const hasSearchInput = refs.sequenceSearchInput.value.trim().length > 0;
  const disabled = state.busy;

  refs.fileInput.disabled = disabled;
  refs.fastaInput.disabled = disabled;
  refs.buildExampleButton.disabled = disabled;
  refs.sequenceSearchInput.disabled = !hasData || disabled;
  refs.sequenceSearchButton.disabled = !hasData || disabled || !hasSearchInput;
  refs.sequenceSearchClearButton.disabled =
    !hasData || disabled || (!hasSearchInput && !state.search.matches.length);
  refs.copyModeButton.disabled = !hasData || disabled;
  refs.copyConsensusButton.disabled = !hasData || disabled;
  refs.alignTextButton.disabled = disabled || !hasEditorText;
  refs.clearTextButton.disabled = disabled || !hasEditorText;
  refs.fastaEditor.disabled = disabled;
  refs.resetButton.disabled = disabled;
  refs.fitButton.disabled = !hasData || disabled;
  refs.detailButton.disabled = !hasData || disabled;
  refs.downloadButton.disabled = !hasData || disabled;

  refs.alignmentFileButton.classList.toggle("is-disabled", disabled);
  refs.fastaFileButton.classList.toggle("is-disabled", disabled);
  updateCopyModeUI();
  updateSequenceSearchUI();
}

function setStatus(message) {
  refs.statusText.textContent = message;
}

function updateConsensusHeader() {
  if (!state.data) {
    refs.topRowMeta.textContent = "Columns 1-1";
    refs.consensusPreview.textContent = "-";
    return;
  }

  const metrics = getViewportMetrics();
  const startColumn = Math.max(0, Math.floor(state.startCol));
  const endColumn = Math.min(
    state.data.columnCount,
    Math.ceil(state.startCol + metrics.visibleCols)
  );
  const visibleConsensus = state.data.consensus.sequence.slice(startColumn, endColumn);

  refs.topRowMeta.textContent = `Columns ${startColumn + 1}-${Math.max(
    startColumn + 1,
    endColumn
  )}`;
  refs.consensusPreview.textContent = formatConsensusPreview(visibleConsensus);
}

function showNotice(message) {
  refs.notice.hidden = false;
  refs.notice.textContent = message;
}

function hideNotice() {
  refs.notice.hidden = true;
  refs.notice.textContent = "";
}

function fileNameFromPath(path) {
  const parts = path.split(/[\\/]/);
  return parts[parts.length - 1] || path;
}

function formatSeconds(seconds) {
  return `${seconds.toFixed(seconds >= 10 ? 1 : 2)} s`;
}

function formatConsensusPreview(sequence) {
  if (!sequence) {
    return "-";
  }

  const maxLength = 72;
  if (sequence.length <= maxLength) {
    return groupBases(sequence);
  }

  return `${groupBases(sequence.slice(0, maxLength))}...`;
}

function groupBases(sequence) {
  return sequence.replace(/(.{10})/g, "$1 ").trim();
}

function yieldToBrowser() {
  return new Promise((resolve) => {
    requestAnimationFrame(() => resolve());
  });
}

function serializeAlignment(data) {
  const lines = [];
  lines.push(`>${data.consensus.name}`);
  lines.push(...wrapSequence(data.consensus.sequence, 80));

  for (const row of data.rows) {
    lines.push(`>${row.name}`);
    lines.push(...wrapSequence(row.sequence, 80));
  }

  return `${lines.join("\n")}\n`;
}

function wrapSequence(sequence, width) {
  const chunks = [];
  for (let index = 0; index < sequence.length; index += width) {
    chunks.push(sequence.slice(index, index + width));
  }
  return chunks;
}

function downloadCurrentAlignment() {
  if (!state.data) {
    return;
  }

  const alignmentText = serializeAlignment(state.data);
  const blob = new Blob([alignmentText], { type: "text/plain;charset=utf-8" });
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  anchor.download = createDownloadName(state.data.sourceName);
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(objectUrl);
}

function createDownloadName(sourceName) {
  const cleaned = sourceName.replace(/\.[^.]+$/, "");
  return `${cleaned}.aligned.fasta`;
}

window.__alignmentViewerApp = {
  loadAlignmentText(text, sourceName, options = {}) {
    hideNotice();
    applyAlignmentText(text, sourceName, {
      methodLabel: options.methodLabel || EMBEDDED_ALIGNMENT_METHOD_LABEL,
      panelHint: options.panelHint || DEFAULT_CONSENSUS_HINT,
      buildSeconds:
        typeof options.buildSeconds === "number" ? options.buildSeconds : null,
    });
    setStatus(
      options.status ||
        `${state.data.rows.length} reads, ${state.data.columnCount} aligned columns`
    );
    return {
      sourceName: state.data.sourceName,
      rowCount: state.data.rows.length,
      columnCount: state.data.columnCount,
    };
  },
};

window.__alignmentViewerTest = {
  getData() {
    if (!state.data) {
      return null;
    }

    return {
      sourceName: state.data.sourceName,
      methodLabel: state.data.methodLabel,
      consensus: state.data.consensus.sequence,
      treeMaxHeight: state.data.tree?.maxHeight ?? 0,
      rows: state.data.rows.map((row) => ({
        name: row.name,
        sequence: row.sequence,
      })),
    };
  },
  getState() {
    if (!state.data) {
      return null;
    }

    return {
      busy: state.busy,
      cellWidth: state.cellWidth,
      rowHeight: state.rowHeight,
      startCol: state.startCol,
      startRow: state.startRow,
      columnCount: state.data.columnCount,
      rowCount: state.data.rows.length,
      sourceName: state.data.sourceName,
      methodLabel: state.data.methodLabel,
      treeMaxHeight: state.data.tree?.maxHeight ?? 0,
    };
  },
  async buildExample() {
    await loadFastaExample();
    await alignFastaEditorText();
    return this.getState();
  },
  getEditorState() {
    return {
      text: refs.fastaEditor.value,
      sourceLabel: refs.editorSource.textContent,
      draftName: state.fastaDraftName,
      dirty: state.fastaDraftDirty,
    };
  },
  async loadExampleText() {
    await loadFastaExample();
    return this.getEditorState();
  },
  async alignEditor() {
    await alignFastaEditorText();
    return this.getState();
  },
  getInteractionState() {
    return {
      copyMode: state.copyMode,
      selection: getNormalizedSelection(),
      lastCopiedText: state.lastCopiedText,
      lastCopiedLabel: state.lastCopiedLabel,
    };
  },
  searchSequence(query) {
    refs.sequenceSearchInput.value = query;
    runSequenceSearch();
    return this.getSearchState();
  },
  nextSearchResult() {
    setActiveSearchMatch(state.search.activeIndex + 1);
    return this.getSearchState();
  },
  clearSearch() {
    clearSequenceSearch({ silent: true });
    return this.getSearchState();
  },
  getSearchState() {
    return {
      query: state.search.query,
      normalizedQuery: state.search.normalizedQuery,
      activeIndex: state.search.activeIndex,
      status: refs.sequenceSearchStatus.textContent,
      matches: state.search.matches.map((match) => ({
        type: match.type,
        row: match.row,
        name: match.name,
        startCol: match.startCol,
        endCol: match.endCol,
      })),
    };
  },
  setCopyMode(enabled) {
    state.copyMode = Boolean(enabled);
    updateCopyModeUI();
    updateStatusBar();
    renderAll();
    return this.getInteractionState();
  },
  setView(view = {}) {
    if (!state.data) {
      return null;
    }

    if (typeof view.cellWidth === "number") {
      state.cellWidth = clamp(view.cellWidth, state.minCellWidth, state.maxCellWidth);
    }

    if (typeof view.rowHeight === "number") {
      state.rowHeight = clamp(view.rowHeight, state.minRowHeight, state.maxRowHeight);
    }

    if (typeof view.startCol === "number") {
      state.startCol = view.startCol;
    }

    if (typeof view.startRow === "number") {
      state.startRow = view.startRow;
    }

    clampViewport();
    renderAll();
    return this.getState();
  },
};
