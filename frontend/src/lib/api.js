import axios from "axios";
import { useAuth } from "../store/auth";

export const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8000/api";

export const api = axios.create({ baseURL: API_URL });

api.interceptors.request.use((config) => {
  const token = useAuth.getState().access;
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Refresh the access token once when it expires, then retry the request.
let refreshing = null;
api.interceptors.response.use(
  (r) => r,
  async (error) => {
    const original = error.config;
    const { refresh, setTokens, logout } = useAuth.getState();
    if (error.response?.status === 401 && refresh && !original._retry && !original.url.includes("/auth/")) {
      original._retry = true;
      try {
        refreshing = refreshing || axios.post(`${API_URL}/auth/refresh/`, { refresh });
        const { data } = await refreshing;
        setTokens(data.access, data.refresh || refresh);
        original.headers.Authorization = `Bearer ${data.access}`;
        return api(original);
      } catch {
        logout();
      } finally {
        refreshing = null;
      }
    }
    return Promise.reject(error);
  }
);

/** Turn a DRF error into one readable sentence. */
export function errorText(err, fallback = "Something went wrong. Please try again.") {
  const d = err?.response?.data;
  if (!d) return err?.message === "Network Error" ? "Cannot reach the server. Check your connection." : fallback;
  if (typeof d === "string") return fallback;
  if (d.detail) return d.detail;
  const first = Object.values(d)[0];
  if (Array.isArray(first)) return String(first[0]);
  if (typeof first === "string") return first;
  if (first && typeof first === "object") return String(Object.values(first)[0]);
  return fallback;
}

export const list = (data) => (Array.isArray(data) ? data : data?.results || []);
