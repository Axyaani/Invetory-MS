// src/pages/Reports.jsx
import { useEffect, useMemo, useState } from "react";
import api from "../api";
import { toast } from "react-hot-toast";

const money = (n) =>
  new Intl.NumberFormat(undefined, {
    style: "currency",
    currency: "USD",
  }).format(Number(n || 0));

const TABS = [
  { id: "stock", label: "Stock on Hand" },
  { id: "low", label: "Low Stock" },
  { id: "sales", label: "Sales Summary" },
  { id: "balances", label: "Customer Balances" },
  { id: "suppliers", label: "Supplier Purchases" },
];

/* =========================
   CSV helper
========================= */
function downloadCsv(filename, headers, rows) {
  const escapeVal = (v) => {
    if (v === null || v === undefined) return "";
    const s = String(v);
    if (/[",\n]/.test(s)) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };

  const lines = [];
  lines.push(headers.map(escapeVal).join(","));
  rows.forEach((r) => {
    lines.push(r.map(escapeVal).join(","));
  });

  const csv = lines.join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export default function Reports() {
  const [tab, setTab] = useState("stock");
  const [loading, setLoading] = useState(false);

  const [stockRows, setStockRows] = useState([]);
  const [lowRows, setLowRows] = useState([]);
  const [salesRows, setSalesRows] = useState([]);
  const [custBalances, setCustBalances] = useState({ total: 0, rows: [] });
  const [supplierRows, setSupplierRows] = useState([]);

  useEffect(() => {
    loadTab(tab);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  const loadTab = async (which) => {
    try {
      setLoading(true);

      if (which === "stock") {
        const res = await api.get("/reports/stock");
        setStockRows(res.data || []);
      } else if (which === "low") {
        const res = await api.get("/reports/low-stock?min=10");
        setLowRows(res.data || []);
      } else if (which === "sales") {
        const res = await api.get("/reports/sales-summary");
        setSalesRows(res.data || []);
      } else if (which === "balances") {
        const res = await api.get("/reports/customer-balances");
        setCustBalances(res.data || { total: 0, rows: [] });
      } else if (which === "suppliers") {
        const res = await api.get("/reports/supplier-purchases");
        setSupplierRows(res.data || []);
      }
    } catch (err) {
      console.error(err);
      toast.error(err?.response?.data?.message || "Failed to load report");
    } finally {
      setLoading(false);
    }
  };

  /* ---------- derived totals for stock-on-hand ---------- */
  const stockTotals = useMemo(() => {
    let qty = 0;
    let cost = 0;
    let retail = 0;
    stockRows.forEach((r) => {
      const q = Number(r.quantity || 0);
      const c = Number(r.costPrice || 0);
      const p = Number(r.price || 0);
      qty += q;
      cost += c * q;
      retail += p * q;
    });
    const profit = retail - cost;
    return { qty, cost, retail, profit };
  }, [stockRows]);

  return (
    <div className="max-w-6xl mx-auto space-y-6 px-2 sm:px-0">
      {/* Page header */}
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold text-gray-900 dark:text-slate-100">
          Reports
        </h1>
        <p className="text-sm text-gray-500 dark:text-slate-400">
          Get a quick overview of stock, sales performance, customer balances, and
          supplier activity.
        </p>
      </div>

      {/* Tabs */}
      <div
        className="flex flex-wrap gap-2 bg-white border rounded-full px-2 py-2 shadow-sm
                   border-gray-200
                   dark:bg-slate-900 dark:border-slate-700"
      >
        {TABS.map((t) => {
          const isActive = tab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              aria-pressed={isActive}
              className={
                "px-4 py-1.5 text-sm rounded-full transition " +
                (isActive
                  ? "bg-black text-white shadow-sm dark:bg-slate-100 dark:text-slate-900"
                  : "bg-transparent text-gray-600 hover:bg-gray-100 dark:text-slate-300 dark:hover:bg-slate-800")
              }
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Content card */}
      <div
        className="bg-white border rounded-xl shadow-sm overflow-hidden
                   border-gray-200
                   dark:bg-slate-900 dark:border-slate-700"
      >
        {loading ? (
          <div className="p-6 text-sm text-gray-500 dark:text-slate-400">
            Loading…
          </div>
        ) : (
          <>
            {tab === "stock" && (
              <StockOnHandTable rows={stockRows} totals={stockTotals} />
            )}
            {tab === "low" && <LowStockTable rows={lowRows} />}
            {tab === "sales" && <SalesSummaryTable rows={salesRows} />}
            {tab === "balances" && (
              <CustomerBalancesTable data={custBalances} />
            )}
            {tab === "suppliers" && (
              <SupplierPurchasesTable rows={supplierRows} />
            )}
          </>
        )}
      </div>
    </div>
  );
}

/* =========================
   Stock on Hand
========================= */
function StockOnHandTable({ rows, totals }) {
  const PAGE_SIZE = 10;

  const [sort, setSort] = useState({ key: "name", dir: "asc" });
  const [page, setPage] = useState(1);

  // extended rows with computed fields
  const extended = useMemo(
    () =>
      rows.map((r) => {
        const qty = Number(r.quantity || 0);
        const costPrice = Number(r.costPrice || 0);
        const price = Number(r.price || 0);
        const stockCost = costPrice * qty;
        const stockRetail = price * qty;
        const profit = stockRetail - stockCost;
        return {
          ...r,
          qty,
          costPrice,
          price,
          stockCost,
          stockRetail,
          profit,
        };
      }),
    [rows]
  );

  useEffect(() => {
    setPage(1);
  }, [rows.length, sort.key, sort.dir]);

  const sorted = useMemo(() => {
    const copy = [...extended];
    copy.sort((a, b) => {
      const { key, dir } = sort;
      const va = a[key];
      const vb = b[key];
      if (va == null && vb != null) return dir === "asc" ? -1 : 1;
      if (vb == null && va != null) return dir === "asc" ? 1 : -1;
      if (va == null && vb == null) return 0;

      if (typeof va === "number" && typeof vb === "number") {
        return dir === "asc" ? va - vb : vb - va;
      }

      const sa = String(va).toLowerCase();
      const sb = String(vb).toLowerCase();
      if (sa < sb) return dir === "asc" ? -1 : 1;
      if (sa > sb) return dir === "asc" ? 1 : -1;
      return 0;
    });
    return copy;
  }, [extended, sort]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const start = (page - 1) * PAGE_SIZE;
  const pageRows = sorted.slice(start, start + PAGE_SIZE);

  const changeSort = (key) => {
    setSort((prev) =>
      prev.key === key
        ? { key, dir: prev.dir === "asc" ? "desc" : "asc" }
        : { key, dir: "asc" }
    );
  };

  const exportCsv = () => {
    const rowsCsv = sorted.map((r, idx) => [
      start + idx + 1,
      r.name,
      r.qty,
      r.costPrice,
      r.price,
      r.stockCost,
      r.stockRetail,
      r.profit,
    ]);
    downloadCsv(
      "stock-on-hand.csv",
      [
        "#",
        "Product",
        "Qty",
        "Cost Price",
        "Sell Price",
        "Stock @ Cost",
        "Stock @ Retail",
        "Potential Profit",
      ],
      rowsCsv
    );
  };

  if (!rows.length) {
    return (
      <div className="p-6 text-sm text-gray-500 dark:text-slate-400">
        No products found for stock report.
      </div>
    );
  }

  return (
    <>
      {/* header strip + KPIs + CSV button */}
      <div
        className="border-b bg-gray-50 px-4 py-4 flex flex-col gap-4
                   border-gray-200
                   dark:bg-slate-800/70 dark:border-slate-700"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="text-sm text-gray-600 dark:text-slate-300">
            Current stock value at cost and retail with potential profit.
          </div>
          <button
            onClick={exportCsv}
            className="px-3 py-1.5 rounded-md border text-xs font-medium bg-white hover:bg-gray-100
                       border-gray-200 text-slate-700
                       dark:bg-slate-900 dark:border-slate-700 dark:text-slate-100 dark:hover:bg-slate-700 self-start sm:self-auto"
          >
            Export CSV
          </button>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <KpiCard label="Total Qty in Stock" value={totals.qty} />
          <KpiCard label="Stock @ Cost" value={money(totals.cost)} />
          <KpiCard label="Stock @ Retail" value={money(totals.retail)} />
          <KpiCard
            label="Potential Profit"
            value={money(totals.profit)}
            tone={totals.profit >= 0 ? "positive" : "negative"}
          />
        </div>
      </div>

      {/* Desktop table */}
      <div className="hidden md:block overflow-x-auto">
        <table className="min-w-full text-sm">
          <thead className="bg-gray-100 text-gray-700 border-b dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700">
            <tr>
              <Th align="right">#</Th>
              <ThSortable
                label="Product"
                align="left"
                sortKey="name"
                sort={sort}
                onSort={changeSort}
              />
              <ThSortable
                label="Qty"
                align="right"
                sortKey="qty"
                sort={sort}
                onSort={changeSort}
              />
              <ThSortable
                label="Cost Price"
                align="right"
                sortKey="costPrice"
                sort={sort}
                onSort={changeSort}
              />
              <ThSortable
                label="Sell Price"
                align="right"
                sortKey="price"
                sort={sort}
                onSort={changeSort}
              />
              <ThSortable
                label="Stock @ Cost"
                align="right"
                sortKey="stockCost"
                sort={sort}
                onSort={changeSort}
              />
              <ThSortable
                label="Stock @ Retail"
                align="right"
                sortKey="stockRetail"
                sort={sort}
                onSort={changeSort}
              />
              <ThSortable
                label="Potential Profit"
                align="right"
                sortKey="profit"
                sort={sort}
                onSort={changeSort}
              />
            </tr>
          </thead>
          <tbody className="bg-white dark:bg-slate-900">
            {pageRows.map((r, idx) => (
              <tr
                key={r._id || r.name || idx}
                className="border-b last:border-0 odd:bg-white even:bg-gray-50/70 hover:bg-blue-50/60 transition-colors
                           dark:odd:bg-slate-900 dark:even:bg-slate-800/60 dark:border-slate-800 dark:hover:bg-slate-700/70"
              >
                <Td align="right">{start + idx + 1}</Td>
                <Td>{r.name}</Td>
                <Td align="right">{r.qty}</Td>
                <Td align="right">{money(r.costPrice)}</Td>
                <Td align="right">{money(r.price)}</Td>
                <Td align="right">{money(r.stockCost)}</Td>
                <Td align="right">{money(r.stockRetail)}</Td>
                <Td align="right">
                  <span
                    className={
                      r.profit >= 0
                        ? "text-green-600 font-medium dark:text-emerald-400"
                        : "text-red-600 font-medium dark:text-red-400"
                    }
                  >
                    {money(r.profit)}
                  </span>
                </Td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile cards */}
      <div className="md:hidden divide-y divide-gray-100 dark:divide-slate-800">
        {pageRows.map((r, idx) => (
          <div
            key={r._id || r.name || idx}
            className="p-3 bg-white dark:bg-slate-900"
          >
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs text-gray-500 dark:text-slate-400">
                #{start + idx + 1}
              </span>
              <span className="text-xs text-gray-500 dark:text-slate-400">
                Qty: <span className="font-semibold">{r.qty}</span>
              </span>
            </div>
            <div className="font-semibold text-sm text-slate-900 dark:text-slate-100 mb-2">
              {r.name}
            </div>
            <div className="text-xs space-y-1">
              <RowLabelValue label="Cost Price" value={money(r.costPrice)} />
              <RowLabelValue label="Sell Price" value={money(r.price)} />
              <RowLabelValue label="Stock @ Cost" value={money(r.stockCost)} />
              <RowLabelValue
                label="Stock @ Retail"
                value={money(r.stockRetail)}
              />
              <div className="flex items-center justify-between">
                <span className="text-gray-500 dark:text-slate-400">
                  Potential Profit
                </span>
                <span
                  className={
                    r.profit >= 0
                      ? "text-emerald-600 dark:text-emerald-400 font-semibold"
                      : "text-red-600 dark:text-red-400 font-semibold"
                  }
                >
                  {money(r.profit)}
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>

      <Pagination
        page={page}
        totalPages={totalPages}
        total={sorted.length}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
      />
    </>
  );
}

/* =========================
   Low Stock
========================= */
function LowStockTable({ rows }) {
  const PAGE_SIZE = 10;
  const [sort, setSort] = useState({ key: "quantity", dir: "asc" });
  const [page, setPage] = useState(1);

  const extended = useMemo(() => rows, [rows]);

  useEffect(() => {
    setPage(1);
  }, [rows.length, sort.key, sort.dir]);

  const sorted = useMemo(() => {
    const copy = [...extended];
    copy.sort((a, b) => {
      const { key, dir } = sort;
      const va = a[key];
      const vb = b[key];
      if (typeof va === "number" && typeof vb === "number") {
        return dir === "asc" ? va - vb : vb - va;
      }
      const sa = String(va).toLowerCase();
      const sb = String(vb).toLowerCase();
      if (sa < sb) return dir === "asc" ? -1 : 1;
      if (sa > sb) return dir === "asc" ? 1 : -1;
      return 0;
    });
    return copy;
  }, [extended, sort]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const start = (page - 1) * PAGE_SIZE;
  const pageRows = sorted.slice(start, start + PAGE_SIZE);

  const changeSort = (key) => {
    setSort((prev) =>
      prev.key === key
        ? { key, dir: prev.dir === "asc" ? "desc" : "asc" }
        : { key, dir: "asc" }
    );
  };

  const exportCsv = () => {
    const rowsCsv = sorted.map((r, idx) => [
      start + idx + 1,
      r.name,
      r.quantity,
    ]);
    downloadCsv("low-stock.csv", ["#", "Product", "Qty"], rowsCsv);
  };

  if (!rows.length) {
    return (
      <div className="p-6 text-sm text-gray-500 dark:text-slate-400">
        No products in low stock threshold.
      </div>
    );
  }

  return (
    <>
      <div
        className="border-b bg-gray-50 px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-sm
                   border-gray-200
                   dark:bg-slate-800/70 dark:border-slate-700"
      >
        <span className="text-gray-600 dark:text-slate-300">
          Products at or below the configured minimum quantity.
        </span>
        <button
          onClick={exportCsv}
          className="px-3 py-1.5 rounded-md border text-xs font-medium bg-white hover:bg-gray-100
                     border-gray-200 text-slate-700
                     dark:bg-slate-900 dark:border-slate-700 dark:text-slate-100 dark:hover:bg-slate-700 self-start sm:self-auto"
        >
          Export CSV
        </button>
      </div>

      {/* Desktop */}
      <div className="hidden md:block overflow-x-auto">
        <table className="min-w-full text-sm">
          <thead className="bg-gray-100 text-gray-700 border-b dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700">
            <tr>
              <Th align="right">#</Th>
              <ThSortable
                label="Product"
                align="left"
                sortKey="name"
                sort={sort}
                onSort={changeSort}
              />
              <ThSortable
                label="Qty"
                align="right"
                sortKey="quantity"
                sort={sort}
                onSort={changeSort}
              />
            </tr>
          </thead>
          <tbody className="bg-white dark:bg-slate-900">
            {pageRows.map((r, idx) => (
              <tr
                key={r._id || r.name || idx}
                className="border-b last:border-0 odd:bg-white even:bg-gray-50/70 hover:bg-yellow-50/70 transition-colors
                           dark:odd:bg-slate-900 dark:even:bg-slate-800/60 dark:border-slate-800 dark:hover:bg-yellow-900/40"
              >
                <Td align="right">{start + idx + 1}</Td>
                <Td>{r.name}</Td>
                <Td align="right">{r.quantity}</Td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile cards */}
      <div className="md:hidden divide-y divide-gray-100 dark:divide-slate-800">
        {pageRows.map((r, idx) => (
          <div
            key={r._id || r.name || idx}
            className="p-3 bg-white dark:bg-slate-900"
          >
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs text-gray-500 dark:text-slate-400">
                #{start + idx + 1}
              </span>
              <span className="text-xs text-gray-500 dark:text-slate-400">
                Qty:{" "}
                <span className="font-semibold text-slate-900 dark:text-slate-100">
                  {r.quantity}
                </span>
              </span>
            </div>
            <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {r.name}
            </div>
          </div>
        ))}
      </div>

      <Pagination
        page={page}
        totalPages={totalPages}
        total={sorted.length}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
      />
    </>
  );
}

/* =========================
   Sales Summary
========================= */
function SalesSummaryTable({ rows }) {
  const PAGE_SIZE = 10;
  const [sort, setSort] = useState({ key: "_id", dir: "asc" });
  const [page, setPage] = useState(1);

  useEffect(() => {
    setPage(1);
  }, [rows.length, sort.key, sort.dir]);

  const sorted = useMemo(() => {
    const copy = [...rows];
    copy.sort((a, b) => {
      const { key, dir } = sort;
      const va = a[key];
      const vb = b[key];
      if (typeof va === "number" && typeof vb === "number") {
        return dir === "asc" ? va - vb : vb - va;
      }
      const sa = String(va).toLowerCase();
      const sb = String(vb).toLowerCase();
      if (sa < sb) return dir === "asc" ? -1 : 1;
      if (sa > sb) return dir === "asc" ? 1 : -1;
      return 0;
    });
    return copy;
  }, [rows, sort]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const start = (page - 1) * PAGE_SIZE;
  const pageRows = sorted.slice(start, start + PAGE_SIZE);

  const changeSort = (key) => {
    setSort((prev) =>
      prev.key === key
        ? { key, dir: prev.dir === "asc" ? "desc" : "asc" }
        : { key, dir: "asc" }
    );
  };

  const exportCsv = () => {
    const rowsCsv = sorted.map((r, idx) => [
      start + idx + 1,
      r._id,
      r.invoices,
      r.totalSales,
      r.totalPaid,
      r.totalDue,
    ]);
    downloadCsv(
      "sales-summary.csv",
      ["#", "Date", "Invoices", "Total Sales", "Paid", "Due"],
      rowsCsv
    );
  };

  if (!rows.length) {
    return (
      <div className="p-6 text-sm text-gray-500 dark:text-slate-400">
        No sales summary data for selected period.
      </div>
    );
  }

  return (
    <>
      <div
        className="border-b bg-gray-50 px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-sm
                   border-gray-200
                   dark:bg-slate-800/70 dark:border-slate-700"
      >
        <span className="text-gray-600 dark:text-slate-300">
          Daily sales performance with invoices, paid amounts, and outstanding
          dues.
        </span>
        <button
          onClick={exportCsv}
          className="px-3 py-1.5 rounded-md border text-xs font-medium bg-white hover:bg-gray-100
                     border-gray-200 text-slate-700
                     dark:bg-slate-900 dark:border-slate-700 dark:text-slate-100 dark:hover:bg-slate-700 self-start sm:self-auto"
        >
          Export CSV
        </button>
      </div>

      {/* Desktop table */}
      <div className="hidden md:block overflow-x-auto">
        <table className="min-w-full text-sm">
          <thead className="bg-gray-100 text-gray-700 border-b dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700">
            <tr>
              <Th align="right">#</Th>
              <ThSortable
                label="Date"
                align="left"
                sortKey="_id"
                sort={sort}
                onSort={changeSort}
              />
              <ThSortable
                label="Invoices"
                align="right"
                sortKey="invoices"
                sort={sort}
                onSort={changeSort}
              />
              <ThSortable
                label="Total Sales"
                align="right"
                sortKey="totalSales"
                sort={sort}
                onSort={changeSort}
              />
              <ThSortable
                label="Paid"
                align="right"
                sortKey="totalPaid"
                sort={sort}
                onSort={changeSort}
              />
              <ThSortable
                label="Due"
                align="right"
                sortKey="totalDue"
                sort={sort}
                onSort={changeSort}
              />
            </tr>
          </thead>
          <tbody className="bg-white dark:bg-slate-900">
            {pageRows.map((r, idx) => (
              <tr
                key={r._id}
                className="border-b last:border-0 odd:bg-white even:bg-gray-50/70 hover:bg-blue-50/60 transition-colors
                           dark:odd:bg-slate-900 dark:even:bg-slate-800/60 dark:border-slate-800 dark:hover:bg-slate-700/70"
              >
                <Td align="right">{start + idx + 1}</Td>
                <Td>{r._id}</Td>
                <Td align="right">{r.invoices}</Td>
                <Td align="right">{money(r.totalSales)}</Td>
                <Td align="right">{money(r.totalPaid)}</Td>
                <Td align="right">{money(r.totalDue)}</Td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile cards */}
      <div className="md:hidden divide-y divide-gray-100 dark:divide-slate-800">
        {pageRows.map((r, idx) => (
          <div
            key={r._id}
            className="p-3 bg-white dark:bg-slate-900 space-y-1"
          >
            <div className="flex items-center justify-between text-xs">
              <span className="text-gray-500 dark:text-slate-400">
                #{start + idx + 1}
              </span>
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {r._id}
              </span>
            </div>
            <RowLabelValue label="Invoices" value={r.invoices} />
            <RowLabelValue label="Total Sales" value={money(r.totalSales)} />
            <RowLabelValue label="Paid" value={money(r.totalPaid)} />
            <RowLabelValue label="Due" value={money(r.totalDue)} />
          </div>
        ))}
      </div>

      <Pagination
        page={page}
        totalPages={totalPages}
        total={sorted.length}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
      />
    </>
  );
}

/* =========================
   Customer Balances
========================= */
function CustomerBalancesTable({ data }) {
  const PAGE_SIZE = 10;
  const { total, rows } = data || { total: 0, rows: [] };

  const [sort, setSort] = useState({ key: "balance", dir: "desc" });
  const [page, setPage] = useState(1);

  useEffect(() => {
    setPage(1);
  }, [rows.length, sort.key, sort.dir]);

  const sorted = useMemo(() => {
    const copy = [...rows];
    copy.sort((a, b) => {
      const { key, dir } = sort;
      const va = a[key];
      const vb = b[key];
      if (typeof va === "number" && typeof vb === "number") {
        return dir === "asc" ? va - vb : vb - va;
      }
      const sa = String(va).toLowerCase();
      const sb = String(vb).toLowerCase();
      if (sa < sb) return dir === "asc" ? -1 : 1;
      if (sa > sb) return dir === "asc" ? 1 : -1;
      return 0;
    });
    return copy;
  }, [rows, sort]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const start = (page - 1) * PAGE_SIZE;
  const pageRows = sorted.slice(start, start + PAGE_SIZE);

  const changeSort = (key) => {
    setSort((prev) =>
      prev.key === key
        ? { key, dir: prev.dir === "asc" ? "desc" : "asc" }
        : { key, dir: "asc" }
    );
  };

  const exportCsv = () => {
    const rowsCsv = sorted.map((r, idx) => [
      start + idx + 1,
      r.name,
      r.phone || "",
      r.balance,
    ]);
    downloadCsv(
      "customer-balances.csv",
      ["#", "Customer", "Phone", "Balance"],
      rowsCsv
    );
  };

  if (!rows.length) {
    return (
      <div className="p-6 text-sm text-gray-500 dark:text-slate-400">
        No customers with outstanding balances.
      </div>
    );
  }

  return (
    <>
      {/* header strip with total + CSV */}
      <div
        className="border-b bg-gray-50 px-4 py-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between text-sm
                   border-gray-200
                   dark:bg-slate-800/70 dark:border-slate-700"
      >
        <div className="text-gray-600 dark:text-slate-300">
          Customers with open balances (credit sales).
        </div>
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3">
          <span className="font-medium">
            <span className="text-gray-600 dark:text-slate-300 mr-1">
              Total Outstanding:
            </span>
            <span className="text-red-700 dark:text-red-400">
              {money(total)}
            </span>
          </span>
          <button
            onClick={exportCsv}
            className="px-3 py-1.5 rounded-md border text-xs font-medium bg-white hover:bg-gray-100
                       border-gray-200 text-slate-700
                       dark:bg-slate-900 dark:border-slate-700 dark:text-slate-100 dark:hover:bg-slate-700 self-start sm:self-auto"
          >
            Export CSV
          </button>
        </div>
      </div>

      {/* Desktop */}
      <div className="hidden md:block overflow-x-auto">
        <table className="min-w-full text-sm">
          <thead className="bg-gray-100 text-gray-700 border-b dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700">
            <tr>
              <Th align="right">#</Th>
              <ThSortable
                label="Customer"
                align="left"
                sortKey="name"
                sort={sort}
                onSort={changeSort}
              />
              <ThSortable
                label="Phone"
                align="left"
                sortKey="phone"
                sort={sort}
                onSort={changeSort}
              />
              <ThSortable
                label="Balance"
                align="right"
                sortKey="balance"
                sort={sort}
                onSort={changeSort}
              />
            </tr>
          </thead>
          <tbody className="bg-white dark:bg-slate-900">
            {pageRows.map((r, idx) => (
              <tr
                key={r._id}
                className="border-b last:border-0 odd:bg-white even:bg-gray-50/70 hover:bg-red-50/60 transition-colors
                           dark:odd:bg-slate-900 dark:even:bg-slate-800/60 dark:border-slate-800 dark:hover:bg-red-900/40"
              >
                <Td align="right">{start + idx + 1}</Td>
                <Td>{r.name}</Td>
                <Td>{r.phone || "-"}</Td>
                <Td align="right">
                  <span className="text-red-700 dark:text-red-400 font-medium">
                    {money(r.balance)}
                  </span>
                </Td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile cards */}
      <div className="md:hidden divide-y divide-gray-100 dark:divide-slate-800">
        {pageRows.map((r, idx) => (
          <div
            key={r._id}
            className="p-3 bg-white dark:bg-slate-900 space-y-1"
          >
            <div className="flex items-center justify-between text-xs">
              <span className="text-gray-500 dark:text-slate-400">
                #{start + idx + 1}
              </span>
              <span className="text-red-700 dark:text-red-400 font-semibold">
                {money(r.balance)}
              </span>
            </div>
            <RowLabelValue label="Customer" value={r.name} />
            <RowLabelValue label="Phone" value={r.phone || "-"} />
          </div>
        ))}
      </div>

      <Pagination
        page={page}
        totalPages={totalPages}
        total={sorted.length}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
      />
    </>
  );
}

/* =========================
   Supplier Purchases
========================= */
function SupplierPurchasesTable({ rows }) {
  const PAGE_SIZE = 10;
  const [sort, setSort] = useState({ key: "totalSpend", dir: "desc" });
  const [page, setPage] = useState(1);

  useEffect(() => {
    setPage(1);
  }, [rows.length, sort.key, sort.dir]);

  const sorted = useMemo(() => {
    const copy = [...rows];
    copy.sort((a, b) => {
      const { key, dir } = sort;
      const va = a[key];
      const vb = b[key];
      if (typeof va === "number" && typeof vb === "number") {
        return dir === "asc" ? va - vb : vb - va;
      }
      const sa = String(va).toLowerCase();
      const sb = String(vb).toLowerCase();
      if (sa < sb) return dir === "asc" ? -1 : 1;
      if (sa > sb) return dir === "asc" ? 1 : -1;
      return 0;
    });
    return copy;
  }, [rows, sort]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const start = (page - 1) * PAGE_SIZE;
  const pageRows = sorted.slice(start, start + PAGE_SIZE);

  const changeSort = (key) => {
    setSort((prev) =>
      prev.key === key
        ? { key, dir: prev.dir === "asc" ? "desc" : "asc" }
        : { key, dir: "asc" }
    );
  };

  const exportCsv = () => {
    const rowsCsv = sorted.map((r, idx) => [
      start + idx + 1,
      r.supplierName || r._id,
      r.totalQty,
      r.totalSpend,
    ]);
    downloadCsv(
      "supplier-purchases.csv",
      ["#", "Supplier", "Total Qty", "Total Spend"],
      rowsCsv
    );
  };

  if (!rows.length) {
    return (
      <div className="p-6 text-sm text-gray-500 dark:text-slate-400">
        No supplier purchases data.
      </div>
    );
  }

  return (
    <>
      <div
        className="border-b bg-gray-50 px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-sm
                   border-gray-200
                   dark:bg-slate-800/70 dark:border-slate-700"
      >
        <span className="text-gray-600 dark:text-slate-300">
          Total quantities purchased and total spend per supplier.
        </span>
        <button
          onClick={exportCsv}
          className="px-3 py-1.5 rounded-md border text-xs font-medium bg-white hover:bg-gray-100
                     border-gray-200 text-slate-700
                     dark:bg-slate-900 dark:border-slate-700 dark:text-slate-100 dark:hover:bg-slate-700 self-start sm:self-auto"
        >
          Export CSV
        </button>
      </div>

      {/* Desktop */}
      <div className="hidden md:block overflow-x-auto">
        <table className="min-w-full text-sm">
          <thead className="bg-gray-100 text-gray-700 border-b dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700">
            <tr>
              <Th align="right">#</Th>
              <ThSortable
                label="Supplier"
                align="left"
                sortKey="supplierName"
                sort={sort}
                onSort={changeSort}
              />
              <ThSortable
                label="Total Qty"
                align="right"
                sortKey="totalQty"
                sort={sort}
                onSort={changeSort}
              />
              <ThSortable
                label="Total Spend"
                align="right"
                sortKey="totalSpend"
                sort={sort}
                onSort={changeSort}
              />
            </tr>
          </thead>
          <tbody className="bg-white dark:bg-slate-900">
            {pageRows.map((r, idx) => (
              <tr
                key={r._id || idx}
                className="border-b last:border-0 odd:bg-white even:bg-gray-50/70 hover:bg-emerald-50/60 transition-colors
                           dark:odd:bg-slate-900 dark:even:bg-slate-800/60 dark:border-slate-800 dark:hover:bg-emerald-900/40"
              >
                <Td align="right">{start + idx + 1}</Td>
                <Td>{r.supplierName || r._id}</Td>
                <Td align="right">{r.totalQty}</Td>
                <Td align="right">{money(r.totalSpend)}</Td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile cards */}
      <div className="md:hidden divide-y divide-gray-100 dark:divide-slate-800">
        {pageRows.map((r, idx) => (
          <div
            key={r._id || idx}
            className="p-3 bg-white dark:bg-slate-900 space-y-1"
          >
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="text-gray-500 dark:text-slate-400">
                #{start + idx + 1}
              </span>
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {r.supplierName || r._id}
              </span>
            </div>
            <RowLabelValue label="Total Qty" value={r.totalQty} />
            <RowLabelValue label="Total Spend" value={money(r.totalSpend)} />
          </div>
        ))}
      </div>

      <Pagination
        page={page}
        totalPages={totalPages}
        total={sorted.length}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
      />
    </>
  );
}

/* =========================
   Shared helpers
========================= */

function KpiCard({ label, value, tone = "default" }) {
  let toneClass =
    "text-gray-900 bg-white dark:text-slate-100 dark:bg-slate-900";

  if (tone === "positive") {
    toneClass =
      "text-emerald-700 bg-emerald-50 dark:text-emerald-300 dark:bg-emerald-900/30";
  } else if (tone === "negative") {
    toneClass =
      "text-red-700 bg-red-50 dark:text-red-300 dark:bg-red-900/30";
  }

  return (
    <div
      className="rounded-lg border bg-white px-3 py-2 flex flex-col gap-1
                 border-gray-200
                 dark:bg-slate-900 dark:border-slate-700"
    >
      <span className="text-xs uppercase tracking-wide text-gray-500 dark:text-slate-400">
        {label}
      </span>
      <span
        className={`text-sm font-semibold inline-flex px-1 rounded ${toneClass}`}
      >
        {value}
      </span>
    </div>
  );
}

function Th({ children, align = "left" }) {
  return (
    <th
      className={
        "px-3 py-2 text-xs font-semibold uppercase tracking-wide " +
        (align === "right" ? "text-right" : "text-left") +
        " text-gray-700 dark:text-slate-200"
      }
    >
      {children}
    </th>
  );
}

function ThSortable({ label, align = "left", sortKey, sort, onSort }) {
  const isActive = sort.key === sortKey;
  const arrow = !isActive ? "↕" : sort.dir === "asc" ? "↑" : "↓";
  return (
    <th
      onClick={() => onSort(sortKey)}
      className={
        "px-3 py-2 text-xs font-semibold uppercase tracking-wide cursor-pointer select-none " +
        (align === "right" ? "text-right" : "text-left") +
        (isActive
          ? " text-black dark:text-slate-100"
          : " text-gray-600 dark:text-slate-300")
      }
    >
      <span className="inline-flex items-center gap-1">
        {label}
        <span className="text-[10px] text-gray-400 dark:text-slate-500">
          {arrow}
        </span>
      </span>
    </th>
  );
}

function Td({ children, align = "left" }) {
  return (
    <td
      className={
        "px-3 py-2 align-middle " +
        (align === "right" ? "text-right" : "text-left") +
        " text-slate-800 dark:text-slate-100"
      }
    >
      {children}
    </td>
  );
}

function RowLabelValue({ label, value }) {
  return (
    <div className="flex items-center justify-between text-xs">
      <span className="text-gray-500 dark:text-slate-400">{label}</span>
      <span className="text-right text-slate-900 dark:text-slate-100">
        {value}
      </span>
    </div>
  );
}

function Pagination({ page, totalPages, total, pageSize, onPageChange }) {
  if (total <= pageSize) return null;
  return (
    <div
      className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 px-4 py-3 border-t text-xs text-gray-600
                 border-gray-200
                 dark:border-slate-700 dark:text-slate-300"
    >
      <div>
        Page <span className="font-medium">{page}</span> of{" "}
        <span className="font-medium">{totalPages}</span> •{" "}
        <span className="font-medium">{total}</span> rows
      </div>
      <div className="flex items-center gap-2 flex-wrap justify-end">
        <button
          type="button"
          onClick={() => onPageChange(Math.max(1, page - 1))}
          disabled={page <= 1}
          className="px-2 py-1 border rounded disabled:opacity-40 bg-white hover:bg-gray-50
                     border-gray-200
                     dark:bg-slate-900 dark:border-slate-700 dark:hover:bg-slate-800"
        >
          Prev
        </button>
        <button
          type="button"
          onClick={() => onPageChange(Math.min(totalPages, page + 1))}
          disabled={page >= totalPages}
          className="px-2 py-1 border rounded disabled:opacity-40 bg-white hover:bg-gray-50
                     border-gray-200
                     dark:bg-slate-900 dark:border-slate-700 dark:hover:bg-slate-800"
        >
          Next
        </button>
      </div>
    </div>
  );
}
