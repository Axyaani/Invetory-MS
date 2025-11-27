import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../api";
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
  faFileArrowDown,
} from "@fortawesome/free-solid-svg-icons";
import { toast } from "react-hot-toast";
import Swal from "sweetalert2"; // ✅ SweetAlert2

export default function Suppliers() {
  const nav = useNavigate();

  // data
  const [items, setItems] = useState([]);

  // filters
  const [q, setQ] = useState("");
  const [debouncedQ, setDebouncedQ] = useState("");
  const debounceRef = useRef(null);

  // pagination
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [total, setTotal] = useState(0);

  // sorting
  const [sortBy, setSortBy] = useState("createdAt"); // name | phone | createdAt
  const [sortDir, setSortDir] = useState("desc"); // asc | desc

  // ui
  const [loading, setLoading] = useState(false);
  const [delId, setDelId] = useState("");
  const [exporting, setExporting] = useState(false);

  /* ---------------- Debounce search ---------------- */
  useEffect(() => {
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => setDebouncedQ(q.trim()), 400);
    return () => clearTimeout(debounceRef.current);
  }, [q]);

  const totalPages = useMemo(
    () => Math.max(1, Math.ceil((total || 0) / (limit || 10))),
    [total, limit]
  );

  /* ---------------- Helpers ---------------- */
  const normalizeListResponse = (payload) => {
    if (Array.isArray(payload)) {
      return { items: payload, total: payload.length, page: 1, limit };
    }
    if (payload?.items) {
      return {
        items: Array.isArray(payload.items) ? payload.items : [],
        total: Number(payload.total || 0),
        page: Number(payload.page || 1),
        limit: Number(payload.limit || limit),
      };
    }
    if (Array.isArray(payload?.data)) {
      return { items: payload.data, total: payload.data.length, page: 1, limit };
    }
    return { items: [], total: 0, page: 1, limit };
  };

  const clientSort = (arr, sortBy, sortDir) => {
    const dir = sortDir === "asc" ? 1 : -1;
    const copy = [...(arr || [])];
    const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

    copy.sort((A, B) => {
      let r = 0;
      switch (sortBy) {
        case "name":
          r = cmp(
            String(A.name || "").toLowerCase(),
            String(B.name || "").toLowerCase()
          );
          break;
        case "phone":
          r = cmp(String(A.phone || ""), String(B.phone || ""));
          break;
        default: // createdAt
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

  const pad5 = (n) => String(n).padStart(5, "0");

  /* ---------------- Load ---------------- */
  const load = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (debouncedQ) params.set("search", debouncedQ);
      params.set("page", String(page));
      params.set("limit", String(limit));
      params.set("sortBy", sortBy);
      params.set("sortDir", sortDir);

      const res = await api.get(`/suppliers?${params.toString()}`);
      let { items, total: tt, page: pg, limit: lm } = normalizeListResponse(res.data);

      // fallback sort if backend ignores sort
      items = clientSort(items, sortBy, sortDir);

      setItems(items);
      setTotal(tt || items.length || 0);
      setPage(pg || 1);
      setLimit(lm || limit);
    } catch (err) {
      console.error("Suppliers load error:", err?.response || err);
      toast.error(err?.response?.data?.message || "Failed to load suppliers");
      setItems([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedQ, page, limit, sortBy, sortDir]);

  /* ---------------- Actions ---------------- */
  const onDelete = async (id) => {
    if (!id) return;

    const result = await Swal.fire({
      title: "Delete supplier?",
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
      await api.delete(`/suppliers/${id}`);

      toast.success("Deleted supplier");

      Swal.fire({
        title: "Deleted!",
        text: "Supplier has been removed.",
        icon: "success",
        timer: 1200,
        showConfirmButton: false,
      });

      if (items.length === 1 && page > 1) setPage(page - 1);
      else load();
    } catch (err) {
      console.error("Delete supplier error:", err?.response || err);
      toast.error(err?.response?.data?.message || "Delete failed");
    } finally {
      setDelId("");
    }
  };

  const changeSort = (col) => {
    if (sortBy === col) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else {
      setSortBy(col);
      setSortDir(col === "name" ? "asc" : "desc");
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
      <th className="text-left p-2">
        <button
          className={`inline-flex items-center gap-2 ${
            active ? "font-bold" : "font-medium"
          } hover:underline`}
          onClick={() => changeSort(col)}
          title={`Sort by ${label}`}
        >
          <span>{label}</span>
          {icon && (
            <FontAwesomeIcon
              icon={icon}
              className="text-gray-500 dark:text-slate-300"
            />
          )}
        </button>
      </th>
    );
  };

  const pageNums = useMemo(() => {
    const maxButtons = 5;
    const half = Math.floor(maxButtons / 2);
    let start = Math.max(1, page - half);
    let end = Math.min(totalPages, start + maxButtons - 1);
    if (end - start + 1 < maxButtons) start = Math.max(1, end - maxButtons + 1);
    const arr = [];
    for (let i = start; i <= end; i++) arr.push(i);
    return arr;
  }, [page, totalPages]);

  const onKeyDown = (e) => {
    if (e.key === "Enter") {
      setPage(1);
      load();
    }
  };

  /* ---------------- CSV Export (Excel-readable) ---------------- */
  const escapeCSV = (v) => {
    const s = (v ?? "").toString();
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };

  const asExcelText = (v) => {
    const s = (v ?? "").toString();
    return escapeCSV("\t" + s);
  };

  const toCSV = (rows) => {
    const header = ["ID", "Name", "Phone", "Address", "Added"];
    const lines = [header.join(",")];

    rows.forEach((r, idx) => {
      const idTxt = pad5(idx + 1);
      const dateTxt = r.createdAt
        ? new Date(r.createdAt).toISOString().slice(0, 10)
        : "";

      lines.push(
        [
          escapeCSV(idTxt),
          escapeCSV(r.name || ""),
          asExcelText(r.phone || ""),
          escapeCSV(r.address || ""),
          asExcelText(dateTxt),
        ].join(",")
      );
    });

    return lines.join("\n");
  };

  const downloadBlob = (content, filename, type = "text/csv;charset=utf-8") => {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const exportCSV = async () => {
    try {
      setExporting(true);
      const params = new URLSearchParams();
      if (debouncedQ) params.set("search", debouncedQ);
      params.set("page", "1");
      params.set("limit", "100000");
      params.set("sortBy", sortBy);
      params.set("sortDir", sortDir);

      const res = await api.get(`/suppliers?${params.toString()}`);
      let { items: allRows } = normalizeListResponse(res.data);
      allRows = clientSort(allRows, sortBy, sortDir);

      const csv = toCSV(allRows);
      downloadBlob(csv, "suppliers.csv");
      toast.success(`Exported ${allRows.length} rows`);
    } catch (e) {
      console.error("Export CSV error:", e?.response || e);
      toast.error("Export failed");
    } finally {
      setExporting(false);
    }
  };

  /* ---------------- UI ---------------- */
  return (
    <div className="space-y-4 text-slate-900 dark:text-slate-100">
      {/* header */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <h1 className="text-xl font-semibold">Suppliers</h1>
        <div className="flex items-center gap-2 flex-wrap justify-end">
          <button
            onClick={exportCSV}
            disabled={exporting}
            className="px-3 py-2 rounded border bg-white hover:bg-gray-50 text-sm flex items-center gap-2 disabled:opacity-50
                       dark:bg-slate-800 dark:border-slate-700 dark:hover:bg-slate-700"
            title="Export CSV"
          >
            <FontAwesomeIcon icon={faFileArrowDown} />
            {exporting ? "Exporting..." : "Export CSV"}
          </button>
          <Link
            to="/suppliers/new"
            className="px-3 py-2 rounded bg-black text-white text-sm flex items-center gap-2
                       dark:bg-slate-100 dark:text-slate-900"
          >
            <FontAwesomeIcon icon={faPlus} />
            Add
          </Link>
        </div>
      </div>

      {/* search + page size */}
      <div className="flex gap-2 flex-wrap">
        <div className="flex items-center gap-2 border rounded-lg px-3 py-2 w-full sm:w-auto flex-1 bg-white min-w-[240px]
                        dark:bg-slate-900 dark:border-slate-700">
          <FontAwesomeIcon
            icon={faMagnifyingGlass}
            className="text-gray-400 dark:text-slate-400"
          />
          <input
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
            onKeyDown={onKeyDown}
            placeholder="Search suppliers..."
            className="w-full outline-none bg-transparent text-slate-900 dark:text-slate-100"
          />
        </div>

        <div className="ml-auto flex items-center gap-2 flex-wrap">
          <span className="text-sm text-gray-600 dark:text-slate-300">Rows</span>
          <select
            className="border rounded px-2 py-2 bg-white dark:bg-slate-900 dark:border-slate-700 dark:text-slate-100"
            value={limit}
            onChange={(e) => {
              setLimit(Number(e.target.value));
              setPage(1);
            }}
          >
            <option value={5}>5</option>
            <option value={10}>10</option>
            <option value={20}>20</option>
            <option value={50}>50</option>
          </select>
        </div>
      </div>

      {/* content */}
      {loading ? (
        <div className="text-sm text-gray-500 dark:text-slate-300">Loading...</div>
      ) : items.length === 0 ? (
        <div className="text-sm text-gray-500 dark:text-slate-300">
          No suppliers found.
        </div>
      ) : (
        <div className="bg-white border rounded-lg dark:bg-slate-900 dark:border-slate-800">
          {/* Desktop table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-100 text-gray-600 font-semibold dark:bg-slate-800 dark:text-slate-300">
                <tr>
                  <th className="text-left p-2">ID</th>
                  <SortHead col="name" label="Name" />
                  <SortHead col="phone" label="Phone" />
                  <SortHead col="createdAt" label="Added" />
                  <th className="text-left p-2">Address</th>
                  <th className="text-left p-2">Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map((s, idx) => {
                  const globalIndex = (page - 1) * limit + (idx + 1);
                  return (
                    <tr
                      key={s._id || s.id || `${s.name}-${idx}`}
                      className="border-t dark:border-slate-800"
                    >
                      <td className="p-2 whitespace-nowrap font-mono">
                        {pad5(globalIndex)}
                      </td>
                      <td className="p-2 whitespace-nowrap">{s.name}</td>
                      <td className="p-2 whitespace-nowrap">{s.phone || "-"}</td>
                      <td className="p-2 whitespace-nowrap">
                        {s.createdAt
                          ? new Date(s.createdAt).toLocaleDateString()
                          : "-"}
                      </td>
                      <td className="p-2 whitespace-nowrap">{s.address || "-"}</td>
                      <td className="p-2 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() =>
                              nav(`/suppliers/${s._id || s.id}/edit`)
                            }
                            className="px-2 py-1 border rounded hover:bg-gray-50
                                       dark:border-slate-700 dark:hover:bg-slate-800"
                            title="Edit"
                          >
                            <FontAwesomeIcon icon={faPenToSquare} />
                          </button>
                          <button
                            onClick={() => onDelete(s._id || s.id)}
                            disabled={delId === (s._id || s.id)}
                            className="px-2 py-1 border rounded hover:bg-red-50 text-red-700 disabled:opacity-50
                                       dark:border-rose-800 dark:hover:bg-rose-950"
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
            {items.map((s, idx) => {
              const globalIndex = (page - 1) * limit + (idx + 1);
              return (
                <div
                  key={s._id || s.id || `${s.name}-${idx}`}
                  className="p-3 space-y-2"
                >
                  <div className="flex justify-between items-center">
                    <div className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                      ID: {pad5(globalIndex)}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {s.createdAt
                        ? new Date(s.createdAt).toLocaleDateString()
                        : "-"}
                    </div>
                  </div>

                  <div className="font-medium text-sm">{s.name}</div>

                  <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1">
                    <div>Phone: {s.phone || "-"}</div>
                    <div>Address: {s.address || "-"}</div>
                  </div>

                  <div className="flex gap-2 pt-1">
                    <button
                      onClick={() => nav(`/suppliers/${s._id || s.id}/edit`)}
                      className="flex-1 px-2 py-1 border rounded text-xs flex items-center justify-center gap-1 hover:bg-gray-50 dark:border-slate-700 dark:hover:bg-slate-800"
                    >
                      <FontAwesomeIcon icon={faPenToSquare} />
                      Edit
                    </button>
                    <button
                      onClick={() => onDelete(s._id || s.id)}
                      disabled={delId === (s._id || s.id)}
                      className={`flex-1 px-2 py-1 border rounded text-xs flex items-center justify-center gap-1 text-red-700 dark:text-red-300 dark:border-rose-800 ${
                        delId === (s._id || s.id)
                          ? "opacity-50 cursor-not-allowed"
                          : "hover:bg-red-50 dark:hover:bg-rose-950"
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

          {/* pagination */}
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-2 p-3 text-sm">
            <div className="text-gray-600 dark:text-slate-300">
              Page <b>{page}</b> of <b>{totalPages}</b>
              {total ? (
                <>
                  {" "}
                  · Total: <b>{total}</b>
                </>
              ) : null}
            </div>

            <div className="flex items-center gap-1 flex-wrap justify-end">
              <button
                onClick={() => setPage(1)}
                disabled={page === 1}
                className="px-2 py-1 border rounded disabled:opacity-50
                           bg-white hover:bg-gray-50
                           dark:bg-slate-900 dark:border-slate-700 dark:hover:bg-slate-800"
                title="First"
              >
                <FontAwesomeIcon icon={faAnglesLeft} />
              </button>
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
                className="px-2 py-1 border rounded disabled:opacity-50
                           bg-white hover:bg-gray-50
                           dark:bg-slate-900 dark:border-slate-700 dark:hover:bg-slate-800"
                title="Prev"
              >
                Prev
              </button>

              {pageNums.map((n) => (
                <button
                  key={n}
                  onClick={() => setPage(n)}
                  className={`px-3 py-1 border rounded ${
                    n === page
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
                className="px-2 py-1 border rounded disabled:opacity-50
                           bg-white hover:bg-gray-50
                           dark:bg-slate-900 dark:border-slate-700 dark:hover:bg-slate-800"
                title="Next"
              >
                Next
              </button>
              <button
                onClick={() => setPage(totalPages)}
                disabled={page === totalPages}
                className="px-2 py-1 border rounded disabled:opacity-50
                           bg-white hover:bg-gray-50
                           dark:bg-slate-900 dark:border-slate-700 dark:hover:bg-slate-800"
                title="Last"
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
