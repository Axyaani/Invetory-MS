// src/pages/Sales.jsx
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../api";
import { toast } from "react-hot-toast";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faPlus,
  faMagnifyingGlass,
  faEye,
  faArrowDownAZ,
  faFileArrowDown,
  faTrash,
} from "@fortawesome/free-solid-svg-icons";
import Swal from "sweetalert2"; // ✅ NEW

const pad = (n) => String(n).padStart(5, "0");
const money = (n) =>
  new Intl.NumberFormat(undefined, { style: "currency", currency: "USD" }).format(
    Number(n || 0)
  );
const fmtDate = (d) => (d ? new Date(d).toLocaleString() : "-");

export default function Sales() {
  const nav = useNavigate();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);

  // search + sort + pagination + status filter
  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sortBy, setSortBy] = useState("createdAt"); // invoiceNumber | customerName | totalAmount | dueAmount | createdAt | status
  const [sortDir, setSortDir] = useState("desc");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const res = await api.get("/sales");
        const list = Array.isArray(res.data) ? res.data : [];
        setRows(list);
      } catch (err) {
        console.error("Load sales error:", err?.response || err);
        toast.error(err?.response?.data?.message || "Failed to load sales");
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  /* ---------- filter + sort ---------- */
  const filtered = useMemo(() => {
    const text = q.trim().toLowerCase();
    let list = [...rows];

    if (text) {
      list = list.filter((s) => {
        const inv = String(s.invoiceNumber || "").toLowerCase();
        const cust = String(s.customerName || "").toLowerCase();
        const status = String(s.status || "").toLowerCase();
        return inv.includes(text) || cust.includes(text) || status.includes(text);
      });
    }

    if (statusFilter !== "all") {
      list = list.filter((s) => s.status === statusFilter);
    }

    list.sort((a, b) => {
      const A = a[sortBy];
      const B = b[sortBy];

      if (["totalAmount", "dueAmount"].includes(sortBy)) {
        const x = Number(A || 0) - Number(B || 0);
        return sortDir === "asc" ? x : -x;
      }

      if (sortBy === "createdAt") {
        const x = new Date(A || 0) - new Date(B || 0);
        return sortDir === "asc" ? x : -x;
      }

      const x = String(A || "").localeCompare(String(B || ""), undefined, {
        sensitivity: "base",
      });
      return sortDir === "asc" ? x : -x;
    });

    return list;
  }, [rows, q, statusFilter, sortBy, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / limit));
  const pageRows = useMemo(() => {
    const start = (page - 1) * limit;
    return filtered.slice(start, start + limit);
  }, [filtered, page, limit]);

  const toggleSort = (key) => {
    if (sortBy === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortBy(key);
      setSortDir("asc");
    }
  };

  /* ---------- CSV export ---------- */
  const exportCSV = () => {
    const header = ["#", "Invoice", "Customer", "Total", "Paid", "Due", "Status", "Date"];
    const lines = [header];

    filtered.forEach((s, i) => {
      const row = [
        pad(i + 1),
        s.invoiceNumber || "",
        s.customerName || "",
        s.totalAmount ?? 0,
        s.paidAmount ?? 0,
        s.dueAmount ?? 0,
        s.status || "",
        s.createdAt ? new Date(s.createdAt).toISOString() : "",
      ];
      lines.push(row.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","));
    });

    const csv = lines.join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "sales.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const onKeyDown = (e) => e.key === "Enter" && setPage(1);

  /* ---------- actions ---------- */
  const [delId, setDelId] = useState("");

  const onDelete = async (sale) => {
    if (!sale?._id) return;

    const result = await Swal.fire({
      title: "Delete this sale?",
      text: "This will also restore stock and customer balance.",
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#d33",
      cancelButtonColor: "#3085d6",
      confirmButtonText: "Yes, delete",
    });

    if (!result.isConfirmed) return;

    try {
      setDelId(sale._id);
      await api.delete(`/sales/${sale._id}`);

      toast.success("Sale deleted");

      Swal.fire({
        title: "Deleted!",
        text: "Sale has been removed.",
        icon: "success",
        timer: 1200,
        showConfirmButton: false,
      });

      setRows((prev) => prev.filter((x) => x._id !== sale._id));
    } catch (err) {
      console.error("Delete sale error:", err?.response || err);
      toast.error(err?.response?.data?.message || "Delete failed");
    } finally {
      setDelId("");
    }
  };

  return (
    <div className="space-y-4">
      {/* header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
          Sales
        </h1>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={exportCSV}
            className="px-3 py-2 rounded border bg-white hover:bg-gray-50 text-sm flex items-center gap-2
                       border-gray-200 text-slate-700
                       dark:bg-slate-900 dark:border-slate-700 dark:text-slate-100 dark:hover:bg-slate-800"
          >
            <FontAwesomeIcon icon={faFileArrowDown} />
            Export CSV
          </button>
          <Link
            to="/sales/new"
            className="px-3 py-2 rounded bg-black text-white text-sm flex items-center gap-2
                       dark:bg-slate-100 dark:text-slate-900"
          >
            <FontAwesomeIcon icon={faPlus} />
            New Sale
          </Link>
        </div>
      </div>

      {/* search + status filter */}
      <div className="flex flex-col md:flex-row gap-2">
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
            placeholder="Search by invoice, customer, status…"
            className="w-full outline-none bg-transparent text-slate-900 placeholder-slate-400
                       dark:text-slate-100 dark:placeholder-slate-500"
          />
        </div>

        <select
          className="px-3 py-2 border rounded bg-white text-sm md:w-48
                     border-gray-200 text-slate-900
                     dark:bg-slate-900 dark:border-slate-700 dark:text-slate-100"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
        >
          <option value="all">All statuses</option>
          <option value="paid">Paid</option>
          <option value="partial">Partial</option>
          <option value="due">Due</option>
        </select>
      </div>

      {/* loading / empty states */}
      {loading ? (
        <div className="text-sm text-gray-500 dark:text-slate-400">Loading…</div>
      ) : pageRows.length === 0 ? (
        <div className="text-sm text-gray-500 dark:text-slate-400">No sales found.</div>
      ) : (
        <>
          {/* Desktop TABLE (hidden on mobile) */}
          <div
            className="hidden md:block overflow-x-auto bg-white border rounded-lg
                       border-gray-200
                       dark:bg-slate-900 dark:border-slate-700"
          >
            <table className="w-full text-sm">
              <thead className="bg-gray-100 text-gray-600 font-semibold dark:bg-slate-800 dark:text-slate-300">
                <tr>
                  <th className="text-left p-2">#</th>
                  <th className="text-left p-2">
                    <button
                      onClick={() => toggleSort("invoiceNumber")}
                      className="flex items-center gap-1"
                    >
                      Invoice <FontAwesomeIcon icon={faArrowDownAZ} />
                    </button>
                  </th>
                  <th className="text-left p-2">
                    <button
                      onClick={() => toggleSort("customerName")}
                      className="flex items-center gap-1"
                    >
                      Customer <FontAwesomeIcon icon={faArrowDownAZ} />
                    </button>
                  </th>
                  <th className="text-left p-2">
                    <button
                      onClick={() => toggleSort("totalAmount")}
                      className="flex items-center gap-1"
                    >
                      Total <FontAwesomeIcon icon={faArrowDownAZ} />
                    </button>
                  </th>
                  <th className="text-left p-2">
                    <button
                      onClick={() => toggleSort("dueAmount")}
                      className="flex items-center gap-1"
                    >
                      Due <FontAwesomeIcon icon={faArrowDownAZ} />
                    </button>
                  </th>
                  <th className="text-left p-2">
                    <button
                      onClick={() => toggleSort("createdAt")}
                      className="flex items-center gap-1"
                    >
                      Date <FontAwesomeIcon icon={faArrowDownAZ} />
                    </button>
                  </th>
                  <th className="text-left p-2">Status</th>
                  <th className="text-left p-2">Actions</th>
                </tr>
              </thead>
              <tbody className="text-slate-800 dark:text-slate-100">
                {pageRows.map((s, i) => (
                  <tr
                    key={s._id || i}
                    className="border-t border-gray-100 dark:border-slate-800"
                  >
                    <td className="p-2 whitespace-nowrap">
                      {pad((page - 1) * limit + i + 1)}
                    </td>
                    <td className="p-2 whitespace-nowrap">{s.invoiceNumber}</td>
                    <td className="p-2 whitespace-nowrap">{s.customerName || "-"}</td>
                    <td className="p-2 whitespace-nowrap">{money(s.totalAmount)}</td>
                    <td className="p-2 whitespace-nowrap">{money(s.dueAmount)}</td>
                    <td className="p-2 whitespace-nowrap">{fmtDate(s.createdAt)}</td>
                    <td className="p-2 whitespace-nowrap capitalize">
                      {s.status}
                    </td>
                    <td className="p-2 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        {/* View */}
                        <button
                          onClick={() => nav(`/sales/${s._id}`)}
                          className="px-2 py-1 border rounded hover:bg-gray-50
                                     border-gray-200
                                     dark:border-slate-700 dark:hover:bg-slate-800"
                          title="View"
                        >
                          <FontAwesomeIcon icon={faEye} />
                        </button>

                        {/* Delete */}
                        <button
                          onClick={() => onDelete(s)}
                          disabled={delId === s._id}
                          className="px-2 py-1 border rounded hover:bg-red-50 text-red-700 disabled:opacity-50
                                     border-gray-200
                                     dark:border-slate-700 dark:text-red-400 dark:hover:bg-slate-800"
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

          {/* Mobile CARDS (only on small screens) */}
          <div className="md:hidden space-y-2">
            {pageRows.map((s, i) => {
              const index = pad((page - 1) * limit + i + 1);
              const status = (s.status || "").toLowerCase();
              const statusClass =
                status === "paid"
                  ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300"
                  : status === "partial"
                  ? "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300"
                  : "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300";

              return (
                <div
                  key={s._id || i}
                  className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-700 rounded-lg p-3 flex flex-col gap-2"
                >
                  {/* Top: index + invoice + status */}
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-[11px] text-gray-500 dark:text-slate-400">
                        #{index}
                      </div>
                      <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {s.invoiceNumber}
                      </div>
                    </div>
                    <span
                      className={
                        "inline-flex items-center px-2 py-0.5 rounded-full text-[11px] capitalize " +
                        statusClass
                      }
                    >
                      {s.status || "-"}
                    </span>
                  </div>

                  {/* Customer */}
                  <div className="flex items-center justify-between text-[11px] text-gray-500 dark:text-slate-400">
                    <span>Customer</span>
                    <span className="text-slate-900 dark:text-slate-100">
                      {s.customerName || "-"}
                    </span>
                  </div>

                  {/* Amounts */}
                  <div className="grid grid-cols-2 gap-2 text-[11px]">
                    <div className="flex flex-col">
                      <span className="text-gray-500 dark:text-slate-400">
                        Total
                      </span>
                      <span className="text-slate-900 dark:text-slate-100 font-medium">
                        {money(s.totalAmount)}
                      </span>
                    </div>
                    <div className="flex flex-col items-end">
                      <span className="text-gray-500 dark:text-slate-400">
                        Due
                      </span>
                      <span className="text-red-700 dark:text-red-400 font-medium">
                        {money(s.dueAmount)}
                      </span>
                    </div>
                  </div>

                  {/* Date */}
                  <div className="flex items-center justify-between text-[11px] text-gray-500 dark:text-slate-400">
                    <span>Date</span>
                    <span>{fmtDate(s.createdAt)}</span>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                      onClick={() => nav(`/sales/${s._id}`)}
                      className="inline-flex items-center justify-center px-2 py-1 rounded-md border border-gray-300 text-[11px] hover:bg-gray-100
                                 dark:border-slate-700 dark:hover:bg-slate-800"
                      title="View"
                    >
                      <FontAwesomeIcon
                        icon={faEye}
                        className="mr-1 text-slate-700 dark:text-slate-200"
                      />
                      View
                    </button>

                    <button
                      onClick={() => onDelete(s)}
                      disabled={delId === s._id}
                      className="inline-flex items-center justify-center px-2 py-1 rounded-md border border-gray-300 text-[11px] hover:bg-red-50 disabled:opacity-50
                                 dark:border-slate-700 dark:hover:bg-red-900/30"
                      title="Delete"
                    >
                      <FontAwesomeIcon
                        icon={faTrash}
                        className="mr-1 text-red-600 dark:text-red-400"
                      />
                      Delete
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* pagination */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mt-3 gap-2 text-sm text-slate-700 dark:text-slate-300">
            <div>
              Page {page} of {totalPages} • {filtered.length} results
            </div>
            <div className="flex items-center gap-2">
              <button
                className="px-3 py-1 border rounded bg-white hover:bg-gray-50 disabled:opacity-50
                           border-gray-200
                           dark:bg-slate-900 dark:border-slate-700 dark:hover:bg-slate-800"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
              >
                Prev
              </button>
              <button
                className="px-3 py-1 border rounded bg-white hover:bg-gray-50 disabled:opacity-50
                           border-gray-200
                           dark:bg-slate-900 dark:border-slate-700 dark:hover:bg-slate-800"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
              >
                Next
              </button>
              <select
                className="px-2 py-1 border rounded bg-white
                           border-gray-200 text-slate-900
                           dark:bg-slate-900 dark:border-slate-700 dark:text-slate-100"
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
