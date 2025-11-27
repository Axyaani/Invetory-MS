// src/pages/CustomerEdit.jsx
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import api from "../api";
import { toast } from "react-hot-toast";

export default function CustomerEdit() {
  const { id } = useParams();
  const nav = useNavigate();
  const [f, setF] = useState({
    name: "",
    phone: "",
    address: "",
    balance: 0, // read-only display only
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  useEffect(() => {
    const load = async () => {
      try {
        const res = await api.get(`/customers/${id}`);
        const c = res.data;
        setF({
          name: c.name || "",
          phone: c.phone || "",
          address: c.address || "",
          balance: c.balance ?? 0,
        });
      } catch (err) {
        console.error("Load customer error:", err?.response || err);
        toast.error(err?.response?.data?.message || "Failed to load customer");
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [id]);

  const submit = async (e) => {
    e.preventDefault();
    if (!f.name.trim()) {
      toast.error("Name is required");
      return;
    }

    setSaving(true);
    try {
      await api.put(`/customers/${id}`, {
        name: f.name.trim(),
        phone: f.phone.trim() || undefined,
        address: f.address.trim() || undefined,
        // ❌ no balance here – backend controls it
      });
      toast.success("Customer updated");
      nav("/customers");
    } catch (err) {
      console.error("Update customer error:", err?.response || err);
      toast.error(err?.response?.data?.message || "Update failed");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="text-sm text-gray-500 dark:text-slate-400">
        Loading…
      </div>
    );
  }

  return (
    <form
      onSubmit={submit}
      className="max-w-lg space-y-4 text-slate-900 dark:text-slate-100"
    >
      <h1 className="text-xl font-semibold">Edit Customer</h1>

      <Field label="Name">
        <input
          className="mt-1 w-full border rounded px-3 py-2
                     border-gray-300 bg-white
                     text-slate-900 placeholder:text-gray-400
                     dark:border-slate-700 dark:bg-slate-900
                     dark:text-slate-100 dark:placeholder:text-slate-500"
          value={f.name}
          onChange={set("name")}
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
        />
      </Field>

      <Field label="Current Balance (read-only)">
        <div
          className="mt-1 w-full border rounded px-3 py-2
                     bg-gray-50 text-gray-700
                     dark:bg-slate-900 dark:text-slate-100 dark:border-slate-700"
        >
          {(f.balance ?? 0).toLocaleString()}
        </div>
      </Field>

      <button
        disabled={saving}
        className="px-4 py-2 bg-black text-white rounded disabled:opacity-50
                   dark:bg-slate-100 dark:text-slate-900"
      >
        {saving ? "Saving..." : "Save Changes"}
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
