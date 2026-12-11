import { useEffect, useId, useState } from 'react';
import type { SignatureAsset } from '../../db/schema';
import { saveAsset } from '../../db/signatures';
import { UPLOAD_MAX_FILE_BYTES } from '../../lib/imagePolicy';
import { STRINGS } from '../../lib/strings';
import { Button, Modal } from '../ui';
import {
  canvasToPngBytes,
  compositeUploadCanvas,
  imageFileToCanvas,
  imageIsOpaque,
  LUMINANCE_CUTOFF_DEFAULT,
  LUMINANCE_CUTOFF_MAX,
  LUMINANCE_CUTOFF_MIN
} from './canvas';

type UploadPadProps = {
  open: boolean;
  file: File | null;
  onClose: () => void;
  onSaved: (asset: SignatureAsset) => void;
  onToast: (message: string) => void;
};

/** Transparency checkerboard under the live preview: light and white squares
 *  use the surface/line token hexes so partially transparent signature pixels
 *  read clearly. */
const CHECKERBOARD_STYLE = {
  backgroundImage:
    'conic-gradient(#E0DCD2 0 25%, #FFFFFF 0 50%, #E0DCD2 0 75%, #FFFFFF 0)',
  backgroundSize: '16px 16px'
} as const;

const UPLOAD_ACCEPTED_TYPES = ['image/png', 'image/jpeg'];

export function UploadPad({ open, file, onClose, onSaved, onToast }: UploadPadProps) {
  const toggleId = useId();
  const [kind, setKind] = useState<'signature' | 'initials'>('signature');
  const [source, setSource] = useState<HTMLCanvasElement | null>(null);
  const [removeBackground, setRemoveBackground] = useState(true);
  const [cutoff, setCutoff] = useState(LUMINANCE_CUTOFF_DEFAULT);
  const [processed, setProcessed] = useState<HTMLCanvasElement | null>(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) {
      setKind('signature');
      setSource(null);
      setProcessed(null);
      setPreviewUrl('');
      setError('');
      setRemoveBackground(true);
      setCutoff(LUMINANCE_CUTOFF_DEFAULT);
    }
  }, [open]);

  // Validate and decode the picked file once per modal open.
  useEffect(() => {
    if (!open || !file) return;
    setKind('signature');
    setError('');
    setSource(null);
    setProcessed(null);
    setPreviewUrl('');
    if (
      !UPLOAD_ACCEPTED_TYPES.includes(file.type) ||
      file.size > UPLOAD_MAX_FILE_BYTES
    ) {
      setError(
        file.size > UPLOAD_MAX_FILE_BYTES
          ? STRINGS.errors['upload-too-large']
          : STRINGS.errors['upload-invalid']
      );
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const canvas = await imageFileToCanvas(file);
        if (cancelled) return;
        const context = canvas.getContext('2d');
        if (!context) throw new Error('2d context unavailable');
        // Background removal only helps opaque scans: an image that already
        // carries transparency keeps it untouched.
        setRemoveBackground(
          imageIsOpaque(context.getImageData(0, 0, canvas.width, canvas.height))
        );
        setSource(canvas);
      } catch {
        if (!cancelled) setError(STRINGS.library.uploadDecodeFailed);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open, file]);

  // Rebuild the preview whenever the source, toggle, or sensitivity changes.
  useEffect(() => {
    if (!source) {
      setProcessed(null);
      setPreviewUrl('');
      return;
    }
    const next = compositeUploadCanvas(source, removeBackground, cutoff);
    setProcessed(next);
    setPreviewUrl(next ? next.toDataURL('image/png') : '');
  }, [source, removeBackground, cutoff]);

  const handleSave = async () => {
    if (!processed || !file) return;
    try {
      const asset = await saveAsset({
        kind,
        source: 'uploaded',
        // The canvas re-encode strips EXIF metadata and encodes transparency.
        pngBytes: await canvasToPngBytes(processed),
        width: processed.width,
        height: processed.height,
        label: file.name.replace(/\.[^.]+$/, '') || 'Uploaded signature'
      });
      onSaved(asset);
      onToast(
        kind === 'signature'
          ? STRINGS.library.drawSaved
          : STRINGS.library.initialsSaved
      );
      onClose();
    } catch (error) {
      if (error instanceof Error && error.message === STRINGS.errors.quota) {
        onToast(error.message);
        onClose();
        return;
      }
      onToast(
        error instanceof Error ? error.message : STRINGS.library.uploadFailed
      );
    }
  };

  const title =
    kind === 'signature'
      ? STRINGS.library.uploadTitle
      : STRINGS.library.uploadInitialsTitle;

  return (
    <Modal open={open} title={title} onClose={onClose}>
      <div className="space-y-4">
        <div className="flex flex-wrap gap-2">
          <Button
            variant={kind === 'signature' ? 'primary' : 'secondary'}
            onClick={() => setKind('signature')}
          >
            {STRINGS.library.kindSignature}
          </Button>
          <Button
            variant={kind === 'initials' ? 'primary' : 'secondary'}
            onClick={() => setKind('initials')}
          >
            {STRINGS.library.initials}
          </Button>
        </div>
        <div className="rounded-2xl border border-line bg-mist/60 p-3">
          <div
            className="flex min-h-32 items-center justify-center rounded-xl p-4"
            style={CHECKERBOARD_STYLE}
          >
            {previewUrl ? (
              <img
                src={previewUrl}
                alt={STRINGS.library.uploadPreviewAlt}
                className="max-h-28 max-w-full object-contain"
              />
            ) : (
              <p className={`text-body ${error ? 'text-danger' : 'text-quiet'}`}>
                {error || STRINGS.library.uploadEmpty}
              </p>
            )}
          </div>
        </div>
        {source ? (
          <>
            <div className="flex items-start gap-2">
              <input
                id={toggleId}
                type="checkbox"
                checked={removeBackground}
                onChange={(event) => setRemoveBackground(event.target.checked)}
                className="mt-1"
              />
              <div>
                <label
                  htmlFor={toggleId}
                  className="block text-body text-ink"
                >
                  {STRINGS.library.removeBackground}
                </label>
                <p className="text-caption text-quiet">
                  {STRINGS.library.removeBackgroundNote}
                </p>
              </div>
            </div>
            {removeBackground ? (
              <label className="block text-body text-ink">
                <span className="mb-1 block font-medium">
                  {STRINGS.library.backgroundSensitivity}
                </span>
                <input
                  type="range"
                  min={LUMINANCE_CUTOFF_MIN}
                  max={LUMINANCE_CUTOFF_MAX}
                  step={1}
                  value={cutoff}
                  onChange={(event) => setCutoff(Number(event.target.value))}
                  className="w-full"
                />
              </label>
            ) : null}
          </>
        ) : null}
        <p className="text-caption text-quiet">{STRINGS.library.uploadGuidance}</p>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            {STRINGS.buttons.cancel}
          </Button>
          <Button onClick={() => void handleSave()} disabled={!processed}>
            {STRINGS.buttons.save}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
