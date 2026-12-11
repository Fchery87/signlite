import { normalizedUploadDimensions } from '../../lib/imagePolicy';

const PNG_TYPE = 'image/png';

export type DrawStroke = Array<{ x: number; y: number; pressure?: number }>;

/** Structural RGBA bitmap, so pure pixel helpers stay testable without the
 *  DOM `ImageData` constructor. */
export type RgbaImage = { data: Uint8ClampedArray; width: number; height: number };

/** One quadratic Bézier piece of a smoothed stroke: the curve runs from
 *  `from` (bent by `control`) to `to`, drawn at `width`. */
export type BezierSegment = {
  from: { x: number; y: number };
  control: { x: number; y: number };
  to: { x: number; y: number };
  width: number;
};

function pointWidth(point: DrawStroke[number], base: number) {
  return typeof point.pressure === 'number' &&
    Number.isFinite(point.pressure) &&
    point.pressure > 0
    ? base * (0.35 + Math.min(1, point.pressure) * 1.3)
    : base;
}

function finiteStrokePoints(stroke: DrawStroke): DrawStroke {
  return (Array.isArray(stroke) ? stroke : []).filter(
    (point) => point && Number.isFinite(point.x) && Number.isFinite(point.y)
  );
}

function midpoint(
  a: { x: number; y: number },
  b: { x: number; y: number }
): { x: number; y: number } {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

/** Smooths a raw polyline into midpoint quadratic Bézier segments: each
 *  segment bends around an input vertex and lands on the midpoint to the
 *  next vertex, so consecutive segments join with matching tangents instead
 *  of hard polyline corners. Endpoints are preserved exactly, pen-pressure
 *  width variation is carried over per segment, and a single point becomes
 *  one dot segment. Pure: no canvas is touched. */
export function computeBezierSegments(
  points: DrawStroke,
  baseWidth = 6
): BezierSegment[] {
  const clean = finiteStrokePoints(points);
  if (clean.length === 0) return [];
  if (clean.length === 1) {
    return [
      {
        from: clean[0],
        control: clean[0],
        to: clean[0],
        width: pointWidth(clean[0], baseWidth)
      }
    ];
  }
  const segments: BezierSegment[] = [];
  let from = clean[0];
  let previous = clean[0];
  for (let index = 1; index < clean.length; index += 1) {
    const vertex = clean[index];
    const isLast = index === clean.length - 1;
    const control = isLast ? midpoint(from, vertex) : vertex;
    const to = isLast ? vertex : midpoint(vertex, clean[index + 1]);
    segments.push({
      from,
      control,
      to,
      width: (pointWidth(previous, baseWidth) + pointWidth(vertex, baseWidth)) / 2
    });
    from = to;
    previous = vertex;
  }
  return segments;
}

export async function canvasToPngBytes(
  canvas: HTMLCanvasElement
): Promise<ArrayBuffer> {
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((value) => {
      if (value) resolve(value);
      else reject(new Error('Could not encode image.'));
    }, PNG_TYPE);
  });
  return blob.arrayBuffer();
}

export function trimCanvas(
  source: HTMLCanvasElement
): HTMLCanvasElement | null {
  const context = source.getContext('2d');
  if (!context) return null;
  const { width, height } = source;
  const imageData = context.getImageData(0, 0, width, height);
  const { data } = imageData;
  let top = height;
  let left = width;
  let right = -1;
  let bottom = -1;

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const alpha = data[(y * width + x) * 4 + 3];
      if (alpha === 0) continue;
      top = Math.min(top, y);
      left = Math.min(left, x);
      right = Math.max(right, x);
      bottom = Math.max(bottom, y);
    }
  }

  if (right < left || bottom < top) {
    return null;
  }

  const padding = 8;
  const cropLeft = Math.max(0, left - padding);
  const cropTop = Math.max(0, top - padding);
  const cropWidth = Math.min(width - cropLeft, right - left + 1 + padding * 2);
  const cropHeight = Math.min(height - cropTop, bottom - top + 1 + padding * 2);

  const canvas = document.createElement('canvas');
  canvas.width = cropWidth;
  canvas.height = cropHeight;
  const nextContext = canvas.getContext('2d');
  if (!nextContext) return null;
  nextContext.putImageData(
    context.getImageData(cropLeft, cropTop, cropWidth, cropHeight),
    0,
    0
  );
  return canvas;
}

export function renderStrokes(
  canvas: HTMLCanvasElement,
  strokes: DrawStroke[],
  options: { strokeStyle?: string; lineWidth?: number } = {}
) {
  const context = canvas.getContext('2d');
  if (!context) return;
  const baseWidth = options.lineWidth ?? 6;
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.strokeStyle = options.strokeStyle ?? '#141413';
  context.lineWidth = baseWidth;
  context.lineCap = 'round';
  context.lineJoin = 'round';

  for (const stroke of strokes) {
    // A malformed stroke must never take the whole app down with it.
    if (!Array.isArray(stroke) || stroke.length === 0) continue;
    for (const segment of computeBezierSegments(stroke, baseWidth)) {
      context.lineWidth = segment.width;
      context.beginPath();
      context.moveTo(segment.from.x, segment.from.y);
      const stationary =
        segment.from.x === segment.to.x && segment.from.y === segment.to.y;
      if (stationary) {
        // A zero-length stroke draws nothing without a nudge: tap = dot.
        context.lineTo(segment.to.x + 0.1, segment.to.y + 0.1);
      } else {
        context.quadraticCurveTo(
          segment.control.x,
          segment.control.y,
          segment.to.x,
          segment.to.y
        );
      }
      context.stroke();
    }
  }
}

export function renderTypedTextToCanvas(
  text: string,
  fontFamily: string,
  kind: 'signature' | 'initials',
  options: { fillStyle?: string } = {}
): HTMLCanvasElement {
  const scale = 2;
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');
  if (!context) {
    throw new Error('2d context unavailable');
  }

  const fontSize = kind === 'initials' ? 52 : 68;
  context.font = `${fontSize * scale}px ${fontFamily}`;
  const metrics = context.measureText(text);
  const width = Math.max(220, Math.ceil(metrics.width + 48 * scale));
  const height = Math.max(120, Math.ceil(fontSize * scale + 40 * scale));
  canvas.width = width;
  canvas.height = height;

  const nextContext = canvas.getContext('2d');
  if (!nextContext) {
    throw new Error('2d context unavailable');
  }
  nextContext.clearRect(0, 0, width, height);
  nextContext.font = `${fontSize * scale}px ${fontFamily}`;
  nextContext.fillStyle = options.fillStyle ?? '#141413';
  nextContext.textBaseline = 'middle';
  nextContext.fillText(text, 24 * scale, height / 2);
  return trimCanvas(canvas) ?? canvas;
}

/** Rec. 709 perceived luminance of one RGBA pixel. */
function pixelLuminance(r: number, g: number, b: number): number {
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Converts light paper pixels to transparency: every pixel whose perceived
 *  luminance is at or above `cutoff` gets alpha 0; darker ink pixels keep
 *  their color and alpha. Pure: returns a new bitmap, never mutates input. */
export function removeLightBackground(
  image: RgbaImage,
  cutoff: number
): RgbaImage {
  const data = new Uint8ClampedArray(image.data);
  for (let index = 0; index < data.length; index += 4) {
    if (data[index + 3] === 0) continue;
    if (
      pixelLuminance(data[index], data[index + 1], data[index + 2]) >= cutoff
    ) {
      data[index + 3] = 0;
    }
  }
  return { data, width: image.width, height: image.height };
}

/** Whether every pixel of the bitmap is fully opaque (no alpha channel in
 *  use), which decides the default for background removal. */
export function imageIsOpaque(image: RgbaImage): boolean {
  for (let index = 3; index < image.data.length; index += 4) {
    if (image.data[index] !== 255) return false;
  }
  return true;
}

/** Sensitivity slider bounds and default for the luminance cutoff. */
export const LUMINANCE_CUTOFF_MIN = 128;
export const LUMINANCE_CUTOFF_MAX = 250;
export const LUMINANCE_CUTOFF_DEFAULT = 200;

/** Builds the savable upload canvas: a fresh copy of the decoded image with
 *  optional luminance-to-alpha background removal applied. Returns null when
 *  no 2d context is available; the caller keeps Save disabled. */
export function compositeUploadCanvas(
  source: HTMLCanvasElement,
  removeBackground: boolean,
  cutoff: number
): HTMLCanvasElement | null {
  const context = source.getContext('2d');
  if (!context) return null;
  let image: RgbaImage = context.getImageData(
    0,
    0,
    source.width,
    source.height
  );
  if (removeBackground) image = removeLightBackground(image, cutoff);

  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  const nextContext = canvas.getContext('2d');
  if (!nextContext) return null;
  const target = nextContext.createImageData(image.width, image.height);
  target.data.set(image.data);
  nextContext.putImageData(target, 0, 0);
  return canvas;
}

export async function imageFileToCanvas(
  file: File
): Promise<HTMLCanvasElement> {
  const url = URL.createObjectURL(file);
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const value = new Image();
      value.onload = () => resolve(value);
      value.onerror = () => reject(new Error('Could not read this image.'));
      value.src = url;
    });

    const natural = { width: image.naturalWidth, height: image.naturalHeight };
    if (natural.width <= 0 || natural.height <= 0) {
      throw new Error('Could not read this image.');
    }
    // Uploads are normalized into the processing caps before any canvas
    // allocation, preserving aspect ratio; imports (exact bytes) reject
    // beyond the caps instead.
    const target = normalizedUploadDimensions(natural);

    const canvas = document.createElement('canvas');
    canvas.width = target.width;
    canvas.height = target.height;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('2d context unavailable');
    }
    context.drawImage(image, 0, 0, target.width, target.height);
    // The decoded bitmap is no longer needed once it is drawn.
    image.src = '';
    return canvas;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function bufferToObjectUrl(buffer: ArrayBuffer): string {
  return URL.createObjectURL(new Blob([buffer], { type: PNG_TYPE }));
}

/** Bundled font faces with their URLs, for recovery loads: a font face that
 *  failed on a transient network error is stuck in `error` status and a plain
 *  re-check never recovers it, so a fresh FontFace must be added. */
const BUNDLED_FONTS: Array<{ family: string; url: string }> = [
  { family: 'SignLite Caveat', url: '/fonts/Caveat-Regular.woff2' },
  { family: 'SignLite Homemade Apple', url: '/fonts/HomemadeApple-Regular.woff2' }
];
const fontRecovery = new Map<string, Promise<boolean>>();

function firstBundledFamily(fontFamily: string) {
  const quoted = /"([^"]+)"/.exec(fontFamily);
  const name = quoted?.[1] ?? fontFamily.split(',')[0]?.trim();
  return BUNDLED_FONTS.find((font) => font.family === name) ?? null;
}

const unquote = (value: string) =>
  value.replace(/^["']|["']$/g, '').toLowerCase();

/** Whether a face for this family has finished loading.
 *
 *  `document.fonts.check` is deliberately not used here: it consults every face
 *  matching the family, so one face left in `error` by an earlier failed fetch
 *  reports false even after a recovery face loaded successfully. Face status is
 *  the authoritative signal, and families round-trip through the FontFaceSet
 *  quoted when they contain spaces. */
function familyIsLoaded(family: string): boolean {
  const target = unquote(family);
  return [...document.fonts].some(
    (face) => unquote(face.family) === target && face.status === 'loaded'
  );
}

/** Waits for the requested bundled font and verifies it actually loaded, so a
 *  generated PNG never captures fallback typography. Returns false when the
 *  font cannot be confirmed; callers surface a retryable failure. */
export async function ensureFontReady(
  fontFamily: string,
  sampleText: string
): Promise<boolean> {
  if (typeof document === 'undefined' || !document.fonts) return true;
  const bundled = firstBundledFamily(fontFamily);
  const primary =
    bundled?.family ?? unquote(fontFamily.split(',')[0] ?? fontFamily);
  try {
    await document.fonts.load(`68px ${fontFamily}`, sampleText);
  } catch {
    // A rejected load leaves the face unusable; the status check below decides
    // whether a recovery load is still worth attempting.
  }
  if (familyIsLoaded(primary)) return true;
  if (!bundled || typeof FontFace === 'undefined') return false;

  // Share one in-flight recovery per family, but never remember a failed
  // attempt: a transient network failure must not poison every later retry.
  const inFlight = fontRecovery.get(bundled.family);
  if (inFlight) return inFlight;

  const attempt = (async () => {
    try {
      const face = new FontFace(bundled.family, `url(${bundled.url})`);
      document.fonts.add(face);
      await face.load();
    } catch {
      // Fall through to the status check below.
    }
    return familyIsLoaded(primary);
  })();

  fontRecovery.set(bundled.family, attempt);
  try {
    return await attempt;
  } finally {
    if (fontRecovery.get(bundled.family) === attempt)
      fontRecovery.delete(bundled.family);
  }
}
