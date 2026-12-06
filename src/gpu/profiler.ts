import type { MemoryTracker } from './memory';
import { SlotRing } from './ring';

const MAX_PASSES = 8;
const READBACK_SLOTS = 4;

/** GPU time for each pass label (ms), for example `{ sim, shadow, main, tonemap }`. */
export type PassTimings = Readonly<Record<string, number>>;

/** GPU timings of one frame. */
export interface GpuTimings {
  /** Time for each pass label (ms), from the later of its begin and the end of the previous pass. */
  passes: PassTimings;
  /**
   * Sum of the pass times (ms), that is, the time that the GPU works on the frame. Idle gaps
   * between passes, for example a wait for the next canvas texture, do not count.
   */
  totalMs: number;
}

const nsToMs = (begin: bigint, end: bigint): number =>
  end > begin ? Number(end - begin) / 1e6 : 0;

/**
 * Converts begin and end timestamp pairs (ns), in record order, to `GpuTimings`.
 *
 * On a tile-based GPU, a pass can begin before the previous pass ends, and then wait for it.
 * Thus each pass counts from the later of its begin and the end of the previous pass.
 */
export function timestampsToMs(times: BigUint64Array, labels: readonly string[]): GpuTimings {
  const passes: Record<string, number> = {};
  let totalMs = 0;
  let previousEnd = 0n;
  labels.forEach((label, i) => {
    const begin = times[2 * i] ?? 0n;
    const end = times[2 * i + 1] ?? 0n;
    const ms = nsToMs(begin > previousEnd ? begin : previousEnd, end);
    passes[label] = ms;
    totalMs += ms;
    // A bad pair (end before begin) must not move the reference back and add time to the next pass.
    if (end > previousEnd) previousEnd = end;
  });
  return { passes, totalMs };
}

/**
 * GPU timing for each pass with timestamp queries. A ring of mappable buffers holds the
 * results, so a frame never waits for the readback of an earlier frame. Thus the timings are
 * one or two frames late. The timings assume that the passes run in record order. Revisit this
 * for async compute or more than one queue. `timestampsToMs` gives the rule for each pass.
 */
export class GpuProfiler {
  private readonly querySet: GPUQuerySet | null = null;
  private readonly resolveBuffer: GPUBuffer | null = null;
  private readonly readbacks: GPUBuffer[] = [];
  private readonly ring = new SlotRing(READBACK_SLOTS);
  private readonly slotLabels: string[][] = [];
  private frameLabels: string[] = [];
  private pendingSlot: number | null = null;
  private latest: GpuTimings | null = null;
  private readonly memory: MemoryTracker;

  constructor(memory: MemoryTracker, enabled: boolean) {
    this.memory = memory;
    if (!enabled) return;
    const bytes = MAX_PASSES * 2 * 8;
    this.querySet = memory.device.createQuerySet({
      label: 'profiler-queries',
      type: 'timestamp',
      count: MAX_PASSES * 2,
    });
    this.resolveBuffer = memory.createBuffer({
      label: 'profiler-resolve',
      size: bytes,
      usage: GPUBufferUsage.QUERY_RESOLVE | GPUBufferUsage.COPY_SRC,
    });
    for (let i = 0; i < READBACK_SLOTS; i++) {
      this.readbacks.push(
        memory.createBuffer({
          label: 'profiler-readback',
          size: bytes,
          usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST,
        }),
      );
    }
  }

  get supported(): boolean {
    return this.querySet !== null;
  }

  beginFrame(): void {
    this.frameLabels = [];
    this.pendingSlot = null;
  }

  /** Spread into a pass descriptor. `undefined` if timing is not available. */
  timestampWrites(label: string): GPURenderPassTimestampWrites | undefined {
    if (!this.querySet || this.frameLabels.length >= MAX_PASSES) return undefined;
    const index = this.frameLabels.push(label) - 1;
    return {
      querySet: this.querySet,
      beginningOfPassWriteIndex: index * 2,
      endOfPassWriteIndex: index * 2 + 1,
    };
  }

  /** Call before `encoder.finish()`. */
  endFrame(encoder: GPUCommandEncoder): void {
    if (!this.querySet || !this.resolveBuffer || this.frameLabels.length === 0) return;
    const slot = this.ring.acquire();
    const readback = slot === null ? undefined : this.readbacks.at(slot);
    if (slot === null || !readback) return;
    const count = this.frameLabels.length * 2;
    encoder.resolveQuerySet(this.querySet, 0, count, this.resolveBuffer, 0);
    encoder.copyBufferToBuffer(this.resolveBuffer, 0, readback, 0, count * 8);
    this.slotLabels[slot] = this.frameLabels;
    this.pendingSlot = slot;
  }

  /** Call after `queue.submit()`. */
  afterSubmit(): void {
    const slot = this.pendingSlot;
    if (slot === null) return;
    const readback = this.readbacks.at(slot);
    const labels = this.slotLabels.at(slot) ?? [];
    if (!readback) return;
    readback
      .mapAsync(GPUMapMode.READ, 0, labels.length * 16)
      .then(() => {
        this.latest = timestampsToMs(
          new BigUint64Array(readback.getMappedRange(0, labels.length * 16)),
          labels,
        );
        readback.unmap();
      })
      .catch(() => {
        // The map fails only if the device is lost or the buffer is destroyed.
      })
      .finally(() => {
        this.ring.release(slot);
      });
  }

  /** Most recent timings of one frame, or `null` if timestamps are not supported. */
  results(): GpuTimings | null {
    return this.latest;
  }

  destroy(): void {
    this.querySet?.destroy();
    if (this.resolveBuffer) this.memory.destroy(this.resolveBuffer);
    for (const buffer of this.readbacks) this.memory.destroy(buffer);
  }
}
