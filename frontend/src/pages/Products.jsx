import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../api";
import { imgUrl } from "../lib/img";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faPlus,
  faMagnifyingGlass,
  faPenToSquare,
  faTrash,
  faAnglesLeft,
  faAnglesRight,
  faArrowUpShortWide,
  faArrowDownWideShort,
} from "@fortawesome/free-solid-svg-icons";
import { toast } from "react-hot-toast";
import Swal from "sweetalert2"; // SweetAlert2

export default function Products() {
  const nav = useNavigate();

  // data
  const [items, setItems] = useState([]);

  // filters
  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [debouncedQ, setDebouncedQ] = useState("");
  const debounceRef = useRef(null);

  // pagination
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [total, setTotal] = useState(0);

  // sorting
  const [sortBy, setSortBy] = useState("createdAt");
  const [sortDir, setSortDir] = useState("desc");

  // ui
  const [loading, setLoading] = useState(false);
  const [deletingId, setDeletingId] = useState("");

  // debounce search
  useEffect(() => {
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => setDebouncedQ(q.trim()), 400);
    return () => clearTimeout(debounceRef.current);
  }, [q]);

  const totalPages = useMemo(
    () => Math.max(1, Math.ceil((total || 0) / (limit || 10))),
    [total, limit]
  );

  const toNum = (n) => (typeof n === "number" ? n : Number(n || 0));
  const pad = (n) => String(n).padStart(5, "0");

  const statusFromQty = (qty) => {
    const n = toNum(qty);
    if (n <= 0) return "out-of-stock";
    if (n <= 10) return "low-stock";
    return "in-stock";
  };

  const normalize = (payload) => {
    if (Array.isArray(payload)) {
      return { items: payload, page: 1, limit, total: payload.length };
    }
    if (payload?.items && Array.isArray(payload.items)) {
      return {
        items: payload.items,
        page: toNum(payload.page) || 1,
        limit: toNum(payload.limit) || limit,
        total: toNum(payload.total),
      };
    }
    if (payload?.data && Array.isArray(payload.data)) {
      return { items: payload.data, page: 1, limit, total: payload.data.length };
    }
    return { items: [], page: 1, limit: 0 };
  };

  const clientSort = (arr, sortBy, sortDir) => {
    const dir = sortDir === "asc" ? 1 : -1;
    const copy = [...arr];

    const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
    const cmpNum = (a, b) => toNum(a) - toNum(b);

    copy.sort((A, B) => {
      let r = 0;
      switch (sortBy) {
        case "name":
          r = cmp(String(A.name || "").toLowerCase(), String(B.name || "").toLowerCase());
          break;
        case "price":
          r = cmpNum(A.price, B.price);
          break;
        case "quantity":
          r = cmpNum(A.quantity, B.quantity);
          break;
        case "status":
          r = cmp(statusFromQty(A.quantity), statusFromQty(B.quantity));
          break;
        case "rowNumber":
          r = 0;
          break;
        default:
          r = cmp(
            new Date(A.createdAt || 0).getTime(),
            new Date(B.createdAt || 0).getTime()
          );
          break;
      }
      return r * dir;
    });

    return copy;
  };

  const load = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (debouncedQ) params.set("search", debouncedQ);
      if (statusFilter !== "all") params.set("status", statusFilter);
      params.set("page", String(page));
      params.set("limit", String(limit));
      params.set("sortBy", sortBy);
      params.set("sortDir", sortDir);

      const res = await api.get(`/products?${params.toString()}`);
      let { items, page: pg, limit: lm, total } = normalize(res.data);

      if (statusFilter !== "all") {
        items = items.filter((p) => statusFromQty(p.quantity) === statusFilter);
      }

      items = clientSort(items, sortBy, sortDir);

      setItems(items);
      setPage(pg || 1);
      setLimit(lm || 10);
      setTotal(total || items.length);
    } catch (e) {
      toast.error(e?.response?.data?.message || "Failed to load products");
      setItems([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedQ, statusFilter, page, limit, sortBy, sortDir]);

  /* ======================================================
      SWEETALERT2 DELETE CONFIRMATION + REACT TOAST KEPT
  ====================================================== */
  const onDelete = async (id) => {
    if (!id) return;

    const result = await Swal.fire({
      title: "Are you sure?",
      text: "This product will be permanently deleted!",
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#d33",
      cancelButtonColor: "#3085d6",
      confirmButtonText: "Yes, delete it!",
    });

    if (!result.isConfirmed) return;

    try {
      setDeletingId(id);
      await api.delete(`/products/${id}`);

      Swal.fire({
        title: "Deleted!",
        text: "Product removed successfully.",
        icon: "success",
        timer: 1200,
        showConfirmButton: false,
      });

      toast.success("Product deleted");

      await load();
      if (items.length === 1 && page > 1) setPage(page - 1);
    } catch (e) {
      toast.error(e?.response?.data?.message || "Delete failed");
    } finally {
      setDeletingId("");
    }
  };

  const changeSort = (col) => {
    if (sortBy === col) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortBy(col);
      setSortDir("asc");
    }
    setPage(1);
  };

  const SortHead = ({ col, label }) => {
    const active = sortBy === col;
    const icon =
      active && sortDir === "asc"
        ? faArrowUpShortWide
        : active && sortDir === "desc"
        ? faArrowDownWideShort
        : null;

    return (
      <th className="p-2 text-left">
        <button
          onClick={() => changeSort(col)}
          className={`inline-flex items-center gap-2 ${
            active ? "font-bold" : "font-medium"
          }`}
        >
          {label}
          {icon && <FontAwesomeIcon icon={icon} className="text-gray-500 dark:text-slate-400" />}
        </button>
      </th>
    );
  };

  const pageNums = useMemo(() => {
    const max = 5;
    const half = Math.floor(max / 2);

    let start = Math.max(1, page - half);
    let end = Math.min(totalPages, start + max - 1);

    if (end - start + 1 < max) start = Math.max(1, end - max + 1);

    return Array.from({ length: end - start + 1 }, (_, i) => start + i);
  }, [page, totalPages]);

  const safeCsv = (s) => {
    const t = (s ?? "").toString();
    if (/[",\n]/.test(t)) return `"${t.replace(/"/g, '""')}"`;
    return t;
  };

  const sanitize = (s) => s.replace(/[^\w-]+/g, "_");

  const exportCsv = () => {
    const headers = ["ID", "Name", "Price", "Qty", "Status"];
    const rows = items.map((p, i) => [
      pad((page - 1) * limit + (i + 1)),
      safeCsv(p.name),
      String(toNum(p.price)),
      String(toNum(p.quantity)),
      statusFromQty(p.quantity),
    ]);
    const csv = [headers, ...rows].map((r) => r.join(",")).join("\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);

    const a = document.createElement("a");
    a.href = url;

    const suffix = debouncedQ ? `_${sanitize(debouncedQ)}` : "";
    a.download = `products_page${page}${suffix}.csv`;

    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4 text-slate-900 dark:text-slate-100">
      {/* header */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h1 className="text-xl font-semibold">Products</h1>
        <div className="flex gap-2 flex-wrap justify-end">
          <button
            onClick={exportCsv}
            className="px-3 py-2 border rounded bg-white hover:bg-gray-50 text-sm dark:bg-slate-900 dark:border-slate-700 dark:hover:bg-slate-800"
          >
            Export CSV
          </button>

          <Link
            to="/products/new"
            className="px-3 py-2 rounded bg-black text-white text-sm flex items-center gap-2 dark:bg-emerald-600 dark:hover:bg-emerald-700"
          >
            <FontAwesomeIcon icon={faPlus} />
            Add Product
          </Link>
        </div>
      </div>

      {/* Filters */}
      <div className="flex gap-2 flex-wrap">
        <div className="flex items-center border rounded-lg px-3 py-2 flex-1 bg-white min-w-[220px] dark:bg-slate-900 dark:border-slate-700">
          <FontAwesomeIcon icon={faMagnifyingGlass} className="text-gray-400 dark:text-slate-400" />
          <input
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
            placeholder="Search products..."
            className="w-full outline-none ml-2 bg-transparent text-slate-900 dark:text-slate-100 text-sm"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="border rounded px-3 py-2 bg-white text-sm dark:bg-slate-900 dark:border-slate-700 dark:text-slate-100"
        >
          <option value="all">All</option>
          <option value="in-stock">In stock</option>
          <option value="low-stock">Low stock (≤10)</option>
          <option value="out-of-stock">Out of stock</option>
        </select>

        <div className="ml-auto flex items-center gap-2 flex-wrap">
          <span className="text-sm text-slate-700 dark:text-slate-300">Rows:</span>
          <select
            value={limit}
            onChange={(e) => {
              setLimit(Number(e.target.value));
              setPage(1);
            }}
            className="border rounded px-3 py-2 bg-white text-sm dark:bg-slate-900 dark:border-slate-700 dark:text-slate-100"
          >
            <option value={5}>5</option>
            <option value={10}>10</option>
            <option value={20}>20</option>
            <option value={50}>50</option>
          </select>
        </div>
      </div>

      {/* Table / Mobile List */}
      {loading ? (
        <div className="text-gray-500 dark:text-slate-400">Loading...</div>
      ) : items.length === 0 ? (
        <div className="text-gray-500 dark:text-slate-400">No products found.</div>
      ) : (
        <div className="bg-white border rounded-lg dark:bg-slate-900 dark:border-slate-800">
          {/* Desktop table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-100 dark:bg-slate-800 dark:text-slate-200">
                <tr>
                  <SortHead col="rowNumber" label="ID" />
                  <th className="p-2 text-left">Image</th>
                  <SortHead col="name" label="Name" />
                  <SortHead col="price" label="Price" />
                  <SortHead col="quantity" label="Qty" />
                  <SortHead col="status" label="Status" />
                  <th className="p-2 text-left">Actions</th>
                </tr>
              </thead>

              <tbody>
                {items.map((p, i) => {
                  const status = statusFromQty(p.quantity);
                  const isDel = deletingId === p._id;

                  return (
                    <tr key={p._id} className="border-t dark:border-slate-800">
                      <td className="p-2">
                        {pad((page - 1) * limit + (i + 1))}
                      </td>

                      <td className="p-2">
                        {p.image ? (
                          <img
                            src={imgUrl(p.image)}
                            className="h-12 w-12 rounded object-cover border dark:border-slate-700"
                            alt={p.name}
                          />
                        ) : (
                          <div className="h-12 w-12 bg-gray-200 rounded dark:bg-slate-700" />
                        )}
                      </td>

                      <td className="p-2">{p.name}</td>
                      <td className="p-2">${toNum(p.price)}</td>
                      <td className="p-2">{toNum(p.quantity)}</td>

                      <td className="p-2">
                        <span
                          className={`px-2 py-1 rounded text-xs ${
                            status === "out-of-stock"
                              ? "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300"
                              : status === "low-stock"
                              ? "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-300"
                              : "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300"
                          }`}
                        >
                          {status}
                        </span>
                      </td>

                      <td className="p-2">
                        <div className="flex gap-2">
                          <button
                            onClick={() => nav(`/products/${p._id}/edit`)}
                            className="px-2 py-1 border rounded hover:bg-gray-50 dark:border-slate-700 dark:hover:bg-slate-800"
                            title="Edit"
                          >
                            <FontAwesomeIcon icon={faPenToSquare} />
                          </button>

                          <button
                            onClick={() => onDelete(p._id)}
                            disabled={isDel}
                            className={`px-2 py-1 border rounded text-red-700 dark:text-red-300 dark:border-slate-700 ${
                              isDel
                                ? "opacity-50 cursor-not-allowed"
                                : "hover:bg-red-50 dark:hover:bg-red-900/20"
                            }`}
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
          <div className="md:hidden divide-y divide-slate-200 dark:divide-slate-800">
            {items.map((p, i) => {
              const status = statusFromQty(p.quantity);
              const isDel = deletingId === p._id;

              return (
                <div key={p._id} className="p-3 flex gap-3">
                  <div>
                    {p.image ? (
                      <img
                        src={imgUrl(p.image)}
                        className="h-14 w-14 rounded object-cover border dark:border-slate-700"
                        alt={p.name}
                      />
                    ) : (
                      <div className="h-14 w-14 bg-gray-200 rounded dark:bg-slate-700" />
                    )}
                  </div>

                  <div className="flex-1 space-y-1">
                    <div className="flex justify-between items-center">
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        ID: {pad((page - 1) * limit + (i + 1))}
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded text-[11px] ${
                          status === "out-of-stock"
                            ? "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300"
                            : status === "low-stock"
                            ? "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-300"
                            : "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300"
                        }`}
                      >
                        {status}
                      </span>
                    </div>

                    <div className="font-medium text-sm">{p.name}</div>

                    <div className="text-xs text-slate-600 dark:text-slate-300 flex flex-wrap gap-3">
                      <span>Price: ${toNum(p.price)}</span>
                      <span>Qty: {toNum(p.quantity)}</span>
                    </div>

                    <div className="flex gap-2 pt-1">
                      <button
                        onClick={() => nav(`/products/${p._id}/edit`)}
                        className="flex-1 px-2 py-1 border rounded text-xs flex items-center justify-center gap-1 hover:bg-gray-50 dark:border-slate-700 dark:hover:bg-slate-800"
                      >
                        <FontAwesomeIcon icon={faPenToSquare} />
                        Edit
                      </button>

                      <button
                        onClick={() => onDelete(p._id)}
                        disabled={isDel}
                        className={`flex-1 px-2 py-1 border rounded text-xs flex items-center justify-center gap-1 text-red-700 dark:text-red-300 dark:border-slate-700 ${
                          isDel
                            ? "opacity-50 cursor-not-allowed"
                            : "hover:bg-red-50 dark:hover:bg-red-900/20"
                        }`}
                      >
                        <FontAwesomeIcon icon={faTrash} />
                        Delete
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Pagination */}
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-2 p-3 text-sm">
            <div>
              Page <b>{page}</b> of <b>{totalPages}</b> · Total: <b>{total}</b>
            </div>

            <div className="flex gap-1 flex-wrap justify-end">
              <button
                onClick={() => setPage(1)}
                disabled={page === 1}
                className="px-2 py-1 border rounded disabled:opacity-50 bg-white dark:bg-slate-900 dark:border-slate-700"
              >
                <FontAwesomeIcon icon={faAnglesLeft} />
              </button>

              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
                className="px-2 py-1 border rounded disabled:opacity-50 bg-white dark:bg-slate-900 dark:border-slate-700"
              >
                Prev
              </button>

              {pageNums.map((n) => (
                <button
                  key={n}
                  onClick={() => setPage(n)}
                  className={`px-3 py-1 border rounded ${
                    page === n
                      ? "bg-gray-900 text-white dark:bg-slate-100 dark:text-slate-900"
                      : "bg-white hover:bg-gray-50 dark:bg-slate-900 dark:hover:bg-slate-800 dark:border-slate-700"
                  }`}
                >
                  {n}
                </button>
              ))}

              <button
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
                className="px-2 py-1 border rounded disabled:opacity-50 bg-white dark:bg-slate-900 dark:border-slate-700"
              >
                Next
              </button>

              <button
                onClick={() => setPage(totalPages)}
                disabled={page === totalPages}
                className="px-2 py-1 border rounded disabled:opacity-50 bg-white dark:bg-slate-900 dark:border-slate-700"
              >
                <FontAwesomeIcon icon={faAnglesRight} />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
