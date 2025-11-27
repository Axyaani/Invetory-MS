// import { Navigate, Outlet } from "react-router-dom";

// export default function Protected() {
//   const token = localStorage.getItem("token");
//   if (!token) return <Navigate to="/login" replace />;
//   return <Outlet />;
// }


// src/components/Protected.jsx
import { Navigate, Outlet } from "react-router-dom";

export default function Protected() {
  const token = localStorage.getItem("token");
  if (!token) return <Navigate to="/login" replace />;
  return <Outlet />;
}
