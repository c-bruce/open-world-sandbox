import { describe, expect, it } from 'vitest';
import { alignTo, extent3d, textureByteSize } from './bytes';
import { timestampsToMs } from './profiler';
import { SlotRing } from './ring';

describe('alignTo', () => {
  it('rounds up to the alignment', () => {
    expect(alignTo(0, 16)).toBe(0);
    expect(alignTo(1, 16)).toBe(16);
    expect(alignTo(16, 16)).toBe(16);
    expect(alignTo(17, 4)).toBe(20);
  });
});

describe('textureByteSize', () => {
  it('multiplies texels by format size', () => {
    expect(textureByteSize({ format: 'rgba16float', width: 1920, height: 1080 })).toBe(
      1920 * 1080 * 8,
    );
    expect(textureByteSize({ format: 'depth32float', width: 2048, height: 2048 })).toBe(
      2048 * 2048 * 4,
    );
  });

  it('sums the mip chain, clamping each level to 1 texel', () => {
    expect(textureByteSize({ format: 'r8unorm', width: 4, height: 2, mipLevelCount: 3 })).toBe(
      8 + 2 + 1,
    );
  });

  it('accounts for layers and samples', () => {
    expect(
      textureByteSize({
        format: 'rgba8unorm',
        width: 2,
        height: 2,
        depthOrArrayLayers: 6,
        sampleCount: 4,
      }),
    ).toBe(2 * 2 * 6 * 4 * 4);
  });

  it('throws for unknown formats', () => {
    expect(() => textureByteSize({ format: 'astc-4x4-unorm', width: 4, height: 4 })).toThrow();
  });
});

describe('extent3d', () => {
  it('handles both sequence and dictionary forms', () => {
    expect(extent3d([8, 4])).toEqual({ width: 8, height: 4, depth: 1 });
    expect(extent3d({ width: 8, depthOrArrayLayers: 6 })).toEqual({
      width: 8,
      height: 1,
      depth: 6,
    });
  });
});

describe('SlotRing', () => {
  it('hands out slots round-robin and returns null when all are busy', () => {
    const ring = new SlotRing(3);
    expect([ring.acquire(), ring.acquire(), ring.acquire()]).toEqual([0, 1, 2]);
    expect(ring.acquire()).toBeNull();
    ring.release(1);
    expect(ring.acquire()).toBe(1);
    ring.release(0);
    ring.release(2);
    expect(ring.acquire()).toBe(2);
    expect(ring.acquire()).toBe(0);
  });
});

describe('timestampsToMs', () => {
  /** Begin and end pairs in ms, converted to ns. */
  const ns = (...ms: number[]) => new BigUint64Array(ms.map((v) => BigInt(Math.round(v * 1e6))));

  it('counts overlapping passes from the end of the previous pass', () => {
    // One frame from an Apple GPU, as measured in issue #6.
    const { passes, totalMs } = timestampsToMs(ns(0.16, 0.7, 0.16, 4.11, 0.23, 4.82), [
      'shadow',
      'main',
      'tonemap',
    ]);
    expect(passes.shadow).toBeCloseTo(0.54);
    expect(passes.main).toBeCloseTo(3.41);
    expect(passes.tonemap).toBeCloseTo(0.71);
    expect(totalMs).toBeCloseTo(4.66);
    expect(Object.values(passes).reduce((sum, v) => sum + v, 0)).toBeCloseTo(totalMs);
  });

  it('gives the raw end minus begin for back-to-back passes', () => {
    const { passes, totalMs } = timestampsToMs(ns(1, 3.5, 3.5, 4.25), ['sim', 'main']);
    expect(passes.sim).toBeCloseTo(2.5);
    expect(passes.main).toBeCloseTo(0.75);
    expect(totalMs).toBeCloseTo(3.25);
  });

  it('counts a gap between passes in no pass and not in the total', () => {
    const { passes, totalMs } = timestampsToMs(ns(1, 2, 3, 4), ['a', 'b']);
    expect(passes.a).toBeCloseTo(1);
    expect(passes.b).toBeCloseTo(1);
    expect(totalMs).toBeCloseTo(2);
  });

  it('gives the total of a single pass as its own time', () => {
    const { passes, totalMs } = timestampsToMs(ns(2, 2.5), ['main']);
    expect(passes.main).toBeCloseTo(0.5);
    expect(totalMs).toBeCloseTo(0.5);
  });

  it('clamps out-of-order timestamps to zero', () => {
    expect(timestampsToMs(new BigUint64Array([5n, 1n]), ['x'])).toEqual({
      passes: { x: 0 },
      totalMs: 0,
    });
  });

  it('does not let a bad pair move the previous end back', () => {
    const { passes, totalMs } = timestampsToMs(ns(1, 3, 4, 2, 2.5, 5), ['a', 'b', 'c']);
    expect(passes.a).toBeCloseTo(2);
    expect(passes.b).toBe(0);
    expect(passes.c).toBeCloseTo(2);
    expect(totalMs).toBeCloseTo(4);
  });

  it('gives a zero total when there are no passes', () => {
    expect(timestampsToMs(new BigUint64Array(), [])).toEqual({ passes: {}, totalMs: 0 });
  });
});
