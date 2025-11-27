// src/pages/Payments.jsx
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import api from "../api";
import { toast } from "react-hot-toast";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faMagnifyingGlass,
  faArrowDownAZ,
  faFileArrowDown,
} from "@fortawesome/free-solid-svg-icons";
import Swal from "sweetalert2";

const pad = (n) => String(n).padStart(5, "0");
const money = (n) =>
  new Intl.NumberFormat(undefined, {
    style: "currency",
    currency: "USD",
  }).format(Number(n || 0));
const fmtDate = (d) => (d ? new Date(d).toLocaleString() : "-");

export default function Payments() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);

  // search + filters + pagination
  const [q, setQ] = useState("");
  const [methodFilter, setMethodFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [sortBy, setSortBy] = useState("createdAt"); // amount | createdAt | method
  const [sortDir, setSortDir] = useState("desc");

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const res = await api.get("/payments");
        const list = Array.isArray(res.data) ? res.data : [];
        setRows(list);
      } catch (err) {
        console.error("Load payments error:", err?.response || err);
        toast.error(
          err?.response?.data?.message || "Failed to load payments"
        );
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
      list = list.filter((p) => {
        const cname = String(p.customerId?.name || "").toLowerCase();
        const phone = String(p.customerId?.phone || "").toLowerCase();
        const inv = String(p.saleId?.invoiceNumber || "").toLowerCase();
        const method = String(p.method || "").toLowerCase();
        const note = String(p.note || "").toLowerCase();
        return (
          cname.includes(text) ||
          phone.includes(text) ||
          inv.includes(text) ||
          method.includes(text) ||
          note.includes(text)
        );
      });
    }

    if (methodFilter !== "all") {
      list = list.filter((p) => p.method === methodFilter);
    }

    list.sort((a, b) => {
      const A = a[sortBy];
      const B = b[sortBy];

      if (sortBy === "amount") {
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
  }, [rows, q, methodFilter, sortBy, sortDir]);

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
    const header = [
      "#",
      "Customer",
      "Phone",
      "Invoice",
      "Amount",
      "Method",
      "Note",
      "Date",
    ];
    const lines = [header];

    filtered.forEach((p, i) => {
      const row = [
        pad(i + 1),
        p.customerId?.name || "",
        p.customerId?.phone || "",
        p.saleId?.invoiceNumber || "",
        p.amount ?? 0,
        p.method || "",
        p.note || "",
        p.createdAt ? new Date(p.createdAt).toISOString() : "",
      ];
      lines.push(
        row.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")
      );
    });

    const csv = lines.join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "payments.csv";
    a.click();
    URL.revokeObjectURL(url);

    Swal.fire({
      title: "Exported!",
      text: `Exported ${filtered.length} payments to CSV.`,
      icon: "success",
      timer: 1500,
      showConfirmButton: false,
    });
    toast.success(`Exported ${filtered.length} payments`);
  };

  const onKeyDown = (e) => e.key === "Enter" && setPage(1);

  return (
    <div className="space-y-4 max-w-5xl mx-auto px-2 sm:px-0">
      {/* header */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
          Payments
        </h1>
        <div className="flex items-center gap-2 flex-wrap justify-end w-full sm:w-auto">
          <button
            onClick={exportCSV}
            className="px-3 py-2 rounded border bg-white hover:bg-gray-50 text-sm flex items-center gap-2
                       border-gray-200 text-slate-700
                       dark:bg-slate-900 dark:border-slate-700 dark:text-slate-100 dark:hover:bg-slate-800 w-full sm:w-auto justify-center"
          >
            <FontAwesomeIcon icon={faFileArrowDown} />
            Export CSV
          </button>

          <Link
            to="/payments/new"
            className="px-3 py-2 rounded bg-black text-white text-sm
                       dark:bg-slate-100 dark:text-slate-900 w-full sm:w-auto text-center"
          >
            + New Payment
          </Link>
        </div>
      </div>

      {/* search + method filter */}
      <div className="flex flex-col md:flex-row gap-2">
        <div
          className="flex items-center gap-2 border rounded-lg px-3 py-2 w-full
                     bg-white border-gray-200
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
            placeholder="Search by customer, phone, invoice, method, note…"
            className="w-full outline-none bg-transparent text-slate-900 placeholder-slate-400
                       dark:text-slate-100 dark:placeholder-slate-500"
          />
        </div>

        <select
          className="px-3 py-2 border rounded bg-white text-sm md:w-48
                     border-gray-200 text-slate-900
                     dark:bg-slate-900 dark:border-slate-700 dark:text-slate-100"
          value={methodFilter}
          onChange={(e) => {
            setMethodFilter(e.target.value);
            setPage(1);
          }}
        >
          <option value="all">All methods</option>
          <option value="cash">Cash</option>
          <option value="mobile">Mobile</option>
          <option value="bank">Bank</option>
          <option value="adjustment">Adjustment</option>
        </select>
      </div>

      {/* table / mobile list */}
      {loading ? (
        <div className="text-sm text-gray-500 dark:text-slate-400">
          Loading…
        </div>
      ) : pageRows.length === 0 ? (
        <div className="text-sm text-gray-500 dark:text-slate-400">
          No payments found.
        </div>
      ) : (
        <>
          <div
            className="bg-white border rounded-lg
                       border-gray-200
                       dark:bg-slate-900 dark:border-slate-700 overflow-hidden"
          >
            {/* Desktop table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-100 text-gray-600 font-semibold dark:bg-slate-800 dark:text-slate-300">
                  <tr>
                    <th className="text-left p-2">#</th>
                    <th className="text-left p-2">
                      <button
                        onClick={() => toggleSort("createdAt")}
                        className="flex items-center gap-1"
                      >
                        Date <FontAwesomeIcon icon={faArrowDownAZ} />
                      </button>
                    </th>
                    <th className="text-left p-2">Customer</th>
                    <th className="text-left p-2">Phone</th>
                    <th className="text-left p-2">Invoice</th>
                    <th className="text-left p-2">
                      <button
                        onClick={() => toggleSort("amount")}
                        className="flex items-center gap-1"
                      >
                        Amount <FontAwesomeIcon icon={faArrowDownAZ} />
                      </button>
                    </th>
                    <th className="text-left p-2">
                      <button
                        onClick={() => toggleSort("method")}
                        className="flex items-center gap-1"
                      >
                        Method <FontAwesomeIcon icon={faArrowDownAZ} />
                      </button>
                    </th>
                    <th className="text-left p-2">Note</th>
                  </tr>
                </thead>
                <tbody className="text-slate-800 dark:text-slate-100">
                  {pageRows.map((p, i) => (
                    <tr
                      key={p._id || i}
                      className="border-t border-gray-100 dark:border-slate-800"
                    >
                      <td className="p-2 whitespace-nowrap">
                        {pad((page - 1) * limit + i + 1)}
                      </td>
                      <td className="p-2 whitespace-nowrap">
                        {fmtDate(p.createdAt)}
                      </td>
                      <td className="p-2 whitespace-nowrap">
                        {p.customerId?.name || "-"}
                      </td>
                      <td className="p-2 whitespace-nowrap">
                        {p.customerId?.phone || "-"}
                      </td>
                      <td className="p-2 whitespace-nowrap">
                        {p.saleId?.invoiceNumber || "-"}
                      </td>
                      <td className="p-2 whitespace-nowrap">
                        {money(p.amount)}
                      </td>
                      <td className="p-2 whitespace-nowrap capitalize">
                        {p.method}
                      </td>
                      <td className="p-2 whitespace-nowrap max-w-xs truncate">
                        {p.note || "-"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile cards */}
            <div className="md:hidden">
              {pageRows.map((p, i) => (
                <div
                  key={p._id || i}
                  className="p-3 border-t first:border-t-0 border-gray-100 dark:border-slate-800 space-y-2"
                >
                  {/* Top row: # + amount */}
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-gray-500 dark:text-slate-400">
                      #{pad((page - 1) * limit + i + 1)}
                    </span>
                    <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {money(p.amount)}
                    </span>
                  </div>

                  {/* Customer */}
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs text-gray-500 dark:text-slate-400">
                      Customer
                    </span>
                    <span className="text-sm text-right text-slate-900 dark:text-slate-100">
                      {p.customerId?.name || "-"}
                    </span>
                  </div>

                  {/* Phone */}
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs text-gray-500 dark:text-slate-400">
                      Phone
                    </span>
                    <span className="text-sm text-right text-slate-900 dark:text-slate-100">
                      {p.customerId?.phone || "-"}
                    </span>
                  </div>

                  {/* Invoice */}
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs text-gray-500 dark:text-slate-400">
                      Invoice
                    </span>
                    <span className="text-sm text-right text-slate-900 dark:text-slate-100">
                      {p.saleId?.invoiceNumber || "-"}
                    </span>
                  </div>

                  {/* Method */}
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs text-gray-500 dark:text-slate-400">
                      Method
                    </span>
                    <span className="text-sm text-right capitalize text-slate-900 dark:text-slate-100">
                      {p.method}
                    </span>
                  </div>

                  {/* Date */}
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs text-gray-500 dark:text-slate-400">
                      Date
                    </span>
                    <span className="text-xs text-right text-slate-900 dark:text-slate-100">
                      {fmtDate(p.createdAt)}
                    </span>
                  </div>

                  {/* Note */}
                  <div className="flex flex-col gap-1">
                    <span className="text-xs text-gray-500 dark:text-slate-400">
                      Note
                    </span>
                    <span className="text-xs text-slate-900 dark:text-slate-100 break-words">
                      {p.note || "-"}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* pagination */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mt-3 text-sm text-slate-700 dark:text-slate-300 gap-2">
            <div>
              Page {page} of {totalPages} • {filtered.length} results
            </div>
            <div className="flex items-center gap-2 flex-wrap justify-end">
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
