import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api";
import { toast } from "react-hot-toast";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowLeft, faMoneyBillWave } from "@fortawesome/free-solid-svg-icons";

const money = (n) =>
  new Intl.NumberFormat(undefined, {
    style: "currency",
    currency: "USD",
  }).format(Number(n || 0));

export default function PaymentNew() {
  const nav = useNavigate();

  const [customers, setCustomers] = useState([]);
  const [sales, setSales] = useState([]);

  const [customerId, setCustomerId] = useState("");
  const [saleId, setSaleId] = useState("");
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState("cash");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  // load customers + sales
  useEffect(() => {
    (async () => {
      try {
        const [cRes, sRes] = await Promise.all([
          api.get("/customers"),
          api.get("/sales"),
        ]);

        const cs = Array.isArray(cRes.data?.items)
          ? cRes.data.items
          : cRes.data || [];
        const ss = Array.isArray(sRes.data) ? sRes.data : [];

        setCustomers(cs);
        setSales(ss);
      } catch (err) {
        console.error("Load deps error:", err?.response || err);
        toast.error("Failed to load customers/sales");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const selectedCustomer = useMemo(
    () => customers.find((c) => c._id === customerId) || null,
    [customers, customerId]
  );

  const filteredSales = useMemo(() => {
    // only sales with due > 0, optionally filtered by customer
    let list = sales.filter((s) => Number(s.dueAmount || 0) > 0);
    if (customerId)
      list = list.filter((s) => String(s.customerId) === customerId);
    return list;
  }, [sales, customerId]);

  const maxSuggested = useMemo(() => {
    if (!saleId) return null;
    const s = sales.find((x) => x._id === saleId);
    if (!s) return null;
    return Number(s.dueAmount || 0);
  }, [saleId, sales]);

  const submit = async (e) => {
    e.preventDefault();
    if (saving) return;

    if (!customerId) {
      toast.error("Select a customer");
      return;
    }

    const amt = Number(amount || 0);
    if (!amt || amt <= 0) {
      toast.error("Enter a valid amount");
      return;
    }

    if (maxSuggested != null && amt > maxSuggested) {
      toast.error(
        `Amount cannot be more than current due (${money(maxSuggested)})`
      );
      return;
    }

    const payload = {
      customerId,
      saleId: saleId || null,
      amount: amt,
      method,
      note: note.trim() || undefined,
    };

    try {
      setSaving(true);
      await api.post("/payments", payload);
      toast.success("Payment recorded");
      nav("/payments");
    } catch (err) {
      console.error("Record payment error:", err?.response || err);
      toast.error(
        err?.response?.data?.message || "Failed to record payment"
      );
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
    <form onSubmit={submit} className="max-w-xl space-y-4">
      {/* header */}
      <div className="flex items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => nav(-1)}
            className="px-2 py-1 border rounded hover:bg-gray-50
                       border-gray-200
                       dark:border-slate-700 dark:hover:bg-slate-800"
          >
            <FontAwesomeIcon icon={faArrowLeft} />
          </button>
          <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
            Record Payment
          </h1>
        </div>
      </div>

      {/* customer */}
      <Field label="Customer">
        <select
          className="mt-1 w-full border rounded px-3 py-2 bg-white border-gray-200 text-slate-900
                     dark:bg-slate-900 dark:border-slate-700 dark:text-slate-100"
          value={customerId}
          onChange={(e) => {
            setCustomerId(e.target.value);
            setSaleId("");
          }}
        >
          <option value="">Select customer…</option>
          {customers.map((c) => (
            <option key={c._id} value={c._id}>
              {c.name} {c.phone ? `(${c.phone})` : ""}
            </option>
          ))}
        </select>
        {selectedCustomer && (
          <div className="mt-1 text-xs text-gray-500 dark:text-slate-400">
            Current balance:{" "}
            <strong>
              {money(selectedCustomer.balance || 0)}
            </strong>
          </div>
        )}
      </Field>

      {/* sale link (optional) */}
      <Field label="Link to sale (optional)">
        <select
          className="mt-1 w-full border rounded px-3 py-2 bg-white border-gray-200 text-slate-900
                     dark:bg-slate-900 dark:border-slate-700 dark:text-slate-100"
          value={saleId}
          onChange={(e) => setSaleId(e.target.value)}
        >
          <option value="">Unlinked / general payment</option>
          {filteredSales.map((s) => (
            <option key={s._id} value={s._id}>
              {s.invoiceNumber} – Due {money(s.dueAmount)}{" "}
              {s.createdAt
                ? `(${new Date(s.createdAt).toLocaleDateString()})`
                : ""}
            </option>
          ))}
        </select>
      </Field>

      {/* amount + method */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <Field label="Amount">
          <input
            type="number"
            min="0"
            step="0.01"
            className="mt-1 w-full border rounded px-3 py-2 bg-white border-gray-200 text-slate-900
                       dark:bg-slate-900 dark:border-slate-700 dark:text-slate-100"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
          {maxSuggested != null && (
            <div className="mt-1 text-xs text-gray-500 dark:text-slate-400">
              Max suggested:{" "}
              <strong>{money(maxSuggested)}</strong>
            </div>
          )}
        </Field>

        <Field label="Method">
          <select
            className="mt-1 w-full border rounded px-3 py-2 bg-white border-gray-200 text-slate-900
                       dark:bg-slate-900 dark:border-slate-700 dark:text-slate-100"
            value={method}
            onChange={(e) => setMethod(e.target.value)}
          >
            <option value="cash">Cash</option>
            <option value="mobile">Mobile</option>
            <option value="bank">Bank</option>
            <option value="adjustment">Adjustment</option>
          </select>
        </Field>
      </div>

      {/* note */}
      <Field label="Note (optional)">
        <textarea
          className="mt-1 w-full border rounded px-3 py-2 min-h-[70px] bg-white border-gray-200 text-slate-900
                     placeholder-slate-400
                     dark:bg-slate-900 dark:border-slate-700 dark:text-slate-100 dark:placeholder-slate-500"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Reference, transaction ID, etc."
        />
      </Field>

      {/* submit */}
      <button
        type="submit"
        disabled={saving}
        className="px-4 py-2 rounded bg-black text-white flex items-center gap-2 disabled:opacity-50
                   dark:bg-slate-100 dark:text-slate-900"
      >
        <FontAwesomeIcon icon={faMoneyBillWave} />
        {saving ? "Saving..." : "Save Payment"}
      </button>
    </form>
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
