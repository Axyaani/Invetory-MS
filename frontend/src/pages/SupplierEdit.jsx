import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import api from "../api";
import { toast } from "react-hot-toast";

export default function SupplierEdit() {
  const { id } = useParams();
  const nav = useNavigate();

  const [f, setF] = useState({ name: "", phone: "", address: "" });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const set = (k) => (e) =>
    setF((prev) => ({
      ...prev,
      [k]: e.target.value,
    }));

  useEffect(() => {
    const run = async () => {
      try {
        const res = await api.get(`/suppliers/${id}`);
        const data = res.data || {};
        setF({
          name: data.name ?? "",
          phone: data.phone ?? "",
          address: data.address ?? "",
        });
      } catch (err) {
        console.error("Load supplier error:", err?.response || err);
        toast.error(
          err?.response?.data?.message || "Failed to load supplier"
        );
      } finally {
        setLoading(false);
      }
    };
    run();
  }, [id]);

  const submit = async (e) => {
    e.preventDefault();
    if (saving) return;

    // Trim & validate
    const payload = {
      name: (f.name || "").trim(),
      phone: (f.phone || "").trim(),
      address: (f.address || "").trim(),
    };

    if (!payload.name) {
      toast.error("Name required");
      return;
    }

    if (payload.phone && !/^[+\d][\d\s-]{2,}$/.test(payload.phone)) {
      toast.error("Phone looks invalid");
      return;
    }

    try {
      setSaving(true);
      await api.put(`/suppliers/${id}`, payload);
      toast.success("Supplier updated");
      nav("/suppliers");
    } catch (err) {
      console.error("Update supplier error:", err?.response || err);
      const msg =
        err?.response?.data?.message || "Failed to update supplier";
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  const onCancel = () => {
    nav("/suppliers");
  };

  if (loading) {
    return (
      <div className="text-sm text-gray-500 dark:text-slate-400">
        Loading...
      </div>
    );
  }

  const inputBase =
    "mt-1 w-full border rounded px-3 py-2 " +
    "text-slate-900 bg-white border-gray-300 placeholder-slate-400 " +
    "dark:text-slate-100 dark:bg-slate-800 dark:border-slate-700 dark:placeholder-slate-500";

  return (
    <div className="max-w-lg mx-auto">
      <div className="mb-4">
        <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
          Edit Supplier
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Update supplier name, phone and address.
        </p>
      </div>

      <form
        onSubmit={submit}
        className="space-y-4 bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-700 rounded-lg p-4 shadow-sm"
      >
        <Field label="Name">
          <input
            className={inputBase}
            value={f.name}
            onChange={set("name")}
            placeholder="Supplier name"
            required
          />
        </Field>

        <Field label="Phone">
          <input
            className={inputBase}
            value={f.phone}
            onChange={set("phone")}
            placeholder="+252 61 424 1689"
          />
        </Field>

        <Field label="Address">
          <input
            className={inputBase}
            value={f.address}
            onChange={set("address")}
            placeholder="Street / area"
          />
        </Field>

        <div className="flex items-center gap-2 pt-2">
          <button
            type="submit"
            disabled={saving}
            className="
              px-4 py-2 bg-black text-white rounded text-sm
              disabled:opacity-50
              dark:bg-slate-100 dark:text-slate-900
            "
          >
            {saving ? "Saving..." : "Save"}
          </button>

          <button
            type="button"
            onClick={onCancel}
            className="
              px-4 py-2 rounded border text-sm
              bg-white text-slate-700 hover:bg-slate-50
              dark:bg-slate-900 dark:text-slate-100 dark:border-slate-700
              dark:hover:bg-slate-800
            "
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}

function Field({ label, children }) {
  return (
    <label className="block">
      <span className="text-sm text-gray-700 dark:text-slate-300">
        {label}
      </span>
      {children}
    </label>
  );
}
