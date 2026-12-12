import { useEffect, useMemo, useRef, useState } from 'react';
import type { PlacementPreset, SessionDocument } from '../db/schema';
import { STRINGS } from '../lib/strings';
import { COMMIT_REFUSALS, createSessionDocument, getFileValidationError, REJECTION_REASONS } from '../lib/files';
import type { IntakeCommitOutcome } from '../stores/session';
import { selectEditingBlocked, useSessionStore } from '../stores/session';
import type { RuntimeState } from '../pdf/runtime';
import { Button } from './ui';
import { PresetDock } from './queue/PresetDock';

type IntakeItem =
  | { id: string; fileName: string; status: 'awaiting-runtime' }
  | { id: string; fileName: string; status: 'loading' }
  | { id: string; fileName: string; status: 'accepted'; pageCount: number }
  | { id: string; fileName: string; status: 'rejected'; reason: string };

/** A drop accepted while the signing runtime is still warming up. */
type HeldIntake = { files: File[]; preparedForSessionId: string | undefined };

type DropZoneProps = {
  currentDocumentCount: number;
  currentPageCount: number;
  currentByteCount?: number;
  sessionId?: string;
  /** Intake is non-blocking: drops and picks are accepted while the runtime
   *  warms up, held in the intake list, and processed when readiness resolves.
   *  A failed preparation reports cleanly instead of a dead lockout. */
  runtimeStatus?: RuntimeState['status'];
  /** Retry after a failed preparation; wired to the same action as the
   *  readiness strip. */
  onRetryRuntime?: () => void;
  onDocumentsAccepted: (documents: SessionDocument[], expectedSessionId?: string) => IntakeCommitOutcome;
  onToast: (message: string) => void;
};

export function DropZone({
  currentDocumentCount,
  currentPageCount,
  currentByteCount = 0,
  sessionId,
  runtimeStatus = 'ready',
  onRetryRuntime,
  onDocumentsAccepted,
  onToast
}: DropZoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [intakeItems, setIntakeItems] = useState<IntakeItem[]>([]);
  // Intake runs are queued so overlapping drops commit in order against fresh
  // budgets; the store rechecks ceilings and session identity authoritatively.
  const intakeQueue = useRef<Promise<unknown>>(Promise.resolve());
  const budgetRef = useRef({ currentDocumentCount, currentPageCount, currentByteCount });
  budgetRef.current = { currentDocumentCount, currentPageCount, currentByteCount };
  // Drops accepted during warmup. A ref, because draining is driven by the
  // runtimeStatus prop alone and placeholders render through intakeItems.
  const heldIntakes = useRef<HeldIntake[]>([]);
  const heldSeq = useRef(0);
  const runtimeStatusRef = useRef(runtimeStatus);
  runtimeStatusRef.current = runtimeStatus;

  const overlayClassName = useMemo(
    () => (isDragging ? 'border-accent bg-accent-subtle text-ink' : 'border-line bg-surface text-ink'),
    [isDragging]
  );

  const runIntake = async (files: File[], preparedForSessionId: string | undefined) => {
    const items = files.map((file, index) => ({
      id: `${file.name}-${file.lastModified}-${index}`,
      fileName: file.name,
      status: 'loading' as const
    }));
    setIntakeItems(items);
    const updateItem = (index: number, item: IntakeItem) => {
      setIntakeItems((current) => current.map((entry, entryIndex) => entryIndex === index ? item : entry));
    };

    const accepted: SessionDocument[] = [];
    let acceptedPageCount = 0;
    let acceptedByteCount = 0;

    for (const [index, file] of files.entries()) {
      const budget = budgetRef.current;
      const validationError = getFileValidationError(file, {
        documentCount: budget.currentDocumentCount + accepted.length,
        pageCount: budget.currentPageCount + acceptedPageCount,
        byteCount: budget.currentByteCount + acceptedByteCount
      });
      if (validationError !== null) {
        // Exhaustive: every non-null validation result rejects the file before
        // any parse work, with per-file copy from the registry.
        const reason = REJECTION_REASONS[validationError](file.name);
        updateItem(index, { ...items[index], status: 'rejected', reason });
        onToast(reason);
        continue;
      }

      try {
        const document = await createSessionDocument(file, {
          currentPageCount: budgetRef.current.currentPageCount,
          acceptedPageCount
        });
        accepted.push(document);
        acceptedPageCount += document.pageCount;
        acceptedByteCount += document.pdfBytes.byteLength;
        updateItem(index, { ...items[index], status: 'accepted', pageCount: document.pageCount });
      } catch (error) {
        const code = error instanceof Error && error.message in STRINGS.errors ? (error.message as keyof typeof STRINGS.errors) : 'corrupt';
        const reason = code === 'corrupt' ? STRINGS.edgeCases.corruptFile(file.name) : STRINGS.errors[code];
        updateItem(index, { ...items[index], status: 'rejected', reason });
        onToast(code === 'corrupt' ? reason : `${file.name} — ${reason}`);
      }
    }

    if (accepted.length > 0) {
      const outcome = onDocumentsAccepted(accepted, preparedForSessionId);
      if (outcome !== 'ok') {
        onToast(COMMIT_REFUSALS[outcome]);
      }
    }
  };

  const holdForRuntime = (files: File[], preparedForSessionId: string | undefined) => {
    heldIntakes.current = [...heldIntakes.current, { files, preparedForSessionId }];
    setIntakeItems((current) => [
      ...current,
      ...files.map((file) => {
        heldSeq.current += 1;
        return { id: `${file.name}-${file.lastModified}-held-${heldSeq.current}`, fileName: file.name, status: 'awaiting-runtime' as const };
      })
    ]);
  };

  // Readiness resolves: drain every held drop in arrival order. The shared
  // intake queue keeps commits ordered and budget-fresh.
  useEffect(() => {
    if (runtimeStatus !== 'ready') return;
    if (heldIntakes.current.length === 0) return;
    const held = heldIntakes.current;
    heldIntakes.current = [];
    setIntakeItems([]);
    for (const intake of held) {
      intakeQueue.current = intakeQueue.current.then(() => runIntake(intake.files, intake.preparedForSessionId));
    }
    // runIntake is stable in practice; its identity is intentionally not a
    // dependency so readiness is the only trigger.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runtimeStatus]);

  // Leaving the drop zone with files still held (resume, back to documents)
  // must not silently discard what the user already handed over: they were
  // accepted, so they process anyway and the session identity captured at
  // drop time guards the commit. State updates on the unmounted component are
  // no-ops; only the commit lands.
  useEffect(() => {
    return () => {
      const held = heldIntakes.current;
      heldIntakes.current = [];
      for (const intake of held) {
        intakeQueue.current = intakeQueue.current.then(() => runIntake(intake.files, intake.preparedForSessionId));
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const processFiles = (fileList: FileList | null) => {
    const files = Array.from(fileList ?? []);
    if (files.length === 0) return;
    if (runtimeStatusRef.current === 'failed') {
      onToast(STRINGS.readiness.failed);
      return;
    }

    // Capture session identity now; a session swap before processing must not
    // commit this result into the new session.
    const preparedForSessionId = sessionId;
    if (inputRef.current) {
      inputRef.current.value = '';
    }

    if (runtimeStatusRef.current === 'ready') {
      intakeQueue.current = intakeQueue.current.then(() => runIntake(files, preparedForSessionId));
    } else {
      holdForRuntime(files, preparedForSessionId);
    }
  };

  const hasHeldIntakes = runtimeStatus === 'failed' && heldIntakes.current.length > 0;

  const documentCount = useSessionStore((state) => state.session.documents.length);
  const previewApplyPreset = useSessionStore((state) => state.previewApplyPreset);
  const applyPreset = useSessionStore((state) => state.applyPreset);
  const mutationLocked = useSessionStore(selectEditingBlocked);
  const sessionDocuments = useSessionStore((state) => state.session.documents);

  const applyPresetFromDock = (preset: PlacementPreset) => {
    if (mutationLocked) return;
    const docIds = sessionDocuments.map((document) => document.docId);
    const preview = previewApplyPreset(preset, docIds, 'last');
    if (!preview) return;
    applyPreset(preset, docIds, 'last', preview);
  };

  return (
    <section
      className="flex flex-1 items-center justify-center p-6"      onDragEnter={(event) => {
        event.preventDefault();
        setIsDragging(true);
      }}
      onDragOver={(event) => {
        event.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={(event) => {
        event.preventDefault();
        if (event.currentTarget === event.target) {
          setIsDragging(false);
        }
      }}
      onDrop={(event) => {
        event.preventDefault();
        setIsDragging(false);
        void processFiles(event.dataTransfer.files);
      }}
    >
      <div className={`w-full max-w-2xl border border-dashed p-12 text-center transition ${overlayClassName}`}>
        <div className="mx-auto mb-6 h-24 w-24 bg-sunken" />
        <h1 className="font-display text-display text-ink">{STRINGS.dropZone.title}</h1>
        <p className="mt-3 text-body text-quiet">{STRINGS.dropZone.subtitle}</p>
        <div className="mt-8 flex items-center justify-center gap-3">
          <input
            ref={inputRef}
            hidden
            type="file"
            accept="application/pdf"
            multiple
            onChange={(event) => {
              void processFiles(event.target.files);
            }}
          />
          <Button variant="secondary" onClick={() => inputRef.current?.click()}>
            {STRINGS.dropZone.chooseFiles}
          </Button>
        </div>
        {intakeItems.length > 0 && (
          <div className="surface-card mt-6 p-4 text-left" aria-live="polite">
            <p className="text-body font-medium text-ink">{STRINGS.dropZone.loadingTitle}</p>
            <ul className="mt-2 space-y-1 text-body text-quiet">
              {intakeItems.map((item) => (
                <li key={item.id} className="flex justify-between gap-4">
                  <span className="truncate">{item.fileName}</span>
                  <span className="shrink-0">
                    {item.status === 'awaiting-runtime' ? STRINGS.dropZone.awaitingRuntime : null}
                    {item.status === 'loading' ? STRINGS.dropZone.loading : null}
                    {item.status === 'accepted' ? STRINGS.dropZone.loaded(item.pageCount) : null}
                    {item.status === 'rejected' ? item.reason : null}
                  </span>
                </li>
              ))}
            </ul>
            {hasHeldIntakes ? (
              <div className="mt-3 border-t border-line pt-3">
                <p className="text-caption text-warning">{STRINGS.dropZone.runtimeBlocked}</p>
                {onRetryRuntime ? (
                  <Button variant="secondary" className="mt-2" data-testid="intake-runtime-retry" onClick={onRetryRuntime}>
                    {STRINGS.readiness.retry}
                  </Button>
                ) : null}
              </div>
            ) : null}
          </div>
        )}
        <div className="mx-auto mt-8 grid w-full gap-4 text-left sm:grid-cols-2">
          <div className="surface-card p-4">
            <p className="text-body font-medium text-ink">{STRINGS.library.title}</p>
            <p className="mt-1 text-caption leading-5 text-quiet">{STRINGS.library.storedLocal}</p>
          </div>
          <PresetDock
            onToast={onToast}
            onApply={applyPresetFromDock}
            applyLabel={STRINGS.queue.presetApplyAll}
            canApply={documentCount > 0}
          />
        </div>
      </div>
    </section>
  );
}
