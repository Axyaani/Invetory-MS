// src/pages/PurchaseNew.jsx
import { useEffect, useMemo, useRef, useState } from "react";
import api from "../api";
import { toast } from "react-hot-toast";
import { useNavigate } from "react-router-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faTrash,
  faCartShopping,
  faPlus,
  faMinus,
  faSearch,
  faBroom,
} from "@fortawesome/free-solid-svg-icons";

const money = (n) =>
  new Intl.NumberFormat(undefined, {
    style: "currency",
    currency: "USD",
  }).format(Number(n || 0));

const round2 = (n) =>
  Math.round((Number(n || 0) + Number.EPSILON) * 100) / 100;

export default function PurchaseNew() {
  const nav = useNavigate();

  // data
  const [suppliers, setSuppliers] = useState([]);
  const [products, setProducts] = useState([]);

  // form
  const [supplierId, setSupplierId] = useState("");
  const [note, setNote] = useState("");

  // cart lines
  const [items, setItems] = useState([]); // [{productId, name, cost, qty}]

  // quick add
  const [query, setQuery] = useState("");
  const [showList, setShowList] = useState(false);
  const [active, setActive] = useState(0);
  const inputRef = useRef(null);

  // totals
  const total = useMemo(
    () =>
      round2(
        items.reduce(
          (s, it) => s + Number(it.cost || 0) * Number(it.qty || 0),
          0
        )
      ),
    [items]
  );

  // load suppliers + products
  useEffect(() => {
    (async () => {
      try {
        const [sRes, pRes] = await Promise.all([
          api.get("/suppliers"),
          api.get("/products?limit=500"),
        ]);

        const ss = Array.isArray(sRes.data?.items)
          ? sRes.data.items
          : sRes.data || [];
        const pp = Array.isArray(pRes.data?.items)
          ? pRes.data.items
          : pRes.data || [];

        setSuppliers(ss);
        setProducts(pp);
      } catch (err) {
        console.error("Load error:", err?.response || err);
        toast.error("Failed to load suppliers/products");
      }
    })();
  }, []);

  // filter suggestions
  const suggestions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return products
      .filter((p) => String(p.name || "").toLowerCase().includes(q))
      .slice(0, 8);
  }, [products, query]);

  /* ================= Cart helpers ================= */

  const addProduct = (p) => {
    if (!p) return;
    setItems((prev) => {
      const ix = prev.findIndex((r) => r.productId === p._id);
      if (ix >= 0) {
        const copy = [...prev];
        copy[ix] = {
          ...copy[ix],
          qty: Number(copy[ix].qty || 0) + 1,
        };
        return copy;
      }
      return [
        ...prev,
        {
          productId: p._id,
          name: p.name,
          cost: Number(p.costPrice ?? 0),
          qty: 1,
        },
      ];
    });
  };

  const removeItem = (idx) =>
    setItems((prev) => prev.filter((_, i) => i !== idx));

  const clearCart = () => setItems([]);

  const setCost = (idx, v) =>
    setItems((prev) => {
      const c = [...prev];
      c[idx] = {
        ...c[idx],
        cost: Math.max(0, Number(v) || 0),
      };
      return c;
    });

  const setQty = (idx, v) =>
    setItems((prev) => {
      const c = [...prev];
      c[idx] = {
        ...c[idx],
        qty: Math.max(1, Number(v) || 1),
      };
      return c;
    });

  const dec = (idx) =>
    setItems((prev) => {
      const c = [...prev];
      c[idx] = {
        ...c[idx],
        qty: Math.max(1, Number(c[idx].qty || 0) - 1),
      };
      return c;
    });

  const inc = (idx) =>
    setItems((prev) => {
      const c = [...prev];
      c[idx] = {
        ...c[idx],
        qty: Number(c[idx].qty || 0) + 1,
      };
      return c;
    });

  /* ================= Quick add ================= */

  const commitFirst = () => {
    if (suggestions.length === 0) return;
    addProduct(suggestions[Math.min(active, suggestions.length - 1)]);
    setQuery("");
    setShowList(false);
    setActive(0);
    inputRef.current?.focus();
  };

  const onQuickKey = (e) => {
    if (!showList && (e.key === "ArrowDown" || e.key === "Enter")) {
      setShowList(true);
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) =>
        Math.min(a + 1, Math.max(0, suggestions.length - 1))
      );
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(0, a - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      commitFirst();
    } else if (e.key === "Escape") {
      setShowList(false);
    }
  };

  /* ================= Submit ================= */

  const submit = async (e) => {
    e.preventDefault();
    if (!supplierId) return toast.error("Please select a supplier");
    if (items.length === 0) return toast.error("Add at least one product");

    const payload = {
      supplierId,
      note: note?.trim() || undefined,
      items: items.map((it) => ({
        productId: it.productId,
        cost: Number(it.cost || 0),
        quantity: Number(it.qty || 0),
      })),
      totalAmount: total,
    };

    try {
      await api.post("/purchase", payload);
      toast.success("Purchase saved");
      nav("/purchases");
    } catch (err) {
      console.error(err);
      toast.error(err?.response?.data?.message || "Save failed");
    }
  };

  /* ================= UI ================= */

  return (
    <div className="max-w-5xl mx-auto px-2 sm:px-0">
      <form className="space-y-5" onSubmit={submit}>
        {/* Page header */}
        <div className="mb-1">
          <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">
            New Purchase
          </h1>
          <p className="mt-1 text-sm text-gray-500 dark:text-slate-400">
            Record a purchase invoice by selecting a supplier and adding items with cost & quantity.
          </p>
        </div>

        {/* Header card: supplier + note + quick add */}
        <div className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-700 rounded-xl p-4 grid grid-cols-1 md:grid-cols-2 gap-4">
          <Field label="Supplier">
            <select
              className="mt-1 w-full rounded-md border border-gray-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              value={supplierId}
              onChange={(e) => setSupplierId(e.target.value)}
            >
              <option value="">Select supplier…</option>
              {suppliers.map((s) => (
                <option key={s._id} value={s._id}>
                  {s.name}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Note (optional)">
            <input
              className="mt-1 w-full rounded-md border border-gray-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-gray-400 dark:placeholder:text-slate-500"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Invoice ref, remarks…"
            />
          </Field>

          {/* Quick Add (full width) */}
          <div className="md:col-span-2">
            <span className="text-xs text-gray-600 dark:text-slate-400">
              Quick add product
            </span>
            <div className="relative">
              <div className="mt-1 flex items-center gap-2 rounded-md border border-gray-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2">
                <FontAwesomeIcon
                  icon={faSearch}
                  className="text-gray-400"
                />
                <input
                  ref={inputRef}
                  className="w-full outline-none bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder:text-gray-400 dark:placeholder:text-slate-500"
                  placeholder="Type product name, press Enter to add"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setShowList(true);
                    setActive(0);
                  }}
                  onFocus={() => setShowList(true)}
                  onKeyDown={onQuickKey}
                />
                <button
                  type="button"
                  onClick={commitFirst}
                  disabled={suggestions.length === 0}
                  className="px-3 py-1 rounded-md border border-gray-300 dark:border-slate-600 text-xs sm:text-sm bg-white dark:bg-slate-900 hover:bg-gray-50 dark:hover:bg-slate-800 disabled:opacity-50"
                >
                  Add
                </button>
              </div>

              {showList && suggestions.length > 0 && (
                <div className="absolute z-10 mt-1 w-full max-h-60 overflow-auto rounded-lg border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-sm">
                  {suggestions.map((p, i) => (
                    <button
                      key={p._id}
                      type="button"
                      onMouseDown={() => {
                        addProduct(p);
                        setQuery("");
                        setShowList(false);
                        setActive(0);
                      }}
                      className={`w-full px-3 py-2 text-left text-sm hover:bg-gray-50 dark:hover:bg-slate-800 ${
                        i === active ? "bg-gray-50 dark:bg-slate-800" : ""
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="truncate text-slate-900 dark:text-slate-100">
                          {p.name}
                        </div>
                        <div className="whitespace-nowrap text-xs text-gray-500 dark:text-slate-400">
                          Cost {money(p.costPrice ?? 0)} • Stock {p.quantity ?? "-"}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Lines table / mobile list */}
        <div className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-700 rounded-xl overflow-hidden">
          {/* Desktop table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-100 dark:bg-slate-800 text-gray-700 dark:text-slate-200">
                <tr>
                  <th className="p-3 text-left">Product</th>
                  <th className="p-3 text-left w-[140px]">Cost</th>
                  <th className="p-3 text-left w-[160px]">Quantity</th>
                  <th className="p-3 text-left w-[140px]">Subtotal</th>
                  <th className="p-3 text-left w-[80px]">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-slate-800">
                {items.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="p-4 text-gray-500 dark:text-slate-400"
                    >
                      No items yet. Use the “Quick add product” bar above.
                    </td>
                  </tr>
                ) : (
                  items.map((it, idx) => {
                    const lineTotal = round2(
                      (Number(it.cost) || 0) * (Number(it.qty) || 0)
                    );
                    return (
                      <tr key={it.productId} className="align-middle">
                        <td className="p-3">
                          <div className="font-medium text-slate-900 dark:text-slate-100 truncate">
                            {it.name}
                          </div>
                        </td>

                        <td className="p-3">
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            inputMode="decimal"
                            className="w-32 rounded-md border border-gray-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-2 py-1 text-right text-sm text-slate-900 dark:text-slate-100"
                            value={it.cost}
                            onChange={(e) => setCost(idx, e.target.value)}
                            onWheel={(e) => e.currentTarget.blur()}
                          />
                        </td>

                        <td className="p-3">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              className="h-9 w-9 rounded-md border border-gray-300 dark:border-slate-600 flex items-center justify-center bg-white dark:bg-slate-900 hover:bg-gray-50 dark:hover:bg-slate-800"
                              onClick={() => dec(idx)}
                              title="Decrease"
                            >
                              <FontAwesomeIcon icon={faMinus} />
                            </button>
                            <input
                              type="number"
                              min="1"
                              className="w-16 rounded-md border border-gray-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-2 py-1 text-center text-sm text-slate-900 dark:text-slate-100"
                              value={it.qty}
                              onChange={(e) => setQty(idx, e.target.value)}
                            />
                            <button
                              type="button"
                              className="h-9 w-9 rounded-md border border-gray-300 dark:border-slate-600 flex items-center justify-center bg-white dark:bg-slate-900 hover:bg-gray-50 dark:hover:bg-slate-800"
                              onClick={() => inc(idx)}
                              title="Increase"
                            >
                              <FontAwesomeIcon icon={faPlus} />
                            </button>
                          </div>
                        </td>

                        <td className="p-3 font-semibold text-slate-900 dark:text-slate-100">
                          {money(lineTotal)}
                        </td>

                        <td className="p-3">
                          <button
                            type="button"
                            onClick={() => removeItem(idx)}
                            className="h-9 w-9 rounded-md border border-red-200 dark:border-red-500/60 flex items-center justify-center text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/30"
                            title="Remove"
                          >
                            <FontAwesomeIcon icon={faTrash} />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Mobile cards */}
          <div className="md:hidden">
            {items.length === 0 ? (
              <div className="p-4 text-sm text-gray-500 dark:text-slate-400">
                No items yet. Use the “Quick add product” bar above.
              </div>
            ) : (
              <div className="divide-y divide-gray-100 dark:divide-slate-800">
                {items.map((it, idx) => {
                  const lineTotal = round2(
                    (Number(it.cost) || 0) * (Number(it.qty) || 0)
                  );
                  return (
                    <div key={it.productId} className="p-3 space-y-2">
                      <div className="flex justify-between items-start gap-2">
                        <div className="font-medium text-slate-900 dark:text-slate-100">
                          {it.name}
                        </div>
                        <button
                          type="button"
                          onClick={() => removeItem(idx)}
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
                          min="0"
                          step="0.01"
                          inputMode="decimal"
                          className="w-32 rounded-md border border-gray-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-2 py-1 text-right text-sm text-slate-900 dark:text-slate-100"
                          value={it.cost}
                          onChange={(e) => setCost(idx, e.target.value)}
                          onWheel={(e) => e.currentTarget.blur()}
                        />
                      </div>

                      {/* Qty controls */}
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-xs text-gray-500 dark:text-slate-400">
                          Quantity
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            className="h-8 w-8 rounded-md border border-gray-300 dark:border-slate-600 flex items-center justify-center bg-white dark:bg-slate-900 hover:bg-gray-50 dark:hover:bg-slate-800"
                            onClick={() => dec(idx)}
                            title="Decrease"
                          >
                            <FontAwesomeIcon icon={faMinus} />
                          </button>
                          <input
                            type="number"
                            min="1"
                            className="w-16 rounded-md border border-gray-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-2 py-1 text-center text-sm text-slate-900 dark:text-slate-100"
                            value={it.qty}
                            onChange={(e) => setQty(idx, e.target.value)}
                          />
                          <button
                            type="button"
                            className="h-8 w-8 rounded-md border border-gray-300 dark:border-slate-600 flex items-center justify-center bg-white dark:bg-slate-900 hover:bg-gray-50 dark:hover:bg-slate-800"
                            onClick={() => inc(idx)}
                            title="Increase"
                          >
                            <FontAwesomeIcon icon={faPlus} />
                          </button>
                        </div>
                      </div>

                      {/* Subtotal */}
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-gray-500 dark:text-slate-400">
                          Subtotal
                        </span>
                        <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {money(lineTotal)}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Footer actions */}
          <div className="p-3 border-t border-gray-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center gap-3 sm:justify-between">
            <button
              type="button"
              onClick={clearCart}
              disabled={items.length === 0}
              className="inline-flex items-center gap-2 px-3 py-2 rounded-md border border-gray-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-sm text-slate-700 dark:text-slate-100 hover:bg-gray-50 dark:hover:bg-slate-800 disabled:opacity-50 w-full sm:w-auto"
            >
              <FontAwesomeIcon icon={faBroom} />
              Clear cart
            </button>

            <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:ml-auto">
              <div className="text-right">
                <div className="text-xs text-gray-500 dark:text-slate-400">
                  Total Purchase
                </div>
                <div className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                  {money(total)}
                </div>
              </div>

              <button
                type="submit"
                className="px-4 py-3 rounded-md bg-black text-white text-sm font-medium flex items-center justify-center gap-2 hover:bg-gray-900 w-full sm:w-auto"
              >
                <FontAwesomeIcon icon={faCartShopping} />
                Save Purchase
              </button>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}

function Field({ label, children }) {
  return (
    <label className="block">
      <span className="text-xs text-gray-600 dark:text-slate-400">
        {label}
      </span>
      {children}
    </label>
  );
}
