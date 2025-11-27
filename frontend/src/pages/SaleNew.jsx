// src/pages/SaleNew.jsx
import { useEffect, useMemo, useState } from "react";
import api from "../api";
import { toast } from "react-hot-toast";
import { useNavigate } from "react-router-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faTrash,
  faPlus,
  faMinus,
  faCartShopping,
  faSearch,
} from "@fortawesome/free-solid-svg-icons";

const money = (n) =>
  new Intl.NumberFormat(undefined, {
    style: "currency",
    currency: "USD",
  }).format(Number(n || 0));

const round2 = (n) =>
  Math.round((Number(n || 0) + Number.EPSILON) * 100) / 100;

const TAX_RATE = 0.05; // 5% VAT

export default function SaleNew() {
  const nav = useNavigate();

  const [products, setProducts] = useState([]);
  const [customers, setCustomers] = useState([]);

  const [prodFilter, setProdFilter] = useState("");
  const [customerId, setCustomerId] = useState("");
  const [paidNow, setPaidNow] = useState("");
  const [discount, setDiscount] = useState(""); // absolute amount
  const [items, setItems] = useState([]);

  // product pagination
  const [pPage, setPPage] = useState(1);
  const PAGE_SIZE = 12;

  // ── Derived amounts ──────────────────────────────────────────────
  const subtotal = useMemo(
    () =>
      round2(
        items.reduce(
          (s, it) => s + Number(it.price || 0) * Number(it.qty || 0),
          0
        )
      ),
    [items]
  );

  const discountAmount = Math.max(
    0,
    Math.min(Number(discount || 0), subtotal)
  );
  const taxBase = Math.max(0, subtotal - discountAmount);
  const vat = round2(taxBase * TAX_RATE);
  const netTotal = round2(taxBase + vat);

  const paid = Math.max(0, Number(paidNow || 0));
  const due = Math.max(0, round2(netTotal - paid));

  // ── Load products + customers ────────────────────────────────────
  useEffect(() => {
    (async () => {
      try {
        const [pRes, cRes] = await Promise.all([
          api.get("/products?limit=200"),
          api.get("/customers"),
        ]);
        const prods = Array.isArray(pRes.data?.items)
          ? pRes.data.items
          : pRes.data || [];
        const custs = Array.isArray(cRes.data?.items)
          ? cRes.data.items
          : cRes.data || [];
        setProducts(prods);
        setCustomers(custs);
      } catch (err) {
        console.error("Load sale deps error:", err?.response || err);
        toast.error("Failed to load products/customers");
      }
    })();
  }, []);

  // ── Filter + paginate products ───────────────────────────────────
  const filteredProducts = useMemo(() => {
    const q = prodFilter.trim().toLowerCase();
    if (!q) return products;
    return products.filter((p) =>
      String(p.name || "").toLowerCase().includes(q)
    );
  }, [products, prodFilter]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredProducts.length / PAGE_SIZE)
  );
  const start = (pPage - 1) * PAGE_SIZE;
  const pageItems = filteredProducts.slice(start, start + PAGE_SIZE);

  // ── Cart ops ─────────────────────────────────────────────────────
  const addProduct = (product) => {
    setItems((prev) => {
      const ix = prev.findIndex((r) => r.productId === product._id);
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
          productId: product._id,
          name: product.name,
          price: Number(product.price ?? 0),
          qty: 1,
        },
      ];
    });
  };

  const inc = (idx) =>
    setItems((prev) => {
      const copy = [...prev];
      copy[idx] = {
        ...copy[idx],
        qty: Number(copy[idx].qty || 0) + 1,
      };
      return copy;
    });

  const dec = (idx) =>
    setItems((prev) => {
      const copy = [...prev];
      const nextQty = Math.max(1, Number(copy[idx].qty || 0) - 1);
      copy[idx] = { ...copy[idx], qty: nextQty };
      return copy;
    });

  const changeQty = (idx, v) =>
    setItems((prev) => {
      const copy = [...prev];
      copy[idx] = {
        ...copy[idx],
        qty: Math.max(1, Number(v) || 1),
      };
      return copy;
    });

  const removeItem = (idx) =>
    setItems((prev) => prev.filter((_, i) => i !== idx));

  // ── Submit ───────────────────────────────────────────────────────
  const submit = async (e) => {
    e.preventDefault();
    if (items.length === 0) return toast.error("Add at least one product");
    if (paid > netTotal)
      return toast.error("Paid amount cannot exceed total");
    if (due > 0 && !customerId)
      return toast.error("Select a customer for credit sale");

    const payload = {
      items: items.map((it) => ({
        productId: it.productId,
        quantity: Math.max(1, Number(it.qty || 0)),
      })),
      paidNow: paid,
      discount: discountAmount,
      vatRate: TAX_RATE,
      customerId: due > 0 ? customerId : null,
    };

    try {
      await api.post("/sales", payload);
      toast.success("Sale created");
      nav("/sales");
    } catch (err) {
      console.error("Create sale error:", err?.response || err);
      toast.error(
        err?.response?.data?.message || "Failed to create sale"
      );
    }
  };

  const baseInput =
    "border rounded px-3 py-2 bg-white border-gray-200 text-slate-900 " +
    "placeholder-slate-400 " +
    "dark:bg-slate-900 dark:border-slate-700 dark:text-slate-100 dark:placeholder-slate-500";

  const smallInput =
    "border rounded px-2 py-1 bg-white border-gray-200 text-slate-900 " +
    "dark:bg-slate-900 dark:border-slate-700 dark:text-slate-100";

  // ── POS Layout ───────────────────────────────────────────────────
  return (
    <form
      onSubmit={submit}
      className="grid grid-cols-1 lg:grid-cols-[1fr_420px] gap-4 lg:h-[calc(100vh-140px)]
                 text-slate-900 dark:text-slate-100"
    >
      {/* LEFT: Product browser */}
      <section
        className="lg:col-span-1 flex flex-col bg-white border rounded-xl overflow-hidden
                   border-gray-200
                   dark:bg-slate-900 dark:border-slate-700"
      >
        {/* Search */}
        <div
          className="p-3 border-b flex items-center gap-2
                     border-gray-200 dark:border-slate-800"
        >
          <div
            className="flex items-center gap-2 border rounded-lg px-3 py-2 w-full bg-white
                       border-gray-200
                       dark:bg-slate-900 dark:border-slate-700"
          >
            <FontAwesomeIcon
              icon={faSearch}
              className="text-gray-400 dark:text-slate-500"
            />
            <input
              value={prodFilter}
              onChange={(e) => {
                setProdFilter(e.target.value);
                setPPage(1);
              }}
              placeholder="Search products…"
              className="w-full outline-none bg-transparent text-slate-900 placeholder-slate-400
                         dark:text-slate-100 dark:placeholder-slate-500"
            />
          </div>
        </div>

        {/* Grid of products (no images) */}
        <div className="p-3 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3 overflow-auto">
          {pageItems.length === 0 ? (
            <div className="col-span-full text-sm text-gray-500 dark:text-slate-400">
              No products
            </div>
          ) : (
            pageItems.map((p) => (
              <button
                key={p._id}
                type="button"
                onClick={() => addProduct(p)}
                className="text-left border rounded-lg p-3 hover:shadow-sm transition
                           bg-white border-gray-200
                           dark:bg-slate-900 dark:border-slate-700 dark:hover:bg-slate-800
                           flex flex-col gap-1"
              >
                <div className="font-medium truncate">{p.name}</div>
                <div className="text-sm text-gray-500 dark:text-slate-400">
                  {money(p.price)}
                </div>
                <div className="text-xs text-gray-400 dark:text-slate-500">
                  Stock: {p.quantity ?? "-"}
                </div>
              </button>
            ))
          )}
        </div>

        {/* Pager */}
        <div
          className="px-3 pb-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-sm
                     text-gray-500 dark:text-slate-400"
        >
          <div>
            Showing {filteredProducts.length === 0 ? 0 : start + 1}–
            {Math.min(start + PAGE_SIZE, filteredProducts.length)} of{" "}
            {filteredProducts.length}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              className="border rounded px-3 py-1 disabled:opacity-50
                         bg-white border-gray-200 hover:bg-gray-50
                         dark:bg-slate-900 dark:border-slate-700 dark:hover:bg-slate-800"
              onClick={() => setPPage((p) => Math.max(1, p - 1))}
              disabled={pPage <= 1}
            >
              Prev
            </button>
            <span>
              Page {pPage} / {totalPages}
            </span>
            <button
              type="button"
              className="border rounded px-3 py-1 disabled:opacity-50
                         bg-white border-gray-200 hover:bg-gray-50
                         dark:bg-slate-900 dark:border-slate-700 dark:hover:bg-slate-800"
              onClick={() => setPPage((p) => Math.min(totalPages, p + 1))}
              disabled={pPage >= totalPages}
            >
              Next
            </button>
          </div>
        </div>
      </section>

      {/* RIGHT: Cart & totals */}
      <section
        className="flex flex-col bg-white border rounded-xl overflow-hidden
                   w-full lg:max-w-[420px] lg:ml-auto
                   border-gray-200
                   dark:bg-slate-900 dark:border-slate-700"
      >
        {/* Customer */}
        <div
          className="p-3 border-b grid grid-cols-1 gap-3
                     border-gray-200 dark:border-slate-800"
        >
          <Field label="Customer (optional for cash, required for credit)">
            <select
              className={`${baseInput} mt-1`}
              value={customerId}
              onChange={(e) => setCustomerId(e.target.value)}
            >
              <option value="">Walk-in / Cash customer</option>
              {customers.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.name} {c.phone ? `(${c.phone})` : ""}
                </option>
              ))}
            </select>
          </Field>
        </div>

        {/* Cart lines (no images) */}
        <div className="flex-1 overflow-y-auto overflow-x-hidden">
          {items.length === 0 ? (
            <div className="p-4 text-sm text-gray-500 dark:text-slate-400">
              No items yet. Click products to add.
            </div>
          ) : (
            <ul className="divide-y divide-gray-100 dark:divide-slate-800">
              {items.map((it, idx) => (
                <li key={it.productId} className="p-3">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <div className="font-medium truncate">{it.name}</div>
                      <div className="text-xs text-gray-500 dark:text-slate-400">
                        {money(it.price)}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap justify-end">
                      <button
                        type="button"
                        onClick={() => dec(idx)}
                        className="px-2 py-1 border rounded hover:bg-gray-50
                                   border-gray-200
                                   dark:border-slate-700 dark:hover:bg-slate-800"
                        title="Decrease"
                      >
                        <FontAwesomeIcon icon={faMinus} />
                      </button>
                      <input
                        type="number"
                        min="1"
                        className={`w-16 text-center ${smallInput}`}
                        value={it.qty}
                        onChange={(e) => changeQty(idx, e.target.value)}
                      />
                      <button
                        type="button"
                        onClick={() => inc(idx)}
                        className="px-2 py-1 border rounded hover:bg-gray-50
                                   border-gray-200
                                   dark:border-slate-700 dark:hover:bg-slate-800"
                        title="Increase"
                      >
                        <FontAwesomeIcon icon={faPlus} />
                      </button>
                      <div className="w-24 text-right font-medium">
                        {money(round2(it.price * it.qty))}
                      </div>
                      <button
                        type="button"
                        onClick={() => removeItem(idx)}
                        className="px-2 py-1 border rounded hover:bg-red-50 text-red-700
                                   border-gray-200
                                   dark:border-slate-700 dark:text-red-400 dark:hover:bg-slate-800"
                        title="Remove"
                      >
                        <FontAwesomeIcon icon={faTrash} />
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Totals */}
        <div
          className="p-3 border-t space-y-3
                     border-gray-200 dark:border-slate-800"
        >
          <div className="grid grid-cols-2 gap-2 text-sm">
            <div className="text-gray-600 dark:text-slate-300">Subtotal</div>
            <div className="text-right font-medium">{money(subtotal)}</div>

            <div className="text-gray-600 dark:text-slate-300 flex items-center gap-2">
              Discount
            </div>
            <div className="text-right">
              <input
                type="number"
                min="0"
                step="0.01"
                inputMode="decimal"
                className={`w-32 text-right ${smallInput}`}
                value={discount}
                onChange={(e) => setDiscount(e.target.value)}
                onWheel={(e) => e.currentTarget.blur()}
              />
            </div>

            <div className="text-gray-600 dark:text-slate-300">VAT (5%)</div>
            <div className="text-right font-medium">{money(vat)}</div>

            <div className="text-gray-800 dark:text-slate-100">Total</div>
            <div className="text-right font-semibold">{money(netTotal)}</div>

            <div className="text-gray-600 dark:text-slate-300">Paid now</div>
            <div className="text-right">
              <input
                type="number"
                min="0"
                step="0.01"
                inputMode="decimal"
                className={`w-32 text-right ${smallInput}`}
                value={paidNow}
                onChange={(e) => setPaidNow(e.target.value)}
                onWheel={(e) => e.currentTarget.blur()}
              />
            </div>

            <div className="text-gray-800 dark:text-slate-100">Due</div>
            <div className="text-right font-semibold">{money(due)}</div>
          </div>

          <button
            type="submit"
            className="w-full py-3 rounded bg-black text-white flex items-center justify-center gap-2 text-sm
                       dark:bg-slate-100 dark:text-slate-900"
          >
            <FontAwesomeIcon icon={faCartShopping} />
            Save Sale
          </button>
        </div>
      </section>
    </form>
  );
}

function Field({ label, children }) {
  return (
    <label className="block">
      <span className="text-xs text-gray-600 dark:text-slate-300">{label}</span>
      {children}
    </label>
  );
}
