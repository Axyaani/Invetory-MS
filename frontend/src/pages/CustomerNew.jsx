// src/pages/CustomerNew.jsx
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api";
import { toast } from "react-hot-toast";

export default function CustomerNew() {
  const nav = useNavigate();
  const [f, setF] = useState({ name: "", phone: "", address: "" });
  const [saving, setSaving] = useState(false);
  const [customers, setCustomers] = useState([]);

  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  // Load existing customers to check duplicate phone
  useEffect(() => {
    (async () => {
      try {
        const res = await api.get("/customers");
        const arr = Array.isArray(res.data?.items)
          ? res.data.items
          : res.data || [];
        setCustomers(arr);
      } catch (err) {
        console.error("Load customers for validation error:", err?.response || err);
        // optional toast, but not required
      }
    })();
  }, []);

  const submit = async (e) => {
    e.preventDefault();
    const nameTrim = f.name.trim();
    const phoneTrim = f.phone.trim();
    const addressTrim = f.address.trim();

    if (!nameTrim) {
      toast.error("Name is required");
      return;
    }

    // 🔒 Prevent duplicate phone numbers (if provided)
    if (phoneTrim) {
      const exists = customers.some(
        (c) => String(c.phone || "").trim() === phoneTrim
      );
      if (exists) {
        toast.error("This phone number is already used by another customer");
        return;
      }
    }

    setSaving(true);
    try {
      await api.post("/customers", {
        name: nameTrim,
        phone: phoneTrim || undefined,
        address: addressTrim || undefined,
      });
      toast.success("Customer created");
      nav("/customers");
    } catch (err) {
      console.error("Create customer error:", err?.response || err);
      toast.error(err?.response?.data?.message || "Create failed");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={submit}
      className="w-full max-w-lg mx-auto px-3 sm:px-0 space-y-4 text-slate-900 dark:text-slate-100"
    >
      <h1 className="text-lg sm:text-xl font-semibold">Add Customer</h1>

      <Field label="Name">
        <input
          className="mt-1 w-full border rounded px-3 py-2
                     border-gray-300 bg-white
                     text-slate-900 placeholder:text-gray-400
                     dark:border-slate-700 dark:bg-slate-900
                     dark:text-slate-100 dark:placeholder:text-slate-500"
          value={f.name}
          onChange={set("name")}
          placeholder="Customer name"
        />
      </Field>

      <Field label="Phone">
        <input
          className="mt-1 w-full border rounded px-3 py-2
                     border-gray-300 bg-white
                     text-slate-900 placeholder:text-gray-400
                     dark:border-slate-700 dark:bg-slate-900
                     dark:text-slate-100 dark:placeholder:text-slate-500"
          value={f.phone}
          onChange={set("phone")}
          placeholder="07xxxxxxx"
        />
      </Field>

      <Field label="Address">
        <input
          className="mt-1 w-full border rounded px-3 py-2
                     border-gray-300 bg-white
                     text-slate-900 placeholder:text-gray-400
                     dark:border-slate-700 dark:bg-slate-900
                     dark:text-slate-100 dark:placeholder:text-slate-500"
          value={f.address}
          onChange={set("address")}
          placeholder="Address (optional)"
        />
      </Field>

      <button
        disabled={saving}
        className="w-full sm:w-auto px-4 py-2 bg-black text-white rounded disabled:opacity-50
                   dark:bg-slate-100 dark:text-slate-900"
      >
        {saving ? "Saving..." : "Save"}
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
