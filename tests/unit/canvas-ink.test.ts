import { describe, expect, it } from 'vitest';
import {
  computeBezierSegments,
  imageIsOpaque,
  removeLightBackground,
  type DrawStroke,
  type RgbaImage
} from '../../src/components/library/canvas';

function rgba(pixels: Array<[number, number, number, number]>): RgbaImage {
  const data = new Uint8ClampedArray(pixels.length * 4);
  pixels.forEach(([r, g, b, a], index) => {
    data[index * 4] = r;
    data[index * 4 + 1] = g;
    data[index * 4 + 2] = b;
    data[index * 4 + 3] = a;
  });
  return { data, width: pixels.length, height: 1 };
}

describe('computeBezierSegments', () => {
  it('preserves the first and last input points as segment endpoints', () => {
    const points: DrawStroke = [
      { x: 0, y: 0 },
      { x: 10, y: 4 },
      { x: 24, y: 12 },
      { x: 40, y: 12 }
    ];
    const segments = computeBezierSegments(points, 6);
    expect(segments.length).toBeGreaterThan(0);
    expect(segments[0]!.from).toEqual({ x: 0, y: 0 });
    expect(segments.at(-1)!.to).toEqual({ x: 40, y: 12 });
  });

  it('joins segments continuously on midpoints of adjacent input points', () => {
    const points: DrawStroke = [
      { x: 0, y: 0 },
      { x: 10, y: 4 },
      { x: 24, y: 12 },
      { x: 40, y: 12 }
    ];
    const segments = computeBezierSegments(points, 6);
    for (let index = 0; index < segments.length - 1; index += 1) {
      expect(segments[index]!.to).toEqual(segments[index + 1]!.from);
    }
    // Interior anchors land on the midpoints, so corners never kink the path.
    expect(segments[0]!.to).toEqual({ x: 17, y: 8 });
    expect(segments[1]!.to).toEqual({ x: 32, y: 12 });
    // Quadratic controls stay on the input vertices that shape the curve.
    expect(segments[0]!.control).toEqual({ x: 10, y: 4 });
  });

  it('keeps colinear strokes straight (controls stay on the chord)', () => {
    const line: DrawStroke = [
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 20, y: 0 },
      { x: 30, y: 0 }
    ];
    for (const segment of computeBezierSegments(line, 4)) {
      const cross =
        (segment.control.x - segment.from.x) * (segment.to.y - segment.from.y) -
        (segment.control.y - segment.from.y) * (segment.to.x - segment.from.x);
      expect(cross).toBeCloseTo(0, 5);
    }
  });

  it('maps pen pressure to per-segment widths and keeps legacy points at the base width', () => {
    const pressure: DrawStroke = [
      { x: 0, y: 0, pressure: 0.2 },
      { x: 10, y: 0, pressure: 0.2 },
      { x: 20, y: 0, pressure: 1 }
    ];
    const segments = computeBezierSegments(pressure, 6);
    // base 6 * (0.35 + 0.2 * 1.3) = 3.66
    expect(segments[0]!.width).toBeCloseTo(3.66, 5);
    // heavier pressure widens the following segment: (3.66 + 6 * 1.65) / 2
    expect(segments[1]!.width).toBeCloseTo(6.78, 5);
    expect(segments[1]!.width).toBeGreaterThan(segments[0]!.width);

    const legacy = computeBezierSegments(
      [
        { x: 0, y: 0 },
        { x: 10, y: 0 }
      ],
      6
    );
    expect(legacy[0]!.width).toBe(6);
  });

  it('emits one dot segment for a single point', () => {
    const dot = computeBezierSegments([{ x: 5, y: 7, pressure: 0.5 }], 6);
    expect(dot).toHaveLength(1);
    expect(dot[0]!.from).toEqual({ x: 5, y: 7, pressure: 0.5 });
    expect(dot[0]!.to).toEqual({ x: 5, y: 7, pressure: 0.5 });
    expect(dot[0]!.width).toBeCloseTo(6 * (0.35 + 0.5 * 1.3), 5);
  });

  it('filters malformed and non-finite points instead of throwing', () => {
    expect(computeBezierSegments([], 6)).toEqual([]);
    expect(computeBezierSegments(null as unknown as DrawStroke, 6)).toEqual([]);
    const messy = computeBezierSegments(
      [
        { x: 0, y: 0 },
        { x: Number.NaN, y: 3 },
        { x: 10, y: 10 }
      ] as DrawStroke,
      6
    );
    expect(messy).toHaveLength(1);
    expect(messy[0]!.from).toEqual({ x: 0, y: 0 });
    expect(messy[0]!.to).toEqual({ x: 10, y: 10 });
  });
});

describe('removeLightBackground', () => {
  it('converts pixels at or above the cutoff luminance to alpha 0', () => {
    const image = rgba([
      [255, 255, 255, 255],
      [249, 250, 248, 255],
      [120, 120, 120, 255]
    ]);
    const result = removeLightBackground(image, 240);
    expect(result.data[3]).toBe(0);
    expect(result.data[7]).toBe(0);
    expect(result.data[11]).toBe(255);
  });

  it('treats exactly-at-cutoff pixels as background and keeps dark ink opaque', () => {
    // Gray 240 sums to exactly 240 with the Rec. 709 weights.
    const image = rgba([
      [240, 240, 240, 255],
      [27, 67, 138, 255]
    ]);
    const result = removeLightBackground(image, 240);
    expect(result.data[3]).toBe(0);
    // Fountain-pen cobalt ink stays fully opaque.
    expect(result.data[7]).toBe(255);
    expect(result.data[4]).toBe(27);
  });

  it('does not mutate the input image', () => {
    const image = rgba([[255, 255, 255, 255]]);
    const snapshot = Uint8ClampedArray.from(image.data);
    removeLightBackground(image, 200);
    expect(Array.from(image.data)).toEqual(Array.from(snapshot));
  });

  it('leaves already transparent pixels alone and preserves dimensions', () => {
    const image = rgba([
      [255, 255, 255, 0],
      [10, 10, 10, 128]
    ]);
    const result = removeLightBackground(image, 200);
    expect(result.width).toBe(2);
    expect(result.height).toBe(1);
    expect(result.data[3]).toBe(0);
    expect(result.data[7]).toBe(128);
  });
});

describe('imageIsOpaque', () => {
  it('is true when every pixel is fully opaque', () => {
    expect(imageIsOpaque(rgba([[255, 255, 255, 255], [0, 0, 0, 255]]))).toBe(true);
  });

  it('is false when any pixel carries transparency', () => {
    expect(imageIsOpaque(rgba([[255, 255, 255, 254]]))).toBe(false);
    expect(imageIsOpaque(rgba([[255, 255, 255, 255], [0, 0, 0, 0]]))).toBe(false);
  });
});
