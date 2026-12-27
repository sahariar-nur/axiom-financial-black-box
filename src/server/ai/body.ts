import "server-only";

export class BodyTooLarge extends Error {}

// Bound actual bytes even when Content-Length is missing or misleading.
export async function readBoundedJson(message: Request | Response, maxBytes: number, signal: AbortSignal): Promise<unknown> {
  if (Number(message.headers.get("content-length")) > maxBytes) throw new BodyTooLarge();
  const reader = message.body?.getReader();
  if (!reader) throw new Error("Empty body");
  const cancel = () => { void reader.cancel().catch(() => undefined); };
  signal.throwIfAborted();
  signal.addEventListener("abort", cancel, { once: true });
  try {
    const bytes = new Uint8Array(maxBytes);
    let size = 0;
    for (;;) {
      const { done, value } = await reader.read();
      signal.throwIfAborted();
      if (done) break;
      if (value.byteLength > maxBytes - size) {
        cancel();
        throw new BodyTooLarge();
      }
      bytes.set(value, size);
      size += value.byteLength;
    }
    return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes.subarray(0, size)));
  } finally {
    signal.removeEventListener("abort", cancel);
    reader.releaseLock();
  }
}

export function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}
