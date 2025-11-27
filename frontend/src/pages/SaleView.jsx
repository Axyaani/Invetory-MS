// src/pages/SaleView.jsx
import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import api from "../api";
import { toast } from "react-hot-toast";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faPrint, faArrowLeft } from "@fortawesome/free-solid-svg-icons";

const money = (n) =>
  new Intl.NumberFormat(undefined, {
    style: "currency",
    currency: "USD",
  }).format(Number(n || 0));

const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

export default function SaleView() {
  const { id } = useParams();
  const nav = useNavigate();
  const [s, setS] = useState(null);
  const [loading, setLoading] = useState(true);

  // Fallback subtotal from items if backend doesn't provide one
  const itemsSubtotal = useMemo(() => {
    const items = Array.isArray(s?.items) ? s.items : [];
    return items.reduce(
      (sum, it) =>
        sum + Number(it.price || 0) * Number(it.quantity ?? it.qty ?? 0),
      0
    );
  }, [s]);

  useEffect(() => {
    (async () => {
      try {
        const res = await api.get(`/sales/${id}`);
        setS(res.data || null);
      } catch (e) {
        console.error("Load sale error:", e?.response || e);
        toast.error(e?.response?.data?.message || "Failed to load sale");
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  if (loading)
    return (
      <div className="text-sm text-gray-500 dark:text-slate-400">Loading…</div>
    );
  if (!s)
    return (
      <div className="text-sm text-gray-500 dark:text-slate-400">
        Not found.
      </div>
    );

  const created = s.createdAt ? new Date(s.createdAt) : null;
  const items = Array.isArray(s.items) ? s.items : [];

  const paid = Number(s.paidAmount || 0);
  const due = Number(s.dueAmount || 0);

  // ==== Prefer backend numbers, compute safe fallbacks ====
  const backendSubtotal = Number(s.subtotalAmount ?? 0);
  const backendDiscount = Number(s.discountAmount ?? 0);
  const backendVatRate = s.vatRate != null ? Number(s.vatRate) : null; // e.g. 0.05
  const backendVatAmount = s.vatAmount != null ? Number(s.vatAmount) : null;
  const backendTotal = Number(s.totalAmount ?? 0);

  const subtotal = backendSubtotal > 0 ? backendSubtotal : itemsSubtotal;
  const discountAmount = backendDiscount > 0 ? backendDiscount : 0;

  // Taxable base (after discount)
  const taxable = round2(Math.max(0, subtotal - discountAmount));

  // VAT: use backend vatAmount if present; else compute from vatRate; else 0
  const vatRate = backendVatRate != null ? backendVatRate : 0.05; // default 5%
  const vatAmount =
    backendVatAmount != null ? backendVatAmount : round2(taxable * vatRate);

  // Total: prefer backend, else taxable + VAT
  const total = backendTotal > 0 ? backendTotal : round2(taxable + vatAmount);

  /* ---------- HELPERS FOR PRINT WINDOWS ---------- */

  const openPrintWindow = (html) => {
    const w = window.open("", "_blank", "width=900,height=800");
    if (!w) {
      toast.error("Allow pop-ups to print");
      return;
    }
    w.document.write(html);
    w.document.close();
    w.focus();
    w.print();
  };

  const buildA4Html = () => {
    const dateStr = created ? created.toLocaleString() : "-";
    const rowsHtml = items
      .map((it, i) => {
        const qty = Number(it.quantity ?? it.qty ?? 0);
        const price = Number(it.price || 0);
        const line = round2(price * qty);
        return `
          <tr>
            <td>${String(i + 1).padStart(2, "0")}</td>
            <td>${(it.name || it.productId?.name || "-")
              .toString()
              .replace(/</g, "&lt;")}</td>
            <td style="text-align:right">${price.toFixed(2)}</td>
            <td style="text-align:right">${qty}</td>
            <td style="text-align:right">${line.toFixed(2)}</td>
          </tr>
        `;
      })
      .join("");

    return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Invoice ${s.invoiceNumber || ""}</title>
  <style>
    @page { size: A4 portrait; margin: 15mm; }
    body {
      font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      font-size: 12px;
      color: #111827;
    }
    .container {
      max-width: 780px;
      margin: 0 auto;
    }
    .header {
      display: flex;
      justify-content: space-between;
      margin-bottom: 16px;
    }
    .title {
      font-size: 20px;
      font-weight: 700;
    }
    .meta {
      font-size: 11px;
      color: #6b7280;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin-top: 8px;
    }
    thead {
      background: #f3f4f6;
    }
    th, td {
      padding: 6px 8px;
      border-bottom: 1px solid #e5e7eb;
      text-align: left;
    }
    tfoot td {
      border-bottom: none;
    }
    .totals-label {
      text-align: right;
      font-weight: 600;
    }
    .totals-value {
      text-align: right;
      font-weight: 600;
      white-space: nowrap;
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <div>
        <div class="title">Sale Invoice</div>
        <div class="meta">Construction Materials ERP</div>
      </div>
      <div style="text-align:right">
        <div class="meta">Invoice #</div>
        <div>${s.invoiceNumber || "-"}</div>
        <div class="meta" style="margin-top:6px;">Date</div>
        <div>${dateStr}</div>
        <div class="meta" style="margin-top:6px;">Customer</div>
        <div>${(s.customerName || "Walk-in customer")
          .toString()
          .replace(/</g, "&lt;")}</div>
      </div>
    </div>

    <table>
      <thead>
        <tr>
          <th style="width:40px;">#</th>
          <th>Product</th>
          <th style="width:90px;text-align:right;">Price</th>
          <th style="width:60px;text-align:right;">Qty</th>
          <th style="width:110px;text-align:right;">Subtotal</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml || `<tr><td colspan="5">No items.</td></tr>`}
      </tbody>
      <tfoot>
        <tr>
          <td colspan="4" class="totals-label">Subtotal</td>
          <td class="totals-value">${subtotal.toFixed(2)}</td>
        </tr>
        <tr>
          <td colspan="4" class="totals-label">Discount</td>
          <td class="totals-value">-${discountAmount.toFixed(2)}</td>
        </tr>
        <tr>
          <td colspan="4" class="totals-label">Taxable</td>
          <td class="totals-value">${taxable.toFixed(2)}</td>
        </tr>
        <tr>
          <td colspan="4" class="totals-label">VAT ${Math.round(
            vatRate * 100
          )}%</td>
          <td class="totals-value">${vatAmount.toFixed(2)}</td>
        </tr>
        <tr>
          <td colspan="4" class="totals-label">Total</td>
          <td class="totals-value">${total.toFixed(2)}</td>
        </tr>
        <tr>
          <td colspan="4" class="totals-label">Paid</td>
          <td class="totals-value">${paid.toFixed(2)}</td>
        </tr>
        <tr>
          <td colspan="4" class="totals-label">Due</td>
          <td class="totals-value">${due.toFixed(2)}</td>
        </tr>
      </tfoot>
    </table>
  </div>
</body>
</html>
    `;
  };

  const buildThermalHtml = () => {
    const dateStr = created ? created.toLocaleString() : "-";
    const rowsHtml = items
      .map((it) => {
        const qty = Number(it.quantity ?? it.qty ?? 0);
        const price = Number(it.price || 0);
        const line = round2(price * qty);
        return `
          <div class="row">
            <span class="w-item">${(it.name || it.productId?.name || "-")
              .toString()
              .replace(/</g, "&lt;")}</span>
            <span class="w-qty">${qty}</span>
            <span class="w-price">${price.toFixed(2)}</span>
            <span class="w-amt">${line.toFixed(2)}</span>
          </div>
        `;
      })
      .join("");

    return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Receipt ${s.invoiceNumber || ""}</title>
  <style>
    @page {
      size: 80mm auto;
      margin: 4mm;
    }

    html, body {
      margin: 0;
      padding: 0;
    }

    body {
      font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      font-size: 11px;
      display: flex;
      justify-content: center;
    }

    .root {
      width: 60mm;
      margin:90px
    }

    .center { text-align: center; }
    .header-line {
      display:flex;
      justify-content:space-between;
      font-size:10px;
    }
    .title { font-weight:700; margin-top:2px; }
    .subtitle { font-size:10px; margin-bottom:2px; }
    .section {
      border-top:1px dashed #000;
      border-bottom:1px dashed #000;
      padding:4px 0;
      margin:4px 0;
    }
    .row {
      display:flex;
      align-items:center;
    }
    .row span { display:inline-block; }
    .head { font-weight:600; border-bottom:1px solid #000; padding-bottom:2px; margin-bottom:2px; }
    .sep { border-top:1px dotted #000; margin:3px 0; }
    .tot { font-weight:700; border-top:1px solid #000; margin-top:2px; padding-top:2px; }
    .footer { text-align:center; margin-top:6px; font-size:10px; }

    .w-item { width:52%; overflow:hidden; white-space:nowrap; text-overflow:ellipsis; }
    .w-qty { width:8%; text-align:right; }
    .w-price { width:20%; text-align:right; }
    .w-amt { width:20%; text-align:right; }
  </style>
</head>
<body>
  <div class="root">
    <div class="header-line">
      <span>${dateStr}</span>
      <span>${s.invoiceNumber || ""}</span>
    </div>
    <div class="center title">Construction Materials ERP</div>
    <div class="center subtitle">Sale Receipt</div>
    <div style="font-size:10px;">Customer: ${(s.customerName || "Walk-in customer")
      .toString()
      .replace(/</g, "&lt;")}</div>

    <div class="section">
      <div class="row head">
        <span class="w-item">Item</span>
        <span class="w-qty">Qty</span>
        <span class="w-price">Price</span>
        <span class="w-amt">Amt</span>
      </div>
      ${rowsHtml || `<div class="row"><span>No items</span></div>`}
      <div class="sep"></div>
      <div class="row">
        <span class="w-item">Subtotal</span>
        <span class="w-amt">${subtotal.toFixed(2)}</span>
      </div>
      <div class="row">
        <span class="w-item">Discount</span>
        <span class="w-amt">-${discountAmount.toFixed(2)}</span>
      </div>
      <div class="row">
        <span class="w-item">Taxable</span>
        <span class="w-amt">${taxable.toFixed(2)}</span>
      </div>
      <div class="row">
        <span class="w-item">VAT ${Math.round(vatRate * 100)}%</span>
        <span class="w-amt">${vatAmount.toFixed(2)}</span>
      </div>
      <div class="row tot">
        <span class="w-item">Total</span>
        <span class="w-amt">${total.toFixed(2)}</span>
      </div>
      <div class="row">
        <span class="w-item">Paid</span>
        <span class="w-amt">${paid.toFixed(2)}</span>
      </div>
      <div class="row">
        <span class="w-item">Due</span>
        <span class="w-amt">${due.toFixed(2)}</span>
      </div>
    </div>

    <div class="footer">Thank you for your purchase!</div>
  </div>
</body>
</html>
    `;
  };

  const handlePrintA4 = () => {
    openPrintWindow(buildA4Html());
  };

  const handlePrintThermal = () => {
    openPrintWindow(buildThermalHtml());
  };

  /* ---------- SCREEN UI ONLY ---------- */

  return (
    <div className="space-y-3 sm:space-y-4 text-slate-900 dark:text-slate-100">
      {/* top header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <button
            onClick={() => nav(-1)}
            className="px-3 py-2 rounded-lg border bg-white hover:bg-gray-50 text-sm flex items-center gap-2
                       border-gray-200
                       dark:bg-slate-900 dark:border-slate-700 dark:hover:bg-slate-800"
          >
            <FontAwesomeIcon icon={faArrowLeft} />
            <span>Back</span>
          </button>
          <div>
            <h1 className="text-base sm:text-lg font-semibold">
              Sale Invoice
            </h1>
            <p className="text-xs text-gray-500 dark:text-slate-400">
              Detailed breakdown of items, discounts, tax and payments.
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto sm:justify-end">
          <button
            onClick={handlePrintA4}
            className="w-full sm:w-auto px-3 py-2 rounded-lg border bg-white hover:bg-gray-50 text-xs sm:text-sm flex items-center justify-center gap-2
                       border-gray-200
                       dark:bg-slate-900 dark:border-slate-700 dark:hover:bg-slate-800"
          >
            <FontAwesomeIcon icon={faPrint} />
            <span>Print PDF / A4</span>
          </button>
          <button
            onClick={handlePrintThermal}
            className="w-full sm:w-auto px-3 py-2 rounded-lg bg-black text-white text-xs sm:text-sm flex items-center justify-center gap-2
                       dark:bg-slate-100 dark:text-slate-900"
          >
            <FontAwesomeIcon icon={faPrint} />
            <span>Print Thermal</span>
          </button>
        </div>
      </div>

      {/* main card (screen view) */}
      <section
        className="bg-white border rounded-lg shadow-sm overflow-hidden
                   border-gray-200
                   dark:bg-slate-900 dark:border-slate-700"
      >
        {/* Invoice meta row */}
        <div
          className="px-4 pt-4 pb-3 border-b grid grid-cols-1 md:grid-cols-3 gap-4
                     border-gray-200 dark:border-slate-800"
        >
          <div>
            <div className="text-xs text-gray-500 dark:text-slate-400">
              Invoice #
            </div>
            <div className="font-semibold text-sm">
              {s.invoiceNumber || "-"}
            </div>
          </div>

          <div>
            <div className="text-xs text-gray-500 dark:text-slate-400">
              Customer
            </div>
            <div className="font-semibold text-sm">
              {s.customerName || "Walk-in customer"}
            </div>
          </div>

          <div className="md:text-right">
            <div className="text-xs text-gray-500 dark:text-slate-400">
              Date
            </div>
            <div className="font-semibold text-sm">
              {created ? created.toLocaleString() : "-"}
            </div>
            <div className="mt-1 inline-flex items-center gap-2 px-2.5 py-1 rounded-full text-xs font-medium bg-rose-50 text-rose-700 capitalize dark:bg-rose-900/30 dark:text-rose-300">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  s.status === "paid" ? "bg-emerald-500" : "bg-rose-500"
                }`}
              />
              {s.status || "unknown"}
            </div>
          </div>
        </div>

        {/* Items + totals table for screen */}
        <div className="overflow-x-auto">
          <table className="w-full text-xs sm:text-sm">
            <thead className="bg-gray-100 text-gray-600 font-semibold dark:bg-slate-800 dark:text-slate-200">
              <tr>
                <th className="text-left p-2 w-12">#</th>
                <th className="text-left p-2">Product</th>
                <th className="text-left p-2 w-32 whitespace-nowrap">
                  Price
                </th>
                <th className="text-left p-2 w-20 whitespace-nowrap">
                  Qty
                </th>
                <th className="text-left p-2 w-36 whitespace-nowrap">
                  Subtotal
                </th>
              </tr>
            </thead>
            <tbody>
              {items.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="p-3 text-gray-500 dark:text-slate-400"
                  >
                    No items.
                  </td>
                </tr>
              ) : (
                items.map((it, i) => {
                  const qty = Number(it.quantity ?? it.qty ?? 0);
                  const price = Number(it.price || 0);
                  return (
                    <tr
                      key={it.productId?._id || it.productId || i}
                      className="border-t border-gray-200 dark:border-slate-800"
                    >
                      <td className="p-2">
                        {String(i + 1).padStart(2, "0")}
                      </td>
                      <td className="p-2">
                        {it.name || it.productId?.name || "-"}
                      </td>
                      <td className="p-2 whitespace-nowrap">
                        {money(price)}
                      </td>
                      <td className="p-2 whitespace-nowrap">{qty}</td>
                      <td className="p-2 whitespace-nowrap">
                        {money(price * qty)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>

            <tfoot>
              <tr className="border-t border-gray-200 dark:border-slate-800">
                <td colSpan={4} className="p-2 text-right font-semibold">
                  Subtotal
                </td>
                <td className="p-2 font-semibold whitespace-nowrap">
                  {money(subtotal)}
                </td>
              </tr>

              <tr className="border-t border-gray-200 dark:border-slate-800">
                <td colSpan={4} className="p-2 text-right font-semibold">
                  Discount
                </td>
                <td className="p-2 font-semibold whitespace-nowrap">
                  - {money(discountAmount)}
                </td>
              </tr>

              <tr className="border-t border-gray-200 dark:border-slate-800">
                <td colSpan={4} className="p-2 text-right font-semibold">
                  Taxable
                </td>
                <td className="p-2 font-semibold whitespace-nowrap">
                  {money(taxable)}
                </td>
              </tr>

              <tr className="border-t border-gray-200 dark:border-slate-800">
                <td colSpan={4} className="p-2 text-right font-semibold">
                  VAT ({(vatRate * 100).toFixed(0)}%)
                </td>
                <td className="p-2 font-semibold whitespace-nowrap">
                  {money(vatAmount)}
                </td>
              </tr>

              <tr className="border-t border-gray-200 dark:border-slate-800">
                <td colSpan={4} className="p-2 text-right font-semibold">
                  Total
                </td>
                <td className="p-2 font-semibold whitespace-nowrap">
                  {money(total)}
                </td>
              </tr>

              <tr className="border-t border-gray-200 dark:border-slate-800">
                <td colSpan={4} className="p-2 text-right font-semibold">
                  Paid
                </td>
                <td className="p-2 font-semibold whitespace-nowrap">
                  {money(paid)}
                </td>
              </tr>

              <tr className="border-t border-gray-200 dark:border-slate-800">
                <td colSpan={4} className="p-2 text-right font-semibold">
                  Due
                </td>
                <td className="p-2 font-semibold whitespace-nowrap">
                  {money(due)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>
    </div>
  );
}
