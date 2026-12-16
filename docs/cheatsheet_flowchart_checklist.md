# Cheatsheet Studio: flowchart checklist

Open items for the flowchart editor, to come back to later.

## Layout (`modules/cheatsheet/src/lib/flow.ts`)
- [ ] Reduce crossings further. Ordering is by neighbour average, which is not optimal for dense charts.
- [ ] Size each row from its widest node, instead of a fixed gap, so tall decisions don't crowd neighbours.
- [ ] Route connections that point back up to an earlier step. They currently use a stub pair, which is readable but not a true loop.
- [ ] Check the lower half of long charts at full size (the phishing playbook query).

## Labels
- [ ] Measure label width from the rendered font, instead of the 6.4 px-per-character estimate.
- [ ] Some labels can still overlap in very crowded areas. They keep their anchor when no clear spot is found.

## Editor
- [ ] Check the Fields view in the browser (not checked yet).
- [ ] Check the "Save changes" path for an existing flowchart (not checked yet).
- [ ] Repeated `(End)` lines in the text syntax join into one node. Decide whether they should create separate nodes.

## Native app
- [ ] Check the flowchart editor in the Tauri window (only the browser version has been checked).
