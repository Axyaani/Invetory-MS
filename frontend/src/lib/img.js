// export function imgUrl(pathOrUrl) {
//   if (!pathOrUrl) return "";
//   // already absolute (http/https or data:)
//   if (/^(https?:)?\/\//i.test(pathOrUrl) || pathOrUrl.startsWith("data:")) return pathOrUrl;
//   // backend serves /uploads
//   const base = import.meta.env.VITE_API_URL?.replace(/\/$/, "") || "http://localhost:3000";
//   // ensure leading slash
//   const rel = pathOrUrl.startsWith("/") ? pathOrUrl : `/${pathOrUrl}`;
//   return `${base}${rel}`;
// }


// src/utils/imgUrl.js

export function imgUrl(pathOrUrl) {
  if (!pathOrUrl) return "";

  // Already absolute (http://, https://, //, data:)
  if (/^(https?:)?\/\//i.test(pathOrUrl) || pathOrUrl.startsWith("data:")) {
    return pathOrUrl;
  }

  // Base API URL (must point to backend)
  const base =
    import.meta.env.VITE_API_URL?.replace(/\/$/, "") ||
    "http://localhost:5000"; // 🔥 FIXED here (was 3000)

  // Ensure path begins with "/"
  const rel = pathOrUrl.startsWith("/") ? pathOrUrl : `/${pathOrUrl}`;

  // Full absolute URL
  return `${base}${rel}`;
}
