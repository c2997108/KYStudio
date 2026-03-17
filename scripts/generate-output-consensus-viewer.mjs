#!/usr/bin/env node

import { readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";

const workspaceDir = process.cwd();
const inputDir = path.resolve(
  workspaceDir,
  process.argv[2] || "output-consensus-alignments"
);
const outputPath = path.resolve(
  workspaceDir,
  process.argv[3] || "output-consensus-alignments-viewer.html"
);

const [indexHtml, stylesCss, appJs] = await Promise.all([
  readFile(path.join(workspaceDir, "index.html"), "utf8"),
  readFile(path.join(workspaceDir, "styles.css"), "utf8"),
  readFile(path.join(workspaceDir, "app.js"), "utf8"),
]);

const bodyMarkup = extractBodyMarkup(indexHtml);
const pageTitle = extractTitle(indexHtml) || "KYSeqStudio Alignment Bundle";

const directoryEntries = await readdir(inputDir, { withFileTypes: true });
const collator = new Intl.Collator("en", {
  numeric: true,
  sensitivity: "base",
});

const fileNames = directoryEntries
  .filter((entry) => entry.isFile())
  .map((entry) => entry.name)
  .sort((left, right) => collator.compare(left, right));

if (!fileNames.length) {
  throw new Error(`No files were found in ${inputDir}.`);
}

const alignments = await Promise.all(
  fileNames.map(async (name) => ({
    name,
    text: await readFile(path.join(inputDir, name), "utf8"),
  }))
);

const firstAlignment = alignments[0];
const bootstrapConfig = {
  defaultAlignmentName: firstAlignment.name,
  defaultAlignmentText: firstAlignment.text,
  defaultMethodLabel: "Loaded bundled alignment",
  defaultPanelHint: "The top row shows the consensus.",
};

const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(pageTitle)} - Bundle</title>
    <style>
${stylesCss}

.bundle-page {
  min-height: 100vh;
  overflow: hidden;
}

.bundle-shell {
  height: 100vh;
  display: grid;
  grid-template-columns: minmax(280px, 340px) minmax(0, 1fr);
  gap: 18px;
  padding: 18px;
}

.bundle-sidebar {
  background: var(--panel);
  border: 1px solid rgba(255, 255, 255, 0.6);
  border-radius: 22px;
  box-shadow: var(--shadow);
  backdrop-filter: blur(18px);
  padding: 18px;
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-height: 0;
  max-height: 100%;
  overflow: hidden;
}

.bundle-sidebar h2 {
  margin: 0;
  font-size: 1rem;
}

.bundle-sidebar p {
  margin: 0;
  color: var(--muted);
  font-size: 0.9rem;
}

.bundle-active-file {
  display: inline-flex;
  align-items: center;
  min-height: 38px;
  padding: 0 14px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.72);
  box-shadow: inset 0 0 0 1px rgba(91, 70, 25, 0.12);
  color: var(--accent);
  font-size: 0.86rem;
  font-weight: 600;
  word-break: break-all;
}

.bundle-filter {
  width: 100%;
  border: 0;
  border-radius: 14px;
  padding: 12px 14px;
  background: rgba(255, 255, 255, 0.78);
  color: var(--ink);
  font: 0.92rem/1.2 Aptos, "Segoe UI", sans-serif;
  box-shadow: inset 0 0 0 1px rgba(91, 70, 25, 0.12);
}

.bundle-filter:focus {
  outline: 2px solid rgba(155, 92, 20, 0.36);
  outline-offset: 2px;
}

.bundle-list-meta {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  align-items: center;
}

.bundle-list {
  min-height: 0;
  overflow: auto;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-right: 4px;
}

.bundle-file {
  width: 100%;
  border: 0;
  border-radius: 16px;
  padding: 12px 14px;
  background: rgba(255, 255, 255, 0.68);
  color: var(--ink);
  text-align: left;
  font: 600 0.9rem/1.3 Aptos, "Segoe UI", sans-serif;
  cursor: pointer;
  box-shadow: inset 0 0 0 1px rgba(91, 70, 25, 0.12);
}

.bundle-file:hover {
  transform: translateY(-1px);
}

.bundle-file.is-active {
  background: linear-gradient(180deg, #e9cf9e 0%, #d7b374 100%);
  box-shadow:
    inset 0 0 0 1px rgba(91, 70, 25, 0.18),
    0 8px 20px rgba(155, 92, 20, 0.18);
}

.bundle-file small {
  display: block;
  margin-top: 4px;
  color: var(--muted);
  font-size: 0.78rem;
  font-weight: 500;
}

.bundle-empty {
  padding: 18px 14px;
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.62);
  color: var(--muted);
  text-align: center;
}

.bundle-main {
  min-width: 0;
  min-height: 0;
  overflow: auto;
}

.bundle-main .app-shell {
  min-height: 100%;
  padding: 0;
}

@media (max-width: 1200px) {
  .bundle-page {
    overflow: auto;
  }

  .bundle-shell {
    grid-template-columns: 1fr;
    height: auto;
    min-height: 100vh;
  }

  .bundle-sidebar {
    max-height: 320px;
  }

  .bundle-main {
    overflow: visible;
  }
}
    </style>
  </head>
  <body class="bundle-page">
    <div class="bundle-shell">
      <aside class="bundle-sidebar">
        <div>
          <p class="eyebrow">Bundle</p>
          <h2>Alignment Files</h2>
        </div>
        <p>Select an alignment file from the list to open it in the viewer.</p>
        <div id="bundleActiveFile" class="bundle-active-file">${escapeHtml(firstAlignment.name)}</div>
        <input
          id="bundleFilter"
          class="bundle-filter"
          type="search"
          placeholder="Filter file names"
          aria-label="Filter alignment files"
        />
        <div class="bundle-list-meta">
          <p id="bundleCount">${alignments.length} files</p>
        </div>
        <div id="bundleFileList" class="bundle-list" aria-label="Alignment file list"></div>
      </aside>

      <section class="bundle-main">
${indentMarkup(bodyMarkup, 8)}
      </section>
    </div>

    <script>
window.KYSEQSTUDIO_BOOTSTRAP = ${serializeForScript(bootstrapConfig)};
window.KYSEQSTUDIO_ALIGNMENT_BUNDLE = ${serializeForScript(alignments)};
    </script>
    <script>
${escapeInlineScript(appJs)}
    </script>
    <script>
${buildBundleScript()}
    </script>
  </body>
</html>
`;

await writeFile(outputPath, html, "utf8");

console.log(
  `Wrote ${path.relative(workspaceDir, outputPath)} with ${alignments.length} alignment files from ${path.relative(
    workspaceDir,
    inputDir
  )}.`
);

function extractBodyMarkup(html) {
  const match = html.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
  if (!match) {
    throw new Error("Could not extract the body markup from index.html.");
  }

  return match[1].trim();
}

function extractTitle(html) {
  const match = html.match(/<title>([\s\S]*?)<\/title>/i);
  return match ? match[1].trim() : "";
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function serializeForScript(value) {
  return JSON.stringify(value)
    .replace(/</g, "\\u003C")
    .replace(/>/g, "\\u003E")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

function escapeInlineScript(value) {
  return value.replace(/<\/script/gi, "<\\/script");
}

function indentMarkup(markup, spaces) {
  const indent = " ".repeat(spaces);
  return markup
    .split("\n")
    .map((line) => `${indent}${line}`)
    .join("\n");
}

function buildBundleScript() {
  return String.raw`(() => {
  const alignments = window.KYSEQSTUDIO_ALIGNMENT_BUNDLE || [];
  const app = window.__alignmentViewerApp;
  const listElement = document.getElementById("bundleFileList");
  const filterElement = document.getElementById("bundleFilter");
  const countElement = document.getElementById("bundleCount");
  const activeElement = document.getElementById("bundleActiveFile");
  const panelHintElement = document.getElementById("panelHint");
  const state = {
    activeName: alignments[0]?.name || "",
    query: "",
  };

  const filesByName = new Map(alignments.map((entry) => [entry.name, entry]));

  filterElement.addEventListener("input", () => {
    state.query = filterElement.value.trim().toLowerCase();
    renderList();
  });

  function renderList() {
    const filtered = alignments.filter((entry) =>
      entry.name.toLowerCase().includes(state.query)
    );

    countElement.textContent = filtered.length + " / " + alignments.length + " files";
    listElement.replaceChildren();

    if (!filtered.length) {
      const empty = document.createElement("div");
      empty.className = "bundle-empty";
      empty.textContent = "No files match the current filter.";
      listElement.appendChild(empty);
      return;
    }

    for (const entry of filtered) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "bundle-file";
      if (entry.name === state.activeName) {
        button.classList.add("is-active");
      }

      const label = document.createElement("span");
      label.textContent = entry.name;
      button.appendChild(label);

      const meta = document.createElement("small");
      meta.textContent = summarizeFile(entry.text);
      button.appendChild(meta);

      button.addEventListener("click", () => {
        loadAlignment(entry.name);
      });

      listElement.appendChild(button);
    }
  }

  function loadAlignment(name) {
    const entry = filesByName.get(name);
    if (!entry || !app) {
      return;
    }

    app.loadAlignmentText(entry.text, entry.name, {
      methodLabel: "Loaded bundled alignment",
      panelHint: "The top row shows the consensus.",
    });
    state.activeName = name;
    activeElement.textContent = name;
    if (panelHintElement) {
      panelHintElement.textContent = "The top row shows the consensus.";
    }
    renderList();
  }

  function summarizeFile(text) {
    const lengths = extractSequenceLengths(text);
    const reads = lengths.length;
    const averageLength = reads
      ? lengths.reduce((total, value) => total + value, 0) / reads
      : 0;
    return (
      reads +
      " sequences | avg " +
      formatAverageLength(averageLength) +
      " bp"
    );
  }

  function extractSequenceLengths(text) {
    const lengths = [];
    const lines = text.split(/\r?\n/);
    let currentLength = null;

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) {
        continue;
      }

      if (line.startsWith(">")) {
        if (currentLength != null) {
          lengths.push(currentLength);
        }
        currentLength = 0;
        continue;
      }

      if (currentLength == null) {
        continue;
      }

      currentLength += line.replace(/[\s-]+/g, "").length;
    }

    if (currentLength != null) {
      lengths.push(currentLength);
    }

    return lengths;
  }

  function formatAverageLength(value) {
    if (Math.abs(value - Math.round(value)) < 0.05) {
      return Math.round(value).toLocaleString();
    }
    return value.toFixed(1);
  }

  renderList();
})();`;
}
