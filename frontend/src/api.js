import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "https://invetory-ms-1.onrender.com",
});

api.interceptors.request.use((cfg) => {
  const t = localStorage.getItem("token");
  if (t) cfg.headers.Authorization = `Bearer ${t}`;
  return cfg;
});

export default api;
