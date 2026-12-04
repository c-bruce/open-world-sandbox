/**
 * Thrown if this browser or machine cannot run WebGPU. The UI then shows the unsupported screen.
 */
export class WebGpuUnsupportedError extends Error {
  constructor(reason: string) {
    super(reason);
    this.name = 'WebGpuUnsupportedError';
  }
}

/** Callbacks for errors that occur after startup. */
export interface GpuErrorHandlers {
  /** Validation or out-of-memory errors that no error scope caught. */
  onUncapturedError(message: string): void;
  /** The device is lost, not by our `destroy()`. The app must stop. */
  onDeviceLost(message: string): void;
}

/** The device and the configured canvas, created one time at startup. */
export interface GpuContext {
  device: GPUDevice;
  canvasContext: GPUCanvasContext;
  /** Preferred canvas format. Only the tone-map pass renders to it. */
  format: GPUTextureFormat;
  /** True if `timestamp-query` is enabled. Then GPU timings for each pass are available. */
  hasTimestampQuery: boolean;
  adapterInfo: GPUAdapterInfo;
}

/** Request a high-performance adapter and device, and configure `canvas` for it. */
export async function initGpu(
  canvas: HTMLCanvasElement,
  handlers: GpuErrorHandlers,
): Promise<GpuContext> {
  if (!('gpu' in navigator)) {
    throw new WebGpuUnsupportedError('This browser does not support WebGPU.');
  }
  const adapter = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
  if (!adapter) {
    throw new WebGpuUnsupportedError(
      'WebGPU is available, but no compatible GPU adapter was found.',
    );
  }

  const hasTimestampQuery = adapter.features.has('timestamp-query');
  const device = await adapter.requestDevice({
    label: 'device',
    requiredFeatures: hasTimestampQuery ? ['timestamp-query'] : [],
  });

  device.addEventListener('uncapturederror', (event) => {
    handlers.onUncapturedError(event.error.message);
  });
  // Reason 'destroyed' comes from our own teardown. All other reasons are fatal.
  void device.lost.then((info) => {
    if (info.reason !== 'destroyed') handlers.onDeviceLost(info.message || 'GPU device lost.');
  });

  const canvasContext = canvas.getContext('webgpu');
  if (!canvasContext) {
    throw new WebGpuUnsupportedError('Could not create a WebGPU canvas context.');
  }
  const format = navigator.gpu.getPreferredCanvasFormat();
  canvasContext.configure({ device, format, alphaMode: 'opaque' });

  return { device, canvasContext, format, hasTimestampQuery, adapterInfo: adapter.info };
}
