// src/pages/Customers.jsx
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../api";
import { toast } from "react-hot-toast";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faPlus,
  faMagnifyingGlass,
  faPenToSquare,
  faTrash,
  faArrowDownAZ,
  faFileArrowDown,
} from "@fortawesome/free-solid-svg-icons";
import Swal from "sweetalert2"; // ✅ NEW

const pad = (n) => String(n).padStart(5, "0");

export default function Customers() {
  const nav = useNavigate();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [delId, setDelId] = useState(""); // ✅ track deleting row

  // search + pagination + sorting
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);

  const [sortBy, setSortBy] = useState("name"); // "name" | "balance"
  const [sortDir, setSortDir] = useState("asc"); // "asc" | "desc"

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const res = await api.get("/customers");
        const arr = Array.isArray(res.data?.items)
          ? res.data.items
          : res.data || [];
        setItems(arr);
      } catch (err) {
        console.error("Load customers error:", err?.response || err);
        toast.error(
          err?.response?.data?.message || "Failed to load customers"
        );
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const onDelete = async (id) => {
    if (!id) return;

    const result = await Swal.fire({
      title: "Delete this customer?",
      text: "This action cannot be undone.",
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#d33",
      cancelButtonColor: "#3085d6",
      confirmButtonText: "Yes, delete",
    });

    if (!result.isConfirmed) return;

    try {
      setDelId(id);
      await api.delete(`/customers/${id}`);

      toast.success("Customer deleted");
      Swal.fire({
        title: "Deleted!",
        text: "Customer has been removed.",
        icon: "success",
        timer: 1200,
        showConfirmButton: false,
      });

      setItems((prev) => prev.filter((c) => c._id !== id));
    } catch (err) {
      console.error("Delete customer error:", err?.response || err);
      toast.error(err?.response?.data?.message || "Delete failed");
    } finally {
      setDelId("");
    }
  };

  // filter + sort on client
  const filteredSorted = useMemo(() => {
    const text = q.trim().toLowerCase();
    let list = [...items];

    if (text) {
      list = list.filter((c) => {
        const name = String(c.name || "").toLowerCase();
        const phone = String(c.phone || "").toLowerCase();
        return name.includes(text) || phone.includes(text);
      });
    }

    list.sort((a, b) => {
      let A, B;

      if (sortBy === "balance") {
        A = Number(a.balance ?? 0);
        B = Number(b.balance ?? 0);
        const diff = A - B;
        return sortDir === "asc" ? diff : -diff;
      }

      A = String(a.name || "");
      B = String(b.name || "");
      const cmp = A.localeCompare(B, undefined, { sensitivity: "base" });
      return sortDir === "asc" ? cmp : -cmp;
    });

    return list;
  }, [items, q, sortBy, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filteredSorted.length / limit));
  const pageItems = useMemo(() => {
    const start = (page - 1) * limit;
    return filteredSorted.slice(start, start + limit);
  }, [filteredSorted, page, limit]);

  const onKeyDown = (e) => {
    if (e.key === "Enter") {
      setPage(1);
    }
  };

  const toggleSort = (key) => {
    if (sortBy === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortBy(key);
      setSortDir("asc");
    }
  };

  const exportCSV = () => {
    const header = ["ID", "Name", "Phone", "Address", "Balance"];
    const lines = [header];

    filteredSorted.forEach((c, i) => {
      const row = [
        pad(i + 1),
        c.name || "",
        c.phone || "",
        c.address || "",
        String(c.balance ?? 0),
      ];
      lines.push(row.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","));
    });

    const csv = lines
      .map((r) => (Array.isArray(r) ? r.join(",") : r))
      .join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "customers.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4 text-slate-900 dark:text-slate-100">
      {/* header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <h1 className="text-lg sm:text-xl font-semibold">Customers</h1>
        <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto sm:justify-end">
          <button
            onClick={exportCSV}
            className="w-full sm:w-auto px-3 py-2 rounded border bg-white hover:bg-gray-50 text-xs sm:text-sm flex items-center justify-center gap-2
                       border-gray-200
                       dark:bg-slate-900 dark:border-slate-700 dark:hover:bg-slate-800"
          >
            <FontAwesomeIcon icon={faFileArrowDown} />
            Export CSV
          </button>
          <Link
            to="/customers/new"
            className="w-full sm:w-auto px-3 py-2 rounded bg-black text-white text-xs sm:text-sm flex items-center justify-center gap-2
                       dark:bg-slate-100 dark:text-slate-900"
          >
            <FontAwesomeIcon icon={faPlus} />
            Add Customer
          </Link>
        </div>
      </div>

      {/* search */}
      <div className="flex flex-col sm:flex-row gap-2">
        <div
          className="flex items-center gap-2 border rounded-lg px-3 py-2 w-full bg-white
                     border-gray-200
                     dark:bg-slate-900 dark:border-slate-700"
        >
          <FontAwesomeIcon
            icon={faMagnifyingGlass}
            className="text-gray-400 dark:text-slate-500"
          />
          <input
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
            onKeyDown={onKeyDown}
            placeholder="Search by name or phone…"
            className="w-full outline-none bg-transparent text-slate-900 dark:text-slate-100 placeholder:text-gray-400 dark:placeholder:text-slate-500 text-sm"
          />
        </div>
      </div>

      {/* content */}
      {loading ? (
        <div className="text-sm text-gray-500 dark:text-slate-400">
          Loading…
        </div>
      ) : pageItems.length === 0 ? (
        <div className="text-sm text-gray-500 dark:text-slate-400">
          No customers found.
        </div>
      ) : (
        <>
          {/* ✅ MOBILE: cards instead of table */}
          <div className="md:hidden space-y-2">
            {pageItems.map((c, i) => (
              <div
                key={c._id || i}
                className="border rounded-lg bg-white p-3 flex flex-col gap-2
                           border-gray-200 dark:bg-slate-900 dark:border-slate-700"
              >
                <div className="flex items-center justify-between text-xs text-gray-500 dark:text-slate-400">
                  <span>ID: {pad((page - 1) * limit + i + 1)}</span>
                  <span>Balance: {(c.balance ?? 0).toLocaleString()}</span>
                </div>

                <div>
                  <div className="text-sm font-semibold">{c.name}</div>
                  <div className="text-xs text-gray-500 dark:text-slate-400">
                    {c.phone || "-"}
                  </div>
                  <div className="text-xs text-gray-500 dark:text-slate-400 mt-1">
                    {c.address || "-"}
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    onClick={() => nav(`/customers/${c._id}/edit`)}
                    className="px-2 py-1 border rounded text-xs hover:bg-gray-50
                               border-gray-300
                               dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800"
                  >
                    <FontAwesomeIcon icon={faPenToSquare} />
                  </button>
                  <button
                    onClick={() => onDelete(c._id)}
                    disabled={delId === c._id}
                    className={`px-2 py-1 border rounded text-xs text-red-700 dark:text-red-400 border-gray-300 dark:border-slate-700 ${
                      delId === c._id
                        ? "opacity-50 cursor-not-allowed"
                        : "hover:bg-red-50 dark:hover:bg-red-950/40"
                    }`}
                  >
                    <FontAwesomeIcon icon={faTrash} />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* ✅ DESKTOP/TABLET: normal table */}
          <div
            className="hidden md:block overflow-x-auto bg-white border rounded-lg
                       border-gray-200
                       dark:bg-slate-900 dark:border-slate-700"
          >
            <table className="w-full text-sm">
              <thead className="bg-gray-100 text-gray-600 font-semibold dark:bg-slate-800 dark:text-slate-200">
                <tr>
                  <th className="text-left p-2">ID</th>

                  <th className="text-left p-2">
                    <button
                      type="button"
                      onClick={() => toggleSort("name")}
                      className="flex items-center gap-1"
                    >
                      Name
                      <FontAwesomeIcon
                        icon={faArrowDownAZ}
                        className="text-xs"
                      />
                    </button>
                  </th>

                  <th className="text-left p-2">Phone</th>
                  <th className="text-left p-2">Address</th>

                  <th className="text-left p-2">
                    <button
                      type="button"
                      onClick={() => toggleSort("balance")}
                      className="flex items-center gap-1"
                    >
                      Balance
                      <FontAwesomeIcon
                        icon={faArrowDownAZ}
                        className="text-xs"
                      />
                    </button>
                  </th>

                  <th className="text-left p-2">Actions</th>
                </tr>
              </thead>
              <tbody>
                {pageItems.map((c, i) => (
                  <tr
                    key={c._id || i}
                    className="border-t border-gray-200 dark:border-slate-800"
                  >
                    <td className="p-2 whitespace-nowrap">
                      {pad((page - 1) * limit + i + 1)}
                    </td>
                    <td className="p-2 whitespace-nowrap">{c.name}</td>
                    <td className="p-2 whitespace-nowrap">{c.phone || "-"}</td>
                    <td className="p-2 whitespace-nowrap">
                      {c.address || "-"}
                    </td>
                    <td className="p-2 whitespace-nowrap">
                      {(c.balance ?? 0).toLocaleString()}
                    </td>
                    <td className="p-2 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => nav(`/customers/${c._id}/edit`)}
                          className="px-2 py-1 border rounded hover:bg-gray-50
                                     border-gray-300
                                     dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800"
                          title="Edit"
                        >
                          <FontAwesomeIcon icon={faPenToSquare} />
                        </button>
                        <button
                          onClick={() => onDelete(c._id)}
                          disabled={delId === c._id}
                          className={`px-2 py-1 border rounded text-red-700 dark:text-red-400 border-gray-300 dark:border-slate-700 ${
                            delId === c._id
                              ? "opacity-50 cursor-not-allowed"
                              : "hover:bg-red-50 dark:hover:bg-red-950/40"
                          }`}
                          title="Delete"
                        >
                          <FontAwesomeIcon icon={faTrash} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* pagination */}
          <div className="flex flex-col sm:flex-row gap-2 sm:items-center sm:justify-between mt-3 text-xs sm:text-sm text-gray-700 dark:text-slate-300">
            <div>
              Page {page} of {totalPages} • {filteredSorted.length} results
            </div>
            <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto sm:items-center sm:justify-end">
              <div className="flex gap-2 w-full sm:w-auto justify-between sm:justify-start">
                <button
                  className="w-full sm:w-auto px-3 py-1 border rounded bg-white hover:bg-gray-50 disabled:opacity-50
                             border-gray-300
                             dark:bg-slate-900 dark:border-slate-700 dark:hover:bg-slate-800"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page === 1}
                >
                  Prev
                </button>
                <button
                  className="w-full sm:w-auto px-3 py-1 border rounded bg-white hover:bg-gray-50 disabled:opacity-50
                             border-gray-300
                             dark:bg-slate-900 dark:border-slate-700 dark:hover:bg-slate-800"
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page === totalPages}
                >
                  Next
                </button>
              </div>
              <select
                className="px-2 py-1 border rounded bg-white border-gray-300 w-full sm:w-auto
                           dark:bg-slate-900 dark:border-slate-700"
                value={limit}
                onChange={(e) => {
                  setLimit(Number(e.target.value));
                  setPage(1);
                }}
              >
                {[10, 20, 50].map((n) => (
                  <option key={n} value={n}>
                    {n}/page
                  </option>
                ))}
              </select>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
