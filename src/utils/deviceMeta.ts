/**
 * Вычисляет стабильный цифровой отпечаток браузера/устройства (веб-аналог HWID)
 * и получает публичный IP-адрес клиента (при доступности).
 */

function fnv1aHex(input: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < input.length; i += 1) {
    const c = input.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= c + i * 17;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return (
    (h1 >>> 0).toString(16).padStart(8, '0') +
    (h2 >>> 0).toString(16).padStart(8, '0')
  ).toUpperCase();
}

function getCanvasSignature(): string {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 240;
    canvas.height = 40;
    const ctx = canvas.getContext('2d');
    if (!ctx) return 'no-canvas';
    ctx.textBaseline = 'top';
    ctx.font = '14px monospace';
    ctx.fillStyle = '#10b981';
    ctx.fillRect(4, 4, 60, 20);
    ctx.fillStyle = '#ffffff';
    ctx.fillText('STAG-ARM04-FP', 10, 10);
    return canvas.toDataURL().slice(-64);
  } catch {
    return 'canvas-err';
  }
}

function getWebGLRenderer(): string {
  try {
    const canvas = document.createElement('canvas');
    const gl =
      canvas.getContext('webgl') ||
      (canvas.getContext('experimental-webgl') as WebGLRenderingContext | null);
    if (!gl) return 'no-webgl';
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    if (!dbg) return 'webgl-basic';
    const vendor = gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL) ?? '';
    const renderer = gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) ?? '';
    return `${vendor}|${renderer}`;
  } catch {
    return 'webgl-err';
  }
}

let cachedDeviceId: string | null = null;

export function getDeviceFingerprintId(): string {
  if (cachedDeviceId) return cachedDeviceId;

  const nav = typeof navigator !== 'undefined' ? navigator : null;
  const scr = typeof screen !== 'undefined' ? screen : null;

  const parts = [
    nav?.platform ?? '',
    nav?.language ?? '',
    String(nav?.hardwareConcurrency ?? ''),
    String((nav as unknown as { deviceMemory?: number })?.deviceMemory ?? ''),
    `${scr?.width ?? 0}x${scr?.height ?? 0}x${scr?.colorDepth ?? 0}`,
    Intl.DateTimeFormat().resolvedOptions().timeZone ?? '',
    getWebGLRenderer(),
    getCanvasSignature(),
  ].join('||');

  cachedDeviceId = `DEV-${fnv1aHex(parts).slice(0, 12)}`;
  return cachedDeviceId;
}

let cachedPublicIp: string | null | undefined = undefined;
let inflightIpPromise: Promise<string | null> | null = null;

export async function fetchPublicIp(timeoutMs = 1200): Promise<string | null> {
  if (cachedPublicIp !== undefined) return cachedPublicIp;
  if (inflightIpPromise) return inflightIpPromise;

  inflightIpPromise = (async () => {
    try {
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), timeoutMs);
      const res = await fetch('https://api.ipify.org?format=json', {
        signal: controller.signal,
      });
      window.clearTimeout(timer);
      if (!res.ok) {
        cachedPublicIp = null;
        return null;
      }
      const data = (await res.json()) as { ip?: string };
      cachedPublicIp = data.ip?.trim() || null;
      return cachedPublicIp;
    } catch {
      cachedPublicIp = null;
      return null;
    } finally {
      inflightIpPromise = null;
    }
  })();

  return inflightIpPromise;
}
