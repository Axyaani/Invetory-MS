// src/pages/PurchaseEdit.jsx
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import api from "../api";
import { toast } from "react-hot-toast";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faTrash,
  faMagnifyingGlass,
  faFloppyDisk,
  faRotateLeft,
} from "@fortawesome/free-solid-svg-icons";

export default function PurchaseEdit() {
  const { id } = useParams();
  const nav = useNavigate();

  // suppliers
  const [suppliers, setSuppliers] = useState([]);
  const [supplierId, setSupplierId] = useState("");

  // base fields
  const [invoiceNumber, setInvoice] = useState("");
  const [note, setNote] = useState("");

  // cart items: [{productId, name, cost, qty}]
  const [items, setItems] = useState([]);

  // product search
  const [search, setSearch] = useState("");
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState([]);
  const tRef = useRef();

  // ui
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  /* ---------- helpers ---------- */
  const subTotal = (it) => Number(it.cost || 0) * Number(it.qty || 0);
  const total = useMemo(
    () => items.reduce((s, it) => s + subTotal(it), 0),
    [items]
  );
  const money = (n) =>
    new Intl.NumberFormat(undefined, {
      style: "currency",
      currency: "USD",
    }).format(Number(n || 0));

  const normalizeItems = (raw = []) =>
    raw.map((r) => ({
      productId: r.productId?._id || r.productId, // ObjectId or object
      name: r.name || r.productId?.name || "", // snapshot/name fallback
      cost: Number(r.cost ?? r.costPrice ?? 0),
      qty: Number(r.quantity ?? r.qty ?? 1),
    }));

  /* ---------- load suppliers + purchase ---------- */
  useEffect(() => {
    (async () => {
      try {
        const [supRes, purRes] = await Promise.all([
          api.get("/suppliers?limit=1000"),
          api.get(`/purchase/${id}`),
        ]);

        const list = Array.isArray(supRes.data?.items)
          ? supRes.data.items
          : Array.isArray(supRes.data)
          ? supRes.data
          : [];
        setSuppliers(list);

        const p = purRes.data || {};
        setSupplierId(p.supplier?._id || p.supplierId || "");
        setInvoice(p.invoiceNumber || "");
        setNote(p.note || "");
        setItems(normalizeItems(p.items));
      } catch (e) {
        console.error(e);
        toast.error(
          e?.response?.data?.message || "Failed to load purchase"
        );
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  /* ---------- product search ---------- */
  useEffect(() => {
    clearTimeout(tRef.current);
    if (!search.trim()) {
      setResults([]);
      return;
    }
    tRef.current = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await api.get(
          `/products?search=${encodeURIComponent(
            search.trim()
          )}&limit=10`
        );
        const list = Array.isArray(res.data?.items)
          ? res.data.items
          : Array.isArray(res.data)
          ? res.data
          : [];
        setResults(list);
      } catch {
        setResults([]);
      } finally {
        setSearching(false);
      }
    }, 300);
    return () => clearTimeout(tRef.current);
  }, [search]);

  /* ---------- cart ops ---------- */
  const addProduct = (p) => {
    setItems((prev) => {
      const exist = prev.find((x) => x.productId === p._id);
      if (exist)
        return prev.map((x) =>
          x.productId === p._id ? { ...x, qty: x.qty + 1 } : x
        );
      return [
        ...prev,
        {
          productId: p._id,
          name: p.name,
          cost: Number(p.costPrice || 0),
          qty: 1,
        },
      ];
    });
    setSearch("");
    setResults([]);
  };

  const updateItem = (id, field, val) => {
    setItems((prev) =>
      prev.map((x) => (x.productId === id ? { ...x, [field]: val } : x))
    );
  };

  const removeItem = (id) =>
    setItems((prev) => prev.filter((x) => x.productId !== id));

  const resetForm = () => {
    setLoading(true);
    api
      .get(`/purchase/${id}`)
      .then((res) => {
        const p = res.data || {};
        setSupplierId(p.supplier?._id || p.supplierId || "");
        setInvoice(p.invoiceNumber || "");
        setNote(p.note || "");
        setItems(normalizeItems(p.items));
      })
      .catch((e) =>
        toast.error(e?.response?.data?.message || "Reset failed")
      )
      .finally(() => setLoading(false));
  };

  /* ---------- submit ---------- */
  const submit = async (e) => {
    e.preventDefault();
    if (!supplierId) return toast.error("Select supplier");
    if (items.length === 0)
      return toast.error("Add at least one product");

    const payload = {
      supplierId,
      invoiceNumber: invoiceNumber || undefined,
      note: note || undefined,
      items: items.map((x) => ({
        productId: x.productId,
        cost: Number(x.cost || 0),
        quantity: Number(x.qty || 0),
      })),
      totalAmount: Number(total.toFixed(2)),
    };

    try {
      setSaving(true);
      await api.put(`/purchase/${id}`, payload);
      toast.success("Purchase updated");
      nav("/purchases");
    } catch (e) {
      console.error(e);
      toast.error(e?.response?.data?.message || "Update failed");
    } finally {
      setSaving(false);
    }
  };

  if (loading)
    return (
      <div className="text-sm text-gray-500 dark:text-slate-400">
        Loading…
      </div>
    );

  return (
    <div className="max-w-5xl mx-auto px-2 sm:px-0">
      <form onSubmit={submit} className="space-y-4">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
            Edit Purchase
          </h1>
          <div className="flex items-center gap-2 flex-wrap justify-end w-full sm:w-auto">
            <button
              type="button"
              onClick={resetForm}
              className="px-3 py-2 border rounded bg-white hover:bg-gray-50 text-sm flex items-center gap-2
                         border-gray-200 text-slate-700
                         dark:bg-slate-900 dark:text-slate-100 dark:border-slate-700 dark:hover:bg-slate-800 w-full sm:w-auto"
              title="Reload original"
            >
              <FontAwesomeIcon icon={faRotateLeft} />
              Reset
            </button>
            <button
              disabled={saving}
              className="px-3 py-2 rounded bg-black text-white text-sm flex items-center gap-2 disabled:opacity-50
                         dark:bg-slate-100 dark:text-slate-900 w-full sm:w-auto justify-center"
            >
              <FontAwesomeIcon icon={faFloppyDisk} />
              {saving ? "Saving…" : "Save Changes"}
            </button>
          </div>
        </div>

        {/* Supplier + invoice + note */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <Field label="Supplier">
            <select
              value={supplierId}
              onChange={(e) => setSupplierId(e.target.value)}
              className="mt-1 w-full border rounded px-3 py-2 bg-white border-gray-200 text-slate-900
                         dark:bg-slate-900 dark:border-slate-700 dark:text-slate-100"
            >
              <option value="">Select supplier…</option>
              {suppliers.map((s) => (
                <option key={s._id} value={s._id}>
                  {s.name}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Invoice # (optional)">
            <input
              value={invoiceNumber}
              onChange={(e) => setInvoice(e.target.value)}
              className="mt-1 w-full border rounded px-3 py-2 bg-white border-gray-200 text-slate-900
                         placeholder-slate-400
                         dark:bg-slate-900 dark:border-slate-700 dark:text-slate-100 dark:placeholder-slate-500"
              placeholder="INV-0007"
            />
          </Field>

          <Field label="Note (optional)">
            <input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="mt-1 w-full border rounded px-3 py-2 bg-white border-gray-200 text-slate-900
                         placeholder-slate-400
                         dark:bg-slate-900 dark:border-slate-700 dark:text-slate-100 dark:placeholder-slate-500"
              placeholder="Remark…"
            />
          </Field>
        </div>

        {/* Product finder */}
        <div className="space-y-2">
          <div className="flex gap-2 flex-wrap items-center">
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
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search product by name…"
                className="w-full outline-none bg-transparent text-slate-900 placeholder-slate-400
                           dark:text-slate-100 dark:placeholder-slate-500"
              />
            </div>
            <span className="text-sm text-gray-500 dark:text-slate-400">
              {searching ? "Searching…" : ""}
            </span>
          </div>

          {results.length > 0 && (
            <div
              className="border rounded-lg bg-white overflow-hidden
                         border-gray-200
                         dark:bg-slate-900 dark:border-slate-700"
            >
              {results.map((p) => (
                <button
                  key={p._id}
                  type="button"
                  onClick={() => addProduct(p)}
                  className="w-full text-left px-3 py-2 hover:bg-gray-50 flex items-center justify-between
                             text-slate-900
                             dark:text-slate-100 dark:hover:bg-slate-800"
                >
                  <span>{p.name}</span>
                  <span className="text-xs text-gray-500 dark:text-slate-400">
                    Cost: ${Number(p.costPrice || 0).toFixed(2)}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Items section */}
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
                  <th className="text-left p-2">Product</th>
                  <th className="text-left p-2">Cost</th>
                  <th className="text-left p-2">Qty</th>
                  <th className="text-left p-2">Subtotal</th>
                  <th className="text-left p-2">Action</th>
                </tr>
              </thead>
              <tbody className="text-slate-800 dark:text-slate-100">
                {items.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="p-3 text-gray-500 dark:text-slate-400"
                    >
                      No items. Search and add above.
                    </td>
                  </tr>
                ) : (
                  items.map((it) => (
                    <tr
                      key={it.productId}
                      className="border-t border-gray-100 dark:border-slate-800"
                    >
                      <td className="p-2">
                        {it.name || it.productId}
                      </td>
                      <td className="p-2">
                        <input
                          type="number"
                          step="0.01"
                          value={it.cost}
                          onChange={(e) =>
                            updateItem(
                              it.productId,
                              "cost",
                              Number(e.target.value)
                            )
                          }
                          className="w-24 border rounded px-2 py-1 bg-white border-gray-200 text-slate-900
                                     dark:bg-slate-900 dark:border-slate-700 dark:text-slate-100"
                        />
                      </td>
                      <td className="p-2">
                        <input
                          type="number"
                          value={it.qty}
                          onChange={(e) =>
                            updateItem(
                              it.productId,
                              "qty",
                              Math.max(1, Number(e.target.value))
                            )
                          }
                          className="w-20 border rounded px-2 py-1 bg-white border-gray-200 text-slate-900
                                     dark:bg-slate-900 dark:border-slate-700 dark:text-slate-100"
                        />
                      </td>
                      <td className="p-2">
                        {money(
                          Number(it.cost || 0) * Number(it.qty || 0)
                        )}
                      </td>
                      <td className="p-2">
                        <button
                          type="button"
                          onClick={() => removeItem(it.productId)}
                          className="px-2 py-1 border rounded hover:bg-red-50 text-red-700
                                     border-gray-200
                                     dark:border-slate-700 dark:text-red-400 dark:hover:bg-slate-800"
                          title="Remove"
                        >
                          <FontAwesomeIcon icon={faTrash} />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Mobile cards */}
          <div className="md:hidden">
            {items.length === 0 ? (
              <div className="p-3 text-sm text-gray-500 dark:text-slate-400">
                No items. Search and add above.
              </div>
            ) : (
              <div className="divide-y divide-gray-100 dark:divide-slate-800">
                {items.map((it) => (
                  <div key={it.productId} className="p-3 space-y-2">
                    <div className="flex justify-between items-start gap-2">
                      <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                        {it.name || it.productId}
                      </div>
                      <button
                        type="button"
                        onClick={() => removeItem(it.productId)}
                        className="h-8 w-8 rounded-md border border-red-200 dark:border-red-500/60 flex items-center justify-center text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/30"
                        title="Remove"
                      >
                        <FontAwesomeIcon icon={faTrash} />
                      </button>
                    </div>

                    {/* Cost */}
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-xs text-gray-500 dark:text-slate-400">
                        Cost
                      </span>
                      <input
                        type="number"
                        step="0.01"
                        value={it.cost}
                        onChange={(e) =>
                          updateItem(
                            it.productId,
                            "cost",
                            Number(e.target.value)
                          )
                        }
                        className="w-28 border rounded px-2 py-1 bg-white border-gray-200 text-right text-sm text-slate-900
                                   dark:bg-slate-900 dark:border-slate-700 dark:text-slate-100"
                      />
                    </div>

                    {/* Qty */}
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-xs text-gray-500 dark:text-slate-400">
                        Quantity
                      </span>
                      <input
                        type="number"
                        value={it.qty}
                        onChange={(e) =>
                          updateItem(
                            it.productId,
                            "qty",
                            Math.max(1, Number(e.target.value))
                          )
                        }
                        className="w-20 border rounded px-2 py-1 bg-white border-gray-200 text-center text-sm text-slate-900
                                   dark:bg-slate-900 dark:border-slate-700 dark:text-slate-100"
                      />
                    </div>

                    {/* Subtotal */}
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-gray-500 dark:text-slate-400">
                        Subtotal
                      </span>
                      <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {money(
                          Number(it.cost || 0) * Number(it.qty || 0)
                        )}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Total + save */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            Total:{" "}
            <span className="font-bold">{money(total)}</span>
          </div>
          <button
            disabled={saving}
            className="px-4 py-2 rounded bg-black text-white disabled:opacity-50 flex items-center gap-2 justify-center
                       dark:bg-slate-100 dark:text-slate-900 w-full sm:w-auto"
          >
            <FontAwesomeIcon icon={faFloppyDisk} />
            {saving ? "Saving…" : "Save Changes"}
          </button>
        </div>
      </form>
    </div>
  );
}

function Field({ label, children }) {
  return (
    <label className="block">
      <span className="text-sm text-gray-600 dark:text-slate-300">
        {label}
      </span>
      {children}
    </label>
  );
}
