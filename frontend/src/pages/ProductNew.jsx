// src/pages/ProductNew.jsx
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api";
import { toast } from "react-hot-toast";

export default function ProductNew() {
  const nav = useNavigate();
  const [f, setF] = useState({
    name: "",
    price: "",
    costPrice: "",
    quantity: "",
  });
  const [image, setImage] = useState(null);
  const [saving, setSaving] = useState(false);
  const [products, setProducts] = useState([]); // 🔹 existing products for duplicate check

  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  // 🔹 Load existing products once
  useEffect(() => {
    (async () => {
      try {
        const res = await api.get("/products?limit=500");
        const arr = Array.isArray(res.data?.items)
          ? res.data.items
          : res.data || [];
        setProducts(arr);
      } catch (err) {
        console.error("Load products for validation error:", err?.response || err);
        // optional toast, but don't block the form
      }
    })();
  }, []);

  const submit = async (e) => {
    e.preventDefault();

    const nameTrim = f.name.trim();
    if (!nameTrim || !f.price) {
      toast.error("Name and price are required");
      return;
    }

    // 🔒 Prevent duplicate product name (case-insensitive)
    const exists = products.some(
      (p) => String(p.name || "").trim().toLowerCase() === nameTrim.toLowerCase()
    );
    if (exists) {
      toast.error("This product name already exists");
      return;
    }

    setSaving(true);
    try {
      const fd = new FormData();
      fd.append("name", nameTrim);
      fd.append("price", f.price);
      fd.append("costPrice", f.costPrice || 0);
      fd.append("quantity", f.quantity || 0);

      if (image) {
        fd.append("image", image);
      }

      await api.post("/products", fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      toast.success("Product created");
      nav("/products");
    } catch (err) {
      console.error("Create product error:", err?.response || err);
      toast.error(err?.response?.data?.message || "Failed to create product");
    } finally {
      setSaving(false);
    }
  };

  // shared input style (light + dark)
  const inputBase =
    "mt-1 w-full border rounded px-3 py-2 " +
    "text-slate-900 bg-white border-gray-300 placeholder-slate-400 " +
    "dark:text-slate-100 dark:bg-slate-800 dark:border-slate-700 dark:placeholder-slate-500";

  return (
    <div className="max-w-xl mx-auto px-3 sm:px-0">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
            Add Product
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Create a new product with selling price, cost price and stock
            quantity.
          </p>
        </div>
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
            placeholder="Product name"
            required
          />
        </Field>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Field label="Price">
            <input
              type="number"
              step="0.01"
              className={inputBase}
              value={f.price}
              onChange={set("price")}
              required
            />
          </Field>
          <Field label="Cost Price">
            <input
              type="number"
              step="0.01"
              className={inputBase}
              value={f.costPrice}
              onChange={set("costPrice")}
            />
          </Field>
          <Field label="Quantity">
            <input
              type="number"
              className={inputBase}
              value={f.quantity}
              onChange={set("quantity")}
            />
          </Field>
        </div>

        <Field label="Image (optional)">
          <input
            type="file"
            accept="image/*"
            onChange={(e) => setImage(e.target.files?.[0] || null)}
            className="
              mt-1 block w-full text-sm
              text-slate-700 dark:text-slate-200
              file:mr-3 file:py-2 file:px-3
              file:rounded file:border-0
              file:text-sm file:font-medium
              file:bg-slate-100 file:text-slate-800
              hover:file:bg-slate-200
              dark:file:bg-slate-800 dark:file:text-slate-100
              dark:hover:file:bg-slate-700
            "
          />
        </Field>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-2">
          <button
            type="submit"
            disabled={saving}
            className="
              w-full sm:w-auto
              px-4 py-2 rounded bg-black text-white text-sm
              disabled:opacity-60
              dark:bg-slate-100 dark:text-slate-900
            "
          >
            {saving ? "Saving..." : "Save"}
          </button>

          <button
            type="button"
            onClick={() => nav("/products")}
            className="
              w-full sm:w-auto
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
