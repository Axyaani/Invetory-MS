// src/components/Shell.jsx
import { useEffect, useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faChartLine,
  faRightFromBracket,
  faBoxesStacked,
  faTruck,
  faFileInvoice,
  faCartShopping,
  faUsers,
  faClipboardList,
  faMoneyBillWave,
  faUserPlus,
  faMoon,
  faSun,
  faBars,
  faTimes,
} from "@fortawesome/free-solid-svg-icons";
import { toast } from "react-hot-toast";
import { getCurrentUser } from "../utils/auth";

const base =
  "flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-gray-100 transition-colors dark:hover:bg-slate-800";
const active = ({ isActive }) =>
  isActive
    ? base + " bg-gray-200 font-medium dark:bg-slate-800"
    : base + " text-gray-700 dark:text-slate-200";

export default function Shell() {
  const nav = useNavigate();
  const user = getCurrentUser();
  const role = user?.role || "user";
  const isAdmin = role === "admin";

  // 🔥 Theme state (light / dark)
  const [theme, setTheme] = useState(() => {
    if (typeof window === "undefined") return "light";
    const stored = localStorage.getItem("theme");
    if (stored === "dark" || stored === "light") return stored;
    // fallback: system preference
    if (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches) {
      return "dark";
    }
    return "light";
  });

  // 📱 Mobile sidebar state
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    if (theme === "dark") {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
    localStorage.setItem("theme", theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme((t) => (t === "dark" ? "light" : "dark"));
  };

  const logout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    toast.success("Logged out");
    nav("/login");
  };

  const closeSidebar = () => setSidebarOpen(false);

  return (
    <div className="min-h-screen flex bg-gray-100 dark:bg-slate-900 dark:text-slate-100">
      {/* 🔳 Backdrop for mobile sidebar */}
      <div
        onClick={closeSidebar}
        className={`fixed inset-0 bg-black/40 z-20 md:hidden ${
          sidebarOpen ? "block" : "hidden"
        }`}
      />

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-30 w-60 transform bg-white border-r transition-transform duration-200 ease-in-out dark:bg-slate-900 dark:border-slate-800
        md:static md:translate-x-0 md:flex md:flex-col
        ${sidebarOpen ? "translate-x-0" : "-translate-x-full"}`}
      >
        {/* MOBILE CLOSE BUTTON */}
        <button
          onClick={closeSidebar}
          className="absolute top-3 right-3 md:hidden p-2 rounded-lg bg-gray-100 hover:bg-gray-200 dark:bg-slate-800 dark:hover:bg-slate-700"
        >
          <FontAwesomeIcon icon={faTimes} />
        </button>

        <div className="p-4 border-b dark:border-slate-800">
          <div className="text-lg font-semibold tracking-tight">
            {isAdmin ? "Inventory Admin" : "Inventory User"}
          </div>

          {user && (
            <div className="mt-2 text-xs text-gray-500 dark:text-slate-400">
              Logged in as <span className="font-medium">{user.name}</span> ({role})
            </div>
          )}
        </div>

        <nav className="p-2 space-y-1 text-sm flex-1 overflow-y-auto">
          <NavLink to="/dashboard" className={active} onClick={closeSidebar}>
            <FontAwesomeIcon icon={faChartLine} />
            <span>Dashboard</span>
          </NavLink>

          {/* Admin-only */}
          {isAdmin && (
            <>
              <NavLink to="/products" className={active} onClick={closeSidebar}>
                <FontAwesomeIcon icon={faBoxesStacked} />
                <span>Products</span>
              </NavLink>

              <NavLink to="/suppliers" className={active} onClick={closeSidebar}>
                <FontAwesomeIcon icon={faTruck} />
                <span>Suppliers</span>
              </NavLink>

              <NavLink to="/purchases" className={active} onClick={closeSidebar}>
                <FontAwesomeIcon icon={faFileInvoice} />
                <span>Purchases</span>
              </NavLink>

              <NavLink to="/payments" className={active} onClick={closeSidebar}>
                <FontAwesomeIcon icon={faMoneyBillWave} />
                <span>Payments</span>
              </NavLink>

              <NavLink to="/reports" className={active} onClick={closeSidebar}>
                <FontAwesomeIcon icon={faClipboardList} />
                <span>Reports</span>
              </NavLink>

              <NavLink to="/users" className={active} onClick={closeSidebar}>
                <FontAwesomeIcon icon={faUsers} />
                <span>Users</span>
              </NavLink>

              {/* <NavLink to="/users/new" className={active} onClick={closeSidebar}>
                <FontAwesomeIcon icon={faUserPlus} />
                <span>Create User</span>
              </NavLink> */}
            </>
          )}

          {/* Shared */}
          <NavLink to="/sales" className={active} onClick={closeSidebar}>
            <FontAwesomeIcon icon={faCartShopping} />
            <span>Sales</span>
          </NavLink>

          <NavLink to="/customers" className={active} onClick={closeSidebar}>
            <FontAwesomeIcon icon={faUsers} />
            <span>Customers</span>
          </NavLink>
        </nav>

        <div className="p-3 border-t text-[11px] text-gray-400 dark:border-slate-800 dark:text-slate-500">
          v1.0 · Inventory System
        </div>
      </aside>

      {/* Main */}
      <main className="flex-1 bg-gray-50 flex flex-col dark:bg-slate-900">
        <header className="p-3 border-b bg-white flex items-center justify-between dark:bg-slate-900 dark:border-slate-800">
          <div className="flex items-center gap-2">
            {/* 🍔 Mobile menu button */}
            <button
              onClick={() => setSidebarOpen((o) => !o)}
              className="md:hidden px-2 py-2 rounded-lg border bg-white hover:bg-gray-100 dark:bg-slate-800 dark:border-slate-600 dark:hover:bg-slate-700"
            >
              <FontAwesomeIcon icon={faBars} />
            </button>

            <div className="font-medium text-sm md:text-base">
              {isAdmin ? "Admin Panel" : "User Panel"}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* 🌙 / ☀️ Theme toggle */}
            <button
              onClick={toggleTheme}
              className="px-3 py-2 rounded-lg border bg-white text-xs md:text-sm flex items-center gap-2 hover:bg-gray-100 dark:bg-slate-800 dark:border-slate-600 dark:hover:bg-slate-700 dark:text-slate-100"
            >
              <FontAwesomeIcon icon={theme === "dark" ? faSun : faMoon} />
              <span className="hidden sm:inline">
                {theme === "dark" ? "Light Mode" : "Dark Mode"}
              </span>
            </button>

            {/* Logout */}
            <button
              onClick={logout}
              className="px-3 py-2 rounded-lg bg-black text-white text-xs md:text-sm flex items-center gap-2 dark:bg-red-600 dark:hover:bg-red-700"
            >
              <FontAwesomeIcon icon={faRightFromBracket} />
              <span>Logout</span>
            </button>
          </div>
        </header>

        <div className="p-4">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
