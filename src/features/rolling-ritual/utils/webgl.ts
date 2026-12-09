/**
 * WebGL capability detection and software-rasterizer pacing helpers.
 * Detects SwiftShader / llvmpipe / WARP from the GPU renderer string (never user-agent)
 * so rendering cost adapts while scene content, lighting, and UI remain identical.
 */

let cachedSoftwareGl: boolean | null = null;
let cachedWebGlAvailable: boolean | null = null;

export function isWebGLAvailable(): boolean {
  if (cachedWebGlAvailable !== null) {
    return cachedWebGlAvailable;
  }
  if (typeof document === "undefined") {
    return false;
  }

  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2") ?? canvas.getContext("webgl");
    if (!gl) {
      cachedWebGlAvailable = false;
      return false;
    }
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    cachedWebGlAvailable = true;
    return true;
  } catch {
    cachedWebGlAvailable = false;
    return false;
  }
}

export function isSoftwareWebGL(): boolean {
  if (cachedSoftwareGl !== null) {
    return cachedSoftwareGl;
  }
  if (typeof document === "undefined") {
    return false;
  }

  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2") ?? canvas.getContext("webgl");
    if (!gl) {
      cachedSoftwareGl = true;
      return true;
    }
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? "");
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    cachedSoftwareGl =
      /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    return cachedSoftwareGl;
  } catch {
    cachedSoftwareGl = true;
    return true;
  }
}

/**
 * Waits for a WebGL2 fence sync to signal completion, then pauses briefly
 * so CPU-rendered software WebGL never starves browser input or screenshots.
 */
export function scheduleAfterDraw(
  gl: WebGLRenderingContext | WebGL2RenderingContext,
  callback: () => void,
  cooldownMs = 80,
): () => void {
  let cancelled = false;
  let timerId = 0;

  const isWebGL2 =
    typeof WebGL2RenderingContext !== "undefined" &&
    gl instanceof WebGL2RenderingContext;
  if (!isWebGL2 || typeof gl.fenceSync !== "function") {
    timerId = window.setTimeout(() => {
      if (!cancelled) {
        callback();
      }
    }, cooldownMs);
    return (): void => {
      cancelled = true;
      window.clearTimeout(timerId);
    };
  }

  const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  gl.flush();

  const poll = (): void => {
    if (cancelled) {
      if (sync) {
        gl.deleteSync(sync);
      }
      return;
    }
    const status: unknown = sync
      ? gl.getSyncParameter(sync, gl.SYNC_STATUS)
      : gl.SIGNALED;
    if (status === gl.UNSIGNALED) {
      timerId = window.setTimeout(poll, 6);
    } else {
      if (sync) {
        gl.deleteSync(sync);
      }
      timerId = window.setTimeout(() => {
        if (!cancelled) {
          callback();
        }
      }, cooldownMs);
    }
  };

  timerId = window.setTimeout(poll, 6);

  return (): void => {
    cancelled = true;
    window.clearTimeout(timerId);
    if (sync) {
      try {
        gl.deleteSync(sync);
      } catch {
        // Ignore if context was already lost
      }
    }
  };
}

