export type ApiEnvelope<T> = {
  success: boolean;
  message: string;
  data: T;
};

const expiredEvent = "shelvesense:auth-expired";

export async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  const token = window.localStorage.getItem("shelvesense.accessToken");
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (init.body && !(init.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(path, { ...init, headers });
  if (response.status === 204) return undefined as T;
  const responseText = await response.text();
  let envelope: ApiEnvelope<T> | undefined;
  if (responseText) {
    try {
      envelope = JSON.parse(responseText) as ApiEnvelope<T>;
    } catch {
      throw new Error("The server returned an unreadable response.");
    }
  }
  if (!response.ok) {
    if (response.status === 401) {
      window.localStorage.removeItem("shelvesense.accessToken");
      window.dispatchEvent(new Event(expiredEvent));
    }
    throw new Error(envelope?.message || `Request failed (${response.status}).`);
  }
  if (!envelope?.success) throw new Error(envelope?.message || "The server returned an invalid response.");
  return envelope.data;
}

export async function uploadImage(file: File): Promise<string> {
  const form = new FormData();
  form.append("file", file);
  const result = await request<{ imageUrl: string }>("/api/uploads/images", {
    method: "POST",
    body: form,
  });
  return result.imageUrl;
}

export function saveAccessToken(token: string): void {
  window.localStorage.setItem("shelvesense.accessToken", token);
}

export function clearAccessToken(): void {
  window.localStorage.removeItem("shelvesense.accessToken");
}

export { expiredEvent };
