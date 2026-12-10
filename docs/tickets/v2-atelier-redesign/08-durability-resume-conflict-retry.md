# 08: Retry the resume durability commit once on a same-session revision race

Spec: hardening follow-up discovered during Ticket 01 verification (not tied to a v2 spec AC; preserves ADR 0002 guarded-commit semantics)
Blocked by: none
Size: small

## Goal

A reload that lands while the dying page still has an in-flight durability commit makes the new page's resume commit race that write: `commitSession` returns `conflict: changed` against a stale `baseRevision`, and `ActiveSessionLifecycle.persist` latches `conflict` permanently (`suppressed = true`), so the tab shows `Storage conflict.` for the rest of its life even though the stored content is identical. Bounded self-healing: re-discover the fresh revision once and retry.

## Done when

- [x] Reproduced first: `npx playwright test tests/e2e/durability.spec.ts --project=desktop-chromium --repeat-each=8` intermittently fails with `durability-status` latched to `Storage conflict.` after reload + Resume (observed 1-in-6 runs on 2026-12-08; 5/5 pass on immediate re-run, so the flake window is real but narrow).
- [x] When `commitSession` returns `conflict` on the first post-resume persist, the lifecycle re-runs discovery once (`loadSession` on the active id) and retries the commit with the fresh storage revision, only if the re-discovered record id matches the active session id.
- [x] The retry is bounded to one attempt per page instance (`conflictRetryUsed`, reset on `startup` and identity change); a second conflict still latches `conflict` with the existing `CONFLICT_WARNING` (a foreign writer must never be overwritten or masked).
- [x] No change to `commitSession`, `MutationToken`, or the mutation-lease boundary in `src/stores/session.ts`; the fix stays inside `ActiveSessionLifecycle` (one new `discoverRecord` dependency, production wiring reads `loadSession`).
- [x] Unit tests in `tests/unit/session-lifecycle.test.ts` cover: first commit conflicts → re-discovery returns same id with fresh revision → retry saves; first commit conflicts → retry also conflicts → status latches `conflict`; record disappeared → latch without retry.
- [x] `npx playwright test tests/e2e/durability.spec.ts --repeat-each=10 --project=desktop-chromium` passes 10/10.
- [x] Full unit suite and desktop-chromium + touch-chromium E2E suites pass.

## Notes

- Likely files: `src/lib/sessionLifecycle.ts` (persist/conflict path around lines 396-412), `tests/unit/session-lifecycle.test.ts`, possibly `tests/e2e/durability.spec.ts` (keep as-is; it is the reproducer).
- Race window: reload interrupts the pre-reload page between its final commit reaching `Saved.` and IndexedDB finishing the write; the new page discovers the older revision, then its first autosave conflicts with the just-landed write. Re-discovery after a conflict reads the settled state, so the retry is safe.
- Do not widen this into a general retry loop or a change to conflict UX copy; a genuine second-writer conflict must stay user-visible and terminal.
