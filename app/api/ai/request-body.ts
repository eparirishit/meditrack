type JsonBody =
  | { body: Record<string, unknown> }
  | { status: 400 | 413; error: string };

export async function readJsonBody(req: Request, maxBytes: number): Promise<JsonBody> {
  const tooLarge = { status: 413, error: "Request is too large." } as const;
  const invalid = { status: 400, error: "Expected a JSON object." } as const;

  if (Number(req.headers.get("content-length")) > maxBytes) {
    void req.body?.cancel().catch(() => undefined);
    return tooLarge;
  }
  if (!req.body) return invalid;

  const reader = req.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let bytes = 0;
  let json = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > maxBytes) {
        void reader.cancel().catch(() => undefined);
        return tooLarge;
      }
      json += decoder.decode(value, { stream: true });
    }
    const body: unknown = JSON.parse(json + decoder.decode());
    if (!body || typeof body !== "object" || Array.isArray(body)) return invalid;
    return { body: body as Record<string, unknown> };
  } catch {
    void reader.cancel().catch(() => undefined);
    return invalid;
  } finally {
    reader.releaseLock();
  }
}
