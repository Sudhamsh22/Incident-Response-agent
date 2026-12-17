export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`/api${path}`, {
    ...init,
    headers: { "Content-Type": "application/json", ...init?.headers },
    signal: init?.signal || AbortSignal.timeout(20000),
  });
  if (!response.ok) {
    let message =
      "The API could not complete this request. Check that the backend is running.";
    try {
      const body = await response.json();
      message =
        typeof body.detail === "string"
          ? body.detail
          : "Please check the form fields and try again.";
    } catch {
      /* The proxy may return HTML when the backend is offline. */
    }
    throw new Error(message);
  }
  return response.json();
}

export const post = <T>(path: string, body: unknown) =>
  api<T>(path, { method: "POST", body: JSON.stringify(body) });
