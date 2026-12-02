export function getApiErrorMessage(error: unknown): string | undefined {
  if (!error || typeof error !== "object") return undefined;
  const apiError = error as { data?: unknown };
  const body = apiError.data;
  const message =
    body && typeof body === "object"
      ? (body as Record<string, unknown>).error
      : undefined;
  return typeof message === "string" && message.trim() ? message.trim() : undefined;
}
