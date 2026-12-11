import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

const canvasMocks = vi.hoisted(() => ({
  imageFileToCanvas: vi.fn(),
  canvasToPngBytes: vi.fn(async () => new ArrayBuffer(16))
}));

vi.mock('../../src/db/signatures', () => ({
  saveAsset: vi.fn(async () => ({ id: 'up1', kind: 'signature' }))
}));

vi.mock('../../src/components/library/canvas', async (importOriginal) => ({
  ...(await importOriginal<
    typeof import('../../src/components/library/canvas')
  >()),
  imageFileToCanvas: canvasMocks.imageFileToCanvas,
  canvasToPngBytes: canvasMocks.canvasToPngBytes
}));

import { saveAsset } from '../../src/db/signatures';
import { UploadPad } from '../../src/components/library/UploadPad';
import { STRINGS } from '../../src/lib/strings';

/** One pixel per channel tuple, laid out on a single-row canvas. */
function pixels(tuples: Array<[number, number, number, number]>): Uint8ClampedArray {
  const data = new Uint8ClampedArray(tuples.length * 4);
  tuples.forEach(([r, g, b, a], index) => {
    data[index * 4] = r;
    data[index * 4 + 1] = g;
    data[index * 4 + 2] = b;
    data[index * 4 + 3] = a;
  });
  return data;
}

function fakeSourceCanvas(data: Uint8ClampedArray, width = data.length / 4): HTMLCanvasElement {
  return {
    width,
    height: 1,
    getContext: () => ({
      getImageData: (_x: number, _y: number, w: number, h: number) => ({
        data,
        width: w,
        height: h
      })
    })
  } as unknown as HTMLCanvasElement;
}

/** Lets compositeUploadCanvas allocate its output canvas in jsdom and records
 *  every processed frame pushed with putImageData. */
function installOutputCanvas() {
  const frames: Uint8ClampedArray[] = [];
  const realCreateElement = document.createElement.bind(document);
  const spy = vi
    .spyOn(document, 'createElement')
    .mockImplementation((tag: string, options?: ElementCreationOptions) => {
      const element = realCreateElement(tag, options);
      if (tag === 'canvas') {
        (element as HTMLCanvasElement).getContext = (() => ({
          createImageData: (w: number, h: number) => ({
            data: new Uint8ClampedArray(w * h * 4),
            width: w,
            height: h
          }),
          putImageData: (image: { data: Uint8ClampedArray }) => {
            frames.push(Uint8ClampedArray.from(image.data));
          }
        })) as unknown as HTMLCanvasElement['getContext'];
      }
      return element;
    });
  return { frames, restore: () => spy.mockRestore() };
}

function opaqueFile(): File {
  return new File(['scan'], 'scan.png', { type: 'image/png' });
}

describe('UploadPad', () => {
  beforeEach(() => {
    canvasMocks.imageFileToCanvas.mockReset();
    canvasMocks.canvasToPngBytes.mockClear();
    vi.mocked(saveAsset).mockClear();
    // jsdom cannot rasterize canvases; the preview URL is opaque to this test.
    vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue(
      'data:image/png;base64,AAAA'
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('defaults background removal on for opaque images and previews on a checkerboard', async () => {
    canvasMocks.imageFileToCanvas.mockResolvedValue(
      fakeSourceCanvas(pixels([[250, 250, 250, 255], [20, 20, 20, 255]]))
    );
    const install = installOutputCanvas();
    const onClose = vi.fn();
    render(
      <UploadPad open file={opaqueFile()} onClose={onClose} onSaved={() => {}} onToast={() => {}} />
    );
    const toggle = await screen.findByRole('checkbox', {
      name: STRINGS.library.removeBackground
    });
    expect(toggle).toBeChecked();
    await waitFor(() => expect(install.frames).toHaveLength(1));
    const preview = await screen.findByAltText(STRINGS.library.uploadPreviewAlt);
    // The preview sits on the transparency checkerboard well (jsdom drops the
    // conic-gradient value itself but keeps the tile size).
    const well = preview.parentElement as HTMLElement;
    expect(well.style.backgroundSize).toBe('16px 16px');
    // The white paper pixel turned transparent; the dark ink pixel stayed.
    expect(install.frames.at(-1)![3]).toBe(0);
    expect(install.frames.at(-1)![7]).toBe(255);
    install.restore();
  });

  it('defaults background removal off for images that already carry transparency', async () => {
    canvasMocks.imageFileToCanvas.mockResolvedValue(
      fakeSourceCanvas(pixels([[250, 250, 250, 200]]))
    );
    const install = installOutputCanvas();
    render(
      <UploadPad open file={opaqueFile()} onClose={() => {}} onSaved={() => {}} onToast={() => {}} />
    );
    const toggle = await screen.findByRole('checkbox', {
      name: STRINGS.library.removeBackground
    });
    await waitFor(() => expect(toggle).not.toBeChecked());
    expect(install.frames).toHaveLength(1);
    // Untouched pixels pass straight through.
    expect(install.frames.at(-1)![3]).toBe(200);
    install.restore();
  });

  it('re-processes the preview when the sensitivity slider moves', async () => {
    canvasMocks.imageFileToCanvas.mockResolvedValue(
      fakeSourceCanvas(pixels([[250, 250, 250, 255], [180, 180, 180, 255], [20, 20, 20, 255]]))
    );
    const install = installOutputCanvas();
    render(
      <UploadPad open file={opaqueFile()} onClose={() => {}} onSaved={() => {}} onToast={() => {}} />
    );
    const slider = await screen.findByRole('slider', {
      name: STRINGS.library.backgroundSensitivity
    });
    await waitFor(() => expect(install.frames).toHaveLength(1));
    const transparentCount = (frame: Uint8ClampedArray) =>
      frame.reduce((count, value, index) =>
        index % 4 === 3 && value === 0 ? count + 1 : count, 0);
    expect(transparentCount(install.frames.at(-1)!)).toBe(1);
    // Lowering the cutoff converts the mid-gray paper pixel too.
    fireEvent.change(slider, { target: { value: '150' } });
    await waitFor(() => expect(install.frames).toHaveLength(2));
    expect(transparentCount(install.frames.at(-1)!)).toBe(2);
    install.restore();
  });

  it('rejects non-PNG/JPEG uploads with the shared upload-invalid message', async () => {
    const onClose = vi.fn();
    render(
      <UploadPad
        open
        file={new File(['gif'], 'animated.gif', { type: 'image/gif' })}
        onClose={onClose}
        onSaved={() => {}}
        onToast={() => {}}
      />
    );
    expect(await screen.findByText(STRINGS.errors['upload-invalid'])).toBeVisible();
    expect(canvasMocks.imageFileToCanvas).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
  });

  it('rejects oversized uploads with the shared upload-too-large message', async () => {
    const oversized = new File(
      [new ArrayBuffer(10 * 1024 * 1024 + 1)],
      'huge.png',
      { type: 'image/png' }
    );
    render(
      <UploadPad open file={oversized} onClose={() => {}} onSaved={() => {}} onToast={() => {}} />
    );
    expect(await screen.findByText(STRINGS.errors['upload-too-large'])).toBeVisible();
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
  });

  it('saves a transparent metadata-stripped PNG and reports through callbacks', async () => {
    canvasMocks.imageFileToCanvas.mockResolvedValue(
      fakeSourceCanvas(pixels([[250, 250, 250, 255], [20, 20, 20, 255]]), 2)
    );
    const install = installOutputCanvas();
    const onClose = vi.fn();
    const onSaved = vi.fn();
    const toasts: string[] = [];
    render(
      <UploadPad
        open
        file={opaqueFile()}
        onClose={onClose}
        onSaved={onSaved}
        onToast={(message) => toasts.push(message)}
      />
    );
    const save = await screen.findByRole('button', { name: 'Save' });
    await waitFor(() => expect(save).toBeEnabled());
    fireEvent.click(save);
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(onSaved).toHaveBeenCalledWith(expect.objectContaining({ id: 'up1' }));
    expect(toasts).toContain(STRINGS.library.drawSaved);
    const saved = vi.mocked(saveAsset).mock.calls.at(-1)?.[0];
    expect(saved).toMatchObject({
      kind: 'signature',
      source: 'uploaded',
      width: 2,
      height: 1,
      label: 'scan'
    });
    expect(saved!.pngBytes).toBeInstanceOf(ArrayBuffer);
    install.restore();
  });

  it('saves initials after the kind toggle', async () => {
    canvasMocks.imageFileToCanvas.mockResolvedValue(
      fakeSourceCanvas(pixels([[250, 250, 250, 255]]), 1)
    );
    installOutputCanvas();
    const onSaved = vi.fn();
    const toasts: string[] = [];
    render(
      <UploadPad
        open
        file={opaqueFile()}
        onClose={() => {}}
        onSaved={onSaved}
        onToast={(message) => toasts.push(message)}
      />
    );
    fireEvent.click(await screen.findByRole('button', { name: STRINGS.library.initials }));
    const save = screen.getByRole('button', { name: 'Save' });
    await waitFor(() => expect(save).toBeEnabled());
    fireEvent.click(save);
    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    expect(vi.mocked(saveAsset).mock.calls.at(-1)?.[0]).toMatchObject({ kind: 'initials' });
    expect(toasts).toContain(STRINGS.library.initialsSaved);
  });
});
