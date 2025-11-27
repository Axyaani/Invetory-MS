// src/pages/PurchaseView.jsx
import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import api from "../api";
import { toast } from "react-hot-toast";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faPrint,
  faPenToSquare,
  faArrowLeft,
} from "@fortawesome/free-solid-svg-icons";

const money = (n) =>
  new Intl.NumberFormat(undefined, {
    style: "currency",
    currency: "USD",
  }).format(Number(n || 0));

const invNo = (n) => `PUR-${String(n).padStart(9, "0")}`;

export default function PurchaseView() {
  const { id } = useParams();
  const nav = useNavigate();
  const [p, setP] = useState(null);
  const [loading, setLoading] = useState(true);
  const [serial, setSerial] = useState(null);
  const [supplierName, setSupplierName] = useState("-");

  const items = Array.isArray(p?.items) ? p.items : [];
  const total = useMemo(
    () =>
      items.reduce(
        (s, it) =>
          s +
          Number(it.cost ?? it.costPrice ?? 0) *
            Number(it.quantity ?? it.qty ?? 0),
        0
      ),
    [items]
  );

  useEffect(() => {
    (async () => {
      try {
        // 1) fetch this purchase
        const oneRes = await api.get(`/purchase/${id}`);
        const purchase = oneRes.data || null;
        setP(purchase);

        // set supplier name (from any field that might exist)
        const nameFromPayload =
          purchase?.supplier?.name ||
          purchase?.supplierName ||
          purchase?.supplierId?.name;

        if (nameFromPayload) {
          setSupplierName(nameFromPayload);
        } else {
          // fallback: try to fetch supplier document
          const supplierId = purchase?.supplierId || purchase?.supplier;
          if (supplierId) {
            try {
              // assumes /suppliers/:id exists
              const sRes = await api.get(`/suppliers/${supplierId}`);
              const sName = sRes.data?.name || "-";
              setSupplierName(sName);
            } catch {
              // final fallback: list + find
              try {
                const list = await api.get("/suppliers");
                const arr = Array.isArray(list.data?.items)
                  ? list.data.items
                  : list.data || [];
                const match = arr.find(
                  (x) => (x._id || x.id) === String(supplierId)
                );
                setSupplierName(match?.name || "-");
              } catch {
                setSupplierName("-");
              }
            }
          } else {
            setSupplierName("-");
          }
        }

        // 2) fetch list to compute sequential index (optional)
        try {
          const listRes = await api.get("/purchase");
          const list = Array.isArray(listRes.data?.items)
            ? listRes.data.items
            : listRes.data || [];
          const idx = list.findIndex((x) => (x._id || x.id) === id);
          if (idx >= 0) setSerial(idx + 1);
        } catch {
          /* ignore */
        }
      } catch (e) {
        console.error(e?.response || e);
        toast.error(
          e?.response?.data?.message || "Failed to load purchase"
        );
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  const printDoc = () => window.print();

  if (loading)
    return (
      <div className="text-sm text-gray-500 dark:text-slate-400">
        Loading…
      </div>
    );
  if (!p)
    return (
      <div className="text-sm text-gray-500 dark:text-slate-400">
        Not found.
      </div>
    );

  const created = p.createdAt ? new Date(p.createdAt) : null;
  const invoiceDisplay =
    serial != null ? invNo(serial) : p.invoiceNumber || "-";

  return (
    <div className="space-y-4 print:p-0 print-page">
      {/* header (hidden when printing) */}
      <div className="flex items-center justify-between print:hidden">
        <div className="flex items-center gap-2">
          <button
            onClick={() => nav(-1)}
            className="px-2 py-1 border rounded hover:bg-gray-50
                       border-gray-200
                       dark:border-slate-700 dark:hover:bg-slate-800"
          >
            <FontAwesomeIcon icon={faArrowLeft} />
          </button>
          <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
            Purchase Details
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <Link
            to={`/purchases/${p._id}/edit`}
            className="px-3 py-2 border rounded bg-white hover:bg-gray-50 text-sm flex items-center gap-2
                       border-gray-200 text-slate-700
                       dark:bg-slate-900 dark:text-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
          >
            <FontAwesomeIcon icon={faPenToSquare} />
            Edit
          </Link>
          <button
            onClick={printDoc}
            className="px-3 py-2 rounded bg-black text-white text-sm flex items-center gap-2
                       dark:bg-slate-100 dark:text-slate-900"
          >
            <FontAwesomeIcon icon={faPrint} />
            Print
          </button>
        </div>
      </div>

      {/* invoice card */}
      <div
        className="bg-white border rounded-lg p-4
                   border-gray-200
                   dark:bg-slate-900 dark:border-slate-700"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <div className="text-sm text-gray-500 dark:text-slate-400">
              Invoice #
            </div>
            <div className="font-medium text-slate-900 dark:text-slate-100">
              {invoiceDisplay}
            </div>
          </div>
          <div>
            <div className="text-sm text-gray-500 dark:text-slate-400">
              Date
            </div>
            <div className="font-medium text-slate-900 dark:text-slate-100">
              {created ? created.toLocaleDateString() : "-"}
            </div>
          </div>
          <div>
            <div className="text-sm text-gray-500 dark:text-slate-400">
              Supplier
            </div>
            <div className="font-medium text-slate-900 dark:text-slate-100">
              {supplierName}
            </div>
          </div>
          <div>
            <div className="text-sm text-gray-500 dark:text-slate-400">
              Note
            </div>
            <div className="font-medium text-slate-900 dark:text-slate-100">
              {p.note || "-"}
            </div>
          </div>
        </div>
      </div>

      {/* items */}
      <div
        className="overflow-x-auto bg-white border rounded-lg
                   border-gray-200
                   dark:bg-slate-900 dark:border-slate-700"
      >
        <table className="w-full text-sm">
          <thead className="bg-gray-100 text-gray-600 font-semibold dark:bg-slate-800 dark:text-slate-300">
            <tr>
              <th className="text-left p-2">#</th>
              <th className="text-left p-2">Product</th>
              <th className="text-left p-2">Cost</th>
              <th className="text-left p-2">Qty</th>
              <th className="text-left p-2">Subtotal</th>
            </tr>
          </thead>
          <tbody className="text-slate-800 dark:text-slate-100">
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
                const name = it.name || it.productId?.name || "-";
                const cost = Number(it.cost ?? it.costPrice ?? 0);
                const qty = Number(it.quantity ?? it.qty ?? 0);
                return (
                  <tr
                    key={it.productId?._id || it.productId || i}
                    className="border-t border-gray-100 dark:border-slate-800"
                  >
                    <td className="p-2">
                      {String(i + 1).padStart(2, "0")}
                    </td>
                    <td className="p-2">{name}</td>
                    <td className="p-2">{money(cost)}</td>
                    <td className="p-2">{qty}</td>
                    <td className="p-2">{money(cost * qty)}</td>
                  </tr>
                );
              })
            )}
          </tbody>
          <tfoot>
            <tr className="border-t border-gray-100 dark:border-slate-800">
              <td
                colSpan={4}
                className="p-2 text-right font-semibold text-slate-900 dark:text-slate-100"
              >
                Total
              </td>
              <td className="p-2 font-semibold text-slate-900 dark:text-slate-100">
                {money(total)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>

      {/* print styles */}
      <style>
        {`
          @media print {
            aside, main > header { display: none !important; }
            main { padding: 0 !important; background: white !important; }
            main > .p-4 { padding: 0 !important; }
            .print-page { margin: 0 !important; box-shadow: none !important; border: none !important; }
            body { margin: 0 !important; background: white !important; }
          }
        `}
      </style>
    </div>
  );
}
