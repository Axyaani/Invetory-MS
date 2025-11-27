// src/pages/Purchases.jsx
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../api";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faPlus,
  faMagnifyingGlass,
  faPenToSquare,
  faTrash,
  faEye,
  faArrowDownAZ,
  faFileArrowDown,
} from "@fortawesome/free-solid-svg-icons";
import { toast } from "react-hot-toast";
import Swal from "sweetalert2";

/* ------------ utils ------------ */
const money = (n) =>
  new Intl.NumberFormat(undefined, {
    style: "currency",
    currency: "USD",
  }).format(Number(n || 0));

const fmtDate = (d) => (d ? new Date(d).toLocaleDateString() : "-");

// format invoice number like PUR-000000001
const invNo = (n) => `PUR-${String(n).padStart(9, "0")}`;

/* normalize API payload to array */
const normalizeList = (payload) => {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.items)) return payload.items;
  return [];
};

/* reduce any purchase shape to simple row */
const toRow = (p) => {
  const supplierName =
    p?.supplier?.name || p?.supplierId?.name || p?.supplierName || "-";

  const items =
    Array.isArray(p?.items) && p.items.length
      ? p.items
      : p?.product || p?.productId
      ? [
          {
            productId: p.product || p.productId,
            quantity: p.quantity,
            cost: p.costPrice,
          },
        ]
      : [];

  const first = items[0] || {};
  const firstName =
    first?.name ||
    first?.product?.name ||
    first?.productId?.name ||
    p?.product?.name ||
    p?.productName ||
    (items.length ? "Item" : "-");

  const qtySum = items.reduce(
    (s, it) => s + Number(it?.quantity || it?.qty || 0),
    0
  );

  const total =
    Number(p?.totalAmount ?? 0) ||
    items.reduce(
      (s, it) =>
        s +
        Number(it?.cost || it?.costPrice || 0) *
          Number(it?.quantity || it?.qty || 0),
      0
    );

  return {
    id: p?._id || p?.id,
    supplierName,
    itemsCount: items.length,
    firstName,
    qtySum,
    total,
    createdAt: p?.createdAt,
  };
};

export default function Purchases() {
  const nav = useNavigate();

  // raw list from server (we’ll sort/paginate + search client-side)
  const [allRows, setAllRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [delId, setDelId] = useState("");

  // search text
  const [q, setQ] = useState("");

  // sorting
  const [sortBy, setSortBy] = useState("createdAt"); // supplierName | firstName | qtySum | total | createdAt
  const [sortDir, setSortDir] = useState("desc"); // asc | desc

  // pagination
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);

  /* --------- load from server (NO server-side search) ---------- */
  const load = async () => {
    setLoading(true);
    try {
      const res = await api.get("/purchase");
      const rows = normalizeList(res.data).map(toRow);
      setAllRows(rows);
      setPage(1); // reset to first page on refresh
    } catch (err) {
      console.error("Load purchases error:", err?.response || err);
      toast.error(err?.response?.data?.message || "Failed to load purchases");
      setAllRows([]);
    } finally {
      setLoading(false);
    }
  };

  // first mount
  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* -------- client-side search filter ---------- */
  const filteredRows = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return allRows;

    return allRows.filter((r) => {
      const supplier = String(r.supplierName || "").toLowerCase();
      const item = String(r.firstName || "").toLowerCase();
      const qty = String(r.qtySum || "");
      const total = String(r.total || "");
      const date = r.createdAt
        ? new Date(r.createdAt).toLocaleDateString().toLowerCase()
        : "";

      return (
        supplier.includes(term) ||
        item.includes(term) ||
        qty.includes(term) ||
        total.includes(term) ||
        date.includes(term)
      );
    });
  }, [allRows, q]);

  /* -------- client-side sorting + pagination ---------- */
  const sortedRows = useMemo(() => {
    const copy = [...filteredRows];
    copy.sort((a, b) => {
      const A = a[sortBy];
      const B = b[sortBy];

      // numeric columns
      if (["qtySum", "total"].includes(sortBy)) {
        const x = Number(A || 0) - Number(B || 0);
        return sortDir === "asc" ? x : -x;
      }

      // date
      if (sortBy === "createdAt") {
        const x = new Date(A || 0) - new Date(B || 0);
        return sortDir === "asc" ? x : -x;
      }

      // string
      const x = String(A || "").localeCompare(String(B || ""), undefined, {
        sensitivity: "base",
      });
      return sortDir === "asc" ? x : -x;
    });
    return copy;
  }, [filteredRows, sortBy, sortDir]);

  const totalPages = Math.max(1, Math.ceil(sortedRows.length / limit));

  const pageRows = useMemo(() => {
    const start = (page - 1) * limit;
    return sortedRows.slice(start, start + limit);
  }, [sortedRows, page, limit]);

  /* -------- actions ---------- */
  const onDelete = async (id) => {
    if (!id) return;

    // SweetAlert2 confirmation
    const result = await Swal.fire({
      title: "Delete purchase?",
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
      await api.delete(`/purchase/${id}`);

      toast.success("Purchase deleted");

      Swal.fire({
        title: "Deleted!",
        text: "Purchase has been removed.",
        icon: "success",
        timer: 1200,
        showConfirmButton: false,
      });

      await load();
    } catch (err) {
      console.error("Delete error:", err?.response || err);
      toast.error(err?.response?.data?.message || "Delete failed");
    } finally {
      setDelId("");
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

  /* -------- CSV export ---------- */
  const exportCSV = () => {
    const header = ["ID", "Supplier", "Items", "Qty", "Total", "Date"];
    const lines = [header];

    sortedRows.forEach((r, i) => {
      const idCell = invNo(i + 1); // use pretty invoice number in CSV
      const itemsLabel =
        r.itemsCount > 1
          ? `${r.firstName} + ${r.itemsCount - 1} more`
          : r.firstName;

      const row = [
        idCell,
        r.supplierName,
        itemsLabel,
        String(r.qtySum),
        String(r.total),
        r.createdAt
          ? new Date(r.createdAt).toISOString().split("T")[0]
          : "",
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
    a.download = "purchases.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const onKeyDown = (e) => {
    if (e.key === "Enter") {
      setPage(1); // go to first page of results when pressing Enter
    }
  };

  const searchInputClass =
    "w-full outline-none bg-transparent text-slate-900 placeholder-slate-400 " +
    "dark:text-slate-100 dark:placeholder-slate-500";

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
          Purchases
        </h1>
        <div className="flex items-center gap-2 flex-wrap justify-end">
          <button
            onClick={exportCSV}
            className="px-3 py-2 rounded border border-gray-200 bg-white text-sm flex items-center gap-2
                       hover:bg-gray-50 text-slate-700
                       dark:bg-slate-900 dark:border-slate-700 dark:text-slate-100 dark:hover:bg-slate-800"
            title="Export CSV"
          >
            <FontAwesomeIcon icon={faFileArrowDown} />
            Export CSV
          </button>
          <Link
            to="/purchases/new"
            className="px-3 py-2 rounded bg-black text-white text-sm flex items-center gap-2
                       dark:bg-slate-100 dark:text-slate-900"
          >
            <FontAwesomeIcon icon={faPlus} />
            Add
          </Link>
        </div>
      </div>

      {/* Search */}
      <div className="flex gap-2 flex-wrap">
        <div
          className="flex items-center gap-2 border rounded-lg px-3 py-2 w-full sm:flex-1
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
              setPage(1); // reset to first page on typing
            }}
            onKeyDown={onKeyDown}
            placeholder="Search by supplier, product, qty, total, date…"
            className={searchInputClass}
          />
        </div>
        <button
          onClick={() => setPage(1)}
          className="px-3 py-2 rounded bg-gray-800 text-white text-sm
                     hover:bg-gray-900
                     dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200
                     w-full sm:w-auto"
        >
          Search
        </button>
      </div>

      {/* Content */}
      {loading ? (
        <div className="text-sm text-gray-500 dark:text-slate-400">
          Loading...
        </div>
      ) : pageRows.length === 0 ? (
        <div className="text-sm text-gray-500 dark:text-slate-400">
          No purchases found.
        </div>
      ) : (
        <>
          {/* Desktop table */}
          <div
            className="hidden md:block overflow-x-auto bg-white border rounded-lg
                       border-gray-200
                       dark:bg-slate-900 dark:border-slate-700"
          >
            <table className="w-full text-sm">
              <thead className="bg-gray-100 text-gray-600 font-semibold dark:bg-slate-800 dark:text-slate-300">
                <tr>
                  <th className="text-left p-2">Invoice #</th>

                  <th className="text-left p-2">
                    <button
                      onClick={() => toggleSort("supplierName")}
                      className="flex items-center gap-1"
                    >
                      Supplier <FontAwesomeIcon icon={faArrowDownAZ} />
                    </button>
                  </th>

                  <th className="text-left p-2">
                    <button
                      onClick={() => toggleSort("firstName")}
                      className="flex items-center gap-1"
                    >
                      Items <FontAwesomeIcon icon={faArrowDownAZ} />
                    </button>
                  </th>

                  <th className="text-left p-2">
                    <button
                      onClick={() => toggleSort("qtySum")}
                      className="flex items-center gap-1"
                    >
                      Qty <FontAwesomeIcon icon={faArrowDownAZ} />
                    </button>
                  </th>

                  <th className="text-left p-2">
                    <button
                      onClick={() => toggleSort("total")}
                      className="flex items-center gap-1"
                    >
                      Total <FontAwesomeIcon icon={faArrowDownAZ} />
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

                  <th className="text-left p-2">Actions</th>
                </tr>
              </thead>

              <tbody className="text-slate-800 dark:text-slate-100">
                {pageRows.map((r, i) => {
                  const globalIndex = (page - 1) * limit + i + 1; // 1-based index over filtered+sorted list
                  return (
                    <tr
                      key={r.id || i}
                      className="border-t border-gray-100 dark:border-slate-800"
                    >
                      <td className="p-2 whitespace-nowrap">
                        {invNo(globalIndex)}
                      </td>
                      <td className="p-2 whitespace-nowrap">
                        {r.supplierName}
                      </td>
                      <td className="p-2 whitespace-nowrap">
                        {r.itemsCount > 1
                          ? `${r.firstName} + ${r.itemsCount - 1} more`
                          : r.firstName}
                      </td>
                      <td className="p-2 whitespace-nowrap">{r.qtySum}</td>
                      <td className="p-2 whitespace-nowrap">
                        {money(r.total)}
                      </td>
                      <td className="p-2 whitespace-nowrap">
                        {fmtDate(r.createdAt)}
                      </td>
                      <td className="p-2 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => nav(`/purchases/${r.id}`)}
                            className="px-2 py-1 border rounded hover:bg-gray-50
                                       border-gray-200
                                       dark:border-slate-700 dark:hover:bg-slate-800"
                            title="View"
                          >
                            <FontAwesomeIcon icon={faEye} />
                          </button>
                          <button
                            onClick={() => nav(`/purchases/${r.id}/edit`)}
                            className="px-2 py-1 border rounded hover:bg-gray-50
                                       border-gray-200
                                       dark:border-slate-700 dark:hover:bg-slate-800"
                            title="Edit"
                          >
                            <FontAwesomeIcon icon={faPenToSquare} />
                          </button>
                          <button
                            onClick={() => onDelete(r.id)}
                            disabled={delId === r.id}
                            className="px-2 py-1 border rounded text-red-700 hover:bg-red-50
                                       border-gray-200
                                       disabled:opacity-50
                                       dark:border-slate-700 dark:text-red-400 dark:hover:bg-slate-800"
                            title="Delete"
                          >
                            <FontAwesomeIcon icon={faTrash} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile cards */}
          <div className="md:hidden bg-white border rounded-lg border-gray-200 dark:bg-slate-900 dark:border-slate-700 divide-y divide-slate-200 dark:divide-slate-800">
            {pageRows.map((r, i) => {
              const globalIndex = (page - 1) * limit + i + 1;
              const itemsLabel =
                r.itemsCount > 1
                  ? `${r.firstName} + ${r.itemsCount - 1} more`
                  : r.firstName;

              return (
                <div key={r.id || i} className="p-3 space-y-2">
                  <div className="flex justify-between items-center text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-mono">{invNo(globalIndex)}</span>
                    <span>{fmtDate(r.createdAt)}</span>
                  </div>

                  <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    {r.supplierName}
                  </div>

                  <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1">
                    <div>Items: {itemsLabel}</div>
                    <div>Qty: {r.qtySum}</div>
                    <div>Total: {money(r.total)}</div>
                  </div>

                  <div className="flex gap-2 pt-1">
                    <button
                      onClick={() => nav(`/purchases/${r.id}`)}
                      className="flex-1 px-2 py-1 border rounded text-xs flex items-center justify-center gap-1 hover:bg-gray-50 dark:border-slate-700 dark:hover:bg-slate-800"
                    >
                      <FontAwesomeIcon icon={faEye} />
                      View
                    </button>
                    <button
                      onClick={() => nav(`/purchases/${r.id}/edit`)}
                      className="flex-1 px-2 py-1 border rounded text-xs flex items-center justify-center gap-1 hover:bg-gray-50 dark:border-slate-700 dark:hover:bg-slate-800"
                    >
                      <FontAwesomeIcon icon={faPenToSquare} />
                      Edit
                    </button>
                    <button
                      onClick={() => onDelete(r.id)}
                      disabled={delId === r.id}
                      className={`flex-1 px-2 py-1 border rounded text-xs flex items-center justify-center gap-1 text-red-700 dark:text-red-400 dark:border-slate-700 ${
                        delId === r.id
                          ? "opacity-50 cursor-not-allowed"
                          : "hover:bg-red-50 dark:hover:bg-slate-800"
                      }`}
                    >
                      <FontAwesomeIcon icon={faTrash} />
                      Delete
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Pagination */}
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-2 mt-3 text-sm text-slate-700 dark:text-slate-300">
            <div>
              Page {page} of {totalPages} • {sortedRows.length} results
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
                className="px-2 py-1 border rounded bg-white border-gray-200
                           dark:bg-slate-900 dark:border-slate-700"
                value={limit}
                onChange={(e) => {
                  setLimit(Number(e.target.value));
                  setPage(1);
                }}
              >
                {[10, 20, 50, 100].map((n) => (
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
