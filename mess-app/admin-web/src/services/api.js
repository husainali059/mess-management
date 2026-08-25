import axios from "axios";
const api = axios.create({ baseURL: import.meta.env.VITE_API_URL || "http://localhost:4000" });
api.interceptors.request.use((config) => { const token = localStorage.getItem("admin_token"); if (token) config.headers.Authorization = `Bearer ${token}`; return config;});

export function errorMessage(err, fallback = "Something went wrong. Please try again.") {
  if (err?.response) return err.response.data?.message || `Request failed with status ${err.response.status}`;
  if (err?.request) return "Cannot reach the server. Check your connection and try again.";
  return err?.message || fallback;
}

export default api;
