# KYSeqStudio Alignment Builder

Browser-based DNA multiple alignment builder and viewer with Geneious-style zooming.

## Run

```bash
npm start
```

Open `http://localhost:4173`.

To generate a single self-contained HTML viewer for every alignment in
`output-consensus-alignments`:

```bash
npm run build:output-consensus-viewer
```

This writes `output-consensus-alignments-viewer.html`.

## Features

- Loads `s_01_01_cluster1_1028reads.fasta.mafft` automatically at startup
- Builds a multiple alignment in the browser from FASTA text in the editor
- Opening a FASTA file loads its contents into the editor for manual editing
- Includes `clupea_pallasii.fa` as a one-click FASTA example loader
- Accepts local aligned FASTA/MAFFT files and raw `.fasta`, `.fa`, `.fas` files
- Reorders aligned sequences by an in-browser UPGMA tree and draws the dendrogram at left
- Mouse wheel zoom centered on the cursor
- Drag to pan across the alignment
- Rebuilds the consensus sequence from the aligned rows and shows it in the pinned top row
- Keeps the seed sequence inside the multiple alignment rows
- Click a sequence name to copy it to the clipboard
- Includes a copy mode that lets you drag across a row or the consensus track to copy bases
- Base letters appear automatically once the zoom level is high enough
- Downloads the current alignment as FASTA with a consensus row
- Can generate a single bundled HTML with a left-side file list for all alignments in `output-consensus-alignments`

## Build Method

- FASTA text from the editor uses a center-sequence star alignment in the browser
- The seed sequence is chosen by shared k-mer similarity with a median-length tie break
- Sparse low-coverage columns at both ends are trimmed after alignment
- The final alignment rows are reordered by a UPGMA tree built from pairwise distances on the aligned sequences
- The pinned consensus row is recalculated from the final aligned sequences
- If gaps outnumber every base in a column, the consensus keeps `-` at that position

## FASTA Editor Flow

- Open a FASTA file or load the bundled `clupea_pallasii.fa` example
- Edit, replace, or paste FASTA records directly in the editor text box
- Click `Align FASTA Text` to build a new multiple alignment from the current text
- Turn on `Copy Mode` if you want left-drag to select and copy sequence or consensus bases instead of panning

## Notes

- The first FASTA record is treated as a dedicated consensus row if its name contains `consensus`
- Sequence lengths are padded with `-` if needed so the viewer can render rectangular alignments
