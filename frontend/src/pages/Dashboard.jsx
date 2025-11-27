// src/pages/Dashboard.jsx
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../api";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faBoxesStacked,
  faCube,
  faTriangleExclamation,
  faCartShopping,
  faMoneyBillWave,
  faUsers,
  faFileInvoiceDollar,
  faSackDollar,
} from "@fortawesome/free-solid-svg-icons";
import { getCurrentUser } from "../utils/auth";
import { imgUrl } from "../lib/img";

const money = (n) =>
  new Intl.NumberFormat(undefined, {
    style: "currency",
    currency: "USD",
  }).format(Number(n || 0));

export default function Dashboard() {
  const [loading, setLoading] = useState(true);

  const [stats, setStats] = useState({
    totalProducts: 0,
    totalStockQty: 0,
    lowStockItems: 0,

    stockValueCost: 0,
    stockValueRetail: 0,

    todaySalesCount: 0,
    todayRevenue: 0,

    totalCustomers: 0,
    customerBalance: 0,
    totalDueInvoices: 0,
  });

  const [recentSales, setRecentSales] = useState([]);
  const [recentPayments, setRecentPayments] = useState([]);

  const user = getCurrentUser();
  const role = user?.role || "user";
  const isAdmin = role === "admin";

  const nav = useNavigate();

  const initials = (user?.name || "U")
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const avatar = imgUrl(user?.image);

  useEffect(() => {
    (async () => {
      try {
        const todayStr = new Date().toISOString().slice(0, 10);

        const [
          stockRes,
          lowRes,
          custBalRes,
          productsRes,
          customersRes,
          salesRes,
          paymentsRes,
        ] = await Promise.allSettled([
          api.get("/reports/stock"),
          api.get("/reports/low-stock?min=5"),
          api.get("/reports/customer-balances"),
          api.get("/products?limit=1"),
          api.get("/customers?limit=1"),
          api.get("/sales"),
          api.get("/payments"),
        ]);

        let stockRows = [];
        if (stockRes.status === "fulfilled") {
          stockRows = stockRes.value.data || [];
        }

        const totalStockQty = stockRows.reduce(
          (a, r) => a + Number(r.quantity || r.qty || 0),
          0
        );

        let stockValueCost = 0;
        let stockValueRetail = 0;
        for (const r of stockRows) {
          const qty = Number(r.quantity || r.qty || 0);
          const cost = Number(r.costPrice ?? r.cost ?? r.buyPrice ?? 0);
          const sale = Number(r.salePrice ?? r.price ?? r.retailPrice ?? 0);

          stockValueCost += qty * cost;
          stockValueRetail += qty * sale;
        }

        let lowStockItems = 0;
        if (lowRes.status === "fulfilled") {
          lowStockItems = (lowRes.value.data || []).length;
        }

        let totalProducts = 0;
        if (productsRes.status === "fulfilled") {
          const pd = productsRes.value.data;
          if (pd && typeof pd.total === "number") totalProducts = pd.total;
          else if (Array.isArray(pd)) totalProducts = pd.length;
          else if (Array.isArray(pd?.items)) totalProducts = pd.items.length;
        }

        let totalCustomers = 0;
        if (customersRes.status === "fulfilled") {
          const cd = customersRes.value.data;
          if (cd && typeof cd.total === "number") totalCustomers = cd.total;
          else if (Array.isArray(cd)) totalCustomers = cd.length;
          else if (Array.isArray(cd?.items)) totalCustomers = cd.items.length;
        }

        let customerBalance = 0;
        if (custBalRes.status === "fulfilled") {
          customerBalance = custBalRes.value.data?.total || 0;
        }

        let todaySalesCount = 0;
        let todayRevenue = 0;
        let totalDueInvoices = 0;
        let salesList = [];

        if (salesRes.status === "fulfilled") {
          const d = salesRes.value.data || [];
          salesList = Array.isArray(d) ? d : [];

          const sorted = [...salesList].sort(
            (a, b) =>
              new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
          );
          setRecentSales(sorted.slice(0, 5));

          const todaySales = salesList.filter(
            (s) => String(s.createdAt || "").slice(0, 10) === todayStr
          );

          todaySalesCount = todaySales.length;
          todayRevenue = todaySales.reduce(
            (a, s) => a + Number(s.totalAmount || 0),
            0
          );

          totalDueInvoices = salesList.filter(
            (s) =>
              Number(s.dueAmount || 0) > 0 ||
              (s.status && s.status !== "paid")
          ).length;
        }

        if (paymentsRes.status === "fulfilled") {
          let payData = paymentsRes.value.data || [];
          if (Array.isArray(payData?.items)) payData = payData.items;
          if (!Array.isArray(payData)) payData = [];
          const sortedPay = [...payData].sort(
            (a, b) =>
              new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
          );
          setRecentPayments(sortedPay.slice(0, 5));
        } else {
          setRecentPayments([]);
        }

        setStats({
          totalProducts,
          totalStockQty,
          lowStockItems,
          stockValueCost,
          stockValueRetail,
          todaySalesCount,
          todayRevenue,
          totalCustomers,
          customerBalance,
          totalDueInvoices,
        });
      } catch (err) {
        console.error("Dashboard load failed:", err?.response || err);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const displayStats = useMemo(() => ({ ...stats }), [stats]);

  const methodBadge = (method) => {
    const m = (method || "").toLowerCase();
    if (m === "cash")
      return "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300";
    if (m === "mobile" || m === "mobile money")
      return "bg-sky-100 text-sky-700 dark:bg-sky-900/30 dark:text-sky-300";
    if (m === "bank")
      return "bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300";
    return "bg-gray-100 text-gray-700 dark:bg-slate-800 dark:text-slate-200";
  };

  return (
    <div className="space-y-5 text-slate-900 dark:text-slate-100 px-3 sm:px-0">
      {/* HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">
            {isAdmin ? "Admin Dashboard" : "Cashier Dashboard"}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {isAdmin
              ? "Quick overview of inventory, sales and payments."
              : "Your daily sales, customers and credit overview."}
          </p>
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-4">
          <div className="text-right">
            <div className="text-sm font-semibold">
              Welcome, {user?.name || "User"}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 capitalize">
              {isAdmin ? "Admin" : "User"}
            </div>
            <div className="text-[11px] text-slate-400 dark:text-slate-500">
              {new Date().toLocaleDateString(undefined, {
                weekday: "short",
                month: "short",
                day: "numeric",
              })}
            </div>
          </div>

          {avatar ? (
            <img
              src={avatar}
              alt="avatar"
              className="w-10 h-10 rounded-full object-cover border dark:border-slate-700"
            />
          ) : (
            <div className="w-10 h-10 rounded-full bg-slate-200 dark:bg-slate-700 flex items-center justify-center border dark:border-slate-600 text-slate-700 dark:text-slate-100 font-semibold">
              {initials}
            </div>
          )}
        </div>
      </div>

      {/* KPI SECTION */}
      <section className="space-y-3">
        {isAdmin ? (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <KpiCard
                icon={faBoxesStacked}
                label="Total Products"
                value={loading ? "…" : displayStats.totalProducts}
                sub="Active in catalog"
              />
              <KpiCard
                icon={faCube}
                label="Total Stock Qty"
                value={loading ? "…" : displayStats.totalStockQty}
                sub="All items in stock"
              />
              <KpiCard
                icon={faCube}
                label="Stock @ Cost"
                value={loading ? "…" : money(displayStats.stockValueCost)}
                sub="Inventory value at cost"
              />
              <KpiCard
                icon={faCube}
                label="Stock @ Retail"
                value={loading ? "…" : money(displayStats.stockValueRetail)}
                sub="Inventory value at selling price"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <KpiCard
                icon={faTriangleExclamation}
                label="Low Stock Items"
                value={loading ? "…" : displayStats.lowStockItems}
                sub="Need restock soon"
                tone="warning"
              />
              <KpiCard
                icon={faCartShopping}
                label="Today Sales"
                value={loading ? "…" : displayStats.todaySalesCount}
                sub="Invoices created today"
              />
              <KpiCard
                icon={faMoneyBillWave}
                label="Today Revenue"
                value={loading ? "…" : money(displayStats.todayRevenue)}
                sub="Total invoice amount"
              />
              <KpiCard
                icon={faUsers}
                label="Total Customers"
                value={loading ? "…" : displayStats.totalCustomers}
                sub="Credit + cash"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <KpiCard
                icon={faFileInvoiceDollar}
                label="Customer Balance"
                value={loading ? "…" : money(displayStats.customerBalance)}
                sub="Outstanding credit"
                tone="warning"
              />
              <KpiCard
                icon={faSackDollar}
                label="Due Invoices"
                value={loading ? "…" : displayStats.totalDueInvoices}
                sub="Open credit sales"
                tone="danger"
              />
            </div>
          </>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <KpiCard
              icon={faCartShopping}
              label="Today Sales"
              value={loading ? "…" : displayStats.todaySalesCount}
              sub="Invoices you made today"
            />
            <KpiCard
              icon={faMoneyBillWave}
              label="Today Revenue"
              value={loading ? "…" : money(displayStats.todayRevenue)}
              sub="Total invoice amount"
            />
            <KpiCard
              icon={faFileInvoiceDollar}
              label="Customer Balance"
              value={loading ? "…" : money(displayStats.customerBalance)}
              sub="Outstanding credit"
              tone="warning"
            />
            <KpiCard
              icon={faSackDollar}
              label="Due Invoices"
              value={loading ? "…" : displayStats.totalDueInvoices}
              sub="Open credit sales"
              tone="danger"
            />
          </div>
        )}
      </section>

      {/* RECENT TABLES */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Recent sales */}
        <div className="bg-white border rounded-lg p-4 dark:bg-slate-900 dark:border-slate-800">
          <div className="flex items-center justify-between mb-2">
            <h2 className="font-semibold text-sm">Recent Sales</h2>
            <Link
              to="/sales"
              className="text-[11px] text-blue-600 hover:underline"
            >
              View all →
            </Link>
          </div>

          {/* Mobile: cards */}
          <div className="space-y-2 sm:hidden">
            {recentSales.length === 0 && !loading && (
              <p className="text-xs text-slate-500">No sales yet.</p>
            )}
            {recentSales.map((s) => (
              <div
                key={s._id || s.invoiceNumber}
                className="border border-slate-200 dark:border-slate-700 rounded-lg p-2 text-xs flex flex-col gap-1"
              >
                <div className="flex justify-between">
                  <span className="font-semibold text-blue-600">
                    {s.invoiceNumber || s.id}
                  </span>
                  <span className="capitalize text-[11px] px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800">
                    {s.status || "paid"}
                  </span>
                </div>
                <div className="flex justify-between text-[11px] text-slate-500 dark:text-slate-400">
                  <span>{s.customerName || "Walk-in"}</span>
                  <span>{money(s.totalAmount || s.total)}</span>
                </div>
              </div>
            ))}
          </div>

          {/* Desktop: table */}
          <div className="hidden sm:block overflow-x-auto -mx-2 sm:mx-0">
            <table className="min-w-full text-xs">
              <thead className="bg-gray-100 text-gray-600 dark:bg-slate-800 dark:text-slate-300">
                <tr>
                  <th className="text-left p-2">Invoice</th>
                  <th className="text-left p-2">Customer</th>
                  <th className="text-left p-2">Total</th>
                  <th className="text-left p-2">Status</th>
                </tr>
              </thead>
              <tbody>
                {recentSales.map((s) => (
                  <tr
                    key={s._id || s.invoiceNumber}
                    className="border-t dark:border-slate-800"
                  >
                    <td className="p-2 whitespace-nowrap text-blue-600">
                      {s.invoiceNumber || s.id}
                    </td>
                    <td className="p-2 whitespace-nowrap">
                      {s.customerName || "Walk-in"}
                    </td>
                    <td className="p-2 whitespace-nowrap">
                      {money(s.totalAmount || s.total)}
                    </td>
                    <td className="p-2 whitespace-nowrap capitalize">
                      <span
                        className={
                          "inline-flex px-2 py-0.5 rounded-full text-[11px] " +
                          (s.status === "paid"
                            ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300"
                            : s.status === "partial"
                            ? "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-300"
                            : "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300")
                        }
                      >
                        {s.status || "paid"}
                      </span>
                    </td>
                  </tr>
                ))}
                {!loading && recentSales.length === 0 && (
                  <tr>
                    <td
                      colSpan={4}
                      className="p-3 text-gray-500 dark:text-slate-400 text-center text-xs"
                    >
                      No sales yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Recent payments */}
        <div className="bg-white border rounded-lg p-4 dark:bg-slate-900 dark:border-slate-800">
          <div className="flex items-center justify-between mb-2">
            <h2 className="font-semibold text-sm">Recent Payments</h2>
            <Link
              to="/payments"
              className="text-[11px] text-blue-600 hover:underline"
            >
              View all →
            </Link>
          </div>

          {/* Mobile: cards */}
          <div className="space-y-2 sm:hidden">
            {recentPayments.length === 0 && !loading && (
              <p className="text-xs text-slate-500">No payments yet.</p>
            )}
            {recentPayments.map((p, idx) => (
              <div
                key={p._id || idx}
                className="border border-slate-200 dark:border-slate-700 rounded-lg p-2 text-xs flex flex-col gap-1"
              >
                <div className="flex justify-between">
                  <span className="font-medium">
                    {p.customerId?.name ||
                      p.customerName ||
                      p.customer ||
                      "-"}
                  </span>
                  <span className="font-semibold">
                    {money(p.amount || 0)}
                  </span>
                </div>
                <div className="flex justify-between text-[11px] text-slate-500 dark:text-slate-400">
                  <span
                    className={
                      "px-2 py-0.5 rounded-full " +
                      methodBadge(p.method || p.paymentMethod)
                    }
                  >
                    {p.method || p.paymentMethod || "-"}
                  </span>
                  <span>
                    {p.createdAt
                      ? new Date(p.createdAt).toLocaleString()
                      : p.date || "-"}
                  </span>
                </div>
              </div>
            ))}
          </div>

          {/* Desktop: table */}
          <div className="hidden sm:block overflow-x-auto -mx-2 sm:mx-0">
            <table className="min-w-full text-xs">
              <thead className="bg-gray-100 text-gray-600 dark:bg-slate-800 dark:text-slate-300">
                <tr>
                  <th className="text-left p-2">Customer</th>
                  <th className="text-left p-2">Amount</th>
                  <th className="text-left p-2">Method</th>
                  <th className="text-left p-2">Date</th>
                </tr>
              </thead>
              <tbody>
                {recentPayments.map((p, idx) => (
                  <tr key={p._id || idx} className="border-t dark:border-slate-800">
                    <td className="p-2 whitespace-nowrap">
                      {p.customerId?.name ||
                        p.customerName ||
                        p.customer ||
                        "-"}
                    </td>
                    <td className="p-2 whitespace-nowrap">
                      {money(p.amount || 0)}
                    </td>
                    <td className="p-2 whitespace-nowrap capitalize">
                      <span
                        className={
                          "inline-flex px-2 py-0.5 rounded-full text-[11px] " +
                          methodBadge(p.method || p.paymentMethod)
                        }
                      >
                        {p.method || p.paymentMethod || "-"}
                      </span>
                    </td>
                    <td className="p-2 whitespace-nowrap">
                      {p.createdAt
                        ? new Date(p.createdAt).toLocaleString()
                        : p.date || "-"}
                    </td>
                  </tr>
                ))}
                {!loading && recentPayments.length === 0 && (
                  <tr>
                    <td
                      colSpan={4}
                      className="p-3 text-gray-500 dark:text-slate-400 text-center text-xs"
                    >
                      No payments yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

/* KPI card */
function KpiCard({ icon, label, value, sub, tone = "default" }) {
  const toneClasses =
    tone === "warning"
      ? "border-amber-200 bg-amber-50 dark:border-amber-700 dark:bg-amber-900/30"
      : tone === "danger"
      ? "border-rose-200 bg-rose-50 dark:border-rose-700 dark:bg-rose-900/30"
      : "border-gray-200 bg-white dark:border-slate-700 dark:bg-slate-800";

  return (
    <div
      className={
        "rounded-lg border p-3 flex items-center justify-between " +
        toneClasses
      }
    >
      <div>
        <div className="text-[11px] text-gray-500 dark:text-slate-400 font-medium uppercase">
          {label}
        </div>
        <div className="text-lg font-semibold mt-0.5">{value}</div>
        {sub && (
          <div className="text-[11px] text-gray-400 dark:text-slate-500 mt-0.5">
            {sub}
          </div>
        )}
      </div>
      <div className="w-9 h-9 rounded-full flex items-center justify-center bg-gray-50 dark:bg-slate-700 text-gray-700 dark:text-slate-100">
        <FontAwesomeIcon icon={icon} className="text-sm" />
      </div>
    </div>
  );
}
