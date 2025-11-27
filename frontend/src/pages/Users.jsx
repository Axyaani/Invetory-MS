// src/pages/Users.jsx
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import api from "../api";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faPenToSquare, faTrash } from "@fortawesome/free-solid-svg-icons";
import { toast } from "react-hot-toast";
import { getCurrentUser } from "../utils/auth";
import { imgUrl } from "../lib/img"; // ✅ image helper
import Swal from "sweetalert2"; // ✅ SweetAlert2

export default function Users() {
  const [rows, setRows] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  // sorting for table
  const [sortBy, setSortBy] = useState("createdAt"); // name | email | role | createdAt
  const [sortDir, setSortDir] = useState("desc"); // asc | desc

  // pagination
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const me = getCurrentUser(); // { id, name, role, image }

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.get("/auth/users", {
        params: search ? { search } : {},
      });
      setRows(res.data || []);
      setPage(1); // reset to first page
    } catch (err) {
      console.error("Failed to load users", err);
      toast.error("Failed to load users");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onSearch = (e) => {
    e.preventDefault();
    load();
  };

  const handleDelete = async (id, name) => {
    const result = await Swal.fire({
      title: "Delete user?",
      text: `Are you sure you want to delete user "${name}"? This cannot be undone.`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#d33",
      cancelButtonColor: "#3085d6",
      confirmButtonText: "Yes, delete",
    });

    if (!result.isConfirmed) return;

    try {
      await api.delete(`/auth/users/${id}`);
      toast.success("User deleted");
      setRows((prev) => prev.filter((u) => u.id !== id));
      Swal.fire({
        title: "Deleted!",
        text: "User has been removed.",
        icon: "success",
        timer: 1200,
        showConfirmButton: false,
      });
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to delete user");
      console.error(err);
    }
  };

  // sorting logic
  const handleSort = (field) => {
    if (sortBy === field) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortBy(field);
      setSortDir("asc");
    }
  };

  const sortedRows = useMemo(() => {
    const arr = [...rows];
    arr.sort((a, b) => {
      let va = a[sortBy];
      let vb = b[sortBy];

      if (sortBy === "createdAt") {
        va = va ? new Date(va).getTime() : 0;
        vb = vb ? new Date(vb).getTime() : 0;
      } else {
        va = (va || "").toString().toLowerCase();
        vb = (vb || "").toString().toLowerCase();
      }

      if (va < vb) return sortDir === "asc" ? -1 : 1;
      if (va > vb) return sortDir === "asc" ? 1 : -1;
      return 0;
    });
    return arr;
  }, [rows, sortBy, sortDir]);

  // pagination
  const total = sortedRows.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const currentPage = Math.min(page, totalPages);

  const paginatedRows = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return sortedRows.slice(start, start + pageSize);
  }, [sortedRows, currentPage]);

  // CSV export (unchanged)
  const handleExportCsv = () => {
    if (!rows.length) {
      toast.error("No users to export");
      return;
    }

    const csvRows = [...rows].sort((a, b) => {
      const ra = (a.role || "").toLowerCase();
      const rb = (b.role || "").toLowerCase();
      if (ra < rb) return -1;
      if (ra > rb) return 1;

      const na = (a.name || "").toLowerCase();
      const nb = (b.name || "").toLowerCase();
      if (na < nb) return -1;
      if (na > nb) return 1;
      return 0;
    });

    const header = ["Name", "Email", "Role", "Created"];
    const lines = [header];

    csvRows.forEach((u) => {
      lines.push([
        u.name || "",
        u.email || "",
        u.role || "",
        u.createdAt ? new Date(u.createdAt).toISOString() : "",
      ]);
    });

    const csv = lines
      .map((row) =>
        row
          .map((v) => `"${String(v || "").replace(/"/g, '""')}"`)
          .join(",")
      )
      .join("\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);

    const a = document.createElement("a");
    a.href = url;
    const dateStr = new Date().toISOString().slice(0, 10);
    a.download = `users-${dateStr}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const sortIndicator = (field) =>
    sortBy === field ? (sortDir === "asc" ? " ▲" : " ▼") : "";

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h1 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            Users
          </h1>
          <p className="text-xs text-gray-500 dark:text-slate-400">
            Manage admin and user accounts.
          </p>
          <p className="text-[11px] text-gray-400 dark:text-slate-500 mt-1">
            Showing {total} user{total !== 1 ? "s" : ""}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="px-3 py-2 rounded-lg border text-xs bg-white hover:bg-gray-50
                       border-gray-200 text-slate-700
                       dark:bg-slate-900 dark:border-slate-700 dark:text-slate-100 dark:hover:bg-slate-800"
          >
            Export CSV
          </button>

          <Link
            to="/users/new"
            className="px-3 py-2 rounded-lg bg-black text-white text-xs
                       dark:bg-slate-100 dark:text-slate-900"
          >
            + Create User
          </Link>
        </div>
      </div>

      {/* Search */}
      <form
        onSubmit={onSearch}
        className="flex flex-col sm:flex-row sm:items-center gap-2 text-sm max-w-md w-full"
      >
        <input
          className="border rounded-lg px-3 py-2 flex-1 bg-white border-gray-200 text-slate-900
                     placeholder-slate-400
                     dark:bg-slate-900 dark:border-slate-700 dark:text-slate-100 dark:placeholder-slate-500"
          placeholder="Search by name or email…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <button
          className="px-3 py-2 border rounded-lg bg-white border-gray-200 text-slate-700 hover:bg-gray-50
                     dark:bg-slate-900 dark:border-slate-700 dark:text-slate-100 dark:hover:bg-slate-800"
        >
          Search
        </button>
      </form>

      {/* Desktop TABLE (hidden on mobile) */}
      <div
        className="hidden md:block bg-white border rounded-lg overflow-hidden
                   border-gray-200
                   dark:bg-slate-900 dark:border-slate-700"
      >
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-gray-100 text-gray-600 dark:bg-slate-800 dark:text-slate-300">
              <tr>
                <th
                  className="text-left p-2 cursor-pointer select-none"
                  onClick={() => handleSort("name")}
                >
                  Name{sortIndicator("name")}
                </th>
                <th
                  className="text-left p-2 cursor-pointer select-none"
                  onClick={() => handleSort("email")}
                >
                  Email{sortIndicator("email")}
                </th>
                <th
                  className="text-left p-2 cursor-pointer select-none"
                  onClick={() => handleSort("role")}
                >
                  Role{sortIndicator("role")}
                </th>
                <th
                  className="text-left p-2 cursor-pointer select-none"
                  onClick={() => handleSort("createdAt")}
                >
                  Created{sortIndicator("createdAt")}
                </th>
                <th className="text-left p-2">Actions</th>
              </tr>
            </thead>
            <tbody className="bg-white dark:bg-slate-900">
              {paginatedRows.map((u) => {
                const isSelf = me && me.id === u.id;
                const isAdmin = u.role === "admin";
                const canDelete = !isSelf && !isAdmin;
                const avatar = imgUrl(u.image);

                return (
                  <tr
                    key={u.id}
                    className="border-t border-gray-100
                               dark:border-slate-800"
                  >
                    <td className="p-2">
                      <div className="flex items-center gap-2">
                        {avatar && (
                          <img
                            src={avatar}
                            alt={u.name}
                            className="w-6 h-6 rounded-full object-cover"
                          />
                        )}
                        <span className="text-slate-800 dark:text-slate-100">
                          {u.name}
                        </span>
                      </div>
                    </td>
                    <td className="p-2 text-slate-800 dark:text-slate-100">
                      {u.email}
                    </td>
                    <td className="p-2">
                      <span
                        className={
                          "inline-flex items-center px-2 py-0.5 rounded-full text-[11px] capitalize " +
                          (u.role === "admin"
                            ? "bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300"
                            : "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300")
                        }
                      >
                        {u.role}
                      </span>
                    </td>
                    <td className="p-2 text-slate-800 dark:text-slate-100">
                      {u.createdAt
                        ? new Date(u.createdAt).toLocaleDateString()
                        : "-"}
                    </td>
                    <td className="p-2">
                      <div className="flex items-center gap-2">
                        <Link
                          to={`/users/${u.id}/edit`}
                          className="inline-flex items-center justify-center w-7 h-7 rounded-full border border-gray-300 hover:bg-gray-100
                                     dark:border-slate-700 dark:hover:bg-slate-800"
                          title="Edit user"
                        >
                          <FontAwesomeIcon
                            icon={faPenToSquare}
                            className="text-blue-600 dark:text-blue-400 text-xs"
                          />
                        </Link>

                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => handleDelete(u.id, u.name)}
                            className="inline-flex items-center justify-center w-7 h-7 rounded-full border border-gray-300 hover:bg-red-50
                                       dark:border-slate-700 dark:hover:bg-red-900/30"
                            title="Delete user"
                          >
                            <FontAwesomeIcon
                              icon={faTrash}
                              className="text-red-600 dark:text-red-400 text-xs"
                            />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}

              {!loading && paginatedRows.length === 0 && (
                <tr>
                  <td
                    colSpan={5}
                    className="p-4 text-center text-gray-500 text-xs dark:text-slate-400"
                  >
                    No users found.
                  </td>
                </tr>
              )}

              {loading && (
                <tr>
                  <td
                    colSpan={5}
                    className="p-4 text-center text-gray-500 text-xs dark:text-slate-400"
                  >
                    Loading…
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Mobile CARDS (only on small screens) */}
      <div className="md:hidden space-y-2">
        {loading && (
          <div className="p-3 text-center text-xs text-gray-500 dark:text-slate-400 bg-white rounded-lg border border-gray-200 dark:bg-slate-900 dark:border-slate-700">
            Loading…
          </div>
        )}

        {!loading && paginatedRows.length === 0 && (
          <div className="p-3 text-center text-xs text-gray-500 dark:text-slate-400 bg-white rounded-lg border border-gray-200 dark:bg-slate-900 dark:border-slate-700">
            No users found.
          </div>
        )}

        {!loading &&
          paginatedRows.map((u) => {
            const isSelf = me && me.id === u.id;
            const isAdmin = u.role === "admin";
            const canDelete = !isSelf && !isAdmin;
            const avatar = imgUrl(u.image);

            return (
              <div
                key={u.id}
                className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-700 rounded-lg p-3 flex flex-col gap-2"
              >
                {/* Top row: avatar + name + role pill */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {avatar && (
                      <img
                        src={avatar}
                        alt={u.name}
                        className="w-8 h-8 rounded-full object-cover"
                      />
                    )}
                    <div>
                      <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {u.name}
                      </div>
                      <div className="text-[11px] text-gray-500 dark:text-slate-400">
                        {u.email}
                      </div>
                    </div>
                  </div>
                  <span
                    className={
                      "inline-flex items-center px-2 py-0.5 rounded-full text-[11px] capitalize " +
                      (u.role === "admin"
                        ? "bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300"
                        : "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300")
                    }
                  >
                    {u.role}
                  </span>
                </div>

                {/* Created date */}
                <div className="flex items-center justify-between text-[11px] text-gray-500 dark:text-slate-400">
                  <span>Created</span>
                  <span>
                    {u.createdAt
                      ? new Date(u.createdAt).toLocaleDateString()
                      : "-"}
                  </span>
                </div>

                {/* Actions */}
                <div className="flex items-center justify-end gap-2 pt-1">
                  <Link
                    to={`/users/${u.id}/edit`}
                    className="inline-flex items-center justify-center px-2 py-1 rounded-md border border-gray-300 text-[11px] hover:bg-gray-100
                               dark:border-slate-700 dark:hover:bg-slate-800"
                    title="Edit user"
                  >
                    <FontAwesomeIcon
                      icon={faPenToSquare}
                      className="text-blue-600 dark:text-blue-400 mr-1"
                    />
                    Edit
                  </Link>

                  {canDelete && (
                    <button
                      type="button"
                      onClick={() => handleDelete(u.id, u.name)}
                      className="inline-flex items-center justify-center px-2 py-1 rounded-md border border-gray-300 text-[11px] hover:bg-red-50
                                 dark:border-slate-700 dark:hover:bg-red-900/30"
                      title="Delete user"
                    >
                      <FontAwesomeIcon
                        icon={faTrash}
                        className="text-red-600 dark:text-red-400 mr-1"
                      />
                      Delete
                    </button>
                  )}
                </div>
              </div>
            );
          })}
      </div>

      {/* Pagination */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-gray-600 dark:text-slate-300">
        <div>
          Page {currentPage} of {totalPages}
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={currentPage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="px-3 py-1 border rounded-lg bg-white disabled:opacity-50
                       border-gray-200
                       dark:bg-slate-900 dark:border-slate-700 dark:hover:bg-slate-800"
          >
            Prev
          </button>
          <button
            type="button"
            disabled={currentPage >= totalPages}
            onClick={() =>
              setPage((p) => Math.min(totalPages, p + 1))
            }
            className="px-3 py-1 border rounded-lg bg-white disabled:opacity-50
                       border-gray-200
                       dark:bg-slate-900 dark:border-slate-700 dark:hover:bg-slate-800"
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
}
