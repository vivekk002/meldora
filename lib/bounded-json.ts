type JsonRead = { value: unknown } | { error: "invalid" | "too_large" };

/** Bound the bytes actually read, including requests without Content-Length. */
export async function readBoundedJson(request: Request, maxBytes: number): Promise<JsonRead> {
  const declared = request.headers.get("content-length");
  if (declared && /^\d+$/.test(declared) && Number(declared) > maxBytes) return { error: "too_large" };
  if (!request.body) return { error: "invalid" };
  const reader = request.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  const chunks: string[] = [];
  let bytes = 0;
  try {
    while (true) {
      const result = await reader.read();
      if (result.done) break;
      bytes += result.value.byteLength;
      if (bytes > maxBytes) {
        await reader.cancel().catch(() => {});
        return { error: "too_large" };
      }
      chunks.push(decoder.decode(result.value, { stream: true }));
    }
    chunks.push(decoder.decode());
    return { value: JSON.parse(chunks.join("")) };
  } catch {
    return { error: "invalid" };
  } finally {
    reader.releaseLock();
  }
}
