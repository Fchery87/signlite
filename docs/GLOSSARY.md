# SignLite Glossary

Use these exact terms in specs, tickets, UI copy, and code.

**Work Session**
The reload-safe, ordered set of documents currently being signed. It owns immutable signature snapshots and everything required to preserve and export its placements.
*Avoid:* Workspace, job

**Signature Library**
The persistent browser-local collection of reusable signatures and initials available for future placements. A library item's visible PNG is immutable; its label and usage metadata may change, and deleting it never mutates existing placements.
*Avoid:* Asset store, signature database

**Placement**
A signature, initials, date, text box, checkmark, or cross mark positioned on a page within a Work Session in normalized viewer coordinates (`0..1`). A signature or initials Placement references an immutable snapshot inside the Work Session.
*Avoid:* Field, annotation

**Page Anchor**
How a Placement maps to a page when copied across a variable-length batch or saved in a Placement Preset: either `fixed` (exact 0-based `pageIndex`) or `last` (the document's final page, resolving to `pageCount - 1`).
*Avoid:* Relative slot, dynamic page

**Placement Preset**
A reusable, named set of Placements (including Page Anchors and normalized coordinates) saved in IndexedDB and included in library backups so recurring multi-document stacks can be signed in one click.
*Avoid:* Saved batch, form blueprint

**Batch Signing**
One attempt to produce a downloadable ZIP from every eligible document in a Work Session. Each attempt uses a complete snapshot and runs in the resident flatten Web Worker; a per-document failure never prevents valid documents from being delivered.
*Avoid:* Batch job, bulk task

**Signed Document**
A document included in a completed output artifact offered for download. It remains editable; any content mutation ends the signed state, while in-progress signing is transient UI state rather than durable Work Session status.
*Avoid:* Processed document, completed document
