// In dev, VITE_API_BASE points at the API (e.g. http://127.0.0.1:5278).
// In production the app is served by the API itself, so the base is same-origin ('').
export const API_BASE = import.meta.env.VITE_API_BASE ?? '';
