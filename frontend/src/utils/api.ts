export const API_BASE_URL = "http://localhost:8000";

export async function apiRequest(
  endpoint: string,
  options: RequestInit = {}
): Promise<any> {
  const token = typeof window !== "undefined" ? localStorage.getItem("route53_token") : null;
  
  const headers = new Headers(options.headers || {});
  
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  
  if (!(options.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const url = endpoint.startsWith("http") ? endpoint : `${API_BASE_URL}${endpoint}`;
  
  const response = await fetch(url, {
    ...options,
    headers,
  });

  if (!response.ok) {
    let errorDetail = "An error occurred";
    try {
      const errJson = await response.json();
      errorDetail = errJson.detail || errorDetail;
    } catch {
      // Ignore parsing error
    }
    throw new Error(errorDetail);
  }

  // Handle export endpoints which return binary/text responses
  const contentType = response.headers.get("Content-Type");
  if (contentType && (contentType.includes("text/plain") || contentType.includes("application/octet-stream"))) {
    return response; // Return raw response so file download can read blob/text
  }

  if (response.status === 204) {
    return null;
  }

  return response.json();
}
