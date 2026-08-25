import Constants from "expo-constants";
import { getToken } from "./storage";

const API_URL = Constants.expoConfig?.extra?.apiUrl || "http://10.25.24.87:4000";

export class ApiError extends Error {
  constructor(message, { status = 0, details, cause } = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.isNetworkError = status === 0;
    if (details !== undefined) this.details = details;
    if (cause !== undefined) this.cause = cause;
  }
}

async function request(path, options = {}) {
  const token = await getToken();
  const headers = { "Content-Type": "application/json", ...(options.headers || {}) };
  if (token) headers.Authorization = `Bearer ${token}`;

  let res;
  try {
    res = await fetch(`${API_URL}${path}`, { ...options, headers });
  } catch (err) {
    throw new ApiError("Cannot reach the server. Check your connection and try again.", { cause: err });
  }

  if (!res.ok) {
    const errorData = await res.json().catch(() => null);
    throw new ApiError(errorData?.message || `Request failed with status ${res.status}`, {
      status: res.status,
      details: errorData?.details,
    });
  }

  try {
    return await res.json();
  } catch (err) {
    throw new ApiError("Received an invalid response from the server.", { status: res.status, cause: err });
  }
}

export function errorMessage(err, fallback = "Something went wrong. Please try again.") {
  return err?.message || fallback;
}

export default {
  get: (path) => request(path),
  post: (path, body) => request(path, { method: "POST", body: JSON.stringify(body || {}) }),
  del: (path) => request(path, { method: "DELETE" }),
};
