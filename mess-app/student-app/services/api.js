import Constants from "expo-constants";
import { getToken } from "./storage";

const API_URL = Constants.expoConfig?.extra?.apiUrl || "http://10.25.24.87:4000";

async function request(path, options = {}) {
  const token = await getToken();
  const headers = { "Content-Type": "application/json", ...(options.headers || {}) };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${API_URL}${path}`, { ...options, headers });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({ message: "Unknown error" }));
    throw new Error(errorData.message || "Request failed");
  }
  return res.json();
}

export default {
  get: (path) => request(path),
  post: (path, body) => request(path, { method: "POST", body: JSON.stringify(body || {}) }),
  del: (path) => request(path, { method: "DELETE" }),
};
