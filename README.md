# KYSeqStudio Alignment Viewer

Minimal web viewer for DNA multiple sequence alignments with Geneious-style zooming.

## Run

```bash
npm start
```

Open `http://localhost:4173`.

## Features

- Loads `s_01_01_cluster1_1028reads.fasta.mafft` automatically at startup
- Accepts local `.mafft`, `.fasta`, `.fa`, `.fas`, and `.aln` files
- Mouse wheel zoom centered on the cursor
- Drag to pan across the alignment
- Overview minimap with clickable viewport jump
- Base letters appear automatically once the zoom level is high enough

## Notes

- The first FASTA record is treated as a dedicated consensus row if its name contains `consensus`
- Sequence lengths are padded with `-` if needed so the viewer can render rectangular alignments
